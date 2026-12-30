# Live pages that are mostly English

Made by Claude Code on 30 December 2026 for Claude Desktop. Yosef saw that the ቅዳሴ page,
opened from the front page, is almost all English. These are the other pages like it.

**How it was counted:** every page of `wiki/` except `wiki/bible/` was checked. A page is here
when its text, without the title and the bold lines at the top, has more Latin letters than
Amharic ones. That is 58 pages besides `liturgical/qidase.md`. All of them are live.

**What is needed:** church Amharic text for the pages Yosef wants to keep. Claude Code checks
the quotes and updates the live wiki only after Yosef's yes. The English heading (`# …`) stays.

**Order proposed:** first ቅዳሴ (a separate message), then table 1, then table 2. Table 3 needs a
decision from Yosef before anybody writes.

## 1. Concept pages with one English sentence (15)

They have no Amharic at all below the title, and readers see the line "This page is a stub
created to resolve incoming wiki links". That line and `**Status:** stub` should go. They also
have no `**Amharic:**` and no `**Compendium Q:**` line. The Compendium numbers were found by a
search for the word in `scripts/data/compendium-qa.json`; please check that they fit.

| File in `wiki/concepts/` | English now | Pages that link here | Compendium Q | Note |
|---|---|---|---|---|
| `ፍትሕ.md` | Justice | 2 | 411, 518 |  |
| `ቤተሰብ.md` | Family | 4 | 350, 456–458, 462 |  |
| `ሰንበት.md` | Sabbath / Lord's Day | 4 | 450–454 |  |
| `መስዋዕት.md` | Sacrifice | 3 | 120, 122, 280 | The Compendium writes both መስዋዕት and መሥዋዕት. |
| `እውነት.md` | Truth | 3 | 41, 521, 522 |  |
| `ቅዱሳን-ሱታፌ.md` | Communion of Saints | 3 | 194, 195 | The Compendium says የቅዱሳን ሱታፌ. |
| `ንጽሕና.md` | Purity | 3 | 491–494, 529, 530 |  |
| `መለኮታዊ-ክብካቤ.md` | Divine Providence | 3 | 55, 56 | The Compendium says መለኮታዊ ጥበቃ, not ክብካቤ. |
| `ትሕትና.md` | Humility | 2 | answers of 28, 390, 530, 552, 553, 574, 582 | No question of its own. |
| `መንጻት.md` | Purification | 2 | 210, 211 | The Compendium says የንስሐ ቦታ. `apologetics/purgatory.md` is already on this subject. |
| `ድል.md` | Victory | 1 | answers of 108, 122, 125, 206, 209, 212, 314 | No question of its own. |
| `የተፈጥሮ-ሕግ.md` | Natural Law | 1 | 416, 418 | Q416 says የተፈጥሮ ግብረገባዊ ሕግ. |
| `ራእይ.md` | Revelation | 0 | 7–9, 11, 40 | The Compendium says መገለጥ in these questions. ራእይ can also be read as "vision". |
| `የጋራ-ጥቅም.md` | Common Good | 0 | 407–410 |  |
| `የእግዚአብሔር ስም.md` | The Name of God | 0 | 38, 40, 447, 588, 589 |  |

## 2. Other pages for readers (5)

| File | English share | English words | Note |
|---|---|---|---|
| `concepts/ጸጋ.md` | 52% | 64 | The main text is Amharic. Only the word history is English. |
| `concepts/ፍቅር.md` | 53% | 69 | The main text is Amharic. Only the word history is English. |
| `glossary/terms.md` | 90% | 200 | A table of words with English meanings. Only the third column (Context) could be put in Amharic. |
| `qa/2026-04-09-holy-thursday.md` | 78% | 264 | Begins "Today (April 9, 2026)", so it is out of date for a reader in another year. |
| `themes/ethiopian-catholic-history.md` | 98% | 1466 | The longest one. It has names, dates and numbers, so a priest or a book should confirm them. |

## 3. Catholic and Orthodox pages (37): Yosef decides first

All 37 pages of `wiki/comparative/` are English, and all carry this line: "AI-generated —
non-Catholic positions not from the Compendium; pending review". What they say about the
Orthodox Tewahedo Church has no source, so putting it in Amharic would spread it unchecked.

An example, `baptism.md`: it says the Orthodox Church baptises again those who left the faith and
came back, and also that each Church recognises the other's baptism. It should be checked.

- [ ] Keep them live in English as they are
- [x] (Yosef, 30 December 2026) Take them off the live wiki until a priest has read them (files kept in `web/docs/held-pages/`)
- [ ] Write only the Catholic part in Amharic, from the Compendium

| File in `wiki/comparative/` | Amharic title | English words |
|---|---|---|
| `mary.md` | ማርያም | 807 |
| `papacy.md` | ሊቀ ጳጳስነት | 738 |
| `eucharist.md` | ቁርባን | 708 |
| `baptism.md` | ጥምቀት | 614 |
| `holy-spirit.md` | መንፈስ ቅዱስ | 315 |
| `anointing-of-the-sick.md` | የሕሙማን ቅባት | 290 |
| `jesus-christ-incarnation.md` | ኢየሱስ ክርስቶስ፡ ሥጋ መልበስ | 273 |
| `forgiveness-resurrection-eternal-life.md` | ይቅርታ ትንሣኤ ዘላለማዊ ሕይወት | 266 |
| `holy-orders.md` | ክህነት | 262 |
| `the-creed.md` | የእምነት ምስክርነት | 250 |
| `prayer-combat.md` | የጸሎት ውጊያ | 247 |
| `ascension-and-judgment.md` | ዕርገትና ፍርድ | 246 |
| `confirmation.md` | ሜሮን | 242 |
| `the-lords-prayer.md` | የጌታ ጸሎት | 242 |
| `man-and-the-fall.md` | ሰውና የሰው ልጅ መውደቅ | 238 |
| `faith-and-revelation.md` | እምነትና መገለጥ | 237 |
| `the-church.md` | ቤተክርስቲያን | 234 |
| `fifth-commandment.md` | አምስተኛይቱ ትእዛዝ | 232 |
| `passion-death-resurrection.md` | ሕማም ሞትና ትንሣኤ | 230 |
| `virtues.md` | በጎ ምግባራት | 228 |
| `first-three-commandments.md` | ሦስቱ የመጀመሪያ ትእዛዛት | 221 |
| `human-dignity.md` | የሰው ክብር | 217 |
| `moral-law-and-grace.md` | የሞራል ሕግና ጸጋ | 216 |
| `eighth-commandment.md` | ስምንተኛይቱ ትእዛዝ | 215 |
| `sixth-and-ninth-commandments.md` | ስድስተኛይቱና ዘጠነኛይቱ ትእዛዛት | 212 |
| `marriage.md` | ተክሊል | 209 |
| `seventh-and-tenth-commandments.md` | ሰባተኛይቱና አሥረኛይቱ ትእዛዛት | 205 |
| `society-and-justice.md` | ማህበረሰብና ፍትሕ | 201 |
| `gospel-and-culture.md` | ወንጌልና ባህል | 197 |
| `morality-and-conscience.md` | ግብረ ገብነትና ኅሊና | 197 |
| `penance.md` | ንስሐና ዕርቅ | 197 |
| `god-the-father-creator.md` | እግዚአብሔር አብ ፈጣሪ | 192 |
| `sin.md` | ኃጢአት | 188 |
| `fourth-commandment.md` | አራተኛይቱ ትእዛዝ | 177 |
| `sacramental-order.md` | የምሥጢራት ሥርዓት | 176 |
| `prayer-in-christian-life.md` | ጸሎት በክርስቲያን ሕይወት | 174 |
| `sacramentals-and-funerals.md` | ምሥጢራዊ ምልክቶችና ሥርዓተ ቀብር | 166 |

## 4. One work note (1)

`qa/2026-07-03-luke-1-69-qend-not-typo.md` is a note about checking the print, half in Amharic.
It is like the four notes Yosef took off the live wiki on 28 December 2026. It needs no Amharic.
`qa/2026-07-03-judith-yodit-not-typo.md` is the same kind of note, mostly in Amharic, and links to it.

- [x] (Yosef, 30 December 2026) Take both off too, and keep the files in `web/docs/held-pages/qa/`
