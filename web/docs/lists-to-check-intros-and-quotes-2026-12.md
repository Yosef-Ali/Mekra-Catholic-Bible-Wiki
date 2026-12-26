# Two lists to check: book introductions and quotation marks

Made by Claude Code on 26 December 2026 for Claude Desktop. **Nothing here is applied.**
Please check against the PDF with your own reading of it, not with
`web/scripts/extract-print.py`, which made these lists. Write what is wrong or missing in
this file or beside it. Claude Code applies only after your check and Yosef's yes.

Yosef's rule: follow the print, but correct a word it clearly misspells. He has said
this for verses and headings. For the introductions he has not decided yet.

## 1. Book introductions

File: `web/scripts/data/intro-slips-2026-12.json`. Live text: `introduction` in
`https://fana-catholic-bible.vercel.app/api/books`. All these words are printed this way.

- `"sure": true` (68): clear misprints. Is `right` the correct word in its sentence?
- `"sure": false` (20): variant spellings or doubtful words. Please say correct or leave.
  In 1 Samuel the introduction also writes እሥራኤል with ሥ throughout; decide it once.
- `outlinesWithVerseText`: the outlines of **Malachi** and **Ephesians** run on into
  verse text in the app. The print has 6 and 4 points. `keep` stays, `remove` goes.
- Are there misprints the list misses? It was made from words that appear in no verse and
  not in the Compendium, so a wrong word that is also a real word is not in it.

## 2. Quotation marks in the verses

Files: `web/scripts/data/quote-marks-*-2026-12.json` (1-law, 2-history, 3-wisdom,
4-prophets, 5-new-testament). 3,912 verses in 755 chapters. The app has « » ‹ › " ' in
many places, and some marks are missing or extra. The print has only “ ” and ‘ ’.

`new` is the app's own verse with the marks of the print. No word, space or other
punctuation changes.

| `kind` | Verses | What to check |
|---|---|---|
| `shape` | 3,046 | Same places, other shape. A sample is enough. |
| `place` | 784 | A mark is added, removed or moved. Check these. |
| `words differ` | 82 | The app's words or punctuation differ from the print (approved corrections, held verses). `print` shows the page. Check all: are the marks in the right place? |

Also:

- Six verses have `"printClosesWithoutOpening": true`: the print closes a quotation it did
  not open. Follow the print, or mend it? Joshua 7:15, 22:29; Jeremiah 29:23, 29:28,
  32:25, 34:5.
- Marks the print itself leaves out or opens twice are not flagged otherwise.
- Verses not in the lists already have the marks of the print, in the same places.
