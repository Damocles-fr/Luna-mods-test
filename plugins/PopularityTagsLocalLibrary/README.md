# Popularity Tags for Local Library

`@damocles-fr/popularity-tags-local-library` · **Dev 0.6.1** (dev store only)

TIDAL popularity for the music files on your disk. The plugin reads the tags of your `.flac` and `.mp3` files, finds the most popular TIDAL version of each song (worldwide score, 0 to 100) and writes a text file that **Mp3tag** imports into your files. The plugin itself never changes a music file.

## Safety

The disk access is all in two files, [`files.native.ts`](src/files.native.ts) and [`tagReader.ts`](src/tagReader.ts). Luna shows them and asks once before they may run.

- **Music folders are read only.** Files are opened with the read-only flag, and only `.flac` and `.mp3` files whose real path is inside a music folder are opened. Only the tag area is read: pictures and audio are skipped. Nothing in a music folder is ever written, renamed or deleted.
- **The output folder must be somewhere else.** It cannot be a music folder, be inside one, or contain one. Links are resolved and letter case is ignored on Windows. This is checked on the native side before every write, not only in the settings page.
- **Result files only.** The plugin writes nothing but `.txt`, `.csv` and `.json` files with fixed names. Each is a new file and an existing one is never overwritten (a number is added instead), except the small `mp3tag-format-string.txt` note.
- **No loops.** Links and junctions inside the music folders are not followed. Windows system folders (`$RECYCLE.BIN`, `System Volume Information`) are skipped, and folder depth is limited.
- **Damaged or unusual files can't break the run.** Every size read from a file is checked against the file size and against hard limits, so a damaged file can't cause a huge memory use or an endless loop. The reader keeps whatever fields come before the damage, and files it can't read at all go in the summary. It was tested on 3,000 randomly damaged files and on hand-made cases:
  - empty, truncated and random files;
  - absurd tag and frame sizes;
  - ID3v2.2 / 2.3 / 2.4 tags, including unsynchronisation and v2.4 tags with plain sizes;
  - ISO-8859-1, UTF-16 with and without BOM, UTF-16BE and UTF-8 text, and multiple values;
  - FLAC files with an ID3 tag in front, FLAC files named `.mp3`, Ogg files named `.flac`;
  - ID3v1-only MP3s.
- **TIDAL is read only.** Only GET requests, with your TIDAL login. The plugin limits how many run at once, waits when TIDAL asks it to, and retries on errors.

## Runs

- **Scan**: reads your tags and writes a short summary (files, album artists, ISRCs, files ready for a quick run). Nothing is sent to TIDAL.
- **Complete**: every file is matched on TIDAL. For the first run, then every few months: it finds new, more popular versions and fills missing fields.
- **Quick**: for the monthly update. Files that already have a `TIDAL_TRACKID` (and a value above 0) get the current values of that track, of their `TIDAL_ALBUMID` and of their `TIDAL_ARTISTID`, 20 files per request: about 2,300 requests for 39,000 files. New files, files without a value, tracks from this year or last year (new versions still appear) and ids no longer on TIDAL get the complete matching.

Each run writes, in the output folder:

- `mp3tag-import-<date>.txt`: one line per file to update, for Mp3tag;
- `report-<date>.csv`: every file, what was found, old and new value, written or not and why, the closest TIDAL titles for a file not found, and a note when a file's ISRC is another artist's song (wrong tags);
- `summary-<date>.json`: counts, speed, problems, files that could not be read.

## How songs are matched (complete run)

Files are taken by album artist (for compilations and an empty ALBUMARTIST, by the track's main artist):

1. **Artist**: from the files' ISRCs (20 per request), else by name. Names are compared loosely, without "the", "and", "&" or apostrophes ("The Mama's & The Papa's" = "The Mamas and the Papas"), and the files of all these spellings are matched together, and an artist found by name is only taken when its catalogue has some of the files' titles, so a homonym or a tribute band is never used.
2. **Versions of each song** in the artist's whole catalogue (worldwide, one copy per recording), by title and by ISRC:
   - **Same song, the most popular version wins**: remasters, deluxe and anniversary editions, best-ofs, singles, radio or single edits, mono or stereo mixes, re-recordings.
   - **A different version keeps its own score**: live, acoustic or unplugged, demo or alternate take, session ("Hansa Session", "Like A Version"), a cappella, instrumental or karaoke, remix, sped up or slowed, orchestral, reprise, interlude, cover. Such a file takes the score of its own recording (its ISRC or TIDAL link), else the TIDAL version with the same details, else the only version of that kind. Two or more candidates without an exact match (two different concerts) are left empty and listed in the report.
   - Only the words in brackets, after " - " and in TIDAL's version field count, so a song called "Live Forever" stays a studio song.
   - Generic titles (Intro, Interlude, Untitled…) are matched only through their own ISRC or TIDAL link, or in their own album's track list.
   - An ISRC that belongs to another artist is ignored (and noted in the report).
3. **Files not found yet**: a text search (same title, same artist), then, for a file in an album known for sure (barcode or TIDAL link), that album's own track list.
4. **Album** of each local album (files of one folder with the same ALBUM tag):
   1. its barcode (`UPC` / `BARCODE` tag), when the files agree on it (in a home-made compilation each file may carry the barcode of the single it comes from);
   2. the album of the files' own TIDAL track (TIDAL link in `COMMENT`), even when the titles differ;
   3. its title in the album artist's discography (not for compilations: ALBUMARTIST and ALBUM are trusted);
   4. the album of the file's ISRC on TIDAL, when the title is the same;
   5. at the end of the run, an album search by title, kept only when exactly one album has that title and the right artist ("Various Artists" for a compilation).

   The values are those of the album's most popular edition (deluxe, remaster, anniversary…). A live, remix or acoustic album only matches an album of the same kind, and a single with the same name is ignored for a local album of 3 files or more.

**Compilations** ("Various Artists" and similar in ALBUMARTIST): each track is matched in its own artist's catalogue, and its artist fields are those of that artist. The album is found by barcode, TIDAL link, ISRC or search, never in the track artist's discography.

## Fields

Only these fields are written (by Mp3tag), none of your other fields:

| Field                                                                 | Content                                                                                               |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `TIDAL_POPULARITY_WW`                                                 | Worldwide popularity of the song's most popular version, 0 to 100                                     |
| `TIDAL_TRACKID`                                                       | TIDAL id of that version                                                                              |
| `TIDAL_POPULARITY_DATE`                                               | Date of the values (YYYY-MM-DD)                                                                       |
| `TIDAL_KEY`                                                           | Musical key, e.g. `Am`, `F#`, `Eb`                                                                    |
| `TIDAL_BPM`                                                           | Tempo                                                                                                 |
| `TIDAL_MOOD`                                                          | TIDAL's tone tags, separated by `; `, only when TIDAL has some (often none: then no field)            |
| `TIDAL_EXPLICIT`                                                      | `Explicit` when the track is explicit, otherwise no field                                             |
| `TIDAL_AI`                                                            | `AI` when TIDAL marks the track as AI-generated, otherwise no field                                   |
| `TIDAL_ALBUMID`                                                       | TIDAL id of the album's most popular edition (the one whose popularity is used, like `TIDAL_TRACKID`) |
| `TIDAL_ALBUM_POPULARITY`                                              | Worldwide popularity of that edition, 0 to 100                                                        |
| `TIDAL_ALBUM_TYPE`                                                    | `Album`, `EP` or `Single`                                                                             |
| `TIDAL_ARTISTID`, `TIDAL_ARTIST_POPULARITY`, `TIDAL_ARTIST_FOLLOWERS` | The album artist on TIDAL (followers rounded to 3 figures). Compilations: the track's main artist     |

## When a file is rewritten

- **No value yet, or 0**: always.
- **Normal** rule (default): a track from this year or last year is rewritten when its score moved by 1 point or more, an older track from 4 points (both adjustable). Also when TIDAL has a value the file is missing.
- **Exact** rule: every difference. The thresholds are then not used and greyed out.
- **One album value per local album, one artist value per artist.** All the files of a local album always hold the same album values, and all the files of one TIDAL artist the same artist values. These change for all the files at once (Normal rule: popularity moved by 5 points or more, or followers by 10 %; Exact rule: any difference) or for none, and a file added later gets the values its album already has. A file whose song wasn't found on TIDAL still gets the album and artist values, its other fields left as they are.
- **Nothing is erased.** An album or artist not found this time (album removed from TIDAL, search miss) leaves the file's values as they are.

## Use

1. Install it from the dev store. Luna asks once whether the plugin may run its disk code: read the two files above first if you like.
2. **Folders**: **Add…** your music folders (for a first test, a single album), then **Choose…** an output folder outside them. Problems show in red under the buttons.
3. **Scan**, then **Complete** (first time) or **Quick** (monthly). A progress bar shows the time left. Keep the TIDAL window visible while a run goes on, because TIDAL slows down hidden windows. **Stop** writes what was found so far (nothing while your files are still being read).
4. Close MusicBee, then in Mp3tag:
   - select the files;
   - **Convert > Text file - Tag**;
   - choose the `mp3tag-import` file and paste this format string (also shown in the settings and saved as `mp3tag-format-string.txt`):

     ```
     %_path%|%TIDAL_POPULARITY_WW%|%TIDAL_TRACKID%|%TIDAL_POPULARITY_DATE%|%TIDAL_KEY%|%TIDAL_BPM%|%TIDAL_MOOD%|%TIDAL_EXPLICIT%|%TIDAL_AI%|%TIDAL_ALBUMID%|%TIDAL_ALBUM_POPULARITY%|%TIDAL_ALBUM_TYPE%|%TIDAL_ARTISTID%|%TIDAL_ARTIST_POPULARITY%|%TIDAL_ARTIST_FOLLOWERS%
     ```

   Lines are matched to files by their path. "No matching entry" only means that nothing was to be written to that file: an `.m4a` (only `.flac` and `.mp3` are read), or a song not found.

5. Start MusicBee again: it reads the new tags at startup.

Test on a copy of one album first.

## Show the values in MusicBee

Full guide: [MUSICBEE.md](MUSICBEE.md) (steps, scales, sorting). In short:

1. **Edit > Preferences > Tags (1) > Define New Tags…**, custom tags (name in MusicBee → tag name in the file):

   | Name in MusicBee          | Tag name in the file      |
   | ------------------------- | ------------------------- |
   | `TIDAL Popularity`        | `TIDAL_POPULARITY_WW`     |
   | `TIDAL Album Popularity`  | `TIDAL_ALBUM_POPULARITY`  |
   | `TIDAL Artist Popularity` | `TIDAL_ARTIST_POPULARITY` |
   | `TIDAL Artist Followers`  | `TIDAL_ARTIST_FOLLOWERS`  |

2. In the same window, virtual tags that draw the values as bars of up to 150 segments, with the most segments per point where most scores are (2 to 2.7 segments per point between 50 and 90, 1.4 between 40 and 50). The song bar is dotted up to the album's least popular song, so the songs that stand out in their album show at once. Paste each formula in one piece:

   Song popularity:

   ```
   $If(<TIDAL Popularity>="","",$If(<TIDAL Popularity>="0","─",$Left("┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈",$Left($CutLeft("000001001001001001001001001002002002002003003003004004005005005006007007008008009010011011012013014015016017018019020021022024025026027029030031033035036038040042044046048050052054056059061064066069072074077080083085088091093096099101104107110112115118120123126128131133135137139140142143145146147149150",$Mul($Min(<TIDAL Popularity>,<Album>),3)),3))$Left("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",$Sub($Left($CutLeft("000001001001001001001001001002002002002003003003004004005005005006007007008008009010011011012013014015016017018019020021022024025026027029030031033035036038040042044046048050052054056059061064066069072074077080083085088091093096099101104107110112115118120123126128131133135137139140142143145146147149150",$Mul(<TIDAL Popularity>,3)),3),$Left($CutLeft("000001001001001001001001001002002002002003003003004004005005005006007007008008009010011011012013014015016017018019020021022024025026027029030031033035036038040042044046048050052054056059061064066069072074077080083085088091093096099101104107110112115118120123126128131133135137139140142143145146147149150",$Mul($Min(<TIDAL Popularity>,<Album>),3)),3)))))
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

3. Add the virtual tags as columns.
