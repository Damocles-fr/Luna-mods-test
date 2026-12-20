# Library Popularity

`@damocles-fr/library-popularity` · **Dev 0.1.0** (dev store only)

TIDAL popularity for the music files on your disk. The plugin reads the tags of your `.flac` and `.mp3` files, finds the most popular TIDAL version of each song (worldwide score, 0 to 100) and writes a text file that **Mp3tag** imports into your files. The plugin itself never changes a music file.

## What it does

1. **Reads your files (read only)**: every `.flac` and `.mp3` under the folders you list. Only the tag area is read (title, artist, album artist, ISRC, TIDAL link in the comment, year, existing `TIDAL_*` fields).
2. **Asks TIDAL (read only)**, for each album artist:
   - the file ISRCs, 20 per request: the most popular version of each ISRC, and the artist's TIDAL id;
   - the artist's whole catalogue (worldwide, one copy per recording);
   - for each file, every version with the same title or one of its ISRCs (remasters, deluxe editions, best-ofs, singles); **the most popular one wins**. Live, remix, acoustic, instrumental… versions are left out for a studio file. A remix file takes the song's best value, original included;
   - text search only for files not found that way.
3. **Writes the result files** in the output folder:
   - `mp3tag-import-<date>.txt`: one line per file to update, for Mp3tag;
   - `report-<date>.csv`: every file, what was found, old and new value, written or not and why;
   - `summary-<date>.json`: counts, speed, problems;
   - `mp3tag-format-string.txt`: the format string to paste in Mp3tag.

## Fields

Only these fields are written (by Mp3tag), none of your other fields:

| Field                                                                 | Content                                                                            |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `TIDAL_POPULARITY_WW`                                                 | Worldwide popularity of the song's most popular version, 0 to 100                  |
| `TIDAL_TRACKID`                                                       | TIDAL id of that version                                                           |
| `TIDAL_POPULARITY_DATE`                                               | Date of the value (YYYY-MM-DD)                                                     |
| `TIDAL_KEY`                                                           | Musical key, e.g. `Am`, `F#`, `Eb`                                                 |
| `TIDAL_BPM`                                                           | Tempo                                                                              |
| `TIDAL_EXPLICIT`                                                      | `Explicit` when the track is explicit, otherwise empty                             |
| `TIDAL_AI`                                                            | `AI` when TIDAL marks the track as AI-generated, otherwise empty                   |
| `TIDAL_ARTISTID`, `TIDAL_ARTIST_POPULARITY`, `TIDAL_ARTIST_FOLLOWERS` | The album artist on TIDAL (followers rounded to 3 figures). Empty for compilations |

## When a file is rewritten

- No value yet, or 0: always.
- Normal rule: tracks from this year or last year when the score moved by 1 point or more, older tracks from 4 points (both adjustable). Also when a field is missing.
- Exact rule: every difference.

## Use

1. Luna asks once whether the plugin may run its code with disk access: it needs it to read your files and write its result files.
2. Settings: music folders (one per line), output folder.
3. **Scan** reads the tags only and writes a short summary (no TIDAL request).
4. **Run** does everything. Keep the TIDAL window visible while it runs (TIDAL slows down hidden windows). **Stop** writes what was found so far.
5. In Mp3tag: select the files, **Convert > Text file - Tag**, choose the `mp3tag-import` file and paste the format string. Lines are matched to files by their path.

Test on a copy of one album first.
