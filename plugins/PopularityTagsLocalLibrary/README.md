# Popularity Tags for Local Library

`@damocles-fr/popularity-tags-local-library` · **Dev 0.6.1** (dev store only)

TIDAL popularity for the music files on your disk. The plugin reads the tags of your `.flac` and `.mp3` files (read only), finds the most popular TIDAL version of each song (worldwide score, 0 to 100) and writes a text file that **Mp3tag** imports into your files. The plugin itself never changes a music file.

## Use

1. Install it from the store. Luna asks once whether the plugin may run its disk code (see [Safety](#safety)).
2. **Folders**: **Add…** your music folders, then **Choose…** an output folder outside them. Problems show in red under the buttons.
3. **Scan** (reads your tags only), then **Complete** the first time, **Quick** for the monthly update. Keep the TIDAL window visible during a run: TIDAL slows down hidden windows. **Stop** keeps what was found so far.
4. In **Mp3tag**: select the files, **Convert > Text file - Tag**, choose the `mp3tag-import-<date>.txt` file and paste this format string (also shown in the settings and saved as `mp3tag-format-string.txt`):

   ```
   %_path%|%TIDAL_POPULARITY_WW%|%TIDAL_TRACKID%|%TIDAL_POPULARITY_DATE%|%TIDAL_KEY%|%TIDAL_BPM%|%TIDAL_MOOD%|%TIDAL_EXPLICIT%|%TIDAL_AI%|%TIDAL_ALBUMID%|%TIDAL_ALBUM_POPULARITY%|%TIDAL_ALBUM_TYPE%|%TIDAL_ARTISTID%|%TIDAL_ARTIST_POPULARITY%|%TIDAL_ARTIST_FOLLOWERS%
   ```

   Lines are matched to files by their path. "No matching entry" only means there was nothing to write to that file (unchanged, song not found, or an `.m4a`: only `.flac` and `.mp3` are read).

**First time**: back up your tags, try a copy of one album, then one folder, then everything.

Each run also writes `report-<date>.csv` (every file: what was found, old and new value, written or not and why, closest TIDAL titles for a file not found) and `summary-<date>.json` (counts, speed, problems).

## Show the values in MusicBee

Close MusicBee before each Mp3tag import: it reads the new tags when it starts again. Full guide with the scales: [MUSICBEE.md](MUSICBEE.md).

1. **Edit > Preferences > Tags (1) > Define New Tags…**, custom tags (name in MusicBee → tag name in the file):

   | Name in MusicBee          | Tag name in the file      |
   | ------------------------- | ------------------------- |
   | `TIDAL Popularity`        | `TIDAL_POPULARITY_WW`     |
   | `TIDAL Album Popularity`  | `TIDAL_ALBUM_POPULARITY`  |
   | `TIDAL Artist Popularity` | `TIDAL_ARTIST_POPULARITY` |
   | `TIDAL Artist Followers`  | `TIDAL_ARTIST_FOLLOWERS`  |

2. In the same window, virtual tags that draw the values as bars, with the most detail where most scores are. The song bar is dotted up to the album's least popular song, so the songs that stand out in their album show at once (a song alone in its album gets a full bar). Paste each formula in one piece:

   Song popularity:

   ```
   $If(<TIDAL Popularity>="","",$If(<TIDAL Popularity>="0","─",$Left($If($Count(<Album>)="1","━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━","┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈"),$Left($CutLeft("0001010101010101010101010101010101010101010101010101010202020303030404050506060708080910111213141516171820212224252628293132343637394142444647495152545658596162646667697072737576777879808181828283838484",$Mul($Min(<TIDAL Popularity>,<Album>),2)),2))$Left("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",$Sub($Left($CutLeft("0001010101010101010101010101010101010101010101010101010202020303030404050506060708080910111213141516171820212224252628293132343637394142444647495152545658596162646667697072737576777879808181828283838484",$Mul(<TIDAL Popularity>,2)),2),$Left($CutLeft("0001010101010101010101010101010101010101010101010101010202020303030404050506060708080910111213141516171820212224252628293132343637394142444647495152545658596162646667697072737576777879808181828283838484",$Mul($Min(<TIDAL Popularity>,<Album>),2)),2)))))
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

3. Add the virtual tags as columns.

## Fields

Only these fields are written, none of your other fields:

| Field                                                                 | Content                                                                                           |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `TIDAL_POPULARITY_WW`                                                 | Worldwide popularity of the song's most popular version, 0 to 100                                 |
| `TIDAL_TRACKID`                                                       | TIDAL id of that version                                                                          |
| `TIDAL_POPULARITY_DATE`                                               | Date of the values (YYYY-MM-DD)                                                                   |
| `TIDAL_KEY`, `TIDAL_BPM`                                              | Musical key (`Am`, `F#`, `Eb`…) and tempo                                                         |
| `TIDAL_MOOD`                                                          | TIDAL's tone tags, only when TIDAL has some                                                       |
| `TIDAL_EXPLICIT`, `TIDAL_AI`                                          | `Explicit` / `AI` when true, otherwise no field                                                   |
| `TIDAL_ALBUMID`, `TIDAL_ALBUM_POPULARITY`, `TIDAL_ALBUM_TYPE`         | The album's most popular edition on TIDAL: id, popularity 0 to 100, `Album` / `EP` / `Single`     |
| `TIDAL_ARTISTID`, `TIDAL_ARTIST_POPULARITY`, `TIDAL_ARTIST_FOLLOWERS` | The album artist on TIDAL (compilations: the track's main artist); followers rounded to 3 figures |

## Runs and rewrites

- **Complete**: every file is matched on TIDAL. First run, then every few months: it finds new, more popular versions and fills missing fields.
- **Quick**: files with a `TIDAL_TRACKID` get the current values of their track, album and artist ids (20 files per request, about 2,300 requests for 39,000 files). New files, files without a value, recent tracks (this year or last year) and ids gone from TIDAL get the complete matching.
- A file is rewritten when it has no value (or 0), or its score moved: **Normal** rule from 1 point for a recent track and 4 points for an older one (adjustable), **Exact** rule at any difference.
- All files of a local album hold the same album values, all files of an artist the same artist values; they change together (Normal rule: 5 points, or 10 % of followers; Exact rule: any difference) or not at all.
- **Nothing is erased**: a song, album or artist not found this time keeps the values already in the file.

## How songs are matched

Files are taken by album artist (compilations: by the track's main artist):

1. **Artist**: from the files' ISRCs, else by name, compared loosely ("The Mama's & The Papa's" = "The Mamas and the Papas"). An artist found by name is taken only if its catalogue has the files' titles, so a homonym or a tribute band is never used.
2. **Song**: every version in the artist's worldwide catalogue, by title and ISRC.
   - **Same song, the most popular version wins**: remasters, deluxe or anniversary editions, best-ofs, singles, radio edits, mono or stereo mixes, re-recordings.
   - **A different version keeps its own score**: live, acoustic, demo, session, a cappella, instrumental, remix, sped up or slowed, orchestral, reprise, interlude, cover. Only the words in brackets, after " - " and in TIDAL's version field count ("Live Forever" stays a studio song). With two or more possible versions and no exact match, the file is left empty and listed in the report.
   - Generic titles (Intro, Untitled…) only through their own ISRC, TIDAL link or album track list.
3. **Not found yet**: a text search, then the album's own track list when the album is known for sure.
4. **Album** (one folder, same ALBUM tag): barcode (`UPC` / `BARCODE`, when the files agree), TIDAL link in `COMMENT`, title in the artist's discography, album of the ISRC, then an album search. Values of the album's most popular edition; a live or remix album only matches one of the same kind.

## Safety

The disk access is all in [`files.native.ts`](src/files.native.ts) and [`tagReader.ts`](src/tagReader.ts); Luna shows them and asks once before they may run.

- **Music folders are read only**: files are opened read-only, only `.flac` and `.mp3` inside your music folders, only their tag area. Nothing there is ever written, renamed or deleted.
- **The output folder must be elsewhere**: never a music folder, inside one, or containing one (checked before every write). Only new `.txt`, `.csv` and `.json` result files are written; existing ones are never overwritten (except the small format string note).
- **Robust**: links are not followed, system folders are skipped, and every size read from a file is checked, so a damaged file can't break the run (tested on 3,000 damaged files and every ID3 / FLAC variant).
- **TIDAL is read only**: GET requests with your login, a few at a time, waiting when TIDAL asks.
