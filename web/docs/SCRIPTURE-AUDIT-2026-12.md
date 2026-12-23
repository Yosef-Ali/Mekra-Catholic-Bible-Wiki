# Bible text compared with the printed Emmaus edition (December 2026)

All 1,328 chapters in the 4 July 2026 database backup were compared, verse by
verse, with the PDF of the printed book. Ten chapters were also checked on the
live site on 23 December and matched the backup.

## Step 1: wrong, missing, cut off or repeated text (307 chapters)

| Problem | Where |
|---|---|
| A different book's text (19 chapters) | Malachi 1-4 (Matthew 1-4), Sirach 8-11 (Isaiah 8-11), Sirach 12-18 (Wisdom 12-18), Zephaniah 2-3 (Habakkuk 2-3), 2 Maccabees 7-8 (Job 7-8) |
| Not Scripture (1) | Revelation 1: the printed book's index |
| Lines that do not belong there (5) | Sirach 1 (introduction to Isaiah), Sirach 2 (end of Sirach 1), Matthew 2 (Acts 2), Matthew 3 (Malachi 3:18), Genesis 8 (two stray lines) |
| Missing verses (19) | e.g. Matthew 5:43-48, Matthew 7:25-29, 1 Corinthians 1:1-9, 1 Kings 20:28-43, 2 Maccabees 6:8-31 |
| The same verse shown twice or more (27) | e.g. Acts 17:19-20, Job 38, Psalm 106 |
| Part of a verse missing (276 verses, most in chapters with no other fault) | e.g. Luke 10:21, Jeremiah 14:22, 2 Samuel 23:20 |

Apart from the 21 chapters replaced whole (the first two rows and 2 Maccabees 6),
only the faulty verses change. Every other verse stays exactly as it is.

## Step 2: wording and numbering (a decision for a person)

`scripture-review-2026-12.csv` lists every verse whose wording differs from the
print, the app's text beside the printed text. Many are clear mistakes in the
app, some are free rewording. Step 2 would set them to the printed wording and
the printed verse numbers. The rows marked "held" are never changed by either
step: there the print itself looks like the misprint, or the verse was decided
by hand in July (Luke 1:53, Genesis 16:10-11).

After both steps the app would match the printed book except for the held verses.

## Running it

From `web/`:

```
node scripts/repair-from-print.mjs                      # step 1, dry run
node scripts/repair-from-print.mjs --show "Matthew 5"   # read the new verses
node scripts/repair-from-print.mjs --apply              # step 1: backup, then write
node scripts/repair-from-print.mjs --step 2             # step 2, dry run
node scripts/repair-from-print.mjs --undo backups/<file>
```

It writes to the live database: the site changes at once, with no deploy. A verse
that was edited since the check is reported and left alone. Run step 1 first.

## Where the text comes from

`scripts/extract-print.py` reads the PDF by the position and size of every word.
Nothing was typed or generated, and misprints are kept as printed. In stretched
lines the print spreads letters apart; the script joins them by comparing the
gaps in each line. (The first version of the repair file missed that, so ten
verses such as Matthew 7:1 had broken words. It was never applied.)

## Do not generate Scripture

Four scripts that asked an AI model to write whole chapters and stored the result
(`seed-all-chapters`, `seed-parallel`, `seed-range`, `clean-and-continue`) were
removed, with `getChapterContent` and `getDailyVerse` in `geminiService`.
