/**
 * User settings, kept on the device with AsyncStorage.
 *
 * There used to be a choice of voice and a box for a personal Gemini API key.
 * The server never read either one, so the choice did nothing, and the key was
 * sent with every sentence for no purpose. Both are gone, and a key saved by
 * an earlier version is erased here.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const PLAYBACK_RATE = '@mekra/playback-rate';
const RETIRED_KEYS = ['@mekra/gemini-api-key', '@mekra/tts-provider'];

export interface AppSettings {
  playbackRate: number;
}

const DEFAULTS: AppSettings = { playbackRate: 1.0 };

let _cache: AppSettings | null = null;

/** Load all settings (cached after the first call). */
export async function getSettings(): Promise<AppSettings> {
  if (_cache) return _cache;
  AsyncStorage.multiRemove(RETIRED_KEYS).catch(() => {});
  try {
    const rate = parseFloat((await AsyncStorage.getItem(PLAYBACK_RATE)) ?? '');
    _cache = { playbackRate: rate >= 0.5 && rate <= 2 ? rate : DEFAULTS.playbackRate };
  } catch {
    _cache = { ...DEFAULTS };
  }
  return _cache;
}

/** Update one or more settings. */
export async function updateSettings(partial: Partial<AppSettings>): Promise<AppSettings> {
  const updated = { ...(await getSettings()), ...partial };
  await AsyncStorage.setItem(PLAYBACK_RATE, String(updated.playbackRate));
  _cache = updated;
  return updated;
}
