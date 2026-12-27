# Ge'ez readings from the Ordo of the Ethiopian Catholic Church

Source: *Ethiopian Catholic Church Liturgical Calendar*, Bishops' Conference Liturgical
Commission, 2018 and 2019 E.C. (two PDF files found by Yosef on 27 December 2026).
742 days, 7 September 2025 – 18 September 2027. The PDFs are not in the repository:
ask the Bishops' Conference for permission first.

- List: `web/scripts/data/ordo-geez-2018-2019.json` (citations, feast names, first words of the ምስባክ, anaphora, Sunday hymn).
- Into the database: `node scripts/import-ordo-geez.mjs` (dry run), then `--apply`.
- The Amharic in the PDFs is in an old font (VG2) and was converted letter by letter.
- Psalms: the Ordo counts in the old way (its 49 is our 50) and often does not count the title as a verse.
  Each of the 292 ምስባክ was compared with the Emmaus text and given our number; the Ordo's number is kept as `ordo`.
- In Lent the Ordo prints a second, optional set of readings marked (1). Only the first set is used.

## How the readings repeat (from comparing the two years)

- Fixed days: by the Ethiopian date, the same every year.
- Sundays: by the name of the Sunday.
- From ጾመ ነነዌ to ጰራቅሊጦስ: counted from ፋሲካ.
- The year's evangelist did not change the readings between 2018 (Mark) and 2019 (Luke). Two of the four years only.

## Printing slips in the Ordo: for the priest or the Commission

| Printed | Used in the app | Why | Days |
|---|---|---|---|
| 1ዮሐ 2:28-39 | 2:28-29 | ምዕራፍ 2 29 ቍጥሮች ብቻ አሉት | 2025-11-05, 2026-11-05 |
| ቲቶ 2:1-19 | 2:1-15 | ምዕራፍ 2 15 ቍጥሮች ብቻ አሉት | 2025-11-27, 2026-11-27 |
| 1ተሰ 2:13-23 | 2:13-20 | ምዕራፍ 2 20 ቍጥሮች ብቻ አሉት | 2025-12-18, 2026-12-18 |
| ዮሐ 1:44-52 | 1:44-51 | ምዕራፍ 1 51 ቍጥሮች ብቻ አሉት | 2026-01-20, 2026-07-17, 2027-01-20, 2027-07-17 |
| ኤፌ 7:10- | left out | ኤፌሶን 7 ምዕራፍ የለውም | 2026-01-30, 2027-01-30 |
| ገላ 5:22-30 | 5:22-26 | ምዕራፍ 5 26 ቍጥሮች ብቻ አሉት | 2026-03-05, 2027-03-25 |
| 1ዮሐ 1:1-13 | 1:1-10 | ምዕራፍ 1 10 ቍጥሮች ብቻ አሉት | 2026-04-04, 2027-04-24 |
| ሐዋ 4:31-17 | 4:31-37 | የመጨረሻው ቍጥር ከመጀመሪያው ያንሳል | 2026-05-22, 2027-05-22 |
| 1ጢሞ 4:1-22 | 4:1-16 | ምዕራፍ 4 16 ቍጥሮች ብቻ አሉት | 2026-07-12, 2027-07-25 |
| 1ዮሐ 1:6-13 | 1:6-10 | ምዕራፍ 1 10 ቍጥሮች ብቻ አሉት | 2026-08-15 |
| ማቴ 11:38-42 | ማቴ 12:38-42 | ምዕራፍ 11 ቍጥር 38 የለውም፤ የዮናስ ምልክት በ12:38-42 ነው | 2026-10-05 |
| 2ጴጥ 1:19-25 | 1:19-21 | ምዕራፍ 1 21 ቍጥሮች ብቻ አሉት | 2027-02-14 |
| ምስባክ 49:9 (ወትቀውም ንግሥት በየማንከ) | መዝ. 45:10 | these words are in Psalm 44 of the old count | see the list |
| ምስባክ 85:5 (እምነ ጽዮን ይብል ሰብእ) | መዝ. 87:5 | these words are in Psalm 86 of the old count | see the list |

## The Latin rite in Ethiopia

The same book gives the Latin readings as kept in Ethiopia: Christmas on 7 January, Easter with the Ge'ez rite.
The app shows the Roman calendar as kept in the rest of the world, and keeps doing so:
Yosef decided on 27 December 2026 not to use the Latin part of the Ordo.

## Still to come

Yosef is looking for the Ordo of the other two years (2016 and 2017 E.C.). Add them the same way, then
compare all four to see whether the year's evangelist changes any reading.
