# Popularity Meter

Shows how popular tracks and albums are on TIDAL, with small meters:

- **Track lists**: a **Popularity** column with a meter for each track, between **Title** and **Artist**. On album and EP pages, playlists, mixes, favorites and an artist's tracks.
- **Artist pages**: a meter on each album, next to its year (Albums, EPs & Singles, Appears on).
- **Hover** a meter to see TIDAL's score out of 100.

The meters take the colour of the text around them, so they follow your theme.

## Where the numbers come from

TIDAL gives every track and album a popularity score from 0 to 100. TIDAL doesn't say how it's worked out: it is a score, not a play count. It is already in what TIDAL loads to show the page, so the plugin almost never asks TIDAL for anything more (only for the odd track or album TIDAL hasn't loaded).

## Settings

In **Luna Settings > Plugins > Popularity Meter**:

- **Popularity column in track lists**: on or off.
- **Meters on album covers**: on artist pages (default), everywhere, or off.
- **Scale**:
  - **Relative to the album or artist** (default): on an album page, the album's most popular track fills the meter and the others are shown in proportion. On an artist page, the artist's most popular track or album fills it. Lists such as playlists use TIDAL's score.
  - **TIDAL's score out of 100**: the same scale everywhere, to compare artists with each other.
- **Show the score**: writes the score next to each meter.

## Diagnostic

If a meter is missing or misplaced, open the page where it happens, use **Copy report** in the plugin's settings and share the text. It lists the page's track rows and album covers as the plugin sees them, with their popularity. It holds no password or token.
