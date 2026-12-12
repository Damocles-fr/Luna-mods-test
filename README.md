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
| Sidebar Plus (`@damocles-fr/sidebar-plus`) | Play history, shortcuts, hide Studio and Purchases, rename Profiles | Planned |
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
- [visiuun](https://github.com/visiuun/tidaluna-plugins): Middle Click Queue follows QuickQueue's approach to find a row's track and add it to the queue.
