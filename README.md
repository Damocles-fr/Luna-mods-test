# Luna-mods-test

A collection of [TidaLuna](https://github.com/Inrixia/TidaLuna) plugins (mods) for the TIDAL desktop client on Windows, by **Damocles-fr**.

## Install

In TIDAL, open **Luna Settings > Plugin Store**, add a store URL, then install the plugins you want.

| Store | URL | For |
|---|---|---|
| Stable | `https://github.com/Damocles-fr/Luna-mods-test/releases/download/latest/store.json` | Everyday use (`main` branch) |
| Dev | `https://github.com/Damocles-fr/Luna-mods-test/releases/download/dev/store.json` | Testing new changes (`dev` branch) |

## Plugins

| Plugin | Features | Status |
|---|---|---|
| **[Popularity Meter](plugins/PopularityMeter/README.md)**<br>`@damocles-fr/popularity-meter` | • **Popularity column** in track lists, between Title and Artist, the same width everywhere<br>• **Meters on album covers**, facing the album title (artist pages, or everywhere)<br>• Albums, playlists, favorites, suggestions, an artist's top tracks, Sidebar Plus' History<br>• TIDAL's score out of 100, or relative to the album or artist | Beta&nbsp;0.3.1<br>stable&nbsp;store |
| **[Sidebar Plus](plugins/SidebarPlus/README.md)**<br>`@damocles-fr/sidebar-plus` | • **Adds buttons to the left sidebar**, under Home, Feed and Explore<br>• **History** of every track played, this session or all time<br>• **Shortcuts** to pages TIDAL hides away (21 to choose from)<br>• **Track playing pages**: Related Artists, Related Albums, Artist Discography<br>• **Clean up**: hide Explore, Studio and Purchases, rename Profiles to Artists<br>• **Compact pages** of covers, scrolling sidebar | Beta&nbsp;0.9.3<br>stable&nbsp;store |
| **[Fast Collection](plugins/FastCollection/README.md)**<br>`@damocles-fr/fast-collection` | • Favorite Albums and Artists as a **fast list**, all loaded at once<br>• **See and sort by popularity**, plus year, label, quality, tracks, length…<br>• Filter as you type, Albums / EPs / Singles, Random<br>• **TIDAL's grid made denser**: more covers per row, less space, same layout as the list<br>• **Collection links**: Artists first, hide Videos or Mixes & Radio | Beta&nbsp;0.6.0<br>stable&nbsp;store |
| **[Middle Click Queue](plugins/MiddleClickQueue/README.md)**<br>`@damocles-fr/middle-click-queue` | • Middle-click a track anywhere in TIDAL to add it to the play queue<br>• Middle-click an album cover to add the whole album<br>• End of the queue or right after the current track, optional notification | Beta&nbsp;0.5.1<br>stable&nbsp;store |
| **[Fullscreen Button](plugins/FullscreenButton/README.md)**<br>`@damocles-fr/fullscreen-button` | • A button in the player bar for true fullscreen, over the Windows taskbar<br>• TIDAL's top bar hidden, normal layout kept<br>• F11 to switch, Esc to leave | Beta&nbsp;0.1.0<br>stable&nbsp;store |
| **[Exclusive Output Switch](plugins/ExclusiveOutputSwitch/README.md)**<br>`@damocles-fr/exclusive-output-switch` | • **One click** in the player bar puts your output in **exclusive mode**, from System Default or from shared mode<br>• A second click takes you back<br>• Any output (AVR, DAC, sound card…), chosen in the settings<br>• Next to TIDAL's Sound output button, or in its place | Beta&nbsp;0.1.0<br>stable&nbsp;store |
| **[Now Playing Bio](https://github.com/Damocles-fr/Luna-mods-test/tree/dev/plugins/NowPlayingBio/README.md)**<br>`@damocles-fr/now-playing-bio` | • A **Bio** button in Now Playing, next to Credits<br>• The artist's **biography** where the lyrics or credits show, with clickable artists and albums<br>• Follows the track playing, every artist of a track, same look as TIDAL and your theme | Dev&nbsp;0.1.3<br>dev&nbsp;store |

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

- [Inrixia](https://github.com/Inrixia) for TidaLuna and the plugin template, and for [NativeFullscreen](https://github.com/Inrixia/luna-plugins/tree/master/plugins/NativeFullscreen), whose approach Fullscreen Button reuses.
- [Drousis3](https://github.com/Drousis3/Tidaluna-nice-to-have-plugins) (Local Files) and [FlazeIGuess](https://github.com/FlazeIGuess/tidaluna-plugins) (AltPlay): Sidebar Plus adds its sidebar entries the way they do, as copies of TIDAL's own.
- [Tidalfast](https://github.com/CIoudGuy/tidalfast): its notes on TIDAL's sidebar and Home sections helped find the pages and entries Sidebar Plus works with.
- [Inrixia](https://github.com/Inrixia/luna-plugins/tree/master/plugins/TidalTags)'s TidalTags: Popularity Meter adds its column and album meters at the same places TidalTags adds its own.
- [visiuun](https://github.com/visiuun/tidaluna-plugins): Middle Click Queue follows QuickQueue's approach to find a row's track and add it to the queue.
- [Inrixia](https://github.com/Inrixia/luna-plugins/tree/master/plugins/PersistSettings)'s PersistSettings and [vMohammad24](https://github.com/vMohammad24/luna-plugins)'s quickExclusiveMode showed how to turn exclusive mode on from a plugin, which Exclusive Output Switch builds on.
- [BaeHyolyn](https://github.com/BaeHyolyn/luna-plugins)'s TidalEQ showed how to add a tab to Now Playing by borrowing TIDAL's Credits panel, which Now Playing Bio does too.
