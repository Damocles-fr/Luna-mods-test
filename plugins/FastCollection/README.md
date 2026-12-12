# Fast Collection

TIDAL's **Collection > Albums** and **Collection > Artists** pages draw every favorite as a big cover and load a few at a time as you scroll, which gets slow with hundreds or thousands of favorites. Fast Collection opens them as a fast list instead, and shows what TIDAL's grid doesn't: **how popular each album and artist is**.

## See and sort by popularity

TIDAL scores every album and artist from 0 to 100 by how much they're played, but never shows it. Fast Collection draws it as a bar on each row, and sorts by it with one click on the **Popularity** column:

- your **most popular albums** first, or the hidden gems nobody plays;
- your **favorite artists by popularity**, from stars to the ones only you listen to.

## Everything else

- **Everything at once**: all your favorites are loaded in a few large requests (thousands of albums in seconds), and only the rows on screen are drawn, so scrolling stays smooth whatever the size.
- **Instant sorting**: click a column title to sort by it, click it again to reverse the order. Your choice is remembered.
  - Albums: Title, **Popularity**, Year, Artist, Tracks, Length, Label, Added, Quality (Max first, Dolby Atmos before stereo).
  - Artists: Name, Albums (how many of your favorite albums are theirs), Latest of your albums (the newest of your favorite albums by them), **Popularity**, Credited as, Added.
  - **Random** shuffles the list; click it again to shuffle again.
- **Filter as you type**: by title, artist or year (accents and case ignored). Esc clears it.
- **Albums / EPs / Singles**: show one kind only, with counts.
- Album rows: cover, title (E for explicit), popularity, year, artists, tracks, length, record label, the date you added it and quality (Max, Atmos).
- Artist rows: picture, name, how many of your favorite albums are theirs (click it to list those albums), the latest of your favorite albums by them, popularity, what TIDAL credits them as (Artist, Songwriter, Producer…) and the date you added them.
- Columns that don't fit a narrow window are left out (label first, then quality, tracks and length).
- **Click** a row to open the album or artist, click an album's **cover to play** it, **right-click** for TIDAL's own menu (add to playlist, remove from favorites…). Middle-click works with [Middle Click Queue](../MiddleClickQueue).
- The list is kept for next time, so it shows at once when TIDAL starts, and is refreshed in the background when your favorites change (or with the small **↻** next to the count).
- Colors are see-through, so the page follows TIDAL's background or a theme's.

## Switching views

- A **List / Grid** switch at the right end of the title's line goes to TIDAL's own page, and keeps that choice for the page. TIDAL's page shows the same switch at the same place to bring the list back.
- TIDAL's grid gets the list's margins: its title, the switch, the filter field and the first albums sit exactly where they are on the list, so switching views moves nothing. The grid also fills the list's whole width (as many covers per row as fit, a little smaller or larger rather than leaving a gap on the right) with less space between rows. This can be turned off in the settings (**Compact TIDAL's grid**).
- The same choice is in the plugin's settings (**Luna Settings > Plugins > Fast Collection**), with an option to hide covers for plain text rows.

## Collection links in the sidebar

Options in the plugin's settings, all off by default:

- **Artists first**: the Collection links in the order Artists, Albums, Tracks, Playlists, Save for Later, Videos, Mixes & Radio.
- **Hide Videos** and **Hide Mixes & Radio**.

TIDAL's links are only reordered or hidden by style, never moved or rebuilt, so they work with [Sidebar Plus](../SidebarPlus) (which can hide Purchases and rename Profiles to Artists).

## Diagnostic

If something doesn't work (the list doesn't open, stays empty…), use **Copy report** in the plugin's settings and share the text: it lists what was loaded, the pages opened, where the pages and the switch sit, and how TIDAL draws its Collection links. It holds no password or token.
