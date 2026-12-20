# Popularity Tags for Local Library: show the values in MusicBee

After the Mp3tag import, your files hold the `TIDAL_*` fields. This guide makes MusicBee show them, with the main values as bars:

```
Supermassive Black Hole   ━━━━━━━━━━━━━━━━━━━━
Lola                      ━━━━━━━━━━━━━━━━━
Strangers                 ━━━━━━━━━━━━━━
Apeman                    ━━━━━━━━━━━
The Moneygoround          ━━━━━━━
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

In the same window, create 4 virtual tags (names are free, e.g. `Popularity`, `Album popularity`, `Artist popularity`, `Artist followers`). Paste each formula **in one piece**, from `$If` to the last `)`: the long strings of `━` and of digits are part of it. The names between `<` and `>` must be the names of your custom tags from step 1.

Song popularity:

```
$If(<TIDAL Popularity>="","",$If(<TIDAL Popularity>="0","─",$Left("━━━━━━━━━━━━━━━━━━━━",$Left($CutLeft("0001010101010101010102020202020202020202030303030303030303030303040404050505050606060707070808080809090910101011111111121212131313141414141515151616161717171718181919191919191919192020202020202020202020",$Mul(<TIDAL Popularity>,2)),2))))
```

Album popularity:

```
$If(<TIDAL Album Popularity>="","",$If(<TIDAL Album Popularity>="0","─",$Left("━━━━━━━━━━━━━━━━━━━━",$Left($CutLeft("0001010101010101010102020202020202020202030303030303030303030303040404050505050606060707070808080809090910101011111111121212131313141414141515151616161717171718181919191919191919192020202020202020202020",$Mul(<TIDAL Album Popularity>,2)),2))))
```

Artist popularity:

```
$If(<TIDAL Artist Popularity>="","",$If(<TIDAL Artist Popularity>="0","─",$Left("━━━━━━━━━━━━━━━━━━━━",$Left($CutLeft("0001010101010101010102020202020202020202030303030303030303030404040404040404040404040505050506060606070707080808080909090910101011111111121212121313131414141415151515161616171717171818181819192020202020",$Mul(<TIDAL Artist Popularity>,2)),2))))
```

Artist followers:

```
$If(<TIDAL Artist Followers>="","",$If(<TIDAL Artist Followers>="0","─",$Left("━━━━━━━━━━━━━━━━━━━━",$Left($CutLeft("00000000000000000000000101010101010101010001010102020202030300030405050506060606000708080809090909100010111212121213131300141415151616161616001718181919192020200020202020202020202000202020202020202020",$Mul($Add($Mul($Len(<TIDAL Artist Followers>),10),$Left(<TIDAL Artist Followers>,1)),2)),2))))
```

## 3. Columns

Right-click a column header of the track list, open the list of displayed fields, and add the virtual tags (and the custom tags you want as numbers).

## What the bars show

A bar is 0 to 20 segments `━`. A value of 0 shows a thin line `─`. A file without the value shows nothing (MusicBee may show its "Unknown" label, which is correct: the song was not found on TIDAL).

TIDAL scores are bunched: most songs are between 30 and 80. So the scales are stretched where the songs are, and stay coarser near 0 and 100:

| Bar               | Scale                                                                                                                                         |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Song, album       | 0-29: 1 segment per 10 points (1 to 3) · 30-80: 3 to 18 segments (about 3.3 points each) · 81-89: 19 · 90-100: 20                             |
| Artist popularity | 0-39: 1 segment per 10 points (1 to 4) · 40-95: 4 to 19 segments (about 3.7 points each) · 96-100: 20. Artists score higher than songs        |
| Artist followers  | Logarithmic, about 3.4 segments for each ×10: 30 or fewer = 1, 1,000 = 7, 10,000 = 10, 100,000 = 14, 1 million = 17, 10 million and more = 20 |

Examples: song 42 → 7 segments, 53 → 10, 77 → 17; artist 57 → 9, 89 → 17; followers 2,810 → 8, 360,000 → 15.

**Sorting**: a bar is one character repeated, so a click on its column sorts it correctly, by segment. For the exact order, sort on the number column.

**How the formulas work**: each one holds a table with the number of segments for every value from 0 to 100 (2 digits per value; for followers, per number of digits and first digit), and keeps that many segments of a 20-segment line. To change a scale, change only the table. Only MusicBee's built-in functions are used (`$If`, `$Left`, `$CutLeft`, `$Mul`, `$Add`, `$Len`).
