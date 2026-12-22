# Album Shuffle

<!-- site:skip-start -->
**Documentation:** https://spicetify.yusufaf.dev/album-shuffle/
<!-- site:skip-end -->

[![Release](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fyusufaf%2Fspicetify-extensions%2Fmain%2F.release-please-manifest.json&query=%24%5B%27extensions%2Falbum-shuffle%27%5D&prefix=v&label=release&color=blue)](https://spicetify.yusufaf.dev/album-shuffle/changelog/)

Spotify can only shuffle songs. Album Shuffle puts the albums in random order instead, and plays each one from its first song to its last.

![Spotify's queue during an album shuffle: the songs of one album in order, followed by the songs of the next](preview.png)

## Features

- **Playlists and Liked Songs**: Right-click one to play its songs album by album, with the albums in random order
- **Saved albums**: Play random albums from Your Library in full
- **Skip album**: A button in the player bar jumps to the next album
- **Works like any other list**: Next, Previous, repeat and your own queue behave as usual
- **Read-only**: It never changes your playlists, your library or your queue
- **Theme-agnostic**: Uses Spicetify's theme colors
- **Lightweight**: Single file, no dependencies, no build step

## Installation

Requires [Spicetify](https://spicetify.app/docs/getting-started), installed and applied at least once. The Marketplace route also needs the [Spicetify Marketplace](https://spicetify.app/docs/customization/marketplace) custom app.

### From Spicetify Marketplace

1. In Spotify, open **Marketplace** (the shopping-cart icon at the top left) and stay on the **Extensions** tab.
2. Search for `Album Shuffle`. If it doesn't show up, click **Load more** (» at the bottom of the list) until it does. Marketplace loads extensions in batches and only searches the ones it has loaded.
3. Hover the **Album Shuffle** card, click its download button, then click **Reload now**.

### Manually

1. Download [`album-shuffle.js`](https://raw.githubusercontent.com/yusufaf/spicetify-extensions/main/extensions/album-shuffle/album-shuffle.js) (right-click → **Save link as…**) into your Spicetify `Extensions` folder:
   - Windows: `%APPDATA%\spicetify\Extensions`
   - macOS / Linux: `~/.config/spicetify/Extensions`
2. Enable it and apply:

   ```bash
   spicetify config extensions album-shuffle.js
   spicetify apply
   ```

## Usage

**A playlist or Liked Songs:** right-click it and choose **Shuffle albums**. Only the songs in the playlist play, grouped by album and in the album's order.

**Your saved albums:** open your profile menu (top right), choose **Album Shuffle** and click **Shuffle my saved albums**. It picks up to 50 random albums and plays them in full. Turn off **Include singles and EPs** to leave those out.

![The Album Shuffle window, with a button to shuffle saved albums and a setting for singles and EPs](window.png)

While an album shuffle plays, the player bar has a **Skip album** button that goes to the first song of the next album:

![The right side of the player bar, starting with the Skip album button, a record with a line next to it](skip-album.png)

Songs you add to the queue play first, then the album continues.

## Limitations

- Album Shuffle turns Spotify's own shuffle off when it starts. Turning it back on mixes the songs of all the albums.
- Spotify doesn't count it as playing the playlist, so the playlist doesn't move up in Recents.
- The order is fixed when you start. Songs you add to the playlist later are in the next shuffle.
- A playlist with thousands of songs takes a few seconds to start.
- Songs you can't play, podcast episodes and repeated songs are left out. Songs you hid in a playlist may still play.
- With about 50 or more songs in your own queue, **Skip album** can't reach the next album.
- Two editions of an album, such as a deluxe version, count as two albums.
- Local files are grouped by their album and artist tags, so a compilation can count as several albums. Files without an album tag play on their own.

## How It Works

Album Shuffle reads the songs, groups them by album, shuffles the albums and hands Spotify the finished list to play. From then on it's an ordinary list, so nothing has to run in the background and there's nothing to clean up.

## License

MIT
