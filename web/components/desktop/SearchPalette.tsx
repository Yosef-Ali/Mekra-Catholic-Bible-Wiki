import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View } from '../../types';
import { Rubric, CrossMark } from '../ui/ManuscriptPrimitives';
import { CATHOLIC_BOOKS } from '../../constants';
import { wikiApi, WikiPageListItem } from '../../services/apiClient';
import { booksByName, pagesByTitle } from '../../services/wikiLinks';

interface SearchPaletteProps {
  open: boolean;
  onClose: () => void;
  setView: (view: View) => void;
  openWikiPage?: (slug: string) => void;
  openBibleRef?: (ref: { book: string; chapter: number; verses?: string }) => void;
}

type ResultKind = 'nav' | 'book' | 'concept' | 'compendium' | 'page';

interface SearchResult {
  kind: ResultKind;
  label: string;
  am?: string;
  detail?: string;
  action: () => void;
}

const NAV_RESULTS: { label: string; am: string; view: View }[] = [
  { label: 'Home',      am: 'ዋና ገጽ',    view: View.DEVOTION },
  { label: 'Teaching',  am: 'ትምህርት',    view: View.WIKI },
  { label: 'Bible',     am: 'መጽሐፍ ቅዱስ', view: View.READER },
  { label: 'Ask Emmaus', am: 'ጠይቅ',      view: View.CHAT },
  { label: 'Bookmarks', am: 'ዕልባቶች',    view: View.BOOKMARKS },
  { label: 'Settings',  am: 'ቅንብሮች',    view: View.ADMIN_EDIT },
];

// Wiki pages cached on first open
let wikiCache: WikiPageListItem[] | null = null;

export const SearchPalette: React.FC<SearchPaletteProps> = ({ open, onClose, setView, openWikiPage, openBibleRef }) => {
  const [query, setQuery] = useState('');
  const [wikiPages, setWikiPages] = useState<WikiPageListItem[]>([]);
  const [textHits, setTextHits] = useState<WikiPageListItem[]>([]); // pages with the words in their text
  const [selected, setSelected] = useState(0); // the result Enter opens
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Fetch wiki pages once on first open
  useEffect(() => {
    if (!open) return;
    if (wikiCache) {
      setWikiPages(wikiCache);
      return;
    }
    wikiApi.list()
      .then((all) => {
        wikiCache = all;
        setWikiPages(all);
      })
      .catch(() => {}); // not kept, so the next opening tries again
  }, [open]);

  // Look inside the pages too, once the typing pauses
  useEffect(() => {
    setTextHits([]);
    const words = query.trim();
    if (!open || words.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      wikiApi.search(words).then((hits) => { if (!cancelled) setTextHits(hits); }).catch(() => {});
    }, 300);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [open, query]);

  // New words, new results: start again at the first one
  useEffect(() => { setSelected(0); }, [open, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (open) {
      document.addEventListener('keydown', handler);
      return () => document.removeEventListener('keydown', handler);
    }
  }, [open, onClose]);

  if (!open) return null;

  const q = query.toLowerCase().trim();

  // Build results
  const results: SearchResult[] = [];

  // Nav matches
  NAV_RESULTS.forEach((n) => {
    if (!q || n.label.toLowerCase().includes(q) || (n.am && n.am.includes(query))) {
      results.push({
        kind: 'nav',
        label: n.label,
        am: n.am,
        detail: 'Navigation',
        action: () => { setView(n.view); onClose(); },
      });
    }
  });

  const addPage = (p: WikiPageListItem) => {
    results.push({
      kind: p.page_type === 'concept' ? 'concept' : p.page_type === 'teaching' ? 'compendium' : 'page',
      label: p.title_en || p.title_am || p.slug,
      am: p.title_en && p.title_am ? p.title_am : undefined,
      detail: `${p.page_type}${p.compendium_q ? ` · Q ${p.compendium_q.split(' | ')[0]}` : ''}`,
      action: () => {
        // With its type: a teaching and a comparison can share one address
        if (openWikiPage) openWikiPage(`${p.page_type}/${p.slug}`);
        else { setView(View.WIKI); }
        onClose();
      },
    });
  };

  // Wiki pages with the words in their title
  const titleHits = pagesByTitle(wikiPages, query);
  titleHits.forEach(addPage);

  // Bible book matches
  booksByName(CATHOLIC_BOOKS, query).forEach((b) => {
    results.push({
      kind: 'book',
      label: b.name,
      am: b.amharicName,
      detail: `${b.chapters} chapters · ${b.section}`,
      action: () => {
        if (openBibleRef) openBibleRef({ book: b.name, chapter: 1 });
        else setView(View.READER);
        onClose();
      },
    });
  });

  // Then pages with the words only in their text
  if (q) {
    const key = (p: WikiPageListItem) => `${p.page_type}/${p.slug}`;
    const listed = new Set(titleHits.map(key));
    textHits.filter((p) => !listed.has(key(p))).forEach(addPage);
  }

  const shown = results.slice(0, q ? 40 : 12);
  const current = Math.min(selected, shown.length - 1);

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // An Amharic keyboard may use these keys to finish a letter
    if (e.nativeEvent.isComposing || !shown.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = (current + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length;
      setSelected(next);
      listRef.current?.children[next]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      shown[current].action();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh]"
      onClick={onClose}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-ink/40 backdrop-blur-sm" />

      {/* Palette */}
      <div
        className="relative w-full max-w-[560px] border border-rule rounded-lg shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200"
        style={{ background: 'var(--parchment)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search input */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-rule">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-ink-soft shrink-0">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            role="combobox"
            aria-expanded={shown.length > 0}
            aria-controls="search-results"
            aria-activedescendant={shown.length ? `search-result-${current}` : undefined}
            placeholder="Search ጸጋ, Eucharist, Q271, Luke…"
            className="flex-1 bg-transparent font-garamond text-lg text-ink outline-none placeholder:text-ink-soft"
          />
          <kbd className="font-mono text-[10px] text-ink-soft border border-rule px-1.5 py-0.5 rounded">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div ref={listRef} id="search-results" role="listbox" className="max-h-[400px] overflow-y-auto py-2">
          {shown.length === 0 && q && (
            <div className="px-5 py-8 text-center font-sans text-sm text-ink-soft">
              No results for &ldquo;{query}&rdquo;
            </div>
          )}
          {shown.map((r, i) => (
            <button
              key={`${r.kind}-${r.label}-${i}`}
              id={`search-result-${i}`}
              role="option"
              aria-selected={i === current}
              onClick={r.action}
              onMouseMove={() => { if (i !== current) setSelected(i); }}
              className={`w-full flex items-center gap-3 px-5 py-2.5 text-left transition-colors ${i === current ? 'bg-parchment-dark' : ''}`}
            >
              {/* Kind icon */}
              <div className="w-6 h-6 shrink-0 rounded grid place-items-center bg-parchment-dark text-ink-soft">
                {(r.kind === 'nav' || r.kind === 'page') && (
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 6 6 6-6 6" /></svg>
                )}
                {r.kind === 'book' && <CrossMark size={12} color="var(--oxblood)" />}
                {r.kind === 'concept' && (
                  <span className="text-[10px] font-mono text-oxblood">C</span>
                )}
                {r.kind === 'compendium' && (
                  <span className="text-[10px] font-mono text-oxblood">Q</span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline gap-2">
                  <span className="font-ethiopic text-[15px] font-medium text-ink truncate">
                    {r.am || r.label}
                  </span>
                  {r.am && (
                    <span className="font-garamond text-[13px] italic text-ink-mid truncate">
                      {r.label}
                    </span>
                  )}
                </div>
                {r.detail && (
                  <div className="font-mono text-[9px] text-ink-soft uppercase tracking-[0.12em] mt-0.5">
                    {r.detail}
                  </div>
                )}
              </div>
            </button>
          ))}
        </div>

        {/* Footer */}
        <div className="px-5 py-2.5 border-t border-rule flex items-center gap-4 font-mono text-[10px] text-ink-soft">
          <span>↑↓ navigate</span>
          <span>↵ open</span>
          <span>esc close</span>
        </div>
      </div>
    </div>
  );
};
