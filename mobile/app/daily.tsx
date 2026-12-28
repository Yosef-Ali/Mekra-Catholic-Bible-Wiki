import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, Share, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BookOpen, ChevronLeft, ChevronRight, Home, Share2 } from 'lucide-react-native';
import {
  BibleBook, DailyReading, DailyReadingsData, fetchBooks, fetchChapterContent, fetchDailyReadings, localDateKey,
} from '../src/services/api';
import { DailyReflection, getDailyReflection } from '../src/services/reflection';
import { coversVerse, parseDailyHash, parsePassage, passageVerses, PassageVerse, shiftDateKey, verseLabel } from '../src/services/passage';
import { DayPsalm, dayPsalm, daySong, psalmText, singable } from '../src/services/daySong';
import { useApi } from '../src/hooks/useApi';
import { CrossMark, LoadError, OrnamentDivider, screenBase } from '../src/components/Primitives';
import { colors, fonts } from '../src/theme/colors';

type Rite = 'roman' | 'geez';

interface Passage {
  bookAm: string | null;
  verses: PassageVerse[];
  complete: boolean;
  /** The Bible could not be reached (as opposed to: the verses are not there). */
  failed: boolean;
}

const LITURGICAL_COLORS: Record<string, string> = {
  white: '#B68530', green: '#4B6B3C', purple: '#5B3A6B', red: '#9A3532',
};
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Written out by hand: not every phone's JavaScript has the date formats built in. */
function longDate(key: string): string {
  const d = new Date(`${key}T00:00:00Z`);
  return `${WEEKDAYS[d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

/** The printed text of one reading, from the Bible database. */
async function loadPassage(reading: DailyReading, books: Promise<BibleBook[]>): Promise<Passage> {
  const none: Passage = { bookAm: null, verses: [], complete: false, failed: false };
  const parts = parsePassage(reading.citation);
  if (!reading.book || parts.length === 0) return none;
  const book = (await books).find((b) => b.name === reading.book);
  if (!book) return none;
  const chapters = new Map<number, unknown>();
  let failed = false;
  await Promise.all([...new Set(parts.map((p) => p.chapter))].map(async (c) => {
    try {
      chapters.set(c, (await fetchChapterContent(book.id, c))?.content);
    } catch {
      failed = true;
    }
  }));
  return { bookAm: book.amharicName, failed, ...passageVerses(parts, chapters) };
}

const amharicCitation = (reading: DailyReading, bookAm: string | null) => {
  const numbers = /\d+\s*[:.].*$|\d+\s*$/.exec(reading.citation)?.[0];
  return bookAm && numbers ? `${bookAm} ${numbers}` : reading.citation;
};

/** The psalm of the day: its verses for the Mass, then the whole of it, to share or copy. */
function PsalmOfTheDay({ psalm, date }: { psalm: DayPsalm; date: string }) {
  const [passage, setPassage] = useState<Passage | null>(null);
  const [open, setOpen] = useState(false);
  const { chapter } = psalm;

  useEffect(() => {
    let active = true;
    setPassage(null);
    setOpen(false);
    loadPassage({ type: 'psalm', label: '', labelAm: '', book: 'Psalms', chapter, citation: `Psalm ${chapter}` }, fetchBooks())
      .then((p) => { if (active) setPassage(p); })
      .catch(() => { /* the day's readings below say when the Bible cannot be reached */ });
    return () => { active = false; };
  }, [chapter, date]);

  if (!passage?.verses.length) return null;
  const { verses, whole } = singable(passage.verses, psalm);
  const isToday = (v: PassageVerse) => (v.last ?? v.number) >= psalm.from && v.number <= psalm.to;
  const shown = open ? verses : verses.filter(isToday);
  const range = whole ? '' : `:${verses[0].number}-${verses[verses.length - 1].last ?? verses[verses.length - 1].number}`;
  const title = `${passage.bookAm} ${chapter}${range}`;
  // The phone's own share sheet also offers "Copy".
  const share = () => { Share.share({ title, message: psalmText(title, verses) }).catch(() => { /* closed by the reader */ }); };

  return (
    <View style={s.psalm}>
      <Text style={s.psalmTitle} accessibilityRole="header">{title}</Text>
      {shown.map((v) => (
        <Text key={v.number} style={[s.psalmVerse, (!open || isToday(v)) && { color: colors.oxblood }]} selectable>
          <Text style={s.verseNum}>{verseLabel(v)}{'\u00A0'}</Text>{v.text}
        </Text>
      ))}
      <View style={s.psalmLinks}>
        {verses.length > verses.filter(isToday).length && (
          <TouchableOpacity onPress={() => setOpen(!open)} style={s.link} accessibilityRole="button" accessibilityState={{ expanded: open }}>
            <BookOpen size={16} strokeWidth={1.6} color={colors.oxblood} />
            <Text style={s.psalmLink}>{open ? 'አሳጥር' : whole ? 'መዝሙሩን በሙሉ አንብብ' : 'ተጨማሪ አንብብ'}</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity onPress={share} style={s.link} accessibilityRole="button">
          <Share2 size={16} strokeWidth={1.6} color={colors.oxblood} />
          <Text style={s.psalmLink}>አጋራ ወይም ቅዳ</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

/**
 * One day's Mass readings in full, then a reflection and a prayer: the phone
 * app's version of web/components/DailyReadings.tsx.
 *
 * All Scripture here is read from the Bible database. The reflection and prayer
 * are AI-written and say so; the model may only point at a verse by number.
 */
export default function DailyScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ date?: string }>();
  const today = localDateKey();
  const [date, setDate] = useState(() => parseDailyHash(`#daily/${params.date ?? ''}`)?.date ?? today);
  const [rite, setRite] = useState<Rite>('roman');
  const [passages, setPassages] = useState<Record<string, Passage>>({});
  const [passageAttempt, setPassageAttempt] = useState(0);
  const [reflection, setReflection] = useState<DailyReflection | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  const { data, loading, error, refetch } = useApi<DailyReadingsData | null>(() => fetchDailyReadings(date), [date]);
  // While another day loads, useApi still holds the last one: never show it under the new date.
  const daily = data?.date === date ? data : null;
  const day = daily?.[rite] ?? null;
  const readings = useMemo<DailyReading[]>(() => day?.readings ?? [], [day]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [date]);

  useEffect(() => {
    setPassages({});
    if (readings.length === 0) return;
    let active = true;
    const books = fetchBooks();
    readings.forEach((r) => {
      loadPassage(r, books)
        .catch((): Passage => ({ bookAm: null, verses: [], complete: false, failed: true }))
        .then((p) => { if (active) setPassages((prev) => ({ ...prev, [r.citation]: p })); });
    });
    return () => { active = false; };
  }, [readings, passageAttempt]);

  // For today's Roman readings only: paging through other days must not ask
  // the model for a new text each time.
  useEffect(() => {
    setReflection(null);
    const roman = daily?.roman;
    if (!daily || daily.date !== today || !roman?.readings?.length) return;
    let active = true;
    getDailyReflection(daily.date, roman.readings.map((r) => r.citation), roman.celebration ?? roman.liturgical?.dayName)
      .then((r) => { if (active) setReflection(r); });
    return () => { active = false; };
  }, [daily, today]);

  // The verse at the top: the one the reflection points at, if it really is in
  // the Gospel shown below; otherwise the Gospel's opening verse.
  const gospel = readings.find((r) => r.type === 'gospel');
  const gospelText = gospel ? passages[gospel.citation] : undefined;
  const theme = useMemo(() => {
    if (!gospelText?.verses.length) return null;
    const chosen = rite === 'roman'
      ? gospelText.verses.find((v) => reflection?.keyVerse?.startsWith(`${v.chapter}:`) && coversVerse(v, Number(reflection.keyVerse.split(':')[1])))
      : undefined;
    const verse = chosen ?? gospelText.verses[0];
    return { text: verse.text, reference: `${gospelText.bookAm} ${verse.chapter}:${verseLabel(verse)}` };
  }, [gospelText, reflection, rite]);

  const lit = day?.liturgical;
  const titleAm: string | null = rite === 'roman'
    ? lit?.celebration?.nameAm ?? lit?.seasonAm ?? null
    : day?.celebration ?? lit?.feasts?.[0] ?? lit?.fasting ?? null;
  // The Ge'ez rite: what the day of the month is dedicated to, the Sunday hymn, the anaphora.
  const hymn = readings.find((r) => r.hymn)?.hymn;
  const anaphora = readings.find((r) => r.anaphora)?.anaphora;
  const geezLine = rite === 'geez'
    ? [lit?.monthly && !titleAm?.includes(lit.monthly) && `መታሰቢያ፦ ${lit.monthly}`, lit?.fasting, hymn && `መዝሙር፦ ${hymn}`, anaphora && `ቅዳሴ፦ ${anaphora}`].filter(Boolean)
    : [];
  const song = daily ? daySong(titleAm, gospel) : null;
  const psalm = daily ? dayPsalm(titleAm, readings) : null;
  const noMass = rite === 'geez' && day?.source === 'ordo' && readings.length === 0;
  const titleEn: string | null = rite === 'roman' ? lit?.dayName ?? null : null;
  const color = (rite === 'roman' && LITURGICAL_COLORS[lit?.color]) || LITURGICAL_COLORS.red;

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const openChapter = (r: DailyReading) => router.push({
    pathname: '/chapter',
    params: { book: r.book!, chapter: String(r.chapter), ...(r.verses ? { verses: r.verses } : {}) },
  });

  return (
    <View style={[screenBase.container, { paddingTop: insets.top }]}>
      {/* Which day */}
      <View style={s.bar}>
        <TouchableOpacity onPress={goBack} style={s.iconBtn} accessibilityRole="button" accessibilityLabel="Back">
          <Home size={20} strokeWidth={1.6} color={colors.inkMid} />
        </TouchableOpacity>
        <View style={screenBase.flex1} />
        <TouchableOpacity onPress={() => setDate(shiftDateKey(date, -1))} style={s.iconBtn} accessibilityRole="button" accessibilityLabel="Previous day">
          <ChevronLeft size={22} strokeWidth={1.6} color={colors.inkMid} />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setDate(today)} disabled={date === today} style={s.todayBtn} accessibilityRole="button" accessibilityLabel="Today">
          <Text style={[s.todayText, date !== today && { color: colors.oxblood }]}>
            ዛሬ <Text style={s.en}>Today</Text>
          </Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setDate(shiftDateKey(date, 1))} style={s.iconBtn} accessibilityRole="button" accessibilityLabel="Next day">
          <ChevronRight size={22} strokeWidth={1.6} color={colors.inkMid} />
        </TouchableOpacity>
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{ paddingBottom: insets.bottom + 48 }}
        showsVerticalScrollIndicator={false}
      >
        {/* The feast */}
        <View style={s.feast}>
          <View style={s.cross}><CrossMark size={26} color={color} /></View>
          <Text style={s.date}>{longDate(date)}</Text>
          {daily?.geez.liturgical?.ethDateAm ? <Text style={s.dateAm}>{daily.geez.liturgical.ethDateAm}</Text> : null}
          {titleAm ? <Text style={s.titleAm} accessibilityRole="header">{titleAm}</Text> : null}
          {titleEn ? <Text style={s.titleEn}>{titleEn}</Text> : null}
          {geezLine.map((line) => <Text key={line} style={s.dateAm}>{line}</Text>)}
          {theme && (
            <View style={s.theme}>
              <Text style={s.themeText}>{theme.text}</Text>
              <Text style={s.themeRef}>{theme.reference}</Text>
            </View>
          )}
        </View>

        {daily && (
          <View style={s.rites}>
            {(['roman', 'geez'] as const).map((r) => (
              <TouchableOpacity
                key={r}
                onPress={() => setRite(r)}
                style={[s.rite, rite === r && s.riteOn]}
                accessibilityRole="button"
                accessibilityState={{ selected: rite === r }}
              >
                <Text style={[s.riteText, rite === r && { color: colors.parchment }]}>
                  {r === 'roman' ? 'ላቲን' : 'ግዕዝ'} <Text style={s.en}>{r === 'roman' ? 'Roman' : 'Geʽez'}</Text>
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {!daily && error && !loading ? (
          <LoadError onRetry={refetch} />
        ) : !daily && loading ? (
          <View style={s.wait}><ActivityIndicator color={colors.oxblood} /></View>
        ) : readings.length === 0 ? (
          <View style={s.wait}>
            <Text style={s.emptyAm}>{noMass ? 'በዚህ ቀን ቅዳሴ አይቀደስም።' : 'ንባባት ገና አልገቡም።'}</Text>
            <Text style={[s.note, { textAlign: 'center' }]}>
              {noMass ? 'There is no Mass on this day.' : 'There are no readings for this day yet.'}
            </Text>
          </View>
        ) : null}

        {/* A hymn that answers the day's Gospel or feast, and the psalm of the day */}
        {(song || psalm) && (
          <View style={s.song}>
            <Text style={s.dateAm} accessibilityRole="header">የዛሬ መዝሙር <Text style={s.en}>Song of the day</Text></Text>
            {song ? <Text style={s.songName}>{song.song}</Text> : null}
            {song ? <Text style={s.dateAm}>{song.why}</Text> : null}
            {psalm ? <PsalmOfTheDay psalm={psalm} date={date} /> : null}
          </View>
        )}

        {/* The readings, in full */}
        {readings.map((r) => {
          const p = passages[r.citation];
          return (
            <View key={`${rite}-${r.type}-${r.citation}`} style={[s.reading, r.type === 'gospel' && s.gospel]}>
              <Text style={s.heading} accessibilityRole="header">
                {r.labelAm} <Text style={s.headingEn}>{r.label}</Text>
              </Text>
              <Text style={s.citation}>{amharicCitation(r, p?.bookAm ?? null)}</Text>
              {r.geez ? <Text style={[s.dateAm, { textAlign: 'left', marginTop: 8 }]}>{r.geez}…</Text> : null}

              {!p && <ActivityIndicator color={colors.oxblood} size="small" style={s.passageWait} />}
              {p && p.verses.length > 0 && (
                <Text style={s.scripture} selectable>
                  {p.verses.map((v) => (
                    <React.Fragment key={`${v.chapter}:${v.number}`}>
                      {v.gap ? <Text style={s.gap}>… </Text> : null}
                      <Text style={s.verseNum}>{verseLabel(v)}{'\u00A0'}</Text>
                      {v.text}{' '}
                    </React.Fragment>
                  ))}
                </Text>
              )}
              {p && (p.failed || !p.complete) && (
                <Text style={s.note}>
                  {p.failed
                    ? "Couldn't load this reading. Check your connection."
                    : p.verses.length > 0
                      ? 'Some verses of this reading are missing here. Open the chapter to read it all.'
                      : 'This reading could not be shown here.'}
                </Text>
              )}
              {p?.failed ? (
                <TouchableOpacity onPress={() => setPassageAttempt((n) => n + 1)} style={s.link} accessibilityRole="button">
                  <Text style={s.linkText}>Try again · እንደገና ሞክር</Text>
                </TouchableOpacity>
              ) : r.book && r.chapter ? (
                <TouchableOpacity onPress={() => openChapter(r)} style={s.link} accessibilityRole="button">
                  <BookOpen size={16} strokeWidth={1.6} color={colors.oxblood} />
                  <Text style={s.linkText}>Open the chapter</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          );
        })}

        {readings.length > 0 && day?.verified === false && (
          <Text style={s.unverified}>
            <Text style={s.unverifiedAm}>ያልተረጋገጠ።</Text> The choice of readings for this day has not been checked by a person yet.
          </Text>
        )}

        {rite === 'geez' && day?.source === 'ordo' && (
          <Text style={s.unverified}>
            <Text style={s.unverifiedAm}>ምንጭ፦ የኢትዮጵያ ካቶሊክ ቤተ ክርስቲያን የሥርዓተ አምልኮ የቀን መቁጠሪያ።</Text> Ordo of the Ethiopian Catholic Church.
          </Text>
        )}

        {/* AI-written, and labelled so */}
        {rite === 'roman' && reflection && (
          <>
            <OrnamentDivider w={160} py={32} />
            <View style={s.padded}>
              <Text style={s.heading} accessibilityRole="header">
                አስተንትኖ <Text style={s.headingEn}>Reflection</Text>
              </Text>
              <Text style={s.aiNote}>Written by AI. It is not a homily and not Scripture.</Text>
              <Text style={s.reflectionTitle}>{reflection.title}</Text>
              <Text style={s.reflection}>{reflection.content}</Text>
              {reflection.prayer ? (
                <View style={s.prayer}>
                  <Text style={s.heading} accessibilityRole="header">
                    ጸሎት <Text style={s.headingEn}>Prayer</Text>
                  </Text>
                  <Text style={s.reflection}>{reflection.prayer}</Text>
                </View>
              ) : null}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: colors.rule },
  iconBtn: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  todayBtn: { minHeight: 46, paddingHorizontal: 8, justifyContent: 'center' },
  todayText: { fontFamily: fonts.ethiopic, fontSize: 15, color: colors.inkMid },
  en: { fontFamily: fonts.garamond },

  // Full-width lines: Android drops the last word of text whose box shrinks to fit.
  feast: { paddingHorizontal: 24, paddingTop: 26, paddingBottom: 24 },
  cross: { alignItems: 'center' },
  date: { fontFamily: fonts.garamond, fontSize: 17, color: colors.inkMid, textAlign: 'center', marginTop: 14 },
  dateAm: { fontFamily: fonts.ethiopic, fontSize: 14, lineHeight: 22, color: colors.inkMid, textAlign: 'center', marginTop: 2 },
  titleAm: { fontFamily: fonts.ethiopicMedium, fontSize: 30, lineHeight: 42, color: colors.ink, textAlign: 'center', marginTop: 16 },
  titleEn: { fontFamily: fonts.garamondItalic, fontSize: 20, lineHeight: 26, color: colors.inkMid, textAlign: 'center', marginTop: 2 },
  theme: { marginTop: 22 },
  song: { marginHorizontal: 24, paddingTop: 20, paddingBottom: 28, borderTopWidth: 1, borderTopColor: colors.rule },
  psalm: { marginTop: 22 },
  psalmTitle: { fontFamily: fonts.ethiopicMedium, fontSize: 18, lineHeight: 28, color: colors.ink, textAlign: 'center' },
  psalmVerse: { fontFamily: fonts.ethiopic, fontSize: 17, lineHeight: 32, color: colors.ink, textAlign: 'center', marginTop: 8 },
  psalmLinks: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 24, marginTop: 6 },
  psalmLink: { fontFamily: fonts.ethiopic, fontSize: 15, color: colors.oxblood },
  songName: { fontFamily: fonts.ethiopicMedium, fontSize: 22, lineHeight: 34, color: colors.oxblood, textAlign: 'center', marginTop: 4 },
  themeText: { fontFamily: fonts.ethiopic, fontSize: 18, lineHeight: 32, color: colors.oxblood, textAlign: 'center' },
  themeRef: { fontFamily: fonts.ethiopic, fontSize: 14, color: colors.inkMid, textAlign: 'center', marginTop: 8 },

  rites: { flexDirection: 'row', justifyContent: 'center', gap: 8, paddingBottom: 24 },
  rite: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderWidth: 1, borderColor: colors.rule },
  riteOn: { backgroundColor: colors.oxblood, borderColor: colors.oxblood },
  riteText: { fontFamily: fonts.ethiopic, fontSize: 14, color: colors.inkMid },

  wait: { paddingVertical: 48, paddingHorizontal: 24 },
  emptyAm: { fontFamily: fonts.ethiopicMedium, fontSize: 17, color: colors.ink, textAlign: 'center' },
  note: { fontFamily: fonts.garamond, fontSize: 16, lineHeight: 22, color: colors.inkMid, marginTop: 12 },

  reading: { marginHorizontal: 24, paddingVertical: 24, borderTopWidth: 1, borderTopColor: colors.rule },
  gospel: { marginHorizontal: 0, paddingHorizontal: 24, backgroundColor: colors.cream, borderTopWidth: 3, borderTopColor: colors.oxblood },
  heading: { fontFamily: fonts.ethiopicMedium, fontSize: 22, lineHeight: 32, color: colors.ink },
  headingEn: { fontFamily: fonts.garamond, fontSize: 18, color: colors.inkMid },
  citation: { fontFamily: fonts.ethiopic, fontSize: 15, lineHeight: 24, color: colors.oxblood, marginTop: 2 },
  passageWait: { alignSelf: 'flex-start', marginTop: 18 },
  scripture: { fontFamily: fonts.ethiopic, fontSize: 17, lineHeight: 33, color: colors.ink, marginTop: 14 },
  verseNum: { fontFamily: fonts.garamondSemiBold, fontSize: 13, color: colors.oxblood },
  gap: { color: colors.inkMid },
  link: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, marginTop: 8, alignSelf: 'flex-start' },
  linkText: { fontFamily: fonts.garamond, fontSize: 16, color: colors.oxblood },
  unverified: { fontFamily: fonts.garamond, fontSize: 15, lineHeight: 22, color: colors.inkMid, textAlign: 'center', paddingHorizontal: 24, marginTop: 20 },
  unverifiedAm: { fontFamily: fonts.ethiopic, fontSize: 14 },

  padded: { paddingHorizontal: 24 },
  aiNote: { fontFamily: fonts.garamondItalic, fontSize: 15, lineHeight: 21, color: colors.inkMid },
  reflectionTitle: { fontFamily: fonts.ethiopicMedium, fontSize: 19, lineHeight: 30, color: colors.oxblood, marginTop: 18 },
  reflection: { fontFamily: fonts.ethiopic, fontSize: 16, lineHeight: 31, color: colors.ink, marginTop: 10 },
  prayer: { marginTop: 32, paddingTop: 26, borderTopWidth: 1, borderTopColor: colors.rule },
});
