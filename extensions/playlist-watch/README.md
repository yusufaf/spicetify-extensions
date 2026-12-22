# Playlist Watch

<!-- site:skip-start -->
**Documentation:** https://spicetify.yusufaf.dev/playlist-watch/
<!-- site:skip-end -->

[![Release](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fyusufaf%2Fspicetify-extensions%2Fmain%2F.release-please-manifest.json&query=%24%5B%27extensions%2Fplaylist-watch%27%5D&prefix=v&label=release&color=blue)](https://spicetify.yusufaf.dev/playlist-watch/changelog/)

Songs leave Spotify all the time, and your playlists get shorter without a word. Playlist Watch remembers what was in them, tells you when a song disappears, and helps you find another version.

![The Playlist Watch window, listing songs that are no longer on Spotify under the playlist they are in, each with a Search button](preview.png)

## Features

- **No longer on Spotify**: Every song in your playlists and Liked Songs that Spotify has taken down, including ones that were already gone
- **Notifications**: One message when new songs disappear, not one per song
- **Search**: One click to look for another version of a song
- **No longer in a playlist**: Songs that left a playlist in the last 90 days, with the title and artist they had
- **Few false alarms**: Songs blocked by the explicit filter, offline mode or your plan don't count, and every change is read twice before it's reported
- **Last played**: Your Library and playlist pages show when you last played each playlist, colored by how long ago that was
- **Read-only**: It never changes your playlists
- **Private**: Everything stays on your computer
- **Theme-agnostic**: Uses Spicetify's theme colors
- **Lightweight**: Single file, no dependencies, no build step

## Installation

Requires [Spicetify](https://spicetify.app/docs/getting-started), installed and applied at least once. The Marketplace route also needs the [Spicetify Marketplace](https://spicetify.app/docs/customization/marketplace) custom app.

### From Spicetify Marketplace

1. In Spotify, open **Marketplace** (the shopping-cart icon at the top left) and stay on the **Extensions** tab.
2. Search for `Playlist Watch`. If it doesn't show up, click **Load more** (» at the bottom of the list) until it does. Marketplace loads extensions in batches and only searches the ones it has loaded.
3. Hover the **Playlist Watch** card, click its download button, then click **Reload now**.

### Manually

1. Download [`playlist-watch.js`](https://raw.githubusercontent.com/yusufaf/spicetify-extensions/main/extensions/playlist-watch/playlist-watch.js) (right-click → **Save link as…**) into your Spicetify `Extensions` folder:
   - Windows: `%APPDATA%\spicetify\Extensions`
   - macOS / Linux: `~/.config/spicetify/Extensions`
2. Enable it and apply:

   ```bash
   spicetify config extensions playlist-watch.js
   spicetify apply
   ```

## Usage

The first check starts a minute after Spotify opens. It records what is in your playlists and lists the songs that are already gone. After that, each playlist is checked once a day while Spotify is open, and you get a notification when something new disappears.

Open your profile menu (top right) and choose **Playlist Watch** to see the list, or click **Check now** to check everything right away.

### Last played

Each playlist in Your Library shows how long ago you last played it, and so does the top of a playlist's page. Hover over a playlist in the list, or over the text on its page, for the exact date.

![Six playlists in Your Library, each followed by when it was last played: green for hours and days ago, then yellow, orange and red, and gray for one with no play on record](last-played.png)

The color goes from green to red as time passes:

| Last played | Default color |
|-------------|---------------|
| In the last 30 days | Green |
| In the last 90 days | Yellow |
| In the last 180 days | Orange |
| Longer ago | Red |

To change the colors or the number of days, open **Playlist Watch** and unfold **Last-played colors**. The dates come from Spotify, so they are there from the start.

### Options

| Option | Default | What it does |
|--------|---------|--------------|
| Check my playlists every day | On | Turns the daily check on or off. **Check now** always works |
| Notify me when songs leave Spotify | On | Shows a message when a check finds new ones |
| Show when playlists were last played | On | Adds the last-played text to Your Library and playlist pages |
| Color by how long ago | On | Colors that text. It's under **Last-played colors**, with the colors and days |

## Limitations

- It can only name songs it has seen. For songs that were gone before the first check, it shows what Spotify still knows about them.
- It watches Liked Songs and playlists you own, not playlists you follow.
- "No longer on Spotify" means not available in your country. A song can be gone for you and still play elsewhere, and it leaves the list if it comes back.
- Spotify doesn't say who removed a song from a playlist, so **No longer in a playlist** includes songs you removed yourself.
- Local files and podcast episodes are skipped.
- Last-played text needs the library's default list view. The compact and grid views have no room for it.
- **No play on record** means Spotify has no date for a playlist. Its dates only go back so far, so you may have played it long ago. Liked Songs has no date at all, and neither do playlists you haven't added to Your Library.
- Checks only run while Spotify is open on this computer.

## How It Works

Playlist Watch saves the title, artists, album and date added of each song in a database inside Spotify (IndexedDB, `playlist-watch`). Each check compares your playlists with that record. When a song has become unplayable, it asks Spotify for the reason and only reports songs that left the catalogue.

## License

MIT
