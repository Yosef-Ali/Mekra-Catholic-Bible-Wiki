import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Pressable,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronDown, ChevronLeft, Search, Bookmark as BookmarkIcon } from 'lucide-react-native';
import { getBookmarkIds, toggleBookmark, verseBookmarkId } from '../../src/services/bookmarks';
import {
  fetchBooks,
  fetchChapterContent,
  parseVerses,
  parseVerseRange,
  matchBook,
  BibleBook,
  DisplayVerse,
} from '../../src/services/api';
import { coversVerse, verseLabel } from '../../src/services/passage';
import { useApi } from '../../src/hooks/useApi';
import { Rubric, LoadError, screenBase } from '../../src/components/Primitives';
import { colors, fonts, layout } from '../../src/theme/colors';

type Section = 'NT' | 'OT' | 'Apocrypha';

const TABS: { key: Section; l: string; am: string }[] = [
  { key: 'NT', l: 'New Testament', am: 'አዲስ ኪዳን' },
  { key: 'OT', l: 'Old Testament', am: 'ብሉይ ኪዳን' },
  { key: 'Apocrypha', l: 'Deuterocanon', am: 'መጻሕፍተ ሰሎሞን' },
];

const scrollContent = { paddingBottom: layout.scrollBottomPadding };

/** `standalone`: one chapter opened on top of another page (app/chapter.tsx), so Back returns there. */
export default function BibleScreen({ standalone = false }: { standalone?: boolean }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ book?: string; chapter?: string; verses?: string }>();
  const [activeTab, setActiveTab] = useState<Section>('NT');
  const [selectedBook, setSelectedBook] = useState<BibleBook | null>(null);

  // Reader state
  const [readerChapter, setReaderChapter] = useState<number | null>(null);
  const [introOpen, setIntroOpen] = useState(false);
  const [readerVerses, setReaderVerses] = useState<DisplayVerse[]>([]);
  const [readerLoading, setReaderLoading] = useState(false);
  const [highlight, setHighlight] = useState<Set<number>>(new Set());

  const { data: allBooks, loading, error: booksError, refetch: refetchBooks } = useApi<BibleBook[]>(fetchBooks);
  const [readerError, setReaderError] = useState(false);
  // Ticket for chapter loads: only the newest request may write state, so
  // tapping through chapters quickly can never leave an earlier chapter's
  // text on screen under a later chapter's heading.
  const readerTicket = useRef(0);

  // Saved verses (ids) for the marker in the reader; refreshed per chapter.
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);
  useEffect(() => {
    if (readerChapter === null) return;
    let active = true;
    getBookmarkIds().then((ids) => { if (active) setSavedIds(ids); });
    return () => { active = false; };
  }, [readerChapter, selectedBook]);

  const toggleVerse = useCallback(async (verse: number, text: string) => {
    if (!selectedBook || readerChapter === null) return;
    const id = verseBookmarkId(selectedBook.name, readerChapter, verse);
    const saved = await toggleBookmark({
      kind: 'verse', id, book: selectedBook.name, amharicName: selectedBook.amharicName,
      chapter: readerChapter, verse, text, savedAt: Date.now(),
    });
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (saved) next.add(id); else next.delete(id);
      return next;
    });
    setToast(saved ? 'Saved to Library · ተቀምጧል' : 'Removed from Library');
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 1800);
  }, [selectedBook, readerChapter]);

  const filteredBooks = useMemo(
    () => (allBooks ?? []).filter((b) => b.section === activeTab),
    [allBooks, activeTab],
  );

  const chapterNumbers = useMemo(
    () => (selectedBook ? Array.from({ length: selectedBook.chapters }, (_, i) => i + 1) : []),
    [selectedBook],
  );

  // Open the reader for a given book + chapter, optionally highlighting verses.
  const openReader = useCallback(
    async (book: BibleBook, chapter: number, highlightVerses?: string) => {
      setSelectedBook(book);
      setReaderChapter(chapter);
      setIntroOpen(false);
      setHighlight(parseVerseRange(highlightVerses));
      setReaderLoading(true);
      setReaderError(false);
      setReaderVerses([]);
      const ticket = ++readerTicket.current;
      try {
        const result = await fetchChapterContent(book.id, chapter);
        if (ticket !== readerTicket.current) return;
        setReaderVerses(result ? parseVerses(result.content, result.formattingRules) : []);
      } catch {
        // A failed request is not an empty chapter — say so and offer a retry.
        if (ticket !== readerTicket.current) return;
        setReaderError(true);
      } finally {
        if (ticket === readerTicket.current) setReaderLoading(false);
      }
    },
    [],
  );

  const closeReader = useCallback(() => {
    readerTicket.current++; // drop any chapter still in flight
    setReaderError(false);
    setReaderChapter(null);
    setReaderVerses([]);
    setHighlight(new Set());
  }, []);

  // Consume an incoming scripture deep-link (book + chapter + verses params).
  // Guard against re-running for the same link on re-render.
  const consumedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!params.book || !params.chapter || !allBooks?.length) return;
    const key = `${params.book}|${params.chapter}|${params.verses ?? ''}`;
    if (consumedRef.current === key) return;
    const match = matchBook(allBooks, params.book);
    if (!match) return;
    consumedRef.current = key;
    setActiveTab(match.section as Section);
    openReader(match, parseInt(params.chapter, 10) || 1, params.verses);
  }, [params.book, params.chapter, params.verses, allBooks, openReader]);

  // Opened for one chapter: wait for it, without flashing the list of books.
  if (standalone && readerChapter === null && (loading || booksError || matchBook(allBooks ?? [], params.book ?? ''))) {
    return (
      <View style={[screenBase.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} hitSlop={12} style={styles.readerBack}>
            <ChevronLeft size={22} strokeWidth={1.6} color={colors.inkSoft} />
            <Text style={styles.readerBackText}>Back</Text>
          </TouchableOpacity>
        </View>
        {booksError && !loading ? (
          <LoadError onRetry={refetchBooks} />
        ) : (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={colors.oxblood} size="small" />
          </View>
        )}
      </View>
    );
  }

  // ── Reader view ──
  if (readerChapter !== null && selectedBook) {
    return (
      <View style={[screenBase.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={standalone ? () => router.back() : closeReader} hitSlop={12} style={styles.readerBack}>
            <ChevronLeft size={22} strokeWidth={1.6} color={colors.inkSoft} />
            <Text style={styles.readerBackText}>{standalone ? 'Back' : 'Chapters'}</Text>
          </TouchableOpacity>
          <Rubric>{`${selectedBook.amharicName} ${readerChapter}`}</Rubric>
          <View style={{ width: 60 }} />
        </View>
        {readerLoading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={colors.oxblood} size="small" />
          </View>
        ) : readerError ? (
          <LoadError onRetry={() => openReader(selectedBook, readerChapter)} />
        ) : readerVerses.length === 0 ? (
          <View style={styles.loadingWrap}>
            <Text style={styles.emptyText}>This chapter isn't available yet.</Text>
          </View>
        ) : (
          <ScrollView contentContainerStyle={scrollContent} showsVerticalScrollIndicator={false}>
            <View style={styles.readerTitleBlock}>
              <Text style={styles.readerBookAm}>{selectedBook.amharicName}</Text>
              <Text style={styles.readerChapterNum}>{`Chapter ${readerChapter} · ${selectedBook.name}`}</Text>
            </View>
            {/* Book introduction (መግቢያ) from the printed Emmaus edition — chapter 1 only */}
            {readerChapter === 1 && selectedBook.introduction && (
              <View style={styles.introCard}>
                <TouchableOpacity style={styles.introToggle} onPress={() => setIntroOpen(v => !v)} hitSlop={8}>
                  <Text style={styles.introLabel}>የመጽሐፉ መግቢያ</Text>
                  <ChevronDown
                    size={16}
                    strokeWidth={1.6}
                    color={colors.inkSoft}
                    style={{ transform: [{ rotate: introOpen ? '180deg' : '0deg' }] }}
                  />
                </TouchableOpacity>
                {introOpen && (
                  <View style={styles.introBody}>
                    {selectedBook.introduction.display_title ? (
                      <Text style={styles.introDisplayTitle}>{selectedBook.introduction.display_title}</Text>
                    ) : null}
                    <Text style={styles.introProse}>{selectedBook.introduction.introduction}</Text>
                    {(selectedBook.introduction.outline?.length ?? 0) > 0 && (
                      <>
                        <Text style={styles.introOutlineHead}>
                          {selectedBook.introduction.outline_heading || 'አጠቃላይ የመጽሐፉ ይዘት'}
                        </Text>
                        {selectedBook.introduction.outline.map((item, i) => {
                          const m = item.match(/\((\d{1,3})\s*[፥:]/);
                          const ch = m ? parseInt(m[1], 10) : null;
                          const linked = ch !== null && ch >= 1 && ch <= selectedBook.chapters;
                          return (
                            <TouchableOpacity
                              key={i}
                              disabled={!linked}
                              onPress={() => { if (linked) openReader(selectedBook, ch!); }}
                            >
                              <Text style={[styles.introOutlineItem, linked && styles.introOutlineLink]}>{`• ${item}`}</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </>
                    )}
                    <Text style={styles.introSource}>ከኤማሁስ ኅትመት የተወሰደ</Text>
                  </View>
                )}
              </View>
            )}
            <View style={styles.readerBody}>
              {readerVerses.map((v, idx) => {
                if (v.type === 'header') {
                  return <Text key={idx} style={styles.verseSectionTitle}>{v.text}</Text>;
                }
                if (v.type === 'subtitle') {
                  return <Text key={idx} style={styles.verseSubtitle}>{v.text}</Text>;
                }
                const isHit = [...highlight].some((n) => coversVerse(v, n));
                const isSaved = savedIds.has(verseBookmarkId(selectedBook.name, readerChapter, v.number));
                return (
                  <Pressable
                    key={idx}
                    onLongPress={() => toggleVerse(v.number, v.text ?? '')}
                    delayLongPress={350}
                    accessibilityHint={isSaved ? 'Press and hold to remove from Library' : 'Press and hold to save to Library'}
                    style={({ pressed }) => [
                      styles.verseRow,
                      v.isNewParagraph && styles.verseParaBreak,
                      isHit && styles.verseRowHit,
                      pressed && styles.verseRowPressed,
                    ]}
                  >
                    <Text style={[styles.verseNum, isHit && styles.verseNumHit]}>{verseLabel(v)}</Text>
                    <Text style={[styles.verseText, isHit && styles.verseTextHit]}>{v.text}</Text>
                    {isSaved && (
                      <BookmarkIcon size={12} strokeWidth={1.6} color={colors.oxblood} fill={colors.oxblood} style={styles.verseSavedMark} />
                    )}
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        )}
        {toast && (
          <View style={styles.toast} pointerEvents="none" accessibilityLiveRegion="polite">
            <Text style={styles.toastText}>{toast}</Text>
          </View>
        )}
      </View>
    );
  }

  return (
    <View style={[screenBase.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <ChevronLeft size={22} strokeWidth={1.6} color={colors.inkSoft} />
        <Rubric>{'Emmaus · መጽሐፍ ቅዱስ'}</Rubric>
        <Search size={20} strokeWidth={1.6} color={colors.inkSoft} />
      </View>

      <ScrollView
        contentContainerStyle={scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Selected book breadcrumb */}
        {selectedBook && (
          <View style={styles.breadcrumb}>
            <View style={[styles.breadcrumbItem, screenBase.flex1]}>
              <Text style={styles.breadcrumbLabel}>Book</Text>
              <Text style={styles.breadcrumbValueAm}>{selectedBook.amharicName}</Text>
            </View>
            <View style={[styles.breadcrumbItem, styles.breadcrumbChapter]}>
              <Text style={styles.breadcrumbLabel}>Chapters</Text>
              <Text style={styles.breadcrumbValueNum}>{selectedBook.chapters}</Text>
            </View>
          </View>
        )}

        {/* Section tabs */}
        <View style={styles.tabRow}>
          {TABS.map((t) => (
            <TouchableOpacity
              key={t.key}
              style={[styles.tab, activeTab === t.key && styles.tabActive]}
              onPress={() => { setActiveTab(t.key); setSelectedBook(null); }}
              activeOpacity={0.7}
            >
              <Text style={[styles.tabText, activeTab === t.key && styles.tabTextActive]}>
                {t.am} <Text style={styles.tabAm}>{'· ' + t.l}</Text>
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Book count */}
        <View style={styles.countRow}>
          <Text style={styles.countText}>
            {loading ? 'Loading...' : `${filteredBooks.length} books`}
          </Text>
        </View>

        {/* Book list */}
        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={colors.oxblood} size="small" />
          </View>
        ) : booksError ? (
          <LoadError onRetry={refetchBooks} />
        ) : (
          <View style={styles.bookList}>
            {filteredBooks.map((book) => {
              const active = selectedBook?.id === book.id;
              return (
                <TouchableOpacity
                  key={book.id}
                  style={[styles.bookRow, active && styles.bookRowActive]}
                  onPress={() => setSelectedBook(active ? null : book)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.bookAm, active && styles.bookAmActive]}>
                    {book.amharicName}
                  </Text>
                  <Text style={[styles.bookEn, active && styles.bookEnActive]}>
                    {book.name}
                  </Text>
                  <Text style={[styles.bookChapters, active && styles.bookChaptersActive]}>
                    {book.chapters} ch.
                  </Text>
                  {active && <Text style={styles.bookSelected}>SELECTED</Text>}
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Chapter grid (shown when a book is selected) */}
        {selectedBook && (
          <View style={styles.chapterSection}>
            <View style={styles.chapterSectionHeader}>
              <Text style={styles.chapterSectionLabel}>
                Chapters · {selectedBook.name}
              </Text>
              <Text style={styles.chapterSectionCount}>
                {selectedBook.chapters} total
              </Text>
            </View>
            <View style={styles.chapterGrid}>
              {chapterNumbers.map((n) => (
                <TouchableOpacity
                  key={n}
                  style={styles.chapterCell}
                  activeOpacity={0.7}
                  onPress={() => selectedBook && openReader(selectedBook, n)}
                >
                  <Text style={styles.chapterCellText}>{n}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
  },
  breadcrumb: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 22,
    paddingVertical: 16,
  },
  breadcrumbItem: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: colors.rule,
  },
  breadcrumbChapter: { width: 90 },
  breadcrumbLabel: {
    fontFamily: fonts.mono,
    fontSize: 8,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: colors.inkSoft,
  },
  breadcrumbValueAm: {
    fontFamily: fonts.ethiopic,
    fontSize: 16,
    color: colors.ink,
  },
  breadcrumbValueNum: {
    fontFamily: fonts.garamond,
    fontSize: 20,
    color: colors.ink,
  },
  tabRow: {
    flexDirection: 'row',
    paddingHorizontal: 22,
    marginBottom: 6,
  },
  tab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: colors.rule,
  },
  tabActive: {
    borderBottomColor: colors.oxblood,
  },
  tabText: {
    fontFamily: fonts.ethiopic,
    fontSize: 12,
    color: colors.inkSoft,
  },
  tabTextActive: {
    color: colors.ink,
  },
  tabAm: {
    fontFamily: fonts.ui,
    fontSize: 11,
  },
  countRow: {
    paddingHorizontal: 22,
    paddingVertical: 8,
  },
  countText: {
    fontFamily: fonts.mono,
    fontSize: 9,
    color: colors.inkSoft,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  loadingWrap: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  bookList: {
    paddingHorizontal: 22,
  },
  bookRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 12,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
  },
  bookRowActive: {
    backgroundColor: colors.ink,
  },
  bookAm: {
    fontFamily: fonts.ethiopic,
    fontSize: 16,
    color: colors.ink,
    minWidth: 90,
    flex: 1,
  },
  bookAmActive: {
    color: colors.parchment,
  },
  bookEn: {
    fontFamily: fonts.garamondItalic,
    fontSize: 13,
    fontStyle: 'italic',
    color: colors.inkSoft,
    flex: 1,
  },
  bookEnActive: {
    color: colors.parchmentMuted,
  },
  bookChapters: {
    fontFamily: fonts.mono,
    fontSize: 9,
    color: colors.inkSoft,
  },
  bookChaptersActive: {
    color: colors.parchmentMuted,
  },
  bookSelected: {
    fontFamily: fonts.mono,
    fontSize: 9,
    color: colors.ochre,
  },
  chapterSection: {
    paddingHorizontal: 22,
    paddingTop: 10,
  },
  chapterSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  chapterSectionLabel: {
    fontFamily: fonts.mono,
    fontSize: 9,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: colors.inkSoft,
  },
  chapterSectionCount: {
    fontFamily: fonts.mono,
    fontSize: 9,
    color: colors.inkSoft,
  },
  chapterGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 3,
  },
  chapterCell: {
    width: '9.4%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.rule,
    backgroundColor: colors.parchment,
  },
  chapterCellText: {
    fontFamily: fonts.mono,
    fontSize: 9,
    color: colors.inkSoft,
  },

  // ── Reader ──
  readerBack: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    width: 60,
  },
  readerBackText: {
    fontFamily: fonts.ui,
    fontSize: 13,
    color: colors.inkSoft,
  },
  emptyText: {
    fontFamily: fonts.garamondItalic,
    fontSize: 15,
    fontStyle: 'italic',
    color: colors.inkSoft,
    textAlign: 'center',
    paddingHorizontal: 32,
  },
  readerTitleBlock: {
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 12,
  },
  readerBookAm: {
    fontFamily: fonts.ethiopicMedium,
    fontSize: 26,
    color: colors.ink,
  },
  readerChapterNum: {
    fontFamily: fonts.mono,
    fontSize: 10,
    color: colors.inkSoft,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: 4,
  },
  readerBody: {
    paddingHorizontal: 24,
    paddingTop: 4,
  },
  introCard: {
    marginHorizontal: 24,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.rule,
    borderRadius: 12,
    backgroundColor: colors.cream,
  },
  introToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  introLabel: {
    fontFamily: fonts.ethiopicMedium,
    fontSize: 14,
    color: colors.ink,
  },
  introBody: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: colors.rule,
  },
  introDisplayTitle: {
    fontFamily: fonts.ethiopicMedium,
    fontSize: 15,
    color: colors.oxblood,
    marginTop: 12,
    marginBottom: 6,
  },
  introProse: {
    fontFamily: fonts.ethiopic,
    fontSize: 14,
    lineHeight: 26,
    color: colors.ink,
    marginTop: 8,
    marginBottom: 10,
    textAlign: 'justify',
  },
  introOutlineHead: {
    fontFamily: fonts.ethiopicMedium,
    fontSize: 13,
    color: colors.ink,
    marginBottom: 6,
  },
  introOutlineItem: {
    fontFamily: fonts.ethiopic,
    fontSize: 13,
    lineHeight: 22,
    color: colors.inkMid,
    marginBottom: 3,
  },
  introOutlineLink: {
    color: colors.oxblood,
  },
  introSource: {
    fontFamily: fonts.mono,
    fontSize: 9,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.inkSoft,
    marginTop: 12,
  },
  verseSectionTitle: {
    fontFamily: fonts.garamondSemiBold,
    fontSize: 18,
    color: colors.oxblood,
    marginTop: 18,
    marginBottom: 8,
  },
  verseSubtitle: {
    fontFamily: fonts.garamondItalic,
    fontSize: 14,
    fontStyle: 'italic',
    color: colors.inkMid,
    marginTop: 10,
    marginBottom: 4,
  },
  verseRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 4,
  },
  verseParaBreak: {
    marginTop: 12,
  },
  verseRowPressed: {
    backgroundColor: 'rgba(122,37,34,0.06)',
  },
  verseSavedMark: {
    marginLeft: 6,
    marginTop: 6,
  },
  toast: {
    position: 'absolute',
    left: 24,
    right: 24,
    bottom: layout.scrollBottomPadding - 24,
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: colors.ink,
    alignItems: 'center',
  },
  toastText: {
    fontFamily: fonts.mono,
    fontSize: 11,
    letterSpacing: 0.6,
    color: colors.parchment,
  },
  verseRowHit: {
    backgroundColor: colors.cream,
    borderLeftWidth: 3,
    borderLeftColor: colors.ochre,
    paddingLeft: 8,
    paddingVertical: 4,
    marginLeft: -11,
    borderRadius: 2,
  },
  verseNum: {
    fontFamily: fonts.mono,
    fontSize: 10,
    color: colors.ochre,
    lineHeight: 28,
    minWidth: 18,
    textAlign: 'right',
  },
  verseNumHit: {
    color: colors.oxblood,
  },
  verseText: {
    flex: 1,
    fontFamily: fonts.ethiopic,
    fontSize: 16,
    lineHeight: 28,
    color: colors.ink,
  },
  verseTextHit: {
    color: colors.ink,
  },
});
