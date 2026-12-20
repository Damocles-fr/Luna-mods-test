# Popularity Tags for Local Library: show the values in MusicBee

After the Mp3tag import, your files hold the `TIDAL_*` fields. This guide makes MusicBee show them, with the main values as bars. Example, one album (the dotted part goes up to the album's least popular song, the thick part shows how much more popular each song is):

```
Pray for Plagues   64 ┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈━━━━━━━━━━━
Black & Blue       63 ┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈━━━━━━━━━━
Medusa             60 ┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈━━━━━
A Lot Like Vegas   59 ┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈━━━
Braille            58 ┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈━━
Slow Dance         57 ┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈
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

Song popularity (dotted up to the album's least popular song; a song alone in its album gets a full bar):

```
$If(<TIDAL Popularity>="","",$If(<TIDAL Popularity>="0","─",$Left($If($Count(<Album>)="1","━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━","┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈"),$Left($CutLeft("0001010101010101010101010101010101010101010101010101010202020303030404050506060708080910111213141516171820212224252628293132343637394142444647495152545658596162646667697072737576777879808181828283838484",$Mul($Min(<TIDAL Popularity>,<Album>),2)),2))$Left("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",$Sub($Left($CutLeft("0001010101010101010101010101010101010101010101010101010202020303030404050506060708080910111213141516171820212224252628293132343637394142444647495152545658596162646667697072737576777879808181828283838484",$Mul(<TIDAL Popularity>,2)),2),$Left($CutLeft("0001010101010101010101010101010101010101010101010101010202020303030404050506060708080910111213141516171820212224252628293132343637394142444647495152545658596162646667697072737576777879808181828283838484",$Mul($Min(<TIDAL Popularity>,<Album>),2)),2)))))
```

If this one shows nothing or an error (it uses `$Min` to find the album's least popular song and `$Count` to count the album's songs), use the same bar without the dotted part:

```
$If(<TIDAL Popularity>="","",$If(<TIDAL Popularity>="0","─",$Left("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",$Left($CutLeft("0001010101010101010101010101010101010101010101010101010202020303030404050506060708080910111213141516171820212224252628293132343637394142444647495152545658596162646667697072737576777879808181828283838484",$Mul(<TIDAL Popularity>,2)),2))))
```

Album popularity:

```
$If(<TIDAL Album Popularity>="","",$If(<TIDAL Album Popularity>="0","─",$Left("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",$Left($CutLeft("0001010101010101010101010101010101010101010101010101010202020303030404050506060708080910111213141516171820212224252628293132343637394142444647495152545658596162646667697072737576777879808181828283838484",$Mul(<TIDAL Album Popularity>,2)),2))))
```

Artist popularity:

```
$If(<TIDAL Artist Popularity>="","",$If(<TIDAL Artist Popularity>="0","─",$Left("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",$Left($CutLeft("0001010101010101010101010101010101010101010101010101010101010101010101020202020303030404050506060708080910111213141516171920212324262729303233353738404244464749515355565860626465676971727476777980828384",$Mul(<TIDAL Artist Popularity>,2)),2))))
```

Artist followers:

```
$If(<TIDAL Artist Followers>="","",$If(<TIDAL Artist Followers>="0","─",$Left("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",$Left($CutLeft("00000000000000000000000101010101010101010003070910111213141500172022242526272828003134363839404142420045485052535455555600596264656768686970007376787980818283840084848484848484848400848484848484848484",$Mul($Add($Mul($Len(<TIDAL Artist Followers>),10),$Left(<TIDAL Artist Followers>,1)),2)),2))))
```

## 3. Columns

Right-click a column header of the track list, open the list of displayed fields, and add the virtual tags (and the custom tags you want as numbers). Widen the columns so the bars are not cut: they can reach 84 segments.

## What the bars show

A bar is up to 84 segments long. A value of 0 shows a thin line `─`. A file without the value shows nothing (MusicBee may show its "Unknown" label, which is correct: the song was not found on TIDAL).

The scale is not linear: it follows how common each score is. Rare low scores take almost no room, and where most songs are, each point gets the most segments, so that even a 1-point difference shows. The change from one zone to the next is gradual:

| Song and album score | Segments per point | Bar length |
| -------------------- | ------------------ | ---------- |
| 1-25                 | almost 0           | 1          |
| 25-40                | 0.5                | 1-8        |
| 40-50                | 0.9                | 8-17       |
| 50-60                | 1.4                | 17-31      |
| 60-80                | 1.65               | 31-64      |
| 80-90                | 1.4                | 64-78      |
| 90-100               | 0.6                | 78-84      |

Examples: 30 → 3, 40 → 8, 50 → 17, 57 → 26, 58 → 28, 64 → 37, 70 → 47, 80 → 64, 87 → 75, 100 → 84.

The artist bar has the same shape, 10 points higher (artists score higher than songs): 40 → 3, 57 → 15, 68 → 30, 77 → 46, 89 → 67. Followers use a logarithmic scale, 14 segments for each ×10: 10 = 3, 1,000 = 31, 10,000 = 45, 100,000 = 59, 1 million = 73, 10 million and more = 84.

The dotted part of the song bar starts again for every album: inside an album, the thick parts compare the songs, and the whole length still gives the popularity on the library scale. A song alone in its album (a single) has nothing to compare with: its bar is all thick.

**Sorting**: the album, artist and followers bars are one character repeated, so a click on their column sorts them correctly. The song bar sorts correctly inside an album; for the whole library, sort on the `TIDAL Popularity` number column.

**How the formulas work**: each one holds a table with the number of segments for every value from 0 to 100 (2 digits per value; for followers, per number of digits and first digit), and keeps that many segments of an 84-segment line. The song bar reads the table twice: for the song, and for the album's least popular song (`$Min(<TIDAL Popularity>,<Album>)`). To change a scale, change only the table. Only MusicBee's built-in functions are used (`$If`, `$Left`, `$CutLeft`, `$Mul`, `$Add`, `$Sub`, `$Len`, `$Min`, `$Count`).
