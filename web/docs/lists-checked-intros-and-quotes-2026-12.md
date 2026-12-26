# Check of the two lists: introductions and quotation marks

Checked by Claude Desktop on 26 December 2026 against the PDF, with a separate reading of it
(not `web/scripts/extract-print.py`). It answers `lists-to-check-intros-and-quotes-2026-12.md`.
**Nothing is applied.** Claude Code applies after Yosef's yes.

## 1. Quotation marks: 3,912 verses

**Result: 3,905 are right as listed. Change 7 before applying (below).**

- `new` has the marks of the print, in the same places, in every verse, except Job 14:7 and
  Habakkuk 2:19. (Acts 24:2-3, 24:20-21 and Revelation 5:9-10 were read by hand.)
- No word changes: `now` and `new` differ only in marks and the spaces beside them.
- Nothing is missing. 31,263 verses that are not in the lists were compared, using the
  backups: the marks agree with the print. The backup of Job is old, so four doubtful verses
  of Job were read on the live site: right. Not compared for lack of a backup: nine chapters
  of Job (10, 12, 14, 21, 25, 26, 29, 32, 41); Song of Songs 1, 2 and Lamentations 1, 5
  have no marks in the print.

### Wrong in the list: leave these two as they are now

| Verse | `new` in the list | Right |
|---|---|---|
| Job 14:7 | ለ“ዛፍ እንኳ … (mark inside the word) | “ለዛፍ እንኳ … (as now) |
| Habakkuk 2:19 | “ንቃ፥” ዝም | “ንቃ”፥ ዝም (as now) |

### The six `printClosesWithoutOpening` verses: apply as listed

Joshua 7:15, 22:29; Jeremiah 29:23, 29:28, 32:25, 34:5. The print **does** open these
quotations, some verses earlier. There is nothing to decide. The flag should go.

| Closes at | Opens at |
|---|---|
| Joshua 7:15 ’” | ‘ 7:13, “ 7:10 |
| Joshua 22:29 ” | “ 22:22 |
| Jeremiah 29:23 ’” | ‘ 29:21, “ 29:15 |
| Jeremiah 29:28 ’” | ‘ 29:26, “ 29:25 |
| Jeremiah 32:25 ’” | ‘ 32:17, “ 32:16 |
| Jeremiah 34:5 ’ and ” | ‘ 34:4, “ 34:2 (seen on the page, PDF 447) |

### Five verses where the print dropped a mark and the app has it (Yosef decides)

Following the print would take a needed mark away. Recommended: keep the app's marks.

| Verse | Print (`new`) | Recommended |
|---|---|---|
| Genesis 20:15 | … በወደድኸው ተቀመጥ አለ። | … በወደድኸው ተቀመጥ” አለ። |
| Isaiah 7:12 | አካዝ ግን፤ አልለምንም፤ … አልፈታተንም” አለ። | አካዝ ግን፤ “አልለምንም፤ … አልፈታተንም” አለ። |
| Jeremiah 22:8 | ጌታ በዚህች … አደረገ?” ይላሉ። | ‘ጌታ በዚህች … አደረገ?’ ይላሉ። |
| Jeremiah 23:8 | የእስራኤልን ቤት … እምላለሁ!” ይላሉ፤ | ‘የእስራኤልን ቤት … እምላለሁ!’ ይላሉ፤ |
| Matthew 13:28 | ታዲያ ሄደን … ትፈልጋለህን?” አሉት። | ‘ታዲያ ሄደን … ትፈልጋለህን?’ አሉት። |

### Seen on the way, not quotation marks

Stray signs in the app that the print does not have:

| Verse | App | Print |
|---|---|---|
| Deuteronomy 27:26 | ይበል። ።” | ይበል።” |
| Isaiah 43:7 | ሁሉ፦።” | ሁሉ።” |
| Isaiah 48:22 | ይላል፦ ጌታ | ይላል ጌታ |
| Jeremiah 5:12 | እነርሱም፦ —‘ምንም | እነርሱም፦ ‘ምንም |

Misspelled words:

| Verse | App | Right | |
|---|---|---|---|
| Numbers 16:5 | ቡሎ | ብሎ | printed so |
| Isaiah 7:3 | ወደ ላኛው | ወደ ላይኛው | the print is right |
| Revelation 5:9-10 | ለእምላካችንም | ለአምላካችንም | the print is right (ለአምላካችን) |

## 2. Book introductions

All 88 words are printed as the list says. For nine books the word is one page earlier than
`pdfPage`: Leviticus 54, Joshua 111, 1 Samuel 140, Judith 258, Esther 266, 1 Maccabees 274,
Isaiah 409, Amos 504, 1 Thessalonians 638.

### `"sure": true` (68): all right, two better changed

| Book | Print | List | Better |
|---|---|---|---|
| 2 Samuel | ፈጽሞል | ፈጽሞአል | ፈጽሟል (the same paragraph writes ፈጽሟል) |
| Hosea | የማምለክያ | የማምለኪያ | leave: -ክያ, -ምያ, -ርያ are used all through the introductions |

### `"sure": false` (20)

| Book | Print | List | Answer |
|---|---|---|---|
| Joshua | በጌልጌላ | በጌልገላ | correct |
| 1 Samuel | መልዕክቱን | መልእክቱን | correct |
| 1 Samuel | እሥራኤላውያን | እስራኤላውያን | correct, with every እሥራኤል (below) |
| 2 Samuel | መንገሱን | መንገሡን | correct |
| 1 Chronicles | ሐጎች | ሐረጎች | correct |
| 2 Chronicles | ከርኵሰት | ከርኩሰት | leave: old spelling |
| Judith | ሆሎፎርነስ | ሆሎፎርኒስ | correct, and ሆሎፎርነስም in the first paragraph |
| Esther | እንደማይገአ | እንደማይገዛ | correct |
| Esther | በሀሰትንና | በሐሰትና | correct |
| Esther | ሃማንንም | ሀማንንም | **do not apply: the wrong way round** (below) |
| 1 Maccabees | ማታቲያስ | ማታትያስ | correct, and በማታቲያስ |
| 1 Maccabees | አይሁዳን | አይሁድ | correct to **አይሁዳውያን** (letters dropped) |
| 1 Maccabees | የተገለፀው | የተገለጸው | leave: ፀ and ጸ vary |
| Job | መደምደምያ | መደምደሚያ | leave: variant |
| Psalms | የሚመሰግንባቸው | የሚመሰገንባቸው | correct |
| Proverbs | የሰለሞን | የሰሎሞን | correct |
| Wisdom | ሰለሞን | ሰሎሞን | correct |
| Hosea | የመደምደምያ | የመደምደሚያ | leave: variant |
| Mark | ፈሪሳዊያን | ፈሪሳውያን | leave: -ዊያን is used for other peoples too |
| 1 Thessalonians | በነበረም | በነበረበትም | leave: በነበረም ጊዜ is good Amharic |

- **እሥራኤል:** correct to እስራኤል everywhere. No verse writes ሥ, and the 1 Samuel
  introduction itself has እስራኤል five times. It is eight words in 1 Samuel and one
  (የእሥራኤል) in 1 Maccabees.
- **Haman:** the verses write ሃማን, 55 times. The Esther introduction mixes ሃማን, ሀማን and
  ሐማን. Make them all ሃማን.

### Misprints the list misses

| Book | PDF page | Print | Right | |
|---|---|---|---|---|
| Revelation | 671 | የሰባት **መለኮቶችንና** | የሰባት **መለከቶችንና** | changes the meaning: "deities" for "trumpets" |
| Psalms | 317 | የሚያወደሱ | የሚያወድሱ | |
| Psalms | 317 | ክብርና ወዳሴን | ክብርና ውዳሴን | |
| Isaiah | 409 | በአብዛኛውን የሚተርከው | በአብዛኛው የሚተርከው | |
| Esther | 266 | ከንጽሐን ተበዳዮች | ከንጹሓን ተበዳዮች | |
| 2 Maccabees | 289 | በኒቃሮን ሽንፈት | በኒቃኖር ሽንፈት | verses: ኒቃኖር |
| Matthew | 529 | ቤተ ክርስቲያንንን | ቤተ ክርስቲያንን | |
| Luke | 557 | መላእኩ ገብርኤል | መልአኩ ገብርኤል | |
| Acts | 588 | በጰንጠቆስጤ | በጴንጤቆስጤ | verses: ጴንጤቆስጤ |
| 1 Thessalonians | 638 | ጠቅለይ ግዛት | ጠቅላይ ግዛት | |
| 1 Timothy | 643 | የወንጌል አስተምሮንና | የወንጌል አስተምህሮንና | |

Doubtful, for Yosef:

| Book | PDF page | Print | Perhaps |
|---|---|---|---|
| Esther | 266 | የፋርስ ንጉሠ በአይሁድ | ንጉሥ, or the word ነገሥት is missing after ንጉሠ |
| 1 Corinthians | 612 | ስለ ምግባረ ብልሹነትን | ስለ ምግባረ ብልሹነት |
| 2 Maccabees | 289 | ዮሐንስ ሐርቃናም | ሒርቃኖስ (1 Maccabees introduction: ሒርቃኑስ) |
| Isaiah, Baruch | 409, 460 | ኢሳያስ | ኢሳይያስ (verses) |
| Jeremiah, Habakkuk | 431, 515 | ነብያት | ነቢያት |
| Judith | 258 | ንጉስ; የተጎንጎነ | ንጉሥ; የተጎነጎነ |
| 1 Samuel | 140 | ዐብይ | ዐቢይ (used in the same introduction) |

How they were looked for: words that no verse has, and words that differ by one letter from a
word usual in that place. The introductions were not read sentence by sentence, so a wrong
word that also makes sense could still be there.

### Outlines with verse text

- **Malachi:** right. The print has the six points listed in `keep`.
- **Ephesians:** right. The print has the four points listed in `keep`.
