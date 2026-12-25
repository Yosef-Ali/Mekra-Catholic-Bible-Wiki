# Handoff to Claude Desktop — Emmaus Bible (24 December 2026)

Repo: `/Users/mekdesyared/Mekra-Catholic-Bible-Wiki` (web app in `web/`, phone app
in `mobile/`, wiki in `wiki/`). Read `CLAUDE.md` and `AGENTS.md` first.

## Decision from Yosef

The printed Emmaus edition is the text to follow for now, minor errors included.
Its modern Amharic is easy for the new generation to understand.

## Done, do not redo

- **Step 1** (wrong, missing, cut-off, repeated text): 300 chapters, applied live
  23 Dec. Romans 1:32 completed separately.
- **Step 2** (wording and numbering): 1,009 chapters, applied live 24 Dec. All
  1,009 were read back from the public site and match the plan.
- **Repair files were corrected before use.** Step 1: three repairs removed (1 Macc
  1:9, 2 Macc 10:8, 12:16; a heading was glued on). Step 2: 16 glued headings
  removed. Do not regenerate these files without the same corrections.
- **Kept from the app, because the print drops words:** 2 Kings 25:10 (`አፈረሱ`) and
  Wisdom 11:20 (measure, number and weight). Also 151 verses marked `held` in
  `web/docs/scripture-review-2026-12.csv`.
- **Wiki:** 56 quotes in `wiki/bible` now follow the print (`9e5183d`).
- **Web app:** deployed to production 24 Dec from `f4eaeb3`.

## Who does what

Claude Desktop could not reach the database earlier. So Desktop prepares and
checks; Claude Code runs anything that writes to the database. The public API is
enough for reading: `https://fana-catholic-bible.vercel.app/api/books`, then
`/api/chapters/<bookId>/<chapter>`.

## Tasks for Claude Desktop, in order

1. **DONE 24 Dec: applied live and read back, 19 of 19.** ~~19 chapters step 2 skipped.~~ One verse in each no longer matched the July
   backup: Genesis 3:5, 27:22, 37:20, 45:28, 47:4; Exodus 7:9; Joshua 7:3, 10:41;
   Ezra 5:15; Jeremiah 25:33, 31:10, 50:15; Matthew 12:48; Mark 12:36; Luke 15:19,
   18:40, 19:26; Acts 5:20; Hebrews 7:17. The live text of each is the July text
   plus a missing ending, probably from the 4 July tail-completion script
   (`log.md`), not a hand correction. Show Yosef live beside print. If he agrees,
   update only those verses' `was` marks in `web/scripts/data/print-wording-2026-12.json`
   (use `mark()` from `web/scripts/lib/repair-from-print.mjs`). Then Claude Code
   does the dry run and, after Yosef's yes, the apply.
   **24 Dec, Desktop:** Yosef saw all 19 beside the print and chose the print for
   every one. The 19 `was` marks are updated; nothing else in the file changed.
   Expected dry run (`--step 2`): 19 chapters to change, 0 left alone because of an
   edit. Words the print drops are in `web/docs/notes-for-the-priest.md`; do not
   add them to the app. Claude Code applied them on his yes
   (125 verses in all). Next: task 2.
2. **DONE 24 Dec.** ~~Four wiki notes that discuss a verse no longer quoted.~~ 1 Kings 3:6 (needs
   3:9), Genesis 12:1 (12:3), Wisdom 3:1 (3:4), Wisdom 6:17 (6:20). Propose adding
   the second verse, copied from the print. Baruch 3:38: the print says "she
   appeared" (wisdom), while the note calls it an Incarnation prophecy; ask Yosef.
   **24 Dec, Desktop:** now quoted: 1 Kings 3:6, 9; Genesis 12:1, 3; Wisdom 3:1-4;
   Wisdom 6:17-20. Yosef chose the print for Baruch 3:38, so the note now says it is
   Wisdom who appeared. The print of Wisdom 6:20 says "self-mastery", not "a
   kingdom"; it is in `web/docs/notes-for-the-priest.md`. Next: task 3.
3. **Old quotes outside `wiki/bible`:** Hebrews 12:1-2 in
   `wiki/apologetics/praying-to-saints.md`, Mark 1:15 in `wiki/themes/kingdom-of-god.md`,
   Matthew 16:18 in `wiki/apologetics/pope-primacy.md`. Only these three were found by
   matching old wording; quotes in the rest of `wiki/` were never checked against
   the print. Check them all and list the differences.
   **25 Dec, Desktop:** all checked; list in `web/docs/wiki-quotes-outside-bible-2026-12.csv`
   (line numbers are from before the repair). Of 371 quoted verses, 188 were not the
   printed text, many of them invented Amharic under a real reference. All 188 now
   follow the print, on 78 pages. The 124 small differences and
   23 quotes with no reference also follow the print now. 150 quotes inside
   sentences follow it as well. Left: prayers or sayings of saints in broken Amharic
   (e.g. `wiki/figures/Thomas-Aquinas.md`), which the print cannot fix.
   **For Claude Code, after Yosef's yes:** the live app still serves the old wiki text
   (`/api/wiki?slug=apostolic-succession` had it on 24 Dec). Sync the changed pages.
   **Figure pages in broken Amharic (14): DONE 25 Dec.** Yosef asked for each to be
   rewritten in simple Amharic from the print and `raw/` only, marked as AI
   translation (`**Translation source:**` field and a visible note). They need the
   same database sync.
4. **55 quotes marked "small differences"** in `web/docs/wiki-quotes-2026-12.csv`:
   DONE 25 Dec. All follow the print; Isaiah 9:6 is now cited as 9:5, as the print
   numbers it. Ten broken lines on other pages were replaced from the Compendium or
   the print, or taken out. They need the same database sync.
5. **A short list for the priest:** the 151 held verses, the two verses above, and
   likely misprints such as `እነደዚህ` and `ኅጢአት` in Hebrews 12:1. App text beside
   print, one page per book.
6. **Derived data:** find out whether search, embeddings or saved audio still hold
   the old Bible text. Not checked.
7. **`web/server/routes/pipeline.ts`** gives type errors in the Vercel build log.
   The build still succeeds, and local `tsc` is clean.
8. **Phone app:** the fixes in `4bdbd4e` need a new build and a test on a real phone.

## Rules

- Never write or "correct" a verse yourself. Copy it from the print.
- Never edit `raw/`. Show Yosef the changes before committing wiki edits.
- No database write, push or deploy without his yes.
- When extracting from the PDF, check that a verse does not end with the next
  section's heading. This fault was found twice.
- `HANDOFF-claude-code.md` has uncommitted edits from an earlier session. Leave it.

## Undo

Backups are in `web/backups/`, only on this Mac and not in git. From `web/`, undo
step 2 **before** step 1, since they share chapters (newest backup first). Each undo also overwrites
later edits to those chapters.

    node scripts/repair-from-print.mjs --undo backups/before-print-repair-2026-12-24T09-02-08-493Z.json   # step 2, last 19 chapters
    node scripts/repair-from-print.mjs --undo backups/before-print-repair-2026-12-24T08-23-29-995Z.json   # step 2
    node scripts/repair-from-print.mjs --undo backups/before-romans-1-32-2026-12-23T16-24-49-322Z.json    # Romans 1
    node scripts/repair-from-print.mjs --undo backups/before-print-repair-2026-12-23T16-14-40-843Z.json   # step 1
