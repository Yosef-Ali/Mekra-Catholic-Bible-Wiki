# Check of the five step 3 lists

Done by Claude Desktop on 25 December 2026, with a separate reading of the PDF.
Lists: `web/scripts/data/print-headings-step3-*.json`.

**Result:** the lists are right, except for the points below.

- Headings: all 418 changes match the print.
- Paragraph marks: 995 chapters compared by the indents on the page. 970 agree
  exactly. 24 differ only because of poems, lists or a verse under a heading, and
  there the lists are right. One is wrong: Genesis 49.

## 1. Genesis 49: paragraph marks

Verses 2-27 are printed as a poem (PDF page 33) and every verse starts a line, but
only some are listed. Use `"paragraphBreaks": [1, 2, 3, ... 29]`, every verse from
1 to 29.

## 2. The 34 headings marked `misspelled`

Yosef's rule for headings: where the print clearly misspells a word, use the correct
spelling. So use the `heading` text, not the app's old words. It is the print with
the slip put right.

## 3. The 24 headings marked `maybeMisspelled`

Use the `correct` word in all 24. In Joshua 22:10 also change መሠውያ to መሠዊያ.

## 4. Ten more headings with a slip that was not marked

| Place | In the list | Use |
|---|---|---|
| Joshua 14:1 | የከናዓን | የከነዓን |
| 2 Samuel 8:15 | ሹማምት | ሹማምንት |
| 1 Chronicles 16:37 | ዘውትር | ዘወትር |
| 2 Chronicles 35:20 | ኢዮሲያስ | ኢዮስያስ |
| 1 Maccabees 10:1 | ስክንድር | እስክንድር |
| Wisdom 16:5 | ሶስተኛው | ሦስተኛው |
| Jeremiah 13:1 | መታጠቅያ | መታጠቂያ |
| Jeremiah 14:13 | ነብያትን | ነቢያትን |
| Amos 4:4 | ተግጻጽ | ተግሣጽ |
| Malachi 3:1 | መልዕክተኛ | መልእክተኛ |

## 5. Two verse words

Both corrections are right: Judges 14:4 ከፍልስጥኤማውያን, 1 Maccabees 11:40 ያዘዘውን.
