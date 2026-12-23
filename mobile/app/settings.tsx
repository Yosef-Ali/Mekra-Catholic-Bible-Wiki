import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';
import { getSettings, updateSettings, AppSettings } from '../src/services/settings';
import { setPlaybackRate } from '../src/services/tts';
import { Rubric, screenBase } from '../src/components/Primitives';
import { colors, fonts } from '../src/theme/colors';

const RATE_OPTIONS = [0.75, 1.0, 1.25, 1.5, 2.0];

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState<AppSettings | null>(null);

  useEffect(() => {
    getSettings().then(setSettings);
  }, []);

  const saveSetting = useCallback(async (partial: Partial<AppSettings>) => {
    const updated = await updateSettings(partial);
    setSettings(updated);
    if (partial.playbackRate !== undefined) {
      setPlaybackRate(partial.playbackRate);
    }
  }, []);

  if (!settings) return null;

  return (
    <View style={[screenBase.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={12} style={s.backBtn}>
          <ChevronLeft size={22} strokeWidth={1.6} color={colors.inkSoft} />
          <Text style={s.backText}>Back</Text>
        </TouchableOpacity>
        <Text style={s.headerTitle}>Settings</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={s.scroll}>
        {/* ── Playback Speed ── */}
        <View style={s.section}>
          <Rubric>Playback Speed</Rubric>
          <Text style={s.sectionDesc}>How fast articles are read aloud</Text>
          <View style={s.rateRow}>
            {RATE_OPTIONS.map((rate) => {
              const active = settings.playbackRate === rate;
              return (
                <TouchableOpacity
                  key={rate}
                  style={[s.rateChip, active && s.rateChipActive]}
                  onPress={() => saveSetting({ playbackRate: rate })}
                  activeOpacity={0.7}
                >
                  <Text style={[s.rateText, active && s.rateTextActive]}>
                    {rate === 1.0 ? '1×' : `${rate}×`}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  header: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    width: 60,
  },
  backText: {
    fontFamily: fonts.ui,
    fontSize: 14,
    color: colors.inkSoft,
  },
  headerTitle: {
    fontFamily: fonts.garamondSemiBold,
    fontSize: 18,
    color: colors.ink,
  },
  scroll: {
    padding: 24,
    paddingBottom: 60,
  },
  section: {
    marginBottom: 32,
  },
  sectionDesc: {
    fontFamily: fonts.ui,
    fontSize: 13,
    color: colors.inkSoft,
    marginTop: 4,
    marginBottom: 14,
    lineHeight: 18,
  },

  // Rate
  rateRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  rateChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.rule,
    borderRadius: 20,
    backgroundColor: colors.parchment,
  },
  rateChipActive: {
    borderColor: colors.oxblood,
    backgroundColor: colors.oxblood,
  },
  rateText: {
    fontFamily: fonts.mono,
    fontSize: 13,
    color: colors.ink,
  },
  rateTextActive: {
    color: colors.parchment,
  },
});
