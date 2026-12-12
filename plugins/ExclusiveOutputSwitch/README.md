# Exclusive Output Switch

A button in TIDAL's player bar that puts your audio output in **exclusive mode** in one click, and back with a second click.

- **One click**: TIDAL plays on your output in exclusive mode, whether you were on **System Default** or on the same output in shared mode. It's the same as picking the output in TIDAL's **Sound output** menu, then **More settings > Use exclusive mode**.
- **Second click**: back to where you were (System Default, or the same output in shared mode).
- **Works while playing**: the switch happens on the fly, like TIDAL's own menu.
- **Any setup**: you choose the output in the settings, from the outputs TIDAL lists (AVR, DAC, sound card, headphones…). By default, the first output that isn't System Default.
- **Always in sync**: the icon follows the output and mode, also when you change them in TIDAL's own menu.

The icon is a speaker: **outlined** in shared mode, **filled** in exclusive mode, **struck out** when the output is missing (unplugged or turned off). Hover it to see the current output and what a click does. A **right-click** opens TIDAL's own Sound output menu.

## Settings

In **Luna Settings > Plugins > Exclusive Output Switch**:

- **Output**: the output to put in exclusive mode. It's remembered by its id and its name, so it's found again if Windows renames its id.
- **Second click**: back to where you were, always System Default, or always the same output in shared mode.
- **Button in the player bar**: show or hide the button.
- **Button position**: right of TIDAL's Sound output button, or in its place.
- **Notification**: a short message at each switch.

## Good to know

- Exclusive mode doesn't exist for System Default: Windows' own output can only be shared.
- In exclusive mode TIDAL has the output to itself (no other sound from Windows) and TIDAL's volume may be fixed: set the volume on your amplifier or DAC.
- Some outputs refuse exclusive mode (some Bluetooth devices, for instance). The plugin then shows an error instead of staying stuck.
- Other plugins that change the output or its mode can get in the way: turn off **Exclusive mode** in Inrixia's **PersistSettings**, as it puts exclusive mode back every second.

## Diagnostic

If something doesn't work, use **Copy report** in the plugin's settings and share the text: it lists TIDAL's outputs and their mode, the buttons of the player bar and the plugin's last switches. It holds no password or token.
