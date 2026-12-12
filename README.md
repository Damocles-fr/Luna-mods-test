# Luna-mods-test

Mods [TidaLuna](https://github.com/Inrixia/TidaLuna) pour le client TIDAL sur Windows, par **Damocles**.

## Installation

Dans TIDAL : **Luna Settings > Plugin Store**, ajoute l'adresse du store, puis installe les plugins voulus.

| Store | Adresse | Pour qui |
|---|---|---|
| Stable | `https://github.com/Damocles-fr/Luna-mods-test/releases/download/latest/store.json` | Utilisation au quotidien (branche `main`) |
| Dev | `https://github.com/Damocles-fr/Luna-mods-test/releases/download/dev/store.json` | Tests des nouveautés (branche `dev`) |

## Plugins

| Plugin | Rôle | État |
|---|---|---|
| [Clic milieu](plugins/MiddleClickQueue) (`@damocles/middle-click-queue`) | Clic du milieu sur un titre, dans n'importe quelle liste, pour l'ajouter à la fin de la file d'attente | En test |
| Menu gauche (`@damocles/sidebar-plus`) | Historique, raccourcis, masquer Studio et Achats, renommer Profils | Prévu |
| Now Playing (`@damocles/now-playing-tabs`) | Bio de l'artiste, file de lecture | Prévu |
| Sortie audio (`@damocles/audio-switch`) | Bascule rapide de sortie audio et mode exclusif | Prévu |
| Plein écran (`@damocles/fullscreen-button`) | Bouton plein écran total | Prévu |

## Développement

Basé sur [luna-template](https://github.com/Inrixia/luna-template).

```sh
pnpm install
pnpm run watch   # compile et sert les plugins sur http://127.0.0.1:3000 (store DEV dans Luna)
pnpm run build   # compile dans ./dist
```

Chaque envoi sur `dev` ou `main` publie automatiquement le store correspondant via GitHub Actions.

## Remerciements

- [Inrixia](https://github.com/Inrixia) pour TidaLuna et le modèle de plugins.
- [visiuun](https://github.com/visiuun/tidaluna-plugins) : Clic milieu reprend l'approche de QuickQueue pour retrouver le titre d'une ligne et l'ajouter à la file.
