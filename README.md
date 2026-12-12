# Luna-mods-test

[TidaLuna](https://github.com/Inrixia/TidaLuna) plugins for the TIDAL desktop client on Windows, by **Damocles-fr**.

## Install

In TIDAL, open **Luna Settings > Plugin Store**, add a store URL, then install the plugins you want.

| Store | URL | For |
|---|---|---|
| Stable | `https://github.com/Damocles-fr/Luna-mods-test/releases/download/latest/store.json` | Everyday use (`main` branch) |
| Dev | `https://github.com/Damocles-fr/Luna-mods-test/releases/download/dev/store.json` | Testing new changes (`dev` branch) |

## Plugins

| Plugin | Feature | What it does |
|---|---|---|
| **[Middle Click Queue](plugins/MiddleClickQueue)**<br>`@damocles-fr/middle-click-queue`<br>Beta 0.5.0 · stable store | Tracks | Middle-click a track anywhere in TIDAL (playlists, albums, artist pages, Feed, Home, "View all" pages) to add it to the play queue |
| | Albums | Middle-click an album cover to add the whole album |
| | Settings | Add at the end of the queue or right after the current track; a notification on each add; a diagnostic mode |
| **[Sidebar Plus](plugins/SidebarPlus)**<br>`@damocles-fr/sidebar-plus`<br>Testing · dev store | History | Every track played, this session or all time, with Play all, filter and clear |
| | Shortcuts | Pages TIDAL hides away, one click from the sidebar: Your Favorite Artists, My Most Listened, Suggested New Albums, Related Artists, and 17 more to add |
| | Track playing pages | Related Artists, Related Albums and More Albums by This Artist open for what you're listening to |
| | Scrolling sidebar | The whole sidebar scrolls when there are many entries (scrollbar can be hidden) |
| | Clean up | Hide Studio and Purchases, rename Profiles to Artists |
| | Compact pages | Your Favorite Artists with 6 per row; less space between rows on the shortcuts' pages of covers |
| **[Fast Collection](plugins/FastCollection)**<br>`@damocles-fr/fast-collection`<br>Testing · dev store | Fast list | Favorite Albums and Artists as a list: everything loaded at once, smooth scrolling |
| | Sort and filter | Instant sorting, filter as you type, Albums / EPs / Singles |
| | Grid view | Switch back to TIDAL's own page at any time |
| **Now Playing Tabs**<br>`@damocles-fr/now-playing-tabs`<br>Planned | Now Playing tabs | Artist bio and current play queue in Now Playing |
| **Audio Switch**<br>`@damocles-fr/audio-switch`<br>Planned | Output switch | Quick audio output switch with exclusive mode |
| **Fullscreen Button**<br>`@damocles-fr/fullscreen-button`<br>Planned | Fullscreen | One-click true fullscreen |

Each plugin's page has the full list of its features and settings.

## Development

Based on [luna-template](https://github.com/Inrixia/luna-template).

```sh
pnpm install
pnpm run watch   # build and serve the plugins on http://127.0.0.1:3000 (DEV store in Luna)
pnpm run build   # build into ./dist
```

Every push to `dev` or `main` publishes the matching store through GitHub Actions.

## Credits

- [Inrixia](https://github.com/Inrixia) for TidaLuna and the plugin template.
- [Drousis3](https://github.com/Drousis3/Tidaluna-nice-to-have-plugins) (Local Files) and [FlazeIGuess](https://github.com/FlazeIGuess/tidaluna-plugins) (AltPlay): Sidebar Plus adds its sidebar entries the way they do, as copies of TIDAL's own.
- [Tidalfast](https://github.com/CIoudGuy/tidalfast): its notes on TIDAL's sidebar and Home sections helped find the pages and entries Sidebar Plus works with.
- [visiuun](https://github.com/visiuun/tidaluna-plugins): Middle Click Queue follows QuickQueue's approach to find a row's track and add it to the queue.
