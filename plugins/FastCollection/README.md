# Fast Collection

TIDAL's **Collection > Albums** and **Collection > Artists** pages draw every favorite as a big cover and load a few at a time as you scroll, which gets slow with hundreds or thousands of favorites. Fast Collection opens them as a **fast list** instead, shows what TIDAL's grid doesn't (**how popular each album and artist is**), and makes TIDAL's own grid **denser** when you prefer covers.

## See and sort by popularity

TIDAL scores every album and artist from 0 to 100 by how much they're played, but never shows it. Fast Collection draws it as a bar on each row, and sorts by it with one click on the **Popularity** column:

- your **most popular albums** first, or the hidden gems nobody plays;
- your **favorite artists by popularity**, from stars to the ones only you listen to.

## A fast list of your favorite albums

- **Everything at once**: all your favorite albums are loaded in a few large requests (thousands in a couple of seconds), and only the rows on screen are drawn, so scrolling stays smooth whatever the size.
- **Columns**, from left to right:
  - **Title**, with **E** for explicit, the version (Deluxe, Remastered…) and EP or Single when it's not an album;
  - **Popularity**, as a bar;
  - **Year** of release;
  - **Artist** (each name opens the artist's page);
  - **Tracks** and **Length**;
  - **Label**, the record label;
  - **Added**, the date you added it to your favorites;
  - **Quality**: **Max** (hi-res lossless) and **Atmos** (Dolby Atmos) badges.
- **Sort by any column**: click its title, click again to reverse the order. Quality puts Max first, and Dolby Atmos before stereo. Your choice is remembered.
- **All / Albums / EPs / Singles**: show one kind only, with how many you have of each.
- **Random** shuffles the list; click it again to shuffle again (click a column title to sort again).
- **Filter as you type** by title, artist or year (accents and case ignored). Esc clears it.

## A fast list of your favorite artists

- **Columns**, from left to right:
  - **Name**;
  - **Popularity**, as a bar;
  - **Albums**: how many of your favorite albums are theirs. Click it to see those albums in the albums list;
  - **Credited as**: what TIDAL credits them as (Artist, Songwriter, Producer…);
  - **Latest of your albums**: the newest of your favorite albums by them, with its year;
  - **Added**, the date you added them.
- Sorting, **Random** and the filter work like on the albums list.

## On both lists

- **Click** a row to open the album or artist, click an album's **cover to play** it, **right-click** for TIDAL's own menu (add to playlist, remove from favorites…). Middle-click works with [Middle Click Queue](../MiddleClickQueue).
- The lists are kept for next time, so they show at once when TIDAL starts. They are refreshed in the background when your favorites change, or with the small **↻** next to the count.
- Columns that don't fit a narrow window are left out (label first, then quality, tracks and length).
- Colors are see-through, so the pages follow TIDAL's background or a theme's.

## TIDAL's grid, denser

- A **List / Grid** switch at the right end of the title's line goes to TIDAL's own grid, and keeps that choice for the page. TIDAL's grid shows the same switch at the same place to bring the list back.
- With **Compact TIDAL's grid** (on by default), the Albums and Artists grids get the list's layout:
  - the title, the switch, the filter field and the first covers sit **exactly where they are on the list**, so switching views moves nothing;
  - the grid fills the **whole width**: as many covers per row as fit (often one more than TIDAL's), a little smaller or larger rather than leaving a gap on the right;
  - **less space between rows**;
  - TIDAL's buttons next to the title are centered on it.
- Everything goes back to TIDAL's own layout when the setting or the plugin is turned off.

## Collection links in the sidebar

Options in the plugin's settings, all off by default:

- **Artists first**: the Collection links in the order Artists, Albums, Tracks, Playlists, Save for Later, Videos, Mixes & Radio.
- **Hide Videos** and **Hide Mixes & Radio**.

TIDAL's links are only reordered or hidden by style, never moved or rebuilt, so they work with [Sidebar Plus](../SidebarPlus) (which can hide Purchases and rename Profiles to Artists).

## Settings

In **Luna Settings > Plugins > Fast Collection**:

- **Albums as a list** and **Artists as a list**: which pages open as a list (the List / Grid switch changes these too);
- **Compact TIDAL's grid**;
- **Covers and pictures**: turn off for plain text rows;
- the sidebar options above.

## Diagnostic

If something doesn't work (the list doesn't open, stays empty…), use **Copy report** in the plugin's settings and share the text: it lists what was loaded, the pages opened, where the pages and the switch sit, and how TIDAL draws its Collection links. It holds no password or token.
