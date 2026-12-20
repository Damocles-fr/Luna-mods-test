# Popularity Tags for Local Library

`@damocles-fr/popularity-tags-local-library` · **Dev 0.5.2** (dev store only)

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

## What it does

1. **Reads your files (read only)**: title, artist, album artist, ISRC, TIDAL link in the comment, year, and existing `TIDAL_*` fields.
2. **Asks TIDAL** (complete run), for each album artist (or for each track's main artist, on compilations and when ALBUMARTIST is empty):
   - the file ISRCs, 20 per request: the most popular version of each ISRC, and the artist's TIDAL id;
   - the artist's whole catalogue (worldwide, one copy per recording);
   - for each file, the versions of the same song (same title or one of its ISRCs):
     - **Same song, the most popular version wins:** remasters, deluxe and anniversary editions, best-ofs, singles, radio or single edits, mono or stereo mixes, re-recordings.
     - **A different version keeps its own score:** live, acoustic or unplugged, demo or alternate take, session (e.g. "Hansa Session", "Like A Version"), a cappella, instrumental or karaoke, remix, sped up or slowed, orchestral, reprise, interlude, cover. Such a file takes the score of its own recording (its ISRC or TIDAL link), else the TIDAL version with the same details ("Get Out (Hansa Session)"), else the only version of that kind. Two or more candidates without an exact match (two different concerts) are left empty and listed in the report.
     - Only the words in brackets, after " - " and in TIDAL's version field are used for this, so a song called "Live Forever" stays a studio song.
     - Generic titles (Intro, Interlude, Untitled…) are matched only through their own ISRC or TIDAL link.
     - An ISRC that belongs to another artist is ignored.
   - the artist's name is compared loosely ("Mamas & Papas" = "The Mamas & The Papas"); an artist found by name is only taken when its catalogue has some of the files' titles, so a homonym or a tribute band is never used;
   - a text search, only for files not found that way, then, for a file in an album known for sure (barcode or TIDAL link), that album's own track list. Files still not found get the closest TIDAL titles in the report (last column), for a manual check;
   - the TIDAL album of each local album (files of one folder with the same ALBUM tag), in this order:
     1. its barcode (`UPC` / `BARCODE` tag), when the files agree on it (in a home-made compilation each file may carry the barcode of the single it comes from);
     2. the album of the file's own TIDAL track (TIDAL link in `COMMENT`), even when the titles differ;
     3. its title in the album artist's discography (not for compilations, and only when songs of that local album were found: a lone misfiled file gets nothing);
     4. the album of the file's ISRC on TIDAL, when the title is the same;
     5. at the end of the run, an album search by title, kept only when exactly one album has that title and the right artist ("Various Artists" for a compilation).

     The values are those of the album's most popular edition (deluxe, remaster, anniversary…). Live, remix or acoustic albums only match an album of the same kind, and a single with the same name is ignored for a local album of 3 files or more. All the files of one local album get the same album, also when it is a compilation spread over many artists.

   - **Compilations** ("Various Artists" and similar in ALBUMARTIST): each track is matched in its own artist's catalogue, and the artist fields are those of that artist.

### Quick run

For the monthly update. Files that already have a `TIDAL_TRACKID` (and a value above 0) get the current values of that track, of their `TIDAL_ALBUMID` and of their `TIDAL_ARTISTID`, 20 files per request: about 2,300 requests for 39,000 files. The complete matching is still used for new files, files without a value, tracks from this year or last year (new versions still appear), and ids no longer on TIDAL.

A quick run doesn't look for new, more popular versions or fill missing fields: run a complete run every few months. 3. **Writes the result files** in the output folder:

- `mp3tag-import-<date>.txt`: one line per file to update, for Mp3tag;
- `report-<date>.csv`: every file, what was found, old and new value, written or not and why;
- `summary-<date>.json`: counts, speed, problems, files that could not be read.

## Fields

Only these fields are written (by Mp3tag), none of your other fields:

| Field                                                                 | Content                                                                                                  |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `TIDAL_POPULARITY_WW`                                                 | Worldwide popularity of the song's most popular version, 0 to 100                                        |
| `TIDAL_TRACKID`                                                       | TIDAL id of that version                                                                                 |
| `TIDAL_POPULARITY_DATE`                                               | Date of the value (YYYY-MM-DD)                                                                           |
| `TIDAL_KEY`                                                           | Musical key, e.g. `Am`, `F#`, `Eb`                                                                       |
| `TIDAL_BPM`                                                           | Tempo                                                                                                    |
| `TIDAL_MOOD`                                                          | TIDAL's tone tags, separated by `; `, only when TIDAL has some (often empty, then no field)              |
| `TIDAL_EXPLICIT`                                                      | `Explicit` when the track is explicit, otherwise empty                                                   |
| `TIDAL_AI`                                                            | `AI` when TIDAL marks the track as AI-generated, otherwise empty                                         |
| `TIDAL_ALBUMID`                                                       | TIDAL id of the album's most popular edition (the one whose popularity is used, like `TIDAL_TRACKID`)    |
| `TIDAL_ALBUM_POPULARITY`                                              | Worldwide popularity of the album's most popular edition, 0 to 100, the same in every track of the album |
| `TIDAL_ALBUM_TYPE`                                                    | `Album`, `EP` or `Single`                                                                                |
| `TIDAL_ARTISTID`, `TIDAL_ARTIST_POPULARITY`, `TIDAL_ARTIST_FOLLOWERS` | The album artist on TIDAL (followers rounded to 3 figures). Compilations: the track's main artist        |

## When a file is rewritten

- No value yet, or 0: always.
- **Normal** rule: tracks from this year or last year are rewritten when the score moved by 1 point or more, older tracks from 4 points. Both thresholds are adjustable. A file is also rewritten when one of the fields above is missing, when the album or artist popularity moved by 5 points or more, or when the artist's followers moved by 10 % or more.
- **Exact** rule: every difference (the thresholds are then not used and greyed out).
- **One album value per local album, one artist value per artist.** All the files of a local album (same folder, same ALBUM tag) always hold the same album values, and all the files of one TIDAL artist the same artist values. The album value changes for all its files at once (Normal rule: 5 points or more; Exact rule: any difference) or for none; a newly added file gets the value its album already has. A file whose song wasn't found on TIDAL still gets the album and artist values, its other fields left as they are, when other songs of its local album were found. The report says when a file's ISRC belongs to another artist's song on TIDAL (wrong tags).

Only `.flac` and `.mp3` files are read: when Mp3tag says "No matching entry" for an `.m4a` or for a song that wasn't found, nothing was meant to be written to that file.

- An album or artist that isn't found this time (album removed from TIDAL, search miss) never erases the values a file already has: they are kept as they are.

## Use

1. Install it from the dev store. Luna asks once whether the plugin may run its disk code: read the two files above first if you like.
2. **Folders**:
   - **Add…** your music folders. For a first test, add a single album.
   - **Choose…** an output folder outside them.
   - Problems show in red under the buttons.
3. **Scan** reads the tags only and writes a short summary, with no TIDAL request.
4. **Complete** matches every file (first run, then every few months). **Quick** refreshes the files that already have a TIDAL id (monthly). Both show a progress bar and a time estimate. Keep the TIDAL window visible while they run, because TIDAL slows down hidden windows. **Stop** writes what was found so far.
5. In Mp3tag:
   - select the files;
   - **Convert > Text file - Tag**;
   - choose the `mp3tag-import` file and paste the format string shown in the settings.

   Lines are matched to files by their path.

Test on a copy of one album first.
