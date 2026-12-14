import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Bookmark as BookmarkIcon, BookOpen, Trash2 } from 'lucide-react-native';
import { Rubric, OrnamentDivider, ScreenHeader, screenBase } from '../../src/components/Primitives';
import { colors, fonts, layout } from '../../src/theme/colors';
import { Bookmark, getBookmarks, removeBookmark, savedLabel } from '../../src/services/bookmarks';

const scrollContent = { paddingBottom: layout.scrollBottomPadding };

/**
 * The user's saved verses and articles, read from the device.
 *
 * Previously this screen rendered three hardcoded sample bookmarks as if they
 * were the user's. Now it shows only what was actually saved — from the long
 * press on a verse in the reader, or the bookmark button on an article.
 */
export default function LibraryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [items, setItems] = useState<Bookmark[] | null>(null);

  // Reload whenever the tab comes into view: bookmarks are added elsewhere.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      getBookmarks().then((b) => { if (active) setItems(b); });
      return () => { active = false; };
    }, []),
  );

  const open = (b: Bookmark) => {
    if (b.kind === 'verse') {
      router.push({ pathname: '/(tabs)/bible', params: { book: b.book, chapter: String(b.chapter), verses: String(b.verse) } });
    } else {
      router.push({ pathname: '/article/[slug]', params: { slug: b.slug, type: b.pageType ?? '' } });
    }
  };

  const confirmRemove = (b: Bookmark) => {
    Alert.alert('Remove bookmark?', b.kind === 'verse' ? `${b.amharicName} ${b.chapter}:${b.verse}` : (b.titleAm ?? b.titleEn ?? b.slug), [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          await removeBookmark(b.id);
          setItems((prev) => (prev ?? []).filter((x) => x.id !== b.id));
        },
      },
    ]);
  };

  const list = items ?? [];
  const verseCount = list.filter((b) => b.kind === 'verse').length;
  const articleCount = list.length - verseCount;

  return (
    <ScrollView
      style={[screenBase.container, { paddingTop: insets.top }]}
      contentContainerStyle={scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <ScreenHeader
        title="Library"
        titleAm="ቤተ መጻሕፍት"
        subtitle={items === null ? 'Loading…' : `${list.length} saved ${list.length === 1 ? 'item' : 'items'}`}
      />

      {list.length > 0 && (
        <View style={styles.stats}>
          <View style={styles.statItem}>
            <BookmarkIcon size={14} color={colors.oxblood} />
            <Text style={styles.statNum}>{verseCount}</Text>
            <Text style={styles.statLabel}>Verses</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <BookOpen size={14} color={colors.ochre} />
            <Text style={styles.statNum}>{articleCount}</Text>
            <Text style={styles.statLabel}>Articles</Text>
          </View>
        </View>
      )}

      {items !== null && list.length === 0 ? (
        <View style={styles.empty}>
          <BookmarkIcon size={22} strokeWidth={1.4} color={colors.inkSoft} />
          <Text style={styles.emptyAm}>ገና ምንም አላስቀመጡም።</Text>
          <Text style={styles.emptyText}>
            Nothing saved yet. In the Bible, press and hold a verse to save it. On an article, tap the bookmark at the top.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {list.length > 0 && <Rubric>Recent</Rubric>}
          {list.map((b) => (
            <TouchableOpacity
              key={b.id}
              style={styles.row}
              activeOpacity={0.7}
              onPress={() => open(b)}
              onLongPress={() => confirmRemove(b)}
              accessibilityRole="button"
              accessibilityHint="Opens it. Press and hold to remove."
            >
              <View style={styles.rowIcon}>
                {b.kind === 'verse' ? (
                  <BookmarkIcon size={14} color={colors.oxblood} />
                ) : (
                  <BookOpen size={14} color={colors.ochre} />
                )}
              </View>
              <View style={screenBase.flex1}>
                {b.kind === 'verse' ? (
                  <>
                    <Text style={styles.rowRef}>{`${b.amharicName} ${b.chapter}:${b.verse}`}</Text>
                    <Text style={styles.rowText} numberOfLines={2}>{b.text}</Text>
                  </>
                ) : (
                  <>
                    <Text style={styles.rowRef}>{b.titleAm ?? b.titleEn ?? b.slug}</Text>
                    {b.titleAm && b.titleEn ? <Text style={styles.rowSub}>{b.titleEn}</Text> : null}
                  </>
                )}
              </View>
              <View style={styles.rowSide}>
                <Text style={styles.rowDate}>{savedLabel(b.savedAt)}</Text>
                <TouchableOpacity
                  onPress={() => confirmRemove(b)}
                  hitSlop={12}
                  accessibilityRole="button"
                  accessibilityLabel="Remove bookmark"
                >
                  <Trash2 size={14} strokeWidth={1.5} color={colors.inkSoft} />
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <OrnamentDivider w={100} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    marginHorizontal: 24,
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statNum: {
    fontFamily: fonts.garamond,
    fontSize: 20,
    color: colors.ink,
  },
  statLabel: {
    fontFamily: fonts.mono,
    fontSize: 10,
    color: colors.inkSoft,
    textTransform: 'uppercase',
  },
  statDivider: {
    width: 1,
    height: 20,
    backgroundColor: colors.rule,
    marginHorizontal: 24,
  },
  list: {
    paddingHorizontal: 24,
    paddingTop: 20,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
  },
  rowIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.cream,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  rowRef: {
    fontFamily: fonts.garamond,
    fontSize: 15,
    color: colors.ink,
  },
  rowText: {
    fontFamily: fonts.ethiopic,
    fontSize: 14,
    lineHeight: 22,
    color: colors.inkMid,
    marginTop: 2,
  },
  rowDate: {
    fontFamily: fonts.mono,
    fontSize: 9,
    color: colors.inkSoft,
    marginTop: 2,
  },
  rowSub: {
    fontFamily: fonts.garamond,
    fontSize: 13,
    color: colors.inkMid,
    marginTop: 2,
  },
  rowSide: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10,
  },
  empty: {
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 48,
    gap: 10,
  },
  emptyAm: {
    fontFamily: fonts.ethiopicMedium,
    fontSize: 16,
    color: colors.ink,
  },
  emptyText: {
    fontFamily: fonts.garamond,
    fontSize: 15,
    lineHeight: 21,
    color: colors.inkMid,
    textAlign: 'center',
  },
});
