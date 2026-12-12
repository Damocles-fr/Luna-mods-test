# Fast Collection

TIDAL's **Collection > Albums** and **Collection > Artists** pages draw every favorite as a big cover and load a few at a time as you scroll, which gets slow with hundreds or thousands of favorites. Fast Collection opens them as a simple list instead:

- **Everything at once**: all your favorites are loaded in a few large requests (thousands of albums in seconds), and only the rows on screen are drawn, so scrolling stays smooth whatever the size.
- **Instant sorting**, your choice remembered. The ↑/↓ button or a click on a column title flips the order.
  - Albums: Date added, Title, Artist, Release date, **Popularity** (TIDAL's own score, from 0 to 100), Length, Number of tracks, Quality (Max first, Dolby Atmos before stereo), Random (⤮ shuffles again).
  - Artists: Date added, Name, **Popularity**, Favorite albums (how many of your favorite albums are theirs), Random.
- **Filter as you type**: by title, artist or year (accents and case ignored). Esc clears it.
- **Albums / EPs / Singles**: show one kind only, with counts.
- Rows show the cover, title (E for explicit, Max and Atmos badges), artists, year, tracks, length, popularity and the date you added it. Artist rows show how many of your favorite albums are theirs: click it to list those albums.
- **Click** a row to open the album or artist, click an album's **cover to play** it, **right-click** for TIDAL's own menu (add to playlist, remove from favorites…). Middle-click works with [Middle Click Queue](../MiddleClickQueue).
- The list is kept for next time, so it shows at once when TIDAL starts, and is refreshed in the background when your favorites change (or with the small **↻** next to the count).
- Colors are see-through, so the page follows TIDAL's background or a theme's.

## Switching views

- A **List / Grid** switch next to the page title goes back to TIDAL's own page, and keeps that choice for the page.
- TIDAL's page shows the same switch at the same place, next to its title, to bring the list back.
- The same choice is in the plugin's settings (**Luna Settings > Plugins > Fast Collection**), with an option to hide covers for plain text rows.

## Diagnostic

If something doesn't work (the list doesn't open, stays empty…), use **Copy report** in the plugin's settings and share the text: it lists what was loaded, the pages opened and how TIDAL draws its Collection links. It holds no password or token.
