# Linked Tracks

<!-- site:skip-start -->
**Documentation:** https://spicetify.yusufaf.dev/linked-tracks/
<!-- site:skip-end -->

[![Release](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fyusufaf%2Fspicetify-extensions%2Fmain%2F.release-please-manifest.json&query=%24%5B%27extensions%2Flinked-tracks%27%5D&prefix=v&label=release&color=blue)](https://spicetify.yusufaf.dev/linked-tracks/changelog/)

Some songs belong together: an intro and its song, or two tracks that run into each other. Link them in a playlist, and shuffle plays them one after the other, in order.

![The Linked Tracks window with two groups of linked songs, each with buttons to reorder and unlink](preview.png)

## Features

- **Link any songs in a playlist**: From 2 to 50 at a time, from different albums and from anywhere in the playlist
- **Works with Spotify's own shuffle**: Start a playlist the way you always do
- **Liked Songs too**: Links work there like in any other playlist
- **Easy to change**: Reorder or unlink songs in one window
- **Read-only**: It never changes your playlists
- **Theme-agnostic**: Uses Spicetify's theme colors
- **Lightweight**: Single file, no dependencies, no build step

## Installation

Requires [Spicetify](https://spicetify.app/docs/getting-started), installed and applied at least once. The Marketplace route also needs the [Spicetify Marketplace](https://spicetify.app/docs/customization/marketplace) custom app.

### From Spicetify Marketplace

1. In Spotify, open **Marketplace** (the shopping-cart icon at the top left) and stay on the **Extensions** tab.
2. Search for `Linked Tracks`. If it doesn't show up, click **Load more** (» at the bottom of the list) until it does. Marketplace loads extensions in batches and only searches the ones it has loaded.
3. Hover the **Linked Tracks** card, click its download button, then click **Reload now**.

### Manually

1. Download [`linked-tracks.js`](https://raw.githubusercontent.com/yusufaf/spicetify-extensions/main/extensions/linked-tracks/linked-tracks.js) (right-click → **Save link as…**) into your Spicetify `Extensions` folder:
   - Windows: `%APPDATA%\spicetify\Extensions`
   - macOS / Linux: `~/.config/spicetify/Extensions`
2. Enable it and apply:

   ```bash
   spicetify config extensions linked-tracks.js
   spicetify apply
   ```

## Usage

1. Open a playlist and select the songs: click the first one, then Ctrl-click the others (Cmd-click on macOS).
2. Right-click the selection and choose **Link tracks**. The songs are linked in the playlist's order.
3. Play the playlist with shuffle on.

To change the order or unlink songs, right-click a linked song and choose **Edit linked tracks**, or open your profile menu (top right) and choose **Linked Tracks**.

Songs you add to the queue still play. They can come before a linked group or in between its songs, like in any playlist.

## Limitations

- It only works while this Spotify app is playing. Phones and other devices shuffle as usual.
- If a song from the middle of a group plays first, because you clicked it or shuffle started with it, only the songs after it follow. The ones before it play on their own later.
- Groups tend to come up a little earlier than single songs, because the whole group plays when shuffle reaches any of its songs.
- Links belong to one playlist. A song can be in one group per playlist. If a playlist has the same song twice, linking it can make it play only once.
- In long playlists, going back with **Previous** can pass over a linked song.
- Linked songs are brought together about 20 songs ahead, a moment after the last skip. If you skip through many songs without a pause, a group can come up before that.

## How It Works

Spotify decides on the next 80 or so songs ahead of time. When a linked song gets close, Linked Tracks moves the rest of its group next to it. Songs that Spotify hasn't loaded yet are added as a copy, and their original place is removed once it shows up, so nothing plays twice.

Links are stored on your computer, in Spotify's local storage.

## License

MIT
