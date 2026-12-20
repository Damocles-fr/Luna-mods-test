# Popularity Tags for Local Library: show the values in MusicBee

After the Mp3tag import, your files hold the `TIDAL_*` fields. This guide makes MusicBee show them, with the main values as bars. Example, one album (the dotted part goes up to the album's least popular song, the thick part shows how much more popular each song is):

```
Pray for Plagues     64  ┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈━━━━━━━
Black & Blue         63  ┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈━━━━━━
Medusa               60  ┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈━━━
A Lot Like Vegas     59  ┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈━━
Braille              58  ┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈━
Slow Dance           57  ┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈
```

Nothing here changes your files: these are MusicBee settings only. MusicBee allows 16 custom tags and 16 virtual tags; the bars use 4 of each.

## 1. Custom tags: the values

In MusicBee: **Edit > Preferences > Tags (1)**, then **Define New Tags…**. Create one custom tag per field you want to see. The name on the left is free (it is what MusicBee shows). The tag name in the file must be typed exactly as below, in capitals with the underscores.

| Name in MusicBee                                                                                   | Tag name in the file                                                                     | Used by the bars |
| -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ---------------- |
| `TIDAL Popularity`                                                                                 | `TIDAL_POPULARITY_WW`                                                                    | yes              |
| `TIDAL Album Popularity`                                                                           | `TIDAL_ALBUM_POPULARITY`                                                                 | yes              |
| `TIDAL Artist Popularity`                                                                          | `TIDAL_ARTIST_POPULARITY`                                                                | yes              |
| `TIDAL Artist Followers`                                                                           | `TIDAL_ARTIST_FOLLOWERS`                                                                 | yes              |
| optional: `TIDAL Key`, `TIDAL BPM`, `TIDAL Mood`, `TIDAL Explicit`, `TIDAL AI`, `TIDAL Album Type` | `TIDAL_KEY`, `TIDAL_BPM`, `TIDAL_MOOD`, `TIDAL_EXPLICIT`, `TIDAL_AI`, `TIDAL_ALBUM_TYPE` | no               |

The ids and the date (`TIDAL_TRACKID`, `TIDAL_ALBUMID`, `TIDAL_ARTISTID`, `TIDAL_POPULARITY_DATE`) are for the plugin and need no custom tag.

Define the custom tags **before** the first import if you can. Files read by MusicBee before a custom tag existed may show it empty until MusicBee reads them again (rescan).

## 2. Virtual tags: the bars

In the same window, create 4 virtual tags (names are free, e.g. `Popularity`, `Album popularity`, `Artist popularity`, `Artist followers`). Paste each formula **in one piece**, from `$If` to the last `)`: the long strings of `┈`, `━` and digits are part of it. The names between `<` and `>` must be the names of your custom tags from step 1.

Song popularity (dotted up to the album's least popular song):

```
$If(<TIDAL Popularity>="","",$If(<TIDAL Popularity>="0","─",$Left("┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈",$Left($CutLeft("0001010101010101010102020202020202020202030303030303030303030404050506060707080809101112131415161718192021222324252627282930313233343536373839404041414242434344444545454545464646464647474747474848484848",$Mul($Min(<TIDAL Popularity>,<Album>),2)),2))$Left("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",$Sub($Left($CutLeft("0001010101010101010102020202020202020202030303030303030303030404050506060707080809101112131415161718192021222324252627282930313233343536373839404041414242434344444545454545464646464647474747474848484848",$Mul(<TIDAL Popularity>,2)),2),$Left($CutLeft("0001010101010101010102020202020202020202030303030303030303030404050506060707080809101112131415161718192021222324252627282930313233343536373839404041414242434344444545454545464646464647474747474848484848",$Mul($Min(<TIDAL Popularity>,<Album>),2)),2)))))
```

If this one shows nothing or an error (it uses `$Min` to find the album's least popular song), use the same bar without the dotted part:

```
$If(<TIDAL Popularity>="","",$If(<TIDAL Popularity>="0","─",$Left("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",$Left($CutLeft("0001010101010101010102020202020202020202030303030303030303030404050506060707080809101112131415161718192021222324252627282930313233343536373839404041414242434344444545454545464646464647474747474848484848",$Mul(<TIDAL Popularity>,2)),2))))
```

Album popularity:

```
$If(<TIDAL Album Popularity>="","",$If(<TIDAL Album Popularity>="0","─",$Left("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",$Left($CutLeft("0001010101010101010102020202020202020202030303030303030303030404050506060707080809101112131415161718192021222324252627282930313233343536373839404041414242434344444545454545464646464647474747474848484848",$Mul(<TIDAL Album Popularity>,2)),2))))
```

Artist popularity:

```
$If(<TIDAL Artist Popularity>="","",$If(<TIDAL Artist Popularity>="0","─",$Left("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",$Left($CutLeft("0001010101010101010102020202020202020202030303030303030303030404040404040404040405050606070708080909101011111213141516171819202122232425262728293031323334353637383940414243444444454545464646474747484848",$Mul(<TIDAL Artist Popularity>,2)),2))))
```

Artist followers:

```
$If(<TIDAL Artist Followers>="","",$If(<TIDAL Artist Followers>="0","─",$Left("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",$Left($CutLeft("00000000000000000000000101010101010101010002040506070708080900101213141515161616001820212222232424240026282930303131323200343537373839394040004243444546474747480048484848484848484800484848484848484848",$Mul($Add($Mul($Len(<TIDAL Artist Followers>),10),$Left(<TIDAL Artist Followers>,1)),2)),2))))
```

## 3. Columns

Right-click a column header of the track list, open the list of displayed fields, and add the virtual tags (and the custom tags you want as numbers). Widen the columns so the bars are not cut: they can reach 48 segments.

## What the bars show

A bar is 0 to 48 segments. A value of 0 shows a thin line `─`. A file without the value shows nothing (MusicBee may show its "Unknown" label, which is correct: the song was not found on TIDAL).

Most songs have a TIDAL score between 40 and 70, so that zone gets the most detail: **one segment per point**, so even a 1-point difference shows. Scores that are rare get fewer segments:

| Song and album score | Points per segment | Segments    |
| -------------------- | ------------------ | ----------- |
| 1-29                 | 10                 | 1 to 3      |
| 30-39                | 2                  | 4 to 8      |
| **40-70**            | **1**              | **9 to 39** |
| 71-80                | 2                  | 40 to 44    |
| 81-100               | 5                  | 45 to 48    |

Artists score higher than songs, so the detailed zone of the artist bar is 55-85 (1 point per segment); 40-54 and 86-100 use 2 and 3 points per segment, below 40 one segment per 10 points. Followers use a logarithmic scale, about 8 segments for each ×10: 10 = 2, 1,000 = 18, 10,000 = 26, 100,000 = 34, 1 million = 42, 10 million and more = 48.

The dotted part of the song bar starts again for every album: inside an album, the thick parts compare the songs, and the whole length still gives the popularity on the library scale.

**Sorting**: the album, artist and followers bars are one character repeated, so a click on their column sorts them correctly. The song bar sorts correctly inside an album; for the whole library, sort on the `TIDAL Popularity` number column.

**How the formulas work**: each one holds a table with the number of segments for every value from 0 to 100 (2 digits per value; for followers, per number of digits and first digit), and keeps that many segments of a 48-segment line. The song bar reads the table twice: for the song, and for the album's least popular song (`$Min(<TIDAL Popularity>,<Album>)`). To change a scale, change only the table. Only MusicBee's built-in functions are used (`$If`, `$Left`, `$CutLeft`, `$Mul`, `$Add`, `$Sub`, `$Len`, `$Min`).
