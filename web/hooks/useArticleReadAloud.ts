import { useCallback, useEffect, useMemo, useRef, useState, RefObject } from 'react';
import { generateAndPlayAudio, stopAudioPlayback } from '../services/geminiService';

// Read-aloud for teaching/wiki articles, shared by the desktop article view
// and the phone-width WikiViewer. The article is read sentence by sentence
// (one TTS call each) so sound starts in about a second.

export type ReadAloudState = 'idle' | 'active' | 'paused';

// Teaching/wiki pages are bilingual — an Amharic synthesis often carries an
// English gloss in parentheses. Reading that with the Amharic voice makes it
// sound out the English phonetically. Ethiopic block U+1200–U+137F covers
// Amharic/Ge'ez; count it against Latin letters to pick the voice.
export function detectSpeechLang(text: string): 'am' | 'en' {
  const ethiopic = (text.match(/[ሀ-፿]/g) || []).length;
  const latin = (text.match(/[A-Za-z]/g) || []).length;
  if (latin === 0) return 'am';
  if (ethiopic === 0) return 'en';
  return latin > ethiopic ? 'en' : 'am';
}

// Plain text of an article (markdown stripped) for audio / copy / share.
export function articleReadableText(title: string, markdown: string): string {
  const prose = markdown
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1') // [text](url) -> text
    .replace(/[#>*`_]/g, '')                 // markdown syntax
    .replace(/\n{2,}/g, '\n')
    .trim();
  return title ? `${title}\n\n${prose}` : prose;
}

// Sentence-sized pieces; "(...)" asides become their own pieces so a mixed
// line — Amharic citation + English gloss — gets the right voice per piece.
export function articleSpeechSegments(text: string): string[] {
  return text
    .split(/(?<=[።?!])\s+|\n+/)
    .flatMap((s) => s.split(/(\([^)]*\))/g))
    .map((s) => s.trim())
    .filter((s) => s.length > 1);
}

// Find a DOM Range spanning `needle` inside `container`, tolerant of whitespace
// differences between the audio text and the rendered markdown. Returns null if
// not found (fail-safe: no highlight rather than a wrong one).
function findTextRange(container: HTMLElement, needle: string): Range | null {
  if (!needle) return null;
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const map: { node: Text; offset: number }[] = [];
  let compact = '';
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const t = node.textContent || '';
    for (let k = 0; k < t.length; k++) {
      if (!/\s/.test(t[k])) { compact += t[k]; map.push({ node: node as Text, offset: k }); }
    }
  }
  const nd = needle.replace(/\s+/g, '');
  if (!nd) return null;
  const idx = compact.indexOf(nd);
  if (idx < 0 || idx + nd.length > map.length) return null;
  const s = map[idx];
  const e = map[idx + nd.length - 1];
  const range = document.createRange();
  range.setStart(s.node, s.offset);
  range.setEnd(e.node, e.offset + 1);
  return range;
}

/**
 * @param text      the article's readable text (see articleReadableText)
 * @param contentRef element holding the rendered article (for highlighting)
 * @param resetKey  playback stops whenever this changes (e.g. the page slug)
 */
export function useArticleReadAloud(
  text: string,
  contentRef: RefObject<HTMLElement | null>,
  resetKey: unknown,
) {
  const segments = useMemo(() => articleSpeechSegments(text), [text]);
  const [state, setState] = useState<ReadAloudState>('idle');
  const [activeSeg, setActiveSeg] = useState(-1);

  const sessionRef = useRef(0);
  const stoppedRef = useRef(true);
  const indexRef = useRef(0);      // segment being read; Resume restarts here
  const failedInARow = useRef(0);
  const userScrollAtRef = useRef(0); // last manual scroll; auto-follow waits 8 s

  const speak = useCallback(
    async (i: number, session: number) => {
      if (session !== sessionRef.current || stoppedRef.current || i >= segments.length) {
        if (session === sessionRef.current) {
          stoppedRef.current = true;
          indexRef.current = 0;
          setState('idle');
          setActiveSeg(-1);
        }
        return;
      }
      indexRef.current = i;
      setActiveSeg(i);
      try {
        await generateAndPlayAudio(segments[i], detectSpeechLang(segments[i]));
        if (session === sessionRef.current && !stoppedRef.current) { failedInARow.current = 0; speak(i + 1, session); }
      } catch (err: any) {
        if (err?.name === 'AbortError') return; // paused/stopped — do not advance
        // One bad sentence is skipped; two in a row means the voice service or
        // the connection is down, so stop instead of racing down the page.
        if (session === sessionRef.current && !stoppedRef.current) speak(++failedInARow.current >= 2 ? segments.length : i + 1, session);
      }
    },
    [segments],
  );

  const playFrom = useCallback(
    (i: number) => {
      if (!segments.length) return;
      stoppedRef.current = false;
      userScrollAtRef.current = 0; // follow the reading again
      failedInARow.current = 0;
      const session = ++sessionRef.current;
      setState('active');
      speak(Math.max(0, Math.min(i, segments.length - 1)), session);
    },
    [segments, speak],
  );

  // Pause ends the session (including a sentence still downloading) but keeps
  // the place; Resume restarts that sentence.
  const pause = useCallback(() => {
    sessionRef.current++;
    stoppedRef.current = true;
    stopAudioPlayback();
    setState('paused');
  }, []);

  const stop = useCallback(() => {
    sessionRef.current++;
    stoppedRef.current = true;
    stopAudioPlayback();
    indexRef.current = 0;
    setState('idle');
    setActiveSeg(-1);
  }, []);

  const toggle = useCallback(() => {
    if (state === 'active') pause();
    else playFrom(state === 'paused' ? indexRef.current : 0);
  }, [state, pause, playFrom]);

  const skip = useCallback((delta: number) => playFrom(indexRef.current + delta), [playFrom]);

  const markUserScroll = useCallback(() => { userScrollAtRef.current = Date.now(); }, []);

  // Stop when the page changes or the view unmounts.
  useEffect(() => {
    stop();
    return () => { sessionRef.current++; stoppedRef.current = true; stopAudioPlayback(); };
  }, [resetKey, stop]);

  // Read-along: highlight the sentence being spoken (CSS Custom Highlight
  // API — no DOM mutation; silently no-ops if unsupported) and keep it in
  // view, unless the reader has just scrolled somewhere else.
  useEffect(() => {
    const H: any = (window as any).Highlight;
    const hls: any = (CSS as any)?.highlights;
    if (!H || !hls) return;
    if (activeSeg < 0 || !contentRef.current) { hls.delete('tts'); return; }
    const range = findTextRange(contentRef.current, segments[activeSeg] || '');
    if (range) {
      hls.set('tts', new H(range));
      if (Date.now() - userScrollAtRef.current > 8000) {
        (range.startContainer.parentElement as HTMLElement | null)
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    } else {
      hls.delete('tts');
    }
  }, [activeSeg, segments, contentRef]);

  return {
    state,
    activeSeg,
    total: segments.length,
    hasText: segments.length > 0,
    toggle,
    stop,
    skip,
    markUserScroll,
  };
}
