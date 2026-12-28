# The song of the day (የዛሬ መዝሙር)

Yosef's idea, 28 December 2026: a song for each day that answers the daily reading, above all in the Ge'ez rite.

- **How it is chosen:** a great feast, a feast of Our Lady or of the Cross has its own song. On every other day the song answers the Gospel: 211 passages of the four Gospels each have a song and one line that says why.
- **Coverage:** all 742 days of the Ge'ez Ordo, also the days of Holy Week without a Mass. The Roman readings use the same list; a Gospel that is not in it shows no song.
- **The songs** are the ones Yosef collected for the church (`raw/liturgical/hymns/songs/`); the numbers in the list are the file numbers there. The app names the song and does not show its words.
- **The psalm of the day**, right under the song, gives the reader full words: the psalm the Mass sings that day (ምስባክ), first the verses of the day, then the whole psalm, with buttons to copy (ቅዳ) and share (አጋራ). It comes from the Bible database. Psalm 119 shows the stanza of the day. The Holy Week days without a Mass have Psalm 22 (Good Friday) or 51; that choice is ours, not the Ordo's.
- **Not the same as** the line "መዝሙር፦ …" on Sundays: that is the Ge'ez hymn the Ordo itself gives.
- **AI text:** the choice of songs and the lines were made by Claude after reading the songs. A choir leader or priest should look through the list once.

Files: `web/services/day-songs.json` (the list), `web/services/daySong.ts` (the choice), the same two in `mobile/src/services/`. Test: `web/test/day-song.test.ts`.
To change a song, change its number in the list, in both copies.
