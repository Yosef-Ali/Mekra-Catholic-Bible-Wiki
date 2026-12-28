import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Volume2, Pause, Square, Copy, Check, Printer, Share2 } from 'lucide-react';
import { View } from '../../types';
import { Rubric, Meta, CrossMark } from '../ui/ManuscriptPrimitives';
import { booksApi, wikiApi, WikiPageListItem, WikiPage } from '../../services/apiClient';
import { wikiTarget, linkLeadsSomewhere, linkTitle, WikiTarget } from '../../services/wikiLinks';
import { useArticleReadAloud, articleReadableText } from '../../hooks/useArticleReadAloud';
import { ReadAloudBar } from '../ui/ReadAloudBar';

interface DesktopArticleProps {
  setView: (view: View) => void;
  slug: string | null;
  onSelectSlug: (slug: string | null) => void;
  openBibleRef?: (ref: { book: string; chapter: number; verses?: string }) => void;
}

export const DesktopArticle: React.FC<DesktopArticleProps> = ({ setView, slug, onSelectSlug, openBibleRef }) => {
  const [pages, setPages] = useState<WikiPageListItem[]>([]); // every page, to know which links lead somewhere
  const list = useMemo(() => pages.filter((p) => p.page_type === 'teaching'), [pages]);
  const [page, setPage] = useState<WikiPage | null>(null);
  const [loading, setLoading] = useState(false);
  const [listLoading, setListLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);

  // Fetch the page list (the sidebar shows the teaching pages)
  useEffect(() => {
    let cancelled = false;
    setListLoading(true);
    wikiApi.list()
      .then((d) => { if (!cancelled) setPages(d); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setListLoading(false); });
    return () => { cancelled = true; };
  }, []);

  // Fetch selected page. "teaching/baptism" names the type too, since several types
  // can have a page called baptism; a plain slug takes the first one found.
  useEffect(() => {
    if (!slug) {
      setPage(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const target = wikiTarget(slug);
    wikiApi.get(target.slug ?? slug, target.type)
      .then((d) => { if (!cancelled) setPage(d); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [slug]);

  // Auto-select first teaching if no slug
  useEffect(() => {
    if (!slug && list.length > 0 && !page) {
      onSelectSlug(`teaching/${list[0].slug}`);
    }
  }, [slug, list, page, onSelectSlug]);

  // Clean body markdown
  const cleanBody = useMemo(() => {
    if (!page) return '';
    return page.body_md
      .replace(/^#\s+.+\n*/, '')
      .replace(/^\*\*(?:Type|Amharic|Translation source|English|Latin|Greek|Date|Liturgical season|Part|Role|Compendium Q|CCC|Sources|Last updated|Related|Variants|Hebrew|Born|Died|Feast days?|Traditional dates|Earthly life|Canonized|Titles|Patron of|Comparison source|Amharic source|Pairs with):\*\*\s*.+$/gm, '')
      .replace(/^\*\(.*?\)\*\s*$/gm, '')
      .replace(/<\/?p>/g, '')
      .replace(/\[\[([^\]]+)\]\]/g, (_m: string, p: string) => `[${wikiTarget(p).label}](#wiki:${encodeURIComponent(p)})`)
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }, [page]);

  // Plain, readable text (markdown stripped) for audio / copy / share.
  const readableText = useMemo(() => {
    if (!page) return '';
    const title = [page.title_am, page.title_en].filter(Boolean).join(' — ');
    return articleReadableText(title, cleanBody);
  }, [page, cleanBody]);

  // ── Article audio (sentence by sentence; see useArticleReadAloud) ──
  const tts = useArticleReadAloud(readableText, contentRef, slug);

  const follow = (t: WikiTarget) => {
    if (t.book) { if (openBibleRef) openBibleRef({ book: t.book, chapter: 1 }); else setView(View.READER); }
    else if (t.slug) onSelectSlug(t.type ? `${t.type}/${t.slug}` : t.slug);
  };

  const related = useMemo(
    () => (page?.links ?? []).map((link) => ({ link, target: wikiTarget(link) })).filter(({ target }) => linkLeadsSomewhere(target, pages)),
    [page, pages],
  );

  // The Amharic names of the Bible books, only for a page that links to one
  const [books, setBooks] = useState<{ name: string; amharicName: string }[]>([]);
  const needBooks = books.length === 0 && related.some(({ target }) => target.book);
  useEffect(() => {
    if (!needBooks) return;
    let cancelled = false;
    booksApi.getAll().then((b) => { if (!cancelled) setBooks(b); }).catch(() => {});
    return () => { cancelled = true; };
  }, [needBooks]);

  const flashCopied = () => { setCopied(true); setTimeout(() => setCopied(false), 1800); };

  const handleCopy = async () => {
    try { await navigator.clipboard.writeText(readableText); flashCopied(); } catch { /* ignore */ }
  };

  const handlePrint = () => window.print();

  const handleShare = async () => {
    const data = {
      title: page?.title_en || page?.title_am || 'Emmaus',
      text: readableText.slice(0, 800),
      url: window.location.href,
    };
    try {
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(`${data.title}\n${data.url}`); flashCopied(); }
    } catch { /* user cancelled or unsupported */ }
  };

  const toolBtn =
    'inline-flex items-center gap-1.5 px-3 py-1.5 border border-rule font-mono text-[10px] tracking-[0.08em] uppercase text-ink-mid hover:border-ink-soft hover:text-oxblood transition-colors';

  return (
    <div className="grid h-full print:block" style={{ gridTemplateColumns: '260px 1fr 320px' }}>
      <style>{`::highlight(tts){ background: rgba(124,45,45,0.15); color: var(--oxblood); }`}</style>
      {/* ── Left rail — Teaching list ── */}
      <aside className="border-r border-rule px-6 py-7 overflow-y-auto print:hidden">
        <div
          onClick={() => setView(View.DEVOTION)}
          className="font-mono text-[10px] tracking-[0.14em] uppercase text-ink-soft mb-3 cursor-pointer hover:text-ink-mid transition-colors"
        >
          {'← Home'}
        </div>

        <div className="font-sans text-[10px] tracking-[0.14em] uppercase text-ink-soft mb-2.5">
          Teaching pages
        </div>

        {listLoading ? (
          <div className="space-y-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-5 bg-rule/30 rounded animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="text-ink-mid">
            <div className="pl-3 border-l border-rule space-y-2.5">
              {list.map((item) => {
                const active = item.slug === slug || `teaching/${item.slug}` === slug;
                const am = item.title_am;
                const en = item.title_en;
                return (
                  <div
                    key={item.slug}
                    onClick={() => onSelectSlug(`teaching/${item.slug}`)}
                    className={`cursor-pointer transition-colors ${
                      active
                        ? 'text-ink -ml-3 pl-[9px] border-l-[3px] border-oxblood'
                        : 'hover:text-ink'
                    }`}
                  >
                    <div className={`font-ethiopic text-[15px] leading-[1.25] truncate ${active ? 'font-medium' : ''}`}>
                      {am || en || item.slug}
                    </div>
                    {am && en && (
                      <div className="font-sans text-[11px] leading-tight text-ink-soft truncate">{en}</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </aside>

      {/* ── Article body ── */}
      <main
        className="px-[72px] py-12 overflow-y-auto relative print:overflow-visible print:px-0 print:py-0"
        onWheel={tts.markUserScroll}
        onTouchMove={tts.markUserScroll}
      >
        {loading ? (
          <div className="space-y-4 animate-pulse">
            <div className="h-3 w-48 bg-rule/40 rounded" />
            <div className="h-14 w-64 bg-rule/50 rounded" />
            <div className="h-8 w-48 bg-rule/30 rounded" />
            <div className="h-px bg-rule my-4" />
            <div className="space-y-3 mt-8">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-5 bg-rule/25 rounded" style={{ width: `${80 - i * 8}%` }} />
              ))}
            </div>
          </div>
        ) : page ? (
          <>
            <div className="font-mono text-[10px] tracking-[0.18em] uppercase text-oxblood mb-3.5">
              <Rubric>{`${page.page_type} ${page.frontmatter?.part ? `· Part ${page.frontmatter.part}` : ''}`}</Rubric>
            </div>

            <h1 className="font-ethiopic font-medium text-[52px] leading-[1.12] m-0">
              {page.title_am || page.title_en || page.slug}
            </h1>
            {page.title_am && page.title_en && (
              <div className="font-garamond italic text-[32px] text-ink-mid mt-2 leading-[1.05] -tracking-[0.015em]">
                {page.title_en}
              </div>
            )}

            {/* Comparative banner — clarifies this is a comparison page, not
                primary catechesis. Catholic teaching leads; other traditions
                follow only for context. */}
            {page.page_type === 'comparative' && (
              <div
                className="mt-5 px-4 py-3 border-l-[3px] border-oxblood"
                style={{ background: 'var(--cream)' }}
              >
                <div className="font-mono text-[9px] tracking-[0.16em] uppercase text-oxblood mb-1">
                  <Rubric>ልዩነትና አንድነት · Comparison</Rubric>
                </div>
                <div className="font-ethiopic text-[14px] leading-[1.55] text-ink-mid">
                  ይህ ገጽ የካቶሊክ ቤተክርስቲያን ትምህርት ከሌሎች አብያተ ክርስቲያናት ትምህርት ጋር ያለውን ልዩነትና አንድነት ያሳያል። የካቶሊክ ትምህርት ቀዳሚ ነው፤ የቀሩት አብያተ ክርስቲያናት ለማብራሪያ ብቻ ቀርበዋል።
                </div>
                <div className="font-garamond text-[12px] italic text-ink-soft mt-1">
                  A comparison page — Catholic teaching is primary; other traditions appear for context only.
                </div>
                {page.frontmatter?.comparison_source?.toLowerCase().includes('ai-generated') && (
                  <div className="font-mono text-[10px] text-ochre mt-2 flex items-center gap-1.5">
                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-ochre" />
                    AI-generated · pending review — non-Catholic positions are not drawn from the Compendium.
                  </div>
                )}
              </div>
            )}

            {/* Metadata grid */}
            <div className="mt-5 py-4 border-t border-b border-rule grid grid-cols-2 gap-x-8 gap-y-1.5">
              {page.frontmatter?.part && <Meta k="Part" v={page.frontmatter.part} />}
              {page.compendium_q && <Meta k="Compendium" v={`Q ${page.compendium_q}`} />}
              {page.frontmatter?.ccc && <Meta k="CCC" v={page.frontmatter.ccc} />}
              {page.sources && <Meta k="Sources" v={`${page.sources} verified`} />}
              {page.wiki_updated_at && <Meta k="Last updated" v={page.wiki_updated_at.split('T')[0]} />}
            </div>

            {/* Reading toolbar — listen (Amharic TTS), copy, print, share */}
            <div className="mt-4 flex flex-wrap items-center gap-2 print:hidden">
              <button onClick={tts.toggle} disabled={!tts.hasText} className={toolBtn} style={{ background: 'var(--cream)' }}>
                {tts.state === 'active' ? <Pause size={13} /> : <Volume2 size={13} />}
                {tts.state === 'active' ? 'Pause' : tts.state === 'paused' ? 'Resume' : 'Listen'}
              </button>
              {tts.state !== 'idle' && (
                <button onClick={tts.stop} className={toolBtn} style={{ background: 'var(--cream)' }}>
                  <Square size={12} /> Stop
                </button>
              )}
              <button onClick={handleCopy} className={toolBtn} style={{ background: 'var(--cream)' }}>
                {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? 'Copied' : 'Copy'}
              </button>
              <button onClick={handlePrint} className={toolBtn} style={{ background: 'var(--cream)' }}>
                <Printer size={13} /> Print
              </button>
              <button onClick={handleShare} className={toolBtn} style={{ background: 'var(--cream)' }}>
                <Share2 size={13} /> Share
              </button>
            </div>

            {/* Article content */}
            <div className="mt-8 prose-wiki" ref={contentRef}>
              {cleanBody ? (
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    h2: ({ children }) => (
                      <h2 className="font-sans text-[11px] tracking-[0.18em] uppercase text-ink-soft mt-9 mb-3.5 font-medium">
                        <Rubric>{`§ ${children}`}</Rubric>
                      </h2>
                    ),
                    h3: ({ children }) => (
                      <h3 className="font-garamond text-xl font-medium mt-7 mb-2 text-ink">{children}</h3>
                    ),
                    p: ({ children }) => (
                      <p className="font-ethiopic text-lg leading-[1.7] text-ink mt-3">{children}</p>
                    ),
                    strong: ({ children }) => (
                      <strong className="font-medium text-ink">{children}</strong>
                    ),
                    em: ({ children }) => (
                      <em className="text-oxblood">{children}</em>
                    ),
                    table: ({ children }) => (
                      <table className="w-full border-collapse font-ethiopic text-[17px] text-ink my-5">{children}</table>
                    ),
                    th: ({ children }) => <th className="text-left font-semibold px-3 py-2 align-top border-b border-rule">{children}</th>,
                    td: ({ children }) => <td className="px-3 py-2 align-top border-b border-rule">{children}</td>,
                    ul: ({ children }) => <ul className="my-4 pl-6 space-y-2 list-disc marker:text-oxblood">{children}</ul>,
                    ol: ({ children }) => <ol className="my-4 pl-6 space-y-2 list-decimal marker:text-oxblood">{children}</ol>,
                    li: ({ children }) => <li className="font-ethiopic text-lg leading-[1.7] text-ink">{children}</li>,
                    blockquote: ({ children }) => (
                      <div className="flex gap-4 my-6 py-4 border-t border-b border-rule">
                        <div className="w-[3px] bg-oxblood shrink-0" />
                        <div className="font-ethiopic text-xl leading-[1.4] text-ink">{children}</div>
                      </div>
                    ),
                    a: ({ href, children }) => {
                      if (href?.startsWith('#wiki:')) {
                        const target = wikiTarget(decodeURIComponent(href.slice('#wiki:'.length)));
                        if (!linkLeadsSomewhere(target, pages)) return <span>{children}</span>;
                        return (
                          <span
                            onClick={() => follow(target)}
                            className="text-oxblood cursor-pointer hover:underline"
                          >
                            {children}
                          </span>
                        );
                      }
                      return <span className="text-oxblood">{children}</span>;
                    },
                  }}
                >
                  {cleanBody}
                </ReactMarkdown>
              ) : (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <p className="text-ink-soft font-garamond text-lg mb-2">Content coming soon</p>
                  <p className="text-ink-soft/60 text-sm max-w-xs">
                    This teaching page is a placeholder. Full Amharic content will be added in a future update.
                  </p>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex items-center justify-center h-full text-ink-soft font-garamond text-lg">
            Select a teaching from the sidebar
          </div>
        )}

        {/* Floating listen control — stays at the bottom of the article pane
            while audio is playing or paused, wherever you scroll. */}
        {tts.state !== 'idle' && (
          <div className="sticky bottom-6 z-20 flex justify-center pointer-events-none print:hidden">
            <ReadAloudBar
              state={tts.state}
              position={tts.activeSeg >= 0 ? `${tts.activeSeg + 1} / ${tts.total}` : undefined}
              prevLabel="Previous sentence"
              nextLabel="Next sentence"
              onToggle={tts.toggle}
              onPrev={() => tts.skip(-1)}
              onNext={() => tts.skip(1)}
              onStop={tts.stop}
              canPrev={tts.activeSeg > 0}
              canNext={tts.activeSeg < tts.total - 1}
            />
          </div>
        )}
      </main>

      {/* ── Right rail — bible refs + related ── */}
      <aside
        className="border-l border-rule px-7 py-10 overflow-y-auto print:hidden"
        style={{ background: 'var(--cream)' }}
      >
        {page && (
          <>
            {/* Bible references */}
            {page.bible_refs && page.bible_refs.length > 0 && (
              <>
                <div className="font-sans text-[10px] tracking-[0.18em] uppercase text-ink-soft mb-3.5">
                  <Rubric>Scripture references</Rubric>
                </div>
                {page.bible_refs.slice(0, 8).map((ref) => (
                  <div
                    key={`${ref.book}-${ref.chapter}-${ref.verses}`}
                    onClick={() => openBibleRef ? openBibleRef(ref) : setView(View.READER)}
                    className="py-3 border-b border-dashed border-rule flex gap-3 cursor-pointer hover:bg-parchment/30 transition-colors"
                  >
                    <CrossMark size={11} color="var(--ochre)" />
                    <div className="flex-1">
                      <div className="font-garamond text-[15px] font-medium">
                        {ref.book} {ref.chapter}{ref.verses ? `:${ref.verses}` : ''}
                      </div>
                    </div>
                  </div>
                ))}
              </>
            )}

            {/* Links to other pages */}
            {related.length > 0 && (
              <>
                <div className="mt-7 font-sans text-[10px] tracking-[0.18em] uppercase text-ink-soft mb-3.5">
                  <Rubric>Related pages</Rubric>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {related.slice(0, 10).map(({ link, target }) => {
                    return (
                      <div
                        key={link}
                        onClick={() => follow(target)}
                        className="font-sans text-sm px-2.5 py-1 border border-rule cursor-pointer hover:border-ink-soft transition-colors"
                        style={{ background: 'var(--parchment)' }}
                      >
                        {linkTitle(target, pages, books)}
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* Frontmatter metadata */}
            {page.compendium_q && (
              <div className="mt-7">
                <div className="font-sans text-[10px] tracking-[0.18em] uppercase text-ink-soft mb-2">
                  <Rubric>Compendium</Rubric>
                </div>
                <div className="font-mono text-[11px] text-oxblood">Q {page.compendium_q}</div>
              </div>
            )}
          </>
        )}
      </aside>
    </div>
  );
};
