#!/usr/bin/env python3
"""
Read the printed Emmaus Bible (PDF) into JSON, verse by verse.

  python3 extract-print.py <emmaus.pdf> <page_map.json> <out.json>

Needs `pdftotext` (poppler). The PDF's plain text order is unreliable (two
columns, big first letters, footnotes), so this works from the position and
print size of every word:

  7.8 verse number      13.3 Bible text       12.9 section heading
  8.0 footnote letter   10-11 notes, references
  15.3 chapter line     over 20 book title

Output: { book: { chapter: { "v": {number: text}, "h": [[verse, heading]],
                              "to": {first: last} for verses printed together } } }
Nothing is corrected: misprints in the book come out as printed.
"""
import collections, html, json, re, subprocess, sys, tempfile

PDF, PAGE_MAP, OUT = sys.argv[1:4]

with tempfile.NamedTemporaryFile(suffix='.html') as tmp:
    subprocess.run(['pdftotext', '-bbox', '-enc', 'UTF-8', PDF, tmp.name], check=True, stderr=subprocess.DEVNULL)
    src = open(tmp.name, encoding='utf8').read()
WORD = re.compile(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)</word>')


def word(x0, y0, x1, y1, t):
    x0, y0, x1, y1 = float(x0), float(y0), float(x1), float(y1)
    # An invisible join character makes a Bible-text word report a height of
    # 22.3, which looks like a title. Give it back its real 13.3.
    if '\u2060' in t and 22 < y1 - y0 < 22.6:
        y0, y1 = y0 + 4.5, y1 - 4.5
    return x0, y0, x1, y1, t


PAGES = [(float(w), [word(*q) for q in WORD.findall(body)])
         for w, body in re.findall(r'<page width="([\d.]+)" height="[\d.]+">(.*?)</page>', src, re.S)]

BOOKS = [(b['name'].replace('_', ' '), b['start_page'], b['end_page'], b['expected_chapters'])
         for b in json.load(open(PAGE_MAP, encoding='utf8'))['books']]
BOOKS = [(n, a, b, 3 if n == 'Joel' else c) for n, a, b, c in BOOKS]   # the page map says 4

# One-chapter books have no chapter line; they start at verse 1 under this title.
TITLE = {'Obadiah': 'አብድዩ', 'Philemon': 'ፊልሞና', '2 John': 'ሁለተኛው', '3 John': 'ሦስተኛው', 'Jude': 'ይሁዳ'}

clean = lambda t: re.sub('[\u2060\u200b\ufeff\x00-\x1f]', '', html.unescape(t))
is_num = lambda t: re.fullmatch(r'\d+([-\u2011\u2013]\d+)?', t)


def lines(page):
    """Printed lines in reading order: left page, right page; left column, right column."""
    width, words = PAGES[page - 1]
    half = width / 2 if width > 600 else width
    cols = collections.defaultdict(list)
    for x0, y0, x1, y1, t in words:
        t = clean(t)
        if not t or (y1 < 37 and y0 < 25):      # running head
            continue
        side = int(x0 // half)
        cols[side, int(x0 - side * half >= half / 2 - 2)].append((x0, (y0 + y1) / 2, x1, y1 - y0, t))
    # The introduction runs across both columns above chapter 1, and may go on
    # to the next page: drop everything above the chapter 1 line, or the whole
    # page when it has a title and no chapter 1.
    cut, keep = {}, set()
    for side in {k[0] for k in cols}:
        q = [w for k in cols if k[0] == side for w in cols[k]]
        marks = [w for w in q if 15.2 <= w[3] <= 15.5]
        tops = [w[1] for w in marks if w[4] in ('ምዕራፍ', 'መዝሙር') and
                any(abs(n[1] - w[1]) < 4 and n[4] == '1' and 0 < n[0] - w[0] < 80 for n in marks)]
        if not tops and any(w[3] >= 23 for w in q):
            tops = [w[1] - 11 for w in q if w[3] < 9 and re.fullmatch(r'1([-\u2011\u2013]\d+)?', w[4])] or [1e9]
        if tops:
            cut[side] = min(tops) - 15
            # A right column with verse numbers above that line is Bible text
            # (Genesis 1); introductions have none.
            if any(7.5 < w[3] < 7.95 and w[1] < cut[side] and is_num(w[4]) for w in cols.get((side, 1), [])):
                keep.add((side, 1))
    for k in sorted(cols):
        col = [w for w in cols[k] if k[0] not in cut or k in keep or w[1] >= cut[k[0]] or w[3] >= 23]
        rows = []
        for w in sorted(col, key=lambda w: w[1]):
            if rows and abs(w[1] - rows[-1][0]) <= 4.5:
                rows[-1][1].append(w)
            else:
                rows.append((w[1], [w]))
        for _, row in rows:
            yield sorted(row)


def tokens(first, last):
    for page in range(first, last + 1):
        # A title may stand across both columns: give it whole, before any text.
        title = [clean(w[4]) for w in sorted(PAGES[page - 1][1], key=lambda w: (round(w[1]), w[0])) if w[3] - w[1] >= 23 and clean(w[4])]
        if title:
            yield 'book', ' '.join(title), page
        for row in lines(page):
            if any(w[3] >= 23 for w in row):
                continue
            if any(15.2 <= w[3] <= 15.5 for w in row):
                m = re.search(r'(?:ምዕራፍ|መዝሙር)\s*(\d+)', ' '.join(w[4] for w in row))
                if m:
                    yield 'chapter', int(m[1]), page
                row = [w for w in row if w[3] < 14 and (w[3] < 9 or not re.fullmatch(r'\d+', w[4]))]
            if any(12.85 <= w[3] <= 13.05 for w in row) and all(12.85 <= w[3] <= 13.05 or w[3] <= 8.1 for w in row):
                yield 'heading', ' '.join(w[4] for w in row if w[3] > 12), page
                continue
            # Words are evenly spaced within a line. In a stretched line the
            # letters are spread too, with gaps well under the word gap: those
            # belong together (Matthew 7:1).
            text = [w for w in row if 13.1 <= w[3] <= 13.5]
            gaps = [b[0] - a[2] for a, b in zip(text, text[1:])
                    if not any(w[3] < 9 and a[0] < w[0] < b[0] for w in row)]
            join = max(1.0, 0.6 * max(gaps, default=0))
            prev = None
            for x0, y, x1, size, t in row:
                if size < 9:
                    if is_num(t):
                        yield 'verse', [int(n) for n in re.findall(r'\d+', t)], page
                    continue                      # else a footnote letter
                if not 13.1 <= size <= 13.5 or (y > 560 and re.fullmatch(r'\d{1,4}', t)):
                    continue                      # note, reference, page number
                yield 'text', (t, prev is not None and x0 - prev < join), page
                prev = x1


def tidy(s):
    s = re.sub(r'\s+', ' ', s.replace('\u00ad', '')).strip()
    return re.sub(r'\s+([።፤፥፣፦!?»”’])', r'\1', s)


out = {}
for name, first, last, count in BOOKS:
    chapters, cur, v, seen = {}, None, None, 0
    title_page, armed, pending = 0, False, []
    for kind, val, page in tokens(first, last + 1):
        if kind == 'chapter' and count > 1:
            if val == len(chapters) + 1 and len(chapters) < count:
                cur = chapters[val] = {'v': {}, 'h': []}
                v, seen = None, 0
            elif len(chapters) >= count:
                break
        elif kind == 'chapter':
            if cur: break
        elif kind == 'book':
            if cur and len(chapters) >= count and page != title_page: break
            if count == 1 and not cur:
                title_page = page
                armed = armed or (TITLE[name] in val and (name[1:] != ' John' or 'ዮሐንስ' in val))
        elif cur is None:
            if count == 1 and armed:
                if kind == 'heading': pending.append([1, val])
                elif kind == 'verse' and val[0] == 1:
                    cur = chapters[1] = {'v': {1: ''}, 'h': pending[-1:]}
                    v, seen = 1, val[-1]
        elif kind == 'heading':
            cur['h'].append([seen + 1, re.sub(r'\s*\(.*?\)', '', val).strip()])
        elif kind == 'verse':
            if seen < val[0] <= seen + 12:        # Sirach 26 goes from 18 to 28
                v, seen = val[0], val[-1]
                cur['v'].setdefault(v, '')
                if len(val) > 1: cur.setdefault('to', {})[v] = val[-1]   # printed as "19-20"
            else:
                cur.setdefault('odd', []).append([seen, val])
        elif kind == 'text':
            t, joined = val
            if v is None: v = seen = 1
            s = cur['v'].get(v, '')
            cur['v'][v] = s[:-1] + t if s.endswith('\u00ad') else s + t if joined or not s else s + ' ' + t
    for c in chapters.values():
        c['v'] = {n: tidy(s) for n, s in c['v'].items()}
    out[name] = chapters
    if len(chapters) != count:
        print(f'{name}: {len(chapters)} of {count} chapters', file=sys.stderr)

json.dump(out, open(OUT, 'w', encoding='utf8'), ensure_ascii=False)
print(sum(len(c['v']) for b in out.values() for c in b.values()), 'verses in',
      sum(len(b) for b in out.values()), 'chapters')
