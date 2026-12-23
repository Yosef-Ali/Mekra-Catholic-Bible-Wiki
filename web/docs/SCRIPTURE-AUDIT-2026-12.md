# Bible text compared with the printed Emmaus edition (23 December 2026)

Every verse in the 4 July 2026 database backup was compared with the PDF of the
printed book. Ten chapters were also checked on the live site that day and
matched the backup.

## What is wrong

| Problem | Where |
|---|---|
| A different book's text (19 chapters) | Malachi 1-4 (shows Matthew 1-4), Sirach 8-11 (Isaiah 8-11), Sirach 12-18 (Wisdom 12-18), Zephaniah 2-3 (Habakkuk 2-3), 2 Maccabees 7-8 (Job 7-8) |
| Not Scripture | Revelation 1 (the printed book's index) |
| Partly wrong (3) | Sirach 1 (starts with the introduction to Isaiah, ends at verse 20 of 30), Sirach 2 (repeats Sirach 1), Matthew 2 (Acts 2 after verse 23) |
| Verses missing (18) | 1 Corinthians 1 and 14, 1 Kings 20, 2 Maccabees 6, 2 Samuel 12, Ezekiel 14, Genesis 13, John 19, Joshua 5 and 17, Judith 3, Matthew 5 and 7, Psalm 53, Sirach 20 and 27, Wisdom 1, Zephaniah 1 |
| Wording differs from the print | 3,162 verses in other chapters, about half of them clearly reworded: `scripture-review-2026-12.csv` |

The other verses match the print, apart from spelling-level differences in 1,753.
Obadiah was not compared: its page could not be read reliably.

## Repairing the 41 chapters

`scripts/repair-from-print.mjs` replaces them with the printed text. Run from `web/`:

```
node scripts/repair-from-print.mjs                      # dry run, changes nothing
node scripts/repair-from-print.mjs --show "Malachi 1"   # read one repaired chapter
node scripts/repair-from-print.mjs --apply              # saves a backup, then writes
node scripts/repair-from-print.mjs --undo backups/<file>
```

It writes to the live database, so the site changes at once; no deploy is needed.
It skips a chapter that already matches, and one that was edited since the check.

The text comes from the PDF by word position: verse numbers, body text, headings
and footnote letters each have their own print size. Nothing was typed or
generated. Obvious misprints in the book are kept as printed.

## The 3,162 differing verses

Not changed. Some may be deliberate corrections. The CSV shows the app's wording
beside the printed wording, for a person to decide.

## Do not generate Scripture

Four scripts that asked an AI model to write whole chapters and stored the result
(`seed-all-chapters`, `seed-parallel`, `seed-range`, `clean-and-continue`) were
removed, with `getChapterContent` and `getDailyVerse` in `geminiService`.
