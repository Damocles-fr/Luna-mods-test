# Sidebar Plus

More from TIDAL's left sidebar: a play history, one-click access to pages TIDAL hides away, and a tidier list. Every part can be switched off in the plugin's settings (**Luna Settings > Plugins > Sidebar Plus**).

## History

A **History** entry opens the list of tracks you played.

- **This session** (since TIDAL was opened; updating the plugin doesn't start a new one) or **All**, grouped by day, newest first, with the time each track started.
- Double-click a track, or click its cover, to play it (the rest of the queue stays). Artist and album names open their pages.
- **Filter** by title, artist or album. **Play all** plays the tracks shown (100 at most).
- **Clear this session** / **Clear all**: each tab clears only its own plays (click twice to confirm).
- A track counts once it has played **10 seconds** (adjustable; a shorter track counts at half way), so skipped tracks stay out.
- Up to **5,000 plays** are kept (adjustable). The history is saved on this computer and starts when the plugin is installed.
- Middle-clicking a track there works with [Middle Click Queue](../MiddleClickQueue).

## Shortcuts

Sidebar entries for pages that take several clicks to reach in TIDAL. Built in:

| Shortcut | Opens |
|---|---|
| Your favorite artists | TIDAL's Home section of your favorite artists |
| My most listened | TIDAL's "My Most Listened" mixes: this month, past months and all time |
| Suggested new albums | New albums picked for you |
| Because you listened to | All of TIDAL's "Because you listened to…" suggestions on one page, a section per album you played (see below) |
| Related artists | Artists related to **the track playing** |

Shortcuts are sorted by kind, whatever order they're added in: what comes from your listening first (favorite artists, most listened), then what's made for you (mixes, radio), suggestions, pages about the track playing, and the rest.

### Because you listened to

TIDAL's Home shows a "Because you listened to *album*" row for a few albums you played, each with its own "View all" page. Sidebar Plus gathers them on one page: a section per album, with its suggested albums (click to open, middle-click to queue with [Middle Click Queue](../MiddleClickQueue)) and a "View all" link to TIDAL's full page. It reads TIDAL's Home each time it's opened, so it follows what TIDAL suggests now.

### Add your own pages

In the settings, **Add a page** offers:

- **the last TIDAL page you opened** before the settings, whatever it is (an album, a playlist, a genre, a mix…);
- **every section with a "View all" link** the plugin has seen on Home and on album pages. Open Home, or an album, once and its sections join the list.

Pick one and it's in the sidebar, with an icon that fits it (artists, albums, mixes, radio, playlists…).

Pages seen so far (TIDAL shows each account its own sections, so yours may differ):

| Page | Found on | What it shows |
|---|---|---|
| My Most Listened | Home | Your "My Most Listened" mixes: this month, past months and all time *(built in)* |
| Your favorite artists | Home | The artists TIDAL counts as your favorites *(built in)* |
| Suggested new albums for you | Home | New releases picked for you *(built in)* |
| Related Artists | Album page | Artists related to the album's artist, **of the track playing** *(built in)* |
| More albums by… | Album page | Other albums of the artist, **of the track playing** (shown as *More albums by this artist*) |
| Custom mixes | Home | Your daily mixes |
| Personal radio stations | Home | Radio stations made from your listening |
| Albums you'll enjoy | Home | Album recommendations |
| User playlists you'll love | Home | Playlists made by other TIDAL users, picked for you |
| Because you listened to… | Home | Suggestions based on one album you played: they're all on the built in **Because you listened to** page, so they aren't offered one by one |
| Uploads for purchase | Home | Albums uploaded by artists and sold on TIDAL |
| Recently played | Home | TIDAL's own "Recently played" shelf, which mixes in suggestions: **History** is the real list of what you played |

Pages of an album or artist (*Related Artists*, *More albums by…*) always open for the track you're listening to, not for the album you found them on.

Each shortcut can be switched off or removed.

## Clean up

- **Hide Studio** (TIDAL's upload space)
- **Hide Purchases** (in My Collection)
- **Rename Profiles to Artists** (in My Collection)

## When something doesn't work

TIDAL updates often change its sidebar. At the bottom of the settings, **Copy report** puts what the plugin sees in the clipboard: the sidebar's entries, the pages found, what it hid or renamed. Paste it in an [issue](https://github.com/Damocles-fr/Luna-mods-test/issues).
