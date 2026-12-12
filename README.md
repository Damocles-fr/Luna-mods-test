# Luna-mods-test

[TidaLuna](https://github.com/Inrixia/TidaLuna) plugins for the TIDAL desktop client on Windows, by **Damocles-fr**.

## Install

In TIDAL, open **Luna Settings > Plugin Store**, add a store URL, then install the plugins you want.

| Store | URL | For |
|---|---|---|
| Stable | `https://github.com/Damocles-fr/Luna-mods-test/releases/download/latest/store.json` | Everyday use (`main` branch) |
| Dev | `https://github.com/Damocles-fr/Luna-mods-test/releases/download/dev/store.json` | Testing new changes (`dev` branch) |

## Plugins

| Plugin | What it does | Status |
|---|---|---|
| [Middle Click Queue](plugins/MiddleClickQueue) (`@damocles-fr/middle-click-queue`) | Middle-click a track to add it to the play queue, or an album cover to add the whole album (end of queue or play next) | Beta (0.5.0) |
| [Fast Collection](plugins/FastCollection) (`@damocles-fr/fast-collection`) | Favorite Albums and Artists as a fast list: all loaded at once, instant sorting, filter as you type | Testing (dev store) |
| [Sidebar Plus](plugins/SidebarPlus) (`@damocles-fr/sidebar-plus`) | Play history (this session or all), one-click shortcuts to Your favorite artists, My most listened, Suggested new albums, every Because you listened to on one page, Related artists (of the track playing), and 17 more pages to add; hide Studio and Purchases, rename Profiles to Artists | Testing (dev store) |
| Now Playing Tabs (`@damocles-fr/now-playing-tabs`) | Artist bio, current play queue | Planned |
| Audio Switch (`@damocles-fr/audio-switch`) | Quick audio output switch with exclusive mode | Planned |
| Fullscreen Button (`@damocles-fr/fullscreen-button`) | One-click true fullscreen | Planned |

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
