# Popularity Tags for Local Library: show the values in MusicBee

After the Mp3tag import, your files hold the `TIDAL_*` fields. This guide makes MusicBee show them, with the main values as bars. Example, one album (the dotted part goes up to the album's least popular song, the thick part shows how much more popular each song is):

```
Pray for Plagues   64 ┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈━━━━━━━━━━━━━━━━
Black & Blue       63 ┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈━━━━━━━━━━━━━━
Medusa             60 ┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈━━━━━━
A Lot Like Vegas   59 ┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈━━━━
Braille            58 ┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈━━
Slow Dance         57 ┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈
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
$If(<TIDAL Popularity>="","",$If(<TIDAL Popularity>="0","─",$Left("┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈",$Left($CutLeft("000001001001001001001001001002002002002003003003004004005005005006007007008008009010011011012013014015016017018019020021022024025026027029030031033035036038040042044046048050052054056059061064066069072074077080083085088091093096099101104107110112115118120123126128131133135137139140142143145146147149150",$Mul($Min(<TIDAL Popularity>,<Album>),3)),3))$Left("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",$Sub($Left($CutLeft("000001001001001001001001001002002002002003003003004004005005005006007007008008009010011011012013014015016017018019020021022024025026027029030031033035036038040042044046048050052054056059061064066069072074077080083085088091093096099101104107110112115118120123126128131133135137139140142143145146147149150",$Mul(<TIDAL Popularity>,3)),3),$Left($CutLeft("000001001001001001001001001002002002002003003003004004005005005006007007008008009010011011012013014015016017018019020021022024025026027029030031033035036038040042044046048050052054056059061064066069072074077080083085088091093096099101104107110112115118120123126128131133135137139140142143145146147149150",$Mul($Min(<TIDAL Popularity>,<Album>),3)),3)))))
```

If this one shows nothing or an error (it uses `$Min` to find the album's least popular song), use the same bar without the dotted part:

```
$If(<TIDAL Popularity>="","",$If(<TIDAL Popularity>="0","─",$Left("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",$Left($CutLeft("000001001001001001001001001002002002002003003003004004005005005006007007008008009010011011012013014015016017018019020021022024025026027029030031033035036038040042044046048050052054056059061064066069072074077080083085088091093096099101104107110112115118120123126128131133135137139140142143145146147149150",$Mul(<TIDAL Popularity>,3)),3))))
```

Album popularity:

```
$If(<TIDAL Album Popularity>="","",$If(<TIDAL Album Popularity>="0","─",$Left("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",$Left($CutLeft("000001001001001001001001001002002002002003003003004004005005005006007007008008009010011011012013014015016017018019020021022024025026027029030031033035036038040042044046048050052054056059061064066069072074077080083085088091093096099101104107110112115118120123126128131133135137139140142143145146147149150",$Mul(<TIDAL Album Popularity>,3)),3))))
```

Artist popularity:

```
$If(<TIDAL Artist Popularity>="","",$If(<TIDAL Artist Popularity>="0","─",$Left("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",$Left($CutLeft("000001001001001001001001001002002002002002003003003003003004004004005005005006006006007007008008009010010011012013013014015016017018019020022023024025026028029030032033035036038040042044046048050052054056059061064067069072075078081084087090093096099101104107110113116119122125128131134137140143145148150",$Mul(<TIDAL Artist Popularity>,3)),3))))
```

Artist followers:

```
$If(<TIDAL Artist Followers>="","",$If(<TIDAL Artist Followers>="0","─",$Left("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",$Left($CutLeft("000000000000000000000000000000000001001001001001001001001001000005011015017019021023024025000030036039042044046048049050000055061064067069071072074075000080085089092094096097099100000105110114117119121122123125000130135139141144145147148149000150150150150150150150150150000150150150150150150150150150",$Mul($Add($Mul($Len(<TIDAL Artist Followers>),10),$Left(<TIDAL Artist Followers>,1)),3)),3))))
```

## 3. Columns

Right-click a column header of the track list, open the list of displayed fields, and add the virtual tags (and the custom tags you want as numbers). Widen the columns so the bars are not cut: they can reach 150 segments.

## What the bars show

A bar is up to 150 segments long. A value of 0 shows a thin line `─`. A file without the value shows nothing (MusicBee may show its "Unknown" label, which is correct: the song was not found on TIDAL).

The scale is not linear: it follows how common each score is. Rare low scores get very few segments, and the more a zone matters, the more segments each point gets, so that even a 1-point difference shows where most songs are. The change from one zone to the next is gradual:

| Song and album score | Segments per point | Bar length |
| -------------------- | ------------------ | ---------- |
| 1-10                 | about 0.1          | 1-2        |
| 10-20                | 0.3                | 2-5        |
| 20-30                | 0.7                | 5-12       |
| 30-40                | 1                  | 12-22      |
| 40-50                | 1.4                | 22-36      |
| 50-60                | 2                  | 36-56      |
| 60-90                | about 2.6          | 56-135     |
| 90-100               | 1.5                | 135-150    |

Examples: 30 → 12, 50 → 36, 57 → 50, 58 → 52, 64 → 66, 70 → 83, 80 → 110, 87 → 128, 100 → 150.

The artist bar has the same shape, 10 points higher (artists score higher than songs): 40 → 15, 57 → 36, 68 → 59, 77 → 84, 89 → 119. Followers use a logarithmic scale, 25 segments for each ×10: 10 = 5, 1,000 = 55, 10,000 = 80, 100,000 = 105, 1 million = 130, 10 million and more = 150.

The dotted part of the song bar starts again for every album: inside an album, the thick parts compare the songs, and the whole length still gives the popularity on the library scale.

**Sorting**: the album, artist and followers bars are one character repeated, so a click on their column sorts them correctly. The song bar sorts correctly inside an album; for the whole library, sort on the `TIDAL Popularity` number column.

**How the formulas work**: each one holds a table with the number of segments for every value from 0 to 100 (3 digits per value; for followers, per number of digits and first digit), and keeps that many segments of a 150-segment line. The song bar reads the table twice: for the song, and for the album's least popular song (`$Min(<TIDAL Popularity>,<Album>)`). To change a scale, change only the table. Only MusicBee's built-in functions are used (`$If`, `$Left`, `$CutLeft`, `$Mul`, `$Add`, `$Sub`, `$Len`, `$Min`).
