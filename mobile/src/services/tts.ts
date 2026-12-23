/**
 * TTS service for React Native
 *
 * speakText(text, lang) — sends raw text to /api/ai/tts and plays the
 * returned audio. Used for single verses/paragraphs and, chained
 * segment-by-segment by the caller (see article/[slug].tsx's
 * speakArticleSegments), for whole bilingual wiki articles — mirrors the
 * web app's DesktopArticle.tsx approach (per-segment language detection +
 * paren-boundary splitting) rather than a single server-side "read the
 * whole article" call, so each piece gets the correct voice.
 *
 * Reads user settings (provider, API key) from AsyncStorage via settings service.
 * Plays audio via expo-av Audio.Sound.
 */

import { Audio } from 'expo-av';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { getSettings } from './settings';

// ── Resolve API base (mirrors api.ts) ──

function getDevHost(): string {
  if (Platform.OS === 'web') return 'localhost';
  const hostUri =
    Constants.expoConfig?.hostUri ??
    Constants.manifest2?.extra?.expoGo?.debuggerHost;
  if (hostUri) {
    const ip = hostUri.split(':')[0];
    if (ip) return ip;
  }
  return '192.168.1.3';
}

const DEV_HOST = getDevHost();
const API_BASE = __DEV__
  ? `http://${DEV_HOST}:5173/api`
  : 'https://fana-catholic-bible.vercel.app/api';

/**
 * Thrown when playback is cancelled. A plain class, not DOMException: Hermes
 * (the React Native engine) has no DOMException global, so the old
 * `new DOMException('Aborted', 'AbortError')` raised a ReferenceError on a
 * phone instead of the abort it meant to signal.
 */
export class AbortError extends Error {
  constructor() {
    super('Aborted');
    this.name = 'AbortError';
  }
}

// ── State ──

let currentSound: Audio.Sound | null = null;
let _playbackRate = 1.0;
// Each speakText call takes a number; stopTTS moves it on. A call whose number
// is no longer current was stopped, even if a newer call has started since.
// (One shared "aborted" flag was reset by that newer call, so Stop then Play
// while a sentence was downloading could play two voices at once.)
let _call = 0;
// Set by Pause even when nothing is playing yet: a segment that finishes
// downloading while paused is loaded but held until Resume.
let _paused = false;

// ── Public API ──

export function setPlaybackRate(rate: number) {
  _playbackRate = rate;
  currentSound?.setRateAsync(rate, true).catch(() => {});
}

export async function stopTTS() {
  _call++;
  _paused = false;
  // Let go of it first: a new sound may be set while these are awaited.
  const sound = currentSound;
  currentSound = null;
  if (sound) {
    try {
      await sound.stopAsync();
      await sound.unloadAsync();
    } catch {}
  }
}

export async function pauseTTS() {
  _paused = true;
  if (currentSound) {
    try { await currentSound.pauseAsync(); } catch {}
  }
}

export async function resumeTTS() {
  _paused = false;
  if (currentSound) {
    try { await currentSound.playAsync(); } catch {}
  }
}

/**
 * Speak a short text snippet via /api/ai/tts.
 * Good for verse readings, single paragraphs, etc. Bible text is always
 * Amharic, so callers there can rely on the 'am' default; bilingual
 * article segments (see article/[slug].tsx's detectSpeechLang) should pass
 * 'en' explicitly for English-dominant pieces so the server picks an
 * English voice instead of forcing the Amharic voice to sound out English
 * words phonetically.
 */
export async function speakText(
  text: string,
  lang: 'am' | 'en' = 'am',
  opts?: { backgroundAudio?: boolean; onLoaded?: () => void },
): Promise<void> {
  const clean = text.replace(/\[\d+\]\s*/g, '').trim();
  if (!clean) return;

  const call = ++_call;

  // Article playback chains many of these calls back-to-back and should
  // survive the app being backgrounded; single verse/paragraph snippets
  // keep the original (non-backgrounding) behavior.
  await Audio.setAudioModeAsync({
    playsInSilentModeIOS: true,
    staysActiveInBackground: !!opts?.backgroundAudio,
    shouldDuckAndroid: true,
  });

  _playbackRate = (await getSettings()).playbackRate;

  const res = await fetch(`${API_BASE}/ai/tts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: clean, lang }),
  });

  if (call !== _call) throw new AbortError();
  if (!res.ok) throw new Error(`TTS ${res.status}`);

  const blob = await res.blob();
  if (blob.size === 0) throw new Error('TTS returned empty audio');

  const base64 = await blobToBase64(blob);
  if (call !== _call) throw new AbortError();

  const startPaused = _paused;
  const { sound } = await Audio.Sound.createAsync(
    { uri: base64 },
    { shouldPlay: !startPaused, rate: _playbackRate, shouldCorrectPitch: true },
  );
  // Stopped while the sound was being prepared.
  if (call !== _call) {
    sound.unloadAsync().catch(() => {});
    throw new AbortError();
  }
  currentSound = sound;
  // Paused or resumed while it was being prepared.
  if (_paused && !startPaused) sound.pauseAsync().catch(() => {});
  if (!_paused && startPaused) sound.playAsync().catch(() => {});
  opts?.onLoaded?.(); // fires as soon as THIS segment starts playing, not when it finishes

  return new Promise<void>((resolve, reject) => {
    sound.setOnPlaybackStatusUpdate((status) => {
      if (!status.isLoaded) {
        // Unloaded: either a playback error, or stopTTS() tore the sound
        // down. Settle either way — leaving this promise pending forever
        // stranded the caller's await (and everything it was holding).
        if ('error' in status && status.error) reject(new Error(String(status.error)));
        else reject(new AbortError());
        return;
      }
      if (status.didJustFinish) {
        sound.unloadAsync().catch(() => {});
        if (currentSound === sound) currentSound = null;
        resolve();
      }
    });
  });
}

// ── Helpers ──

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read blob'));
      }
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
