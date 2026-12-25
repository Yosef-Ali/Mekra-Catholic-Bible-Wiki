/**
 * The AI-written reflection and prayer for one day (same rules as the web app).
 * It is commentary, labelled as AI wherever it is shown, never Scripture. The
 * model may only point at a verse by number; the page looks that verse up.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE } from './api';

const OPEN = '“"«‹‘';
const CLOSE = '”"»›’';
const QUOTED_SPAN = new RegExp(`[${OPEN}]([^${OPEN}${CLOSE}]{1,600})[${CLOSE}]`, 'gu');
const ETHIOPIC_WORD = /[ሀ-᎟ⶀ-⷟]+/gu;

/**
 * True when a text contains quoted speech: two or more Ethiopic words inside
 * quotation marks. Such a reflection is refused, since it reads as a verse and
 * is not the printed text. Copied from web/services/reflectionGuard.ts.
 */
export function quotesSpeech(text: string | null | undefined): boolean {
  for (const match of (text ?? '').matchAll(QUOTED_SPAN)) {
    const words = match[1].match(ETHIOPIC_WORD);
    if (words && words.length >= 2) return true;
  }
  return false;
}

export interface DailyReflection {
  title: string;
  content: string;
  prayer?: string;
  /** "chapter:verse" in the Gospel reading. */
  keyVerse?: string;
}

const CACHE_KEY = 'emmaus_daily_reflection';
const TIMEOUT_MS = 60000; // the model takes 10 to 30 seconds

function clean(raw: any): DailyReflection | null {
  if (typeof raw?.title !== 'string' || typeof raw?.content !== 'string' || !raw.content.trim()) return null;
  if (quotesSpeech(raw.title) || quotesSpeech(raw.content)) return null;
  return {
    title: raw.title,
    content: raw.content,
    ...(typeof raw.prayer === 'string' && raw.prayer.trim() && !quotesSpeech(raw.prayer) ? { prayer: raw.prayer.trim() } : {}),
    ...(/^\d+:\d+$/.test(String(raw.keyVerse ?? '')) ? { keyVerse: String(raw.keyVerse) } : {}),
  };
}

/** Written once per phone per day, then kept. Null when there is nothing to show. */
export async function getDailyReflection(
  dateKey: string,
  citations: string[],
  celebration?: string | null,
): Promise<DailyReflection | null> {
  if (citations.length === 0) return null;
  try {
    const cached = JSON.parse((await AsyncStorage.getItem(CACHE_KEY)) ?? 'null');
    const kept = cached?.dateKey === dateKey ? clean(cached) : null;
    if (kept) return kept;
  } catch { /* unreadable: ask again */ }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${API_BASE}/ai/daily-reflection`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date: dateKey, citations, celebration: celebration ?? undefined }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const { success, text } = await res.json();
    if (!success || typeof text !== 'string') return null;
    const reflection = clean(JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)));
    if (reflection) AsyncStorage.setItem(CACHE_KEY, JSON.stringify({ dateKey, ...reflection })).catch(() => {});
    return reflection;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
