# Popularity Tags for Local Library: show the values in MusicBee

After the Mp3tag import, your files hold the `TIDAL_*` fields. This guide makes MusicBee show them, with the main values as bars. Example, one album (the dotted part goes up to the album's least popular song, the thick part shows how much more popular each song is):

```
Pray for Plagues   64 ┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈━━━━━━━━━━━━━━━
Black & Blue       63 ┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈━━━━━━━━━━━━━
Medusa             60 ┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈━━━━━━
A Lot Like Vegas   59 ┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈━━━━
Braille            58 ┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈━━
Slow Dance         57 ┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈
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
$If(<TIDAL Popularity>="","",$If(<TIDAL Popularity>="0","─",$Left("┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈",$Left($CutLeft("000001001001001001001001001001001001001001001001001001001001001001001001001002002002003003003004004005006006007008008009010011012013015016017018020021023025026028030031033035037039041043045048050052054056059061063065068070072074077079081083085088090092094096098100101103104106107108109109110110111112112",$Mul($Min(<TIDAL Popularity>,<Album>),3)),3))$Left("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",$Sub($Left($CutLeft("000001001001001001001001001001001001001001001001001001001001001001001001001002002002003003003004004005006006007008008009010011012013015016017018020021023025026028030031033035037039041043045048050052054056059061063065068070072074077079081083085088090092094096098100101103104106107108109109110110111112112",$Mul(<TIDAL Popularity>,3)),3),$Left($CutLeft("000001001001001001001001001001001001001001001001001001001001001001001001001002002002003003003004004005006006007008008009010011012013015016017018020021023025026028030031033035037039041043045048050052054056059061063065068070072074077079081083085088090092094096098100101103104106107108109109110110111112112",$Mul($Min(<TIDAL Popularity>,<Album>),3)),3)))))
```

If this one shows nothing or an error (it uses `$Min` to find the album's least popular song), use the same bar without the dotted part:

```
$If(<TIDAL Popularity>="","",$If(<TIDAL Popularity>="0","─",$Left("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",$Left($CutLeft("000001001001001001001001001001001001001001001001001001001001001001001001001002002002003003003004004005006006007008008009010011012013015016017018020021023025026028030031033035037039041043045048050052054056059061063065068070072074077079081083085088090092094096098100101103104106107108109109110110111112112",$Mul(<TIDAL Popularity>,3)),3))))
```

Album popularity:

```
$If(<TIDAL Album Popularity>="","",$If(<TIDAL Album Popularity>="0","─",$Left("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",$Left($CutLeft("000001001001001001001001001001001001001001001001001001001001001001001001001002002002003003003004004005006006007008008009010011012013015016017018020021023025026028030031033035037039041043045048050052054056059061063065068070072074077079081083085088090092094096098100101103104106107108109109110110111112112",$Mul(<TIDAL Album Popularity>,3)),3))))
```

Artist popularity:

```
$If(<TIDAL Artist Popularity>="","",$If(<TIDAL Artist Popularity>="0","─",$Left("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",$Left($CutLeft("000001001001001001001001001001001001001001001001001001001001001001001001001001001001001001001001001002002002003003003004004005005006006007008008009010011012013015016017019020022023025027028030032034036038040042044047049051054056058061063066068070073075078080083085087090092094096099101103105107109110112",$Mul(<TIDAL Artist Popularity>,3)),3))))
```

Artist followers:

```
$If(<TIDAL Artist Followers>="","",$If(<TIDAL Artist Followers>="0","─",$Left("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",$Left($CutLeft("000000000000000000000000000000000001001001001001001001001001000004008011013015016017018019000023027030032033035036037038000041045048050052053054055056000060064067069070072073074075000078082085087089090091092093000097101104106107109110111112000112112112112112112112112112000112112112112112112112112112",$Mul($Add($Mul($Len(<TIDAL Artist Followers>),10),$Left(<TIDAL Artist Followers>,1)),3)),3))))
```

## 3. Columns

Right-click a column header of the track list, open the list of displayed fields, and add the virtual tags (and the custom tags you want as numbers). Widen the columns so the bars are not cut: they can reach 112 segments.

## What the bars show

A bar is up to 112 segments long. A value of 0 shows a thin line `─`. A file without the value shows nothing (MusicBee may show its "Unknown" label, which is correct: the song was not found on TIDAL).

The scale is not linear: it follows how common each score is. Rare low scores take almost no room, and where most songs are, each point gets up to 2 segments or more, so that even a 1-point difference shows. The change from one zone to the next is gradual:

| Song and album score | Segments per point | Bar length |
| -------------------- | ------------------ | ---------- |
| 1-25                 | almost 0           | 1-2        |
| 25-30                | 0.2                | 2-3        |
| 30-40                | 0.7                | 3-10       |
| 40-50                | 1.3                | 10-23      |
| 50-60                | 1.8                | 23-41      |
| 60-80                | 2.2                | 41-85      |
| 80-90                | 1.9                | 85-104     |
| 90-100               | 0.8                | 104-112    |

Examples: 30 → 3, 40 → 10, 50 → 23, 57 → 35, 58 → 37, 64 → 50, 70 → 63, 80 → 85, 87 → 100, 100 → 112.

The artist bar has the same shape, 10 points higher (artists score higher than songs): 40 → 4, 57 → 20, 68 → 40, 77 → 61, 89 → 90. Followers use a logarithmic scale, about 18 segments for each ×10: 10 = 4, 1,000 = 41, 10,000 = 60, 100,000 = 78, 1 million = 97, 10 million and more = 112.

The dotted part of the song bar starts again for every album: inside an album, the thick parts compare the songs, and the whole length still gives the popularity on the library scale.

**Sorting**: the album, artist and followers bars are one character repeated, so a click on their column sorts them correctly. The song bar sorts correctly inside an album; for the whole library, sort on the `TIDAL Popularity` number column.

**How the formulas work**: each one holds a table with the number of segments for every value from 0 to 100 (3 digits per value; for followers, per number of digits and first digit), and keeps that many segments of a 112-segment line. The song bar reads the table twice: for the song, and for the album's least popular song (`$Min(<TIDAL Popularity>,<Album>)`). To change a scale, change only the table. Only MusicBee's built-in functions are used (`$If`, `$Left`, `$CutLeft`, `$Mul`, `$Add`, `$Sub`, `$Len`, `$Min`).
