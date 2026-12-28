import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, Check, ChevronLeft, ChevronRight, Copy, Share2 } from 'lucide-react';
import { booksApi, chaptersApi, DailyReading, DailyReadingsData, localDateKey, readingsApi } from '../services/apiClient';
import { DailyReflection, getDailyReflection } from '../services/geminiService';
import { DayPsalm, dayPsalm, daySong, psalmText, singable } from '../services/daySong';
import { coversVerse, verseLabel } from '../services/headings';
import { parseDailyHash, parsePassage, PassageVerse, passageVerses, shiftDateKey } from '../services/passage';
import { BibleBook } from '../types';
import { useFooter } from '../contexts/FooterContext';
import { useScrollHideFooter } from '../hooks/useScrollHideFooter';
import { CrossMark, Ornament } from './ui/ManuscriptPrimitives';

type Rite = 'roman' | 'geez';
type BibleRef = { book: string; chapter: number; verses?: string };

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

/** The printed text of one reading, from the Bible database. */
async function loadPassage(reading: DailyReading, books: Promise<BibleBook[]>): Promise<Passage> {
  const none: Passage = { bookAm: null, verses: [], complete: false, failed: false };
  const parts = parsePassage(reading.citation);
  if (!reading.book || parts.length === 0) return none;
  const book = (await books).find((b) => b.name === reading.book);
  if (!book) return none;
  const wanted = [...new Set(parts.map((p) => p.chapter))];
  const chapters = new Map<number, unknown>();
  let failed = false;
  await Promise.all(wanted.map(async (c) => {
    const res = await chaptersApi.getContent(book.id, c);
    if (res.failed) failed = true;
    chapters.set(c, res.content);
  }));
  return { bookAm: book.amharicName, failed, ...passageVerses(parts, chapters) };
}

const amharicCitation = (reading: DailyReading, bookAm: string | null) => {
  const numbers = /\d+\s*[:.].*$|\d+\s*$/.exec(reading.citation)?.[0];
  return bookAm && numbers ? `${bookAm} ${numbers}` : reading.citation;
};

/** The psalm of the day: its verses for the Mass, then the whole of it, to copy or share. */
const PsalmOfTheDay: React.FC<{ psalm: DayPsalm; date: string }> = ({ psalm, date }) => {
  const [passage, setPassage] = useState<Passage | null>(null);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const { chapter } = psalm;

  useEffect(() => {
    let cancelled = false;
    setPassage(null);
    setOpen(false);
    setCopied(false);
    loadPassage({ type: 'psalm', label: '', labelAm: '', book: 'Psalms', chapter, citation: `Psalm ${chapter}` }, booksApi.getAll())
      .then((p) => { if (!cancelled) setPassage(p); })
      .catch(() => { /* the day's readings below say when the Bible cannot be reached */ });
    return () => { cancelled = true; };
  }, [chapter, date]);

  if (!passage?.verses.length) return null;
  const { verses, whole } = singable(passage.verses, psalm);
  const isToday = (v: PassageVerse) => (v.last ?? v.number) >= psalm.from && v.number <= psalm.to;
  const shown = open ? verses : verses.filter(isToday);
  const range = whole ? '' : `:${verses[0].number}-${verses[verses.length - 1].last ?? verses[verses.length - 1].number}`;
  const title = `${passage.bookAm} ${chapter}${range}`;
  const url = `${window.location.origin}/#daily/${date}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(psalmText(title, verses, url));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch { /* the browser does not allow it */ }
  };
  const share = async () => {
    if (!navigator.share) { await copy(); return; }
    try { await navigator.share({ title, text: psalmText(title, verses, url) }); } catch { /* closed by the reader */ }
  };
  const button = 'px-3 py-2.5 inline-flex items-center gap-2 font-ethiopic text-[15px] text-oxblood hover:underline';

  return (
    <div className="mt-7">
      <h3 className="font-ethiopic font-medium text-[18px] text-ink m-0">{title}</h3>
      <div className="font-ethiopic text-[18px] leading-[1.95] mt-2 mx-auto max-w-[560px]">
        {shown.map((v) => (
          <p key={v.number} className={`m-0 mt-2 ${open && !isToday(v) ? 'text-ink' : 'text-oxblood'}`}>
            <sup className="text-[11px] mr-1">{verseLabel(v)}</sup>{v.text}
          </p>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap justify-center">
        {verses.length > verses.filter(isToday).length && (
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={button}>
            <BookOpen size={16} /> {open ? 'አሳጥር' : whole ? 'መዝሙሩን በሙሉ አንብብ' : 'ተጨማሪ አንብብ'}
          </button>
        )}
        <button type="button" onClick={copy} className={button}>
          {copied ? <Check size={16} /> : <Copy size={16} />} <span aria-live="polite">{copied ? 'ተቀድቷል' : 'ቅዳ'}</span>
        </button>
        <button type="button" onClick={share} className={button}><Share2 size={16} /> አጋራ</button>
      </div>
    </div>
  );
};

interface DailyReadingsProps {
  onBack: () => void;
  openBibleRef?: (ref: BibleRef) => void;
}

/**
 * One day's Mass readings on a page of their own: the feast, every reading in
 * full, then a reflection and a prayer. One component for phone and desktop.
 *
 * All Scripture on this page is read from the Bible database. The reflection
 * and prayer are AI-written and say so; the model may only point at a verse
 * by number, and the page then looks that verse up.
 */
export const DailyReadings: React.FC<DailyReadingsProps> = ({ onBack, openBibleRef }) => {
  const today = localDateKey();
  const [date, setDate] = useState(() => parseDailyHash(window.location.hash)?.date ?? today);
  const [rite, setRite] = useState<Rite>('roman');
  const [daily, setDaily] = useState<DailyReadingsData | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'offline'>('loading');
  const [passages, setPassages] = useState<Record<string, Passage>>({});
  const [reflection, setReflection] = useState<DailyReflection | null>(null);
  const [attempt, setAttempt] = useState(0);

  const { setHideFooter } = useFooter();
  const scrollRef = useRef<HTMLDivElement>(null);
  useScrollHideFooter(setHideFooter, scrollRef);

  // The address names the day, so a day can be sent to someone.
  useEffect(() => {
    const url = window.location.pathname + window.location.search;
    window.history.replaceState(null, '', `${url}#daily${date === today ? '' : `/${date}`}`);
  }, [date, today]);
  useEffect(() => () => {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    setDaily(null);
    setPassages({});
    setReflection(null);
    scrollRef.current?.scrollTo?.(0, 0);
    readingsApi.get(date)
      .then((d) => { if (!cancelled) { setDaily(d); setStatus('ready'); } })
      .catch(() => { if (!cancelled) setStatus('offline'); });
    return () => { cancelled = true; };
  }, [date, attempt]);

  const day = daily?.[rite] ?? null;
  const readings = useMemo<DailyReading[]>(() => day?.readings ?? [], [day]);

  useEffect(() => {
    if (readings.length === 0) return;
    let cancelled = false;
    const books = booksApi.getAll();
    readings.forEach((r) => {
      loadPassage(r, books)
        .catch((): Passage => ({ bookAm: null, verses: [], complete: false, failed: true }))
        .then((p) => { if (!cancelled) setPassages((prev) => ({ ...prev, [r.citation]: p })); });
    });
    return () => { cancelled = true; };
  }, [readings]);

  // Written once a day, for today's Roman readings only: paging through other
  // days must not ask the model for a new text each time.
  useEffect(() => {
    const roman = daily?.roman;
    if (!daily || daily.date !== today || !roman?.readings?.length) return;
    let cancelled = false;
    getDailyReflection(daily.date, roman.readings.map((r) => r.citation), roman.celebration ?? roman.liturgical?.dayName)
      .then((r) => { if (!cancelled) setReflection(r); });
    return () => { cancelled = true; };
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
  const song = status === 'ready' ? daySong(titleAm, gospel) : null;
  const psalm = status === 'ready' ? dayPsalm(titleAm, readings) : null;
  const noMass = rite === 'geez' && day?.source === 'ordo' && readings.length === 0;
  const titleEn: string | null = rite === 'roman' ? lit?.dayName ?? null : null;
  const color = (rite === 'roman' && LITURGICAL_COLORS[lit?.color]) || LITURGICAL_COLORS.red;
  const shownDate = new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  });

  return (
    <div ref={scrollRef} className="h-full overflow-y-auto" style={{ background: 'var(--parchment)' }}>
      <div className="mx-auto w-full max-w-[720px] px-6 pb-36">
        {/* Which day */}
        <div className="pt-12 lg:pt-8 flex items-center gap-1 -mx-2">
          <button type="button" onClick={onBack} aria-label="Back to home" className="p-3 text-ink-mid">
            <ArrowLeft size={20} />
          </button>
          <div className="flex-1" />
          <button type="button" onClick={() => setDate(shiftDateKey(date, -1))} aria-label="Previous day" className="p-3 text-ink-mid">
            <ChevronLeft size={20} />
          </button>
          <button
            type="button"
            onClick={() => setDate(today)}
            disabled={date === today}
            className="px-2 py-2 font-ethiopic text-[15px] text-oxblood disabled:text-ink-soft"
          >
            ዛሬ <span className="font-garamond">Today</span>
          </button>
          <button type="button" onClick={() => setDate(shiftDateKey(date, 1))} aria-label="Next day" className="p-3 text-ink-mid">
            <ChevronRight size={20} />
          </button>
        </div>

        {/* The feast */}
        <header className="pt-6 pb-8 text-center">
          <div className="flex justify-center mb-4"><CrossMark size={26} color={color} /></div>
          <p className="font-garamond text-[17px] text-ink-mid m-0">{shownDate}</p>
          {daily && (
            <p className="font-ethiopic text-[14px] text-ink-mid m-0 mt-1">{daily.geez.liturgical?.ethDateAm}</p>
          )}
          {titleAm && (
            <h1 className="font-ethiopic font-medium text-[34px] lg:text-[42px] leading-[1.25] text-ink text-balance m-0 mt-5">{titleAm}</h1>
          )}
          {titleEn && <p className="font-garamond italic text-[21px] text-ink-mid m-0 mt-1">{titleEn}</p>}
          {geezLine.map((line) => (
            <p key={line} className="font-ethiopic text-[16px] leading-[1.7] text-ink-mid m-0 mt-1">{line}</p>
          ))}
          {status === 'ready' && theme && (
            <blockquote className="m-0 mt-7 mx-auto max-w-[560px]">
              <p className="font-ethiopic text-[20px] leading-[1.75] text-oxblood text-balance m-0">{theme.text}</p>
              <cite className="block not-italic font-ethiopic text-[14px] text-ink-mid mt-2">{theme.reference}</cite>
            </blockquote>
          )}
        </header>

        {daily && (
          <div className="flex justify-center gap-2 pb-8" role="group" aria-label="Rite">
            {(['roman', 'geez'] as const).map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={rite === r}
                onClick={() => setRite(r)}
                className={`px-4 py-2 border text-[14px] font-ethiopic ${
                  rite === r ? 'bg-oxblood text-parchment border-oxblood' : 'border-rule text-ink-mid'
                }`}
              >
                {r === 'roman' ? 'ላቲን' : 'ግዕዝ'} <span className="font-garamond">{r === 'roman' ? 'Roman' : 'Geʽez'}</span>
              </button>
            ))}
          </div>
        )}

        {status === 'loading' && (
          <p className="py-16 text-center font-garamond text-[17px] text-ink-mid" role="status">Loading the readings…</p>
        )}
        {status === 'offline' && (
          <div className="py-12 text-center" role="status">
            <p className="font-garamond text-[17px] text-ink-mid m-0">Couldn't load the readings. Check your connection.</p>
            <button type="button" onClick={() => setAttempt((n) => n + 1)} className="mt-4 px-5 py-2.5 bg-oxblood text-parchment font-garamond text-[16px]">
              Try again
            </button>
          </div>
        )}
        {status === 'ready' && readings.length === 0 && (
          <p className="py-12 text-center font-garamond text-[17px] text-ink-mid" role="status">
            <span className="font-ethiopic">{noMass ? 'በዚህ ቀን ቅዳሴ አይቀደስም።' : 'ንባባት ገና አልገቡም።'}</span><br />
            {noMass ? 'There is no Mass on this day.' : 'There are no readings for this day yet.'}
          </p>
        )}

        {/* A hymn that answers the day's Gospel or feast, and the psalm of the day */}
        {(song || psalm) && (
          <section className="pt-6 pb-8 border-t border-rule text-center">
            <h2 className="font-ethiopic font-normal text-[16px] text-ink-mid m-0">
              የዛሬ መዝሙር <span className="font-garamond">Song of the day</span>
            </h2>
            {song && (
              <>
                <p className="font-ethiopic font-medium text-[24px] leading-[1.4] text-oxblood text-balance m-0 mt-2">{song.song}</p>
                <p className="font-ethiopic text-[16px] leading-[1.8] text-ink-mid text-balance m-0 mt-2 mx-auto max-w-[520px]">{song.why}</p>
              </>
            )}
            {psalm && <PsalmOfTheDay psalm={psalm} date={date} />}
          </section>
        )}

        {/* The readings, in full */}
        {readings.map((r) => {
          const p = passages[r.citation];
          const isGospel = r.type === 'gospel';
          const reference: BibleRef | null = r.book && r.chapter ? { book: r.book, chapter: r.chapter, verses: r.verses } : null;
          return (
            <section
              key={`${rite}-${r.type}-${r.citation}`}
              className={isGospel ? 'my-4 px-5 lg:px-8 py-8 -mx-1 lg:-mx-8' : 'py-8 border-t border-rule'}
              style={isGospel ? { background: 'var(--cream)', borderTop: '3px solid var(--oxblood)' } : undefined}
            >
              <h2 className="font-ethiopic font-medium text-[24px] leading-tight text-ink m-0">
                {r.labelAm} <span className="font-garamond text-[20px] font-normal text-ink-mid">{r.label}</span>
              </h2>
              <p className="font-ethiopic text-[16px] text-oxblood m-0 mt-1.5">{amharicCitation(r, p?.bookAm ?? null)}</p>
              {r.geez && <p className="font-ethiopic text-[18px] leading-[1.8] text-ink-mid m-0 mt-3" lang="gez">{r.geez}…</p>}

              {!p && <p className="font-garamond text-[16px] text-ink-mid mt-4 mb-0">Loading…</p>}
              {p && p.verses.length > 0 && (
                <p className="font-ethiopic text-[18px] lg:text-[19px] leading-[1.95] text-ink mt-4 mb-0">
                  {p.verses.map((v) => (
                    <React.Fragment key={`${v.chapter}:${v.number}`}>
                      {v.gap && <span className="text-ink-soft">… </span>}
                      <sup className="text-[11px] text-oxblood mr-1">{verseLabel(v)}</sup>
                      {v.text}{' '}
                    </React.Fragment>
                  ))}
                </p>
              )}
              {p && (p.failed || !p.complete) && (
                <p className="font-garamond text-[16px] text-ink-mid mt-4 mb-0" role="note">
                  {p.failed
                    ? "Couldn't load this reading. Check your connection."
                    : p.verses.length > 0
                      ? 'Some verses of this reading are missing here. Open the chapter to read it all.'
                      : 'This reading could not be shown here. Open the chapter to read it.'}
                </p>
              )}
              {reference && openBibleRef && (
                <button type="button" onClick={() => openBibleRef(reference)} className="mt-4 py-2 inline-flex items-center gap-2 font-garamond text-[16px] text-oxblood hover:underline">
                  <BookOpen size={16} /> Open the chapter
                </button>
              )}
            </section>
          );
        })}

        {readings.length > 0 && day?.verified === false && (
          <p className="font-garamond text-[15px] text-ink-mid text-center mt-4">
            <span className="font-ethiopic">ያልተረጋገጠ።</span> The choice of readings for this day has not been checked by a person yet.
          </p>
        )}

        {rite === 'geez' && day?.source === 'ordo' && (
          <p className="font-garamond text-[15px] text-ink-mid text-center mt-4">
            <span className="font-ethiopic">ምንጭ፦ የኢትዮጵያ ካቶሊክ ቤተ ክርስቲያን የሥርዓተ አምልኮ የቀን መቁጠሪያ።</span> Ordo of the Ethiopian Catholic Church.
          </p>
        )}

        {/* AI-written, and labelled so */}
        {rite === 'roman' && reflection && (
          <section className="pt-10">
            <div className="flex justify-center mb-8"><Ornament w={160} /></div>
            <h2 className="font-ethiopic font-medium text-[24px] leading-tight text-ink m-0">
              አስተንትኖ <span className="font-garamond text-[20px] font-normal text-ink-mid">Reflection</span>
            </h2>
            <p className="font-garamond italic text-[15px] text-ink-mid m-0 mt-1">Written by AI. It is not a homily and not Scripture.</p>
            <h3 className="font-ethiopic font-medium text-[20px] leading-snug text-oxblood mt-5 mb-0">{reflection.title}</h3>
            <p className="font-ethiopic text-[17px] leading-[1.9] text-ink whitespace-pre-line mt-3 mb-0">{reflection.content}</p>
            {reflection.prayer && (
              <div className="mt-10 pt-8 border-t border-rule">
                <h2 className="font-ethiopic font-medium text-[24px] leading-tight text-ink m-0">
                  ጸሎት <span className="font-garamond text-[20px] font-normal text-ink-mid">Prayer</span>
                </h2>
                <p className="font-ethiopic text-[18px] leading-[1.9] text-ink mt-3 mb-0">{reflection.prayer}</p>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
};

export default DailyReadings;
