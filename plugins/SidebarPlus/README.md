# Sidebar Plus

Adds buttons to TIDAL's left sidebar: a play history and one-click shortcuts to pages TIDAL hides away. It also tidies the sidebar and makes pages of covers more compact.

Every feature can be switched off in the plugin's settings: **Luna Settings > Plugins > Sidebar Plus**.

## Features at a glance

- **New sidebar buttons**: History and shortcuts, under Home, Feed and Explore. You choose which ones show.
- **History**: every track you play, for this session or all time.
- **Shortcuts**: TIDAL pages that take several clicks to reach, one click away in the sidebar (21 to choose from).
- **Track playing pages**: Related Artists, Related Albums and Artist Discography (albums, then EPs and singles), always for the track you're listening to.
- **Scrolling sidebar**: with many entries, the whole sidebar scrolls as one block, like a page. Its scrollbar can be hidden.
- **Clean up**: hide Explore, Studio and Purchases, rename Profiles to Artists.
- **Compact pages**: Your Favorite Artists with 6 artists per row and no frame around their pictures; less space between the rows of the shortcuts' pages of covers.
- **Diagnostic report**: one click copies what the plugin sees, to share when something breaks.

## History

A **History** entry, at the top of the plugin's entries, opens the list of tracks you played.

- **Two tabs**
  - **This session**: since TIDAL was opened (updating the plugin doesn't start a new session).
  - **All**: every play kept.
- **The list**
  - Grouped by day, newest first, with the time each track started.
  - Cover, title, artists, album and length. Artist and album names open their pages.
- **Playing**
  - Double-click a track, or click its cover, to play it. The rest of the queue stays.
  - **Play all** plays the tracks shown, newest first (100 at most).
  - Middle-click works with [Middle Click Queue](../MiddleClickQueue).
- **Filter** by title, artist or album.
- **Clear this session** / **Clear all**: each tab clears only its own plays. Click twice to confirm.
- **Remove one play**: the small × at the right of a row takes it out of the history.
- **What counts as played**
  - A track counts once it has played **10 seconds**. This is adjustable; a shorter track counts at half way.
  - Skipped tracks, and the paused track TIDAL restores at startup, stay out.
- **Storage**
  - Up to **5,000 plays** are kept (adjustable). The oldest go first.
  - The history is saved on this computer and starts when the plugin is installed.

Settings: History in the sidebar (on/off), Count a track after (seconds), Plays kept.

## Shortcuts

Sidebar entries for TIDAL pages. Their names are written the way TIDAL writes its own ("Save for Later").

- **Four are there from the start** (★ below). The others are added from the settings with **Add a page**.
- **Fixed order**: entries always follow the order below, most useful first, whatever order you add them in.
- **Switch off or remove**: each one can be switched off (hidden, kept in the list) or removed.
- **Highlight**: the entry of the page shown is highlighted, like TIDAL's own.

### Your listening

- ★ **Your Favorite Artists**: the artists you play the most.
- ★ **My Most Listened**: your My Most Listened mixes for this month, past months and all time.
- **Recently Played**: TIDAL's Recently played shelf. It mixes in suggestions: **History** is the real list.
- **Your Forgotten Favorites**: music you loved and haven't played in a while.

### Suggestions

- **Suggested New Tracks**: new tracks picked for you.
- ★ **Suggested New Albums**: new releases picked for you.
- **Albums You'll Enjoy**: album recommendations.

### Track playing

These pages open for what you're listening to now, not for a fixed album.

- ★ **Related Artists**: artists related to the track playing.
- **Related Albums**: albums related to the track playing.
- **Artist Discography**: the plugin's own page with the albums, then the EPs and singles, of the artist playing (see below).

For Related Artists and Related Albums, the plugin asks TIDAL where these sections are for the album playing. When TIDAL has none for that album, its album page opens instead of an error page.

### Artist Discography

A page of the plugin, for the artist of the track playing (its first artist):

- **Albums**, then **EPs & Singles**, newest first, with cover, year, kind and number of tracks.
- Click a release to open it. The artist's name, at the top, opens the artist's page.
- It shows the artist playing each time it's opened; the small refresh icon next to the name updates it while it's open.

### Playlists & mixes

- **Custom Mixes**: your daily mixes.
- **Your Top Playlists**: the playlists you play the most.
- **User Playlists You'll Love**: playlists by other TIDAL users, picked for you.
- **Essentials to Explore**: essential playlists picked for you.
- **Popular Playlists**: popular playlists on TIDAL.
- **Playlists Just Updated**: TIDAL's editorial playlists updated lately.

### Browse

- **Decades**: music by decade.
- **Genres**: all of TIDAL's genres.
- **Moods & Activities**: music by mood and activity.

### Radio & more

- **Personal Radio Stations**: radio stations made from your listening.
- **Uploads for Purchase**: albums uploaded by artists and sold on TIDAL.

### Long sidebar

When the entries don't all fit in the window, the whole sidebar scrolls as one block: Home, Feed, Explore, the plugin's entries, Collection and your playlists. Nothing overlaps.

- The scrollbar is TIDAL's own. **Hide the sidebar's scrollbar** in the settings removes it; the mouse wheel still scrolls.
- The playlists list keeps a usable height, and still scrolls on its own when you have many playlists.

## Clean up

TIDAL's own sidebar entries. Each switch is on by default, except Hide Explore and the scrollbar.

- **Hide Explore** (off by default): TIDAL's Explore page, at the top.
- **Hide Studio**: TIDAL's upload space for artists.
- **Hide Purchases**: in Collection.
- **Rename Profiles to Artists**: in Collection, the people and artists you follow.
- **Hide the sidebar's scrollbar** (off by default): see [Long sidebar](#long-sidebar).

Switching one off puts TIDAL's entry back at once.

## Compact pages

TIDAL gives every cell of its grids the height of its tallest kind of card, which leaves big gaps between the rows. Sidebar Plus fits the rows to their cards.

- **Your Favorite Artists** (from its shortcut, or from Home's "View all"):
  - **6 artists per row** by default (**Artists per row**, 3 to 12), the pictures sized to fit;
  - little space between the rows and the artists;
  - no light frame around the pictures.
- **Pages of covers opened from the shortcuts** (Recently Played, Suggested New Albums, Custom Mixes, Popular Playlists…): less space between the rows. Lists of tracks don't change.
- Wherever artists are mixed with albums and playlists (Recently Played), their pictures are as large as the covers, without the frame.

It changes the look only: the pages show what TIDAL gives them. Settings: **Compact Your Favorite Artists**, **Artists per row**, **Compact grid pages**.

## When something doesn't work

TIDAL updates often change its sidebar and pages.

1. Open the settings and press **Copy report**, at the bottom.
2. Paste the report in an [issue](https://github.com/Damocles-fr/Luna-mods-test/issues).

The report lists the sidebar's entries, what was hidden or renamed, the sidebar's heights, and how the last page of covers is laid out. It holds no password or token.
