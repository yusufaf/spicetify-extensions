# Trim Points

<!-- site:skip-start -->
**Documentation:** https://spicetify.yusufaf.dev/trim-points/
<!-- site:skip-end -->

[![Release](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fyusufaf%2Fspicetify-extensions%2Fmain%2F.release-please-manifest.json&query=%24%5B%27extensions%2Ftrim-points%27%5D&prefix=v&label=release&color=blue)](https://spicetify.yusufaf.dev/trim-points/changelog/)

Save a start and end point for any track, and Spotify skips the rest every time it plays. Useful for long intros, skits, hidden tracks after ten minutes of silence, and outros that never end.

![The Trim points window for a track, with a start time, an end time, and a button next to each that fills in the current position](preview.png)

## Features

- **Start and end points**: Set either one, or both
- **Saved per track**: A trim applies in every playlist and album the track plays from
- **Use current position**: Fill in a time from where the track is playing right now
- **Repeat-one aware**: A repeating track loops between its points
- **Stays out of your way**: Drag the progress bar outside the points and Spotify keeps playing from there. The Previous button goes back to the start point
- **Markers**: The progress bar shows where the playing track starts and ends
- **Local files too**: Works on your own files as well as Spotify tracks
- **Theme-agnostic**: Uses Spicetify's theme colors
- **Lightweight**: Single file, no dependencies, no build step

## Installation

Requires [Spicetify](https://spicetify.app/docs/getting-started), installed and applied at least once. The Marketplace route also needs the [Spicetify Marketplace](https://spicetify.app/docs/customization/marketplace) custom app.

### From Spicetify Marketplace

1. In Spotify, open **Marketplace** (the shopping-cart icon at the top left) and stay on the **Extensions** tab.
2. Search for `Trim Points`. If it doesn't show up, click **Load more** (» at the bottom of the list) until it does. Marketplace loads extensions in batches and only searches the ones it has loaded.
3. Hover the **Trim Points** card, click its download button, then click **Reload now**.

### Manually

1. Download [`trim-points.js`](https://raw.githubusercontent.com/yusufaf/spicetify-extensions/main/extensions/trim-points/trim-points.js) (right-click → **Save link as…**) into your Spicetify `Extensions` folder:
   - Windows: `%APPDATA%\spicetify\Extensions`
   - macOS / Linux: `~/.config/spicetify/Extensions`
2. Enable it and apply:

   ```bash
   spicetify config extensions trim-points.js
   spicetify apply
   ```

## Usage

1. **Set points**: Right-click a track and choose **Set trim points…**. Type times like `1:23`, or play the track and click **Use current position**. Leave a field empty to keep that end of the track as it is.
2. **Change or remove them**: Open the same window again. **Clear** removes the trim.
3. **See them all**: Open your profile menu (top right) and choose **Trim Points** to edit or delete any trim and change the options.

![Spotify's progress bar with two small markers, one at the start point and one at the end point](screenshots/progress-bar.png)

### Options

| Option | Default | What it does |
|--------|---------|--------------|
| Apply trim points | On | Turns trimming on or off without deleting anything |
| Show points on the progress bar | On | Marks the start and end of the playing track |

## Limitations

- Trims only apply while this computer is the one playing. Your phone and other devices play the full track.
- You may hear up to about a second of a trimmed intro before Spotify jumps to the start point.
- An end point can't be in the last two seconds of a track, because skipping that late could skip the next track as well.
- Going all the way back to 0:00 counts as restarting the track, so it jumps to the start point. To hear a trimmed intro, drag to a second or later, or turn off **Apply trim points**.
- Spotify treats the single and album versions of a song as different tracks, so each needs its own trim.

## How It Works

Trims are stored in Spotify's `localStorage` (`trim-points-data`, `trim-points-config`), keyed by track URI. While a track plays, the extension compares its position with your points: a new play before the start point jumps to it, and playing through the end point moves to the next track. If the position jumps ahead by more than the time that has passed, you moved it yourself, and the extension leaves it alone.

## License

MIT
