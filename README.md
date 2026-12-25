# Homeface

A Pebble Time 2 watchface showing the time, date, weather and a second time zone, written in Alloy.
Forked from [Homezone](https://github.com/ciaranpflanagan/pebble-watchfaces/tree/main/console-watchface)
by Ciaran Flanagan.

<p>
  <img src="store/emery_dark.png" width="200" alt="Homeface, dark theme">
  <img src="store/emery_light.png" width="200" alt="Homeface, light theme">
</p>

## Build

Requires Pebble SDK 4.44 or later and the Pebble mobile app 2.0 or later.

```sh
pebble build
pebble install --phone <phone-ip>
```

## Fonts

The fonts in `src/embeddedjs/assets` are generated; edit the sources and rerun the tool:

- `tools/pixfont.py`: pixel fonts from `fonts-src/*.txt`.
- `tools/iconfont.py`: weather icons from `fonts-src/phosphor`.
- `tools/metrics.py`: refreshes `src/embeddedjs/metrics.js` after a font change (run between two builds).

## Privacy

Weather comes from the Pebble weather plugin, using the weather location, provider and units set
in the Pebble app. Homeface itself makes no network requests and collects or stores nothing.

## Licence

MIT, see [LICENSE](LICENSE). Space Grotesk and the pixel fonts are under the SIL OFL 1.1
(`src/embeddedjs/assets/OFL.txt`); Phosphor icons are MIT.
