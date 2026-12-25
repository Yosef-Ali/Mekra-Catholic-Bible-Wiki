import { Router } from 'express';
import { GoogleGenAI } from '@google/genai';
import { getAllAudioBase64 } from 'google-tts-api';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { quotesSpeech } from '../../services/reflectionGuard.js';

const router = Router();

const OLLAMA_URL = 'https://ollama.com/api/chat';
const OLLAMA_API_KEY = process.env.OLLAMA_API_KEY || '';
const OLLAMA_MODEL = (process.env.OLLAMA_MODEL || 'gemma4:31b-cloud').trim();

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_MODEL = 'gemini-3-flash-preview';

// Free neural TTS via Microsoft Edge (no API key, no daily cap).
// Amharic voices: am-ET-MekdesNeural (female), am-ET-AmehaNeural (male).
const EDGE_TTS_VOICE = process.env.EDGE_TTS_VOICE || 'am-ET-MekdesNeural';
const EDGE_AMHARIC_VOICES = new Set(['am-ET-MekdesNeural', 'am-ET-AmehaNeural']);
// English voice for segments the client detects as English (teaching/wiki
// pages are bilingual — e.g. an English gloss in parentheses after an
// Amharic Scripture citation). Reading these with the Amharic voice makes
// it try to pronounce English words phonetically ("read English as Amharic").
const EDGE_ENGLISH_VOICE = process.env.EDGE_TTS_ENGLISH_VOICE || 'en-US-AndrewNeural';

function pickVoice(lang: unknown, voice: unknown): string {
  if (typeof voice === 'string' && EDGE_AMHARIC_VOICES.has(voice)) return voice;
  if (lang === 'en') return EDGE_ENGLISH_VOICE;
  return EDGE_TTS_VOICE;
}

// Quotation marks and parentheses are silent in speech — visual formatting
// only, carried over from the Bible/wiki text (curly “ ” from the DB,
// guillemets « » from print citations, ( ) wrapping English glosses on
// teaching pages). Left in, the Edge/Google neural voices mis-vocalize the
// glyph itself (reported: opening ‘“’ read aloud as "ከ"). Strip them before
// synthesis; natural spacing and Ethiopic sentence punctuation (። ፤ ፥)
// already carry the pacing.
function sanitizeForSpeech(text: string): string {
  // «» “” ‘’ "' — primary + nested Bible quotation styles; ‹› — single
  // guillemets used for quote-within-quote (e.g. 1 Kings 13:2 nested oracle);
  // ( ) — parenthetical asides (kept as segment-split markers client-side,
  // stripped here since the bracket glyphs themselves aren't spoken)
  return text.replace(/[«»“”‘’‹›"'()]/g, '');
}

// Synthesize `text` with an Edge neural voice and return the MP3 bytes.
async function edgeTTS(text: string, voice: string): Promise<Buffer> {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
  const { audioStream } = tts.toStream(text);
  const chunks: Buffer[] = [];
  await new Promise<void>((resolve, reject) => {
    audioStream.on('data', (c: Buffer) => chunks.push(c));
    audioStream.on('end', () => resolve());
    audioStream.on('close', () => resolve());
    audioStream.on('error', reject);
    setTimeout(() => reject(new Error('edge-tts timeout')), 20000);
  });
  try { (tts as any).close?.(); } catch { /* ignore */ }
  return Buffer.concat(chunks);
}

type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

// ── Ollama ─────────────────────────────────────────────────────────
async function callOllama(messages: ChatMessage[], opts: { json?: boolean; temperature?: number; stream?: boolean } = {}) {
  if (!OLLAMA_API_KEY) throw new Error('Missing OLLAMA_API_KEY');
  const body: any = {
    model: OLLAMA_MODEL,
    messages,
    stream: !!opts.stream,
    options: { temperature: opts.temperature ?? 0.7 },
  };
  if (opts.json) body.format = 'json';

  const res = await fetch(OLLAMA_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${OLLAMA_API_KEY}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Ollama ${res.status}: ${errText}`);
  }
  return res;
}

// ── Gemini fallback (singleton) ───────────────────────────────────
const geminiAI = GEMINI_API_KEY ? new GoogleGenAI({ apiKey: GEMINI_API_KEY }) : null;

function getGeminiAI() {
  if (!geminiAI) throw new Error('Missing GEMINI_API_KEY for fallback');
  return geminiAI;
}

async function geminiGenerate(messages: ChatMessage[], opts: { json?: boolean; temperature?: number }): Promise<string> {
  const ai = getGeminiAI();
  const systemMsg = messages.find(m => m.role === 'system');
  const userMsgs = messages.filter(m => m.role !== 'system');
  const prompt = userMsgs.map(m => m.content).join('\n');

  const config: any = { temperature: opts.temperature ?? 0.7 };
  if (systemMsg) config.systemInstruction = systemMsg.content;
  if (opts.json) config.responseMimeType = 'application/json';

  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
    config,
  });
  return response.text || '';
}

async function geminiStream(messages: ChatMessage[], opts: { temperature?: number }): Promise<AsyncIterable<string>> {
  const ai = getGeminiAI();
  const systemMsg = messages.find(m => m.role === 'system');
  const history = messages.filter(m => m.role !== 'system' && m !== messages[messages.length - 1]);
  const lastMsg = messages[messages.length - 1];

  const chat = ai.chats.create({
    model: GEMINI_MODEL,
    config: {
      systemInstruction: systemMsg?.content,
      temperature: opts.temperature ?? 0.7,
    },
    history: history.map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    })) as any,
  });

  const result = await chat.sendMessageStream({ message: lastMsg.content });
  return (async function* () {
    for await (const chunk of result) {
      if (chunk.text) yield chunk.text;
    }
  })();
}

// Single-shot generate (optional JSON mode) — Ollama first, Gemini fallback
router.post('/generate', async (req, res) => {
  const { system, prompt, json, temperature } = req.body || {};
  const messages: ChatMessage[] = [];
  if (system) messages.push({ role: 'system', content: system });
  messages.push({ role: 'user', content: prompt || '' });

  // Try Ollama
  try {
    const ollamaRes = await callOllama(messages, { json: !!json, temperature, stream: false });
    const data: any = await ollamaRes.json();
    const text: string = data?.message?.content ?? '';
    res.json({ success: true, text, provider: 'ollama' });
    return;
  } catch (err: any) {
    console.warn('Ollama failed, falling back to Gemini:', err.message);
  }

  // Fallback to Gemini
  try {
    const text = await geminiGenerate(messages, { json: !!json, temperature });
    res.json({ success: true, text, provider: 'gemini' });
  } catch (err: any) {
    console.error('AI generate error (both providers failed):', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Streaming chat (SSE) — Ollama first, Gemini fallback
router.post('/chat-stream', async (req, res) => {
  const { system, history, message, temperature } = req.body || {};
  const messages: ChatMessage[] = [];
  if (system) messages.push({ role: 'system', content: system });
  if (Array.isArray(history)) {
    for (const h of history) {
      const role = h.role === 'model' ? 'assistant' : h.role;
      const content = Array.isArray(h.parts) ? h.parts.map((p: any) => p.text).join('') : (h.content || '');
      if (content) messages.push({ role, content });
    }
  }
  messages.push({ role: 'user', content: message || '' });

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  let cancelled = false;
  // The visitor left before the answer finished. This must watch the response:
  // `req` emits 'close' as soon as its body has been read, which cut every
  // answer off before its first word wherever the body arrives normally.
  const onLeave: Array<() => void> = [];
  res.on('close', () => {
    if (res.writableFinished) return;
    cancelled = true;
    for (const fn of onLeave) fn();
  });
  let sent = false;

  // Try Ollama streaming
  try {
    const ollamaRes = await callOllama(messages, { temperature, stream: true });
    const reader = (ollamaRes.body as any).getReader();
    const decoder = new TextDecoder();
    let buf = '';

    onLeave.push(() => { reader.cancel().catch(() => {}); });

    while (!cancelled) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split('\n');
      buf = lines.pop() || '';
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const obj = JSON.parse(line);
          const chunk = obj?.message?.content;
          if (chunk) { sent = true; res.write(`data: ${JSON.stringify({ text: chunk })}\n\n`); }
          if (obj.done) res.write('data: [DONE]\n\n');
        } catch { /* partial line */ }
      }
    }
    if (!cancelled) res.end();
    return;
  } catch (err: any) {
    if (cancelled) return;
    // Part of an answer is already on screen: a second, different answer
    // appended to it would read as one confused reply. End it as an error.
    if (sent) {
      console.error('Ollama stream broke mid-answer:', err.message);
      res.write(`data: ${JSON.stringify({ error: 'interrupted' })}\n\n`);
      res.end();
      return;
    }
    console.warn('Ollama stream failed, falling back to Gemini:', err.message);
  }

  // Fallback to Gemini streaming
  try {
    const stream = await geminiStream(messages, { temperature });
    for await (const chunk of stream) {
      if (cancelled) break;
      res.write(`data: ${JSON.stringify({ text: chunk })}\n\n`);
    }
    if (!cancelled) {
      res.write('data: [DONE]\n\n');
      res.end();
    }
  } catch (err: any) {
    console.error('AI chat-stream error (both providers failed):', err);
    if (!res.headersSent) {
      res.status(500).json({ success: false, error: err.message });
    } else {
      res.write(`data: ${JSON.stringify({ error: 'unavailable' })}\n\n`);
      res.end();
    }
  }
});

// ── Daily reflection (mobile-web home) ──
// The model writes a reflection ON the day's readings. It is told which
// readings they are — the client passes the citations it got from
// /api/readings, i.e. from the lectionary table — and it is told not to
// reproduce Scripture. Scripture text on the home screen comes only from the
// database. (This route used to ask the model to find the readings by web
// search and return their "full text in Amharic", which put model-written
// Scripture in front of readers.)
const REFLECTION_MODEL = GEMINI_MODEL;

// Citations and the feast name are interpolated into the prompt, so they are
// restricted to what a citation can contain: letters, digits, spaces and
// reference punctuation.
const SAFE_REFERENCE = /^[\p{L}\p{M}\p{N} .,:;()'’\-–]+$/u;
const cleanReference = (value: unknown, max: number): string | null => {
  const s = String(value ?? '').trim();
  return s.length > 0 && s.length <= max && SAFE_REFERENCE.test(s) ? s : null;
};

// True when the model's JSON answer holds quoted speech in its title or
// content. The answer is parsed first: checking the raw text would trip on
// JSON's own string delimiters. An answer that cannot be parsed is passed
// through — the client rejects it there.
const reflectionQuotesSpeech = (text: string): boolean => {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) return false;
  try {
    const parsed = JSON.parse(text.slice(start, end + 1));
    return quotesSpeech(String(parsed?.title ?? '')) || quotesSpeech(String(parsed?.content ?? '')) || quotesSpeech(String(parsed?.prayer ?? ''));
  } catch {
    return false;
  }
};

router.post('/daily-reflection', async (req, res) => {
  const raw = String(req.body?.date ?? '');
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const date = match ? new Date(Date.UTC(+match[1], +match[2] - 1, +match[3])) : null;
  if (!date || isNaN(date.getTime())) {
    res.status(400).json({ success: false, error: 'date must be YYYY-MM-DD' });
    return;
  }

  const input: unknown[] = Array.isArray(req.body?.citations) ? req.body.citations : [];
  const citations = input.slice(0, 8).map((c) => cleanReference(c, 80)).filter((c): c is string => c !== null);
  if (citations.length === 0) {
    res.status(400).json({ success: false, error: 'citations[] required' });
    return;
  }
  const celebration = cleanReference(req.body?.celebration, 120);

  const formattedDate = date.toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC',
  });

  const prompt = `
      The Catholic Mass readings for ${formattedDate}${celebration ? ` (${celebration})` : ''} are:
      ${citations.map((c) => `- ${c}`).join('\n      ')}

      Write a deep, powerful reflection on these readings.
         - **Style**: Combine the **intellectual clarity of Bishop Robert Barron** and the **dramatic, soul-piercing rhetoric of Archbishop Fulton Sheen**.
         - **Focus**: **Psychological** and **Mystical**.
           - **Psychological**: Analyze the human condition—our anxieties, our hidden fears, the ego, and the thirst for meaning. How do today's readings heal the human mind?
           - **Mystical**: Speak of the soul's union with God. Use imagery of Light, Fire, the Desert, and the Heart.
           - **Universal Metaphors**: Use universal examples (e.g., a traveler lost in a storm, the silence of a mountain, the warmth of a home, the battle of a soldier) rather than specific cultural clichés.
           - Avoid superficial examples. Go deep into the soul.
         - The reflection should be substantial (3-4 paragraphs) in Amharic.

      Then write a short closing prayer (2-3 sentences) in simple, correct Amharic, addressed to the Lord Jesus and drawn from these readings, ending with አሜን።

      Then choose the ONE verse of the Gospel reading that best sums up the day, and give its reference as chapter:verse in digits. Give the reference only, never the text.

      **DO NOT quote or reproduce the text of Scripture.** Refer to a passage only by its citation (for example "John 3:16"). The reader sees the passages themselves, from the printed edition, beside this reflection.
      **DO NOT use quotation marks anywhere in the reflection, and do not write direct speech.** Never write what Jesus or any biblical figure said as a quotation, not even in your own words: describe it indirectly (for example: he asks the man what he wants) and give the citation.

      Output Language: **AMHARIC** (Except for the JSON keys).

      **IMPORTANT**: USE STANDARD ARABIC NUMERALS (1, 2, 3) for all verse numbers and dates. DO NOT use Ethiopic numerals.

      STRICT JSON OUTPUT REQUIRED:
      1. Return ONLY a valid JSON object.
      2. Do not include markdown formatting (like \`\`\`json).
      3. **ESCAPE ALL DOUBLE QUOTES** inside the text content (e.g. "He said \\"Hello\\"").
      4. Ensure no unescaped control characters.

      Structure:
      {
        "title": "Title in Amharic",
        "content": "The reflection in Amharic",
        "prayer": "The closing prayer in Amharic",
        "keyVerse": "1:14"
      }
    `;

  try {
    // The model is told not to quote, and usually complies. When it does not,
    // ask once more; if it still quotes, send nothing — the home screen then
    // simply has no reflection, which is better than invented Scripture.
    for (let attempt = 1; attempt <= 2; attempt++) {
      const response = await getGeminiAI().models.generateContent({
        model: REFLECTION_MODEL,
        contents: attempt === 1
          ? prompt
          : `${prompt}\n      Your previous answer contained quoted speech. Rewrite it with NO quotation marks and NO direct speech at all.`,
        config: { temperature: 0.4 },
      });
      const text = response.text || '';
      if (!text) throw new Error('No text returned');
      if (!reflectionQuotesSpeech(text)) {
        res.json({ success: true, text });
        return;
      }
      console.warn(`daily-reflection: attempt ${attempt} contained quoted speech; discarded`);
    }
    res.status(502).json({ success: false, error: 'reflection contained quoted speech' });
  } catch (err: any) {
    console.error('daily-reflection error:', err);
    res.status(502).json({ success: false, error: err?.message || 'daily-reflection failure' });
  }
});

// ── TTS (Gemini neural, Amharic; google-translate fallback) ──
router.post('/tts', async (req, res) => {
  const { text, lang, voice } = req.body || {};
  if (!text) {
    res.status(400).json({ success: false, error: 'Missing text' });
    return;
  }
  const edgeVoice = pickVoice(lang, voice);
  const speechText = sanitizeForSpeech(text);
  if (!speechText.trim()) {
    res.status(400).json({ success: false, error: 'No speakable text after sanitization' });
    return;
  }

  // Preferred: Microsoft Edge neural TTS — free, no key, natural Amharic voice.
  try {
    const mp3 = await edgeTTS(speechText, edgeVoice);
    if (mp3.length > 0) {
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('X-TTS-Provider', 'edge');
      res.setHeader('X-TTS-Voice', edgeVoice);
      res.setHeader('Content-Length', mp3.length.toString());
      res.send(mp3);
      return;
    }
    console.warn('Edge TTS returned no audio; falling back to google-tts');
  } catch (err: any) {
    console.warn('Edge TTS failed, falling back to google-tts:', err?.message);
  }

  // Fallback: free Google Translate TTS (robotic, but always available).
  try {
    const results = await getAllAudioBase64(speechText, {
      lang: lang || 'am',
      slow: false,
      host: 'https://translate.google.com',
      splitPunct: '።፣፤',
    });
    const combined = Buffer.concat(results.map((r: any) => Buffer.from(r.base64, 'base64')));
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('X-TTS-Provider', 'google');
    res.setHeader('Content-Length', combined.length.toString());
    res.send(combined);
  } catch (err: any) {
    console.error('TTS error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
