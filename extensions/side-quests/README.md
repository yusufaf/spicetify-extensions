# Side Quests

<!-- site:skip-start -->
**Documentation:** https://spicetify.yusufaf.dev/side-quests/
<!-- site:skip-end -->

[![Release](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fyusufaf%2Fspicetify-extensions%2Fmain%2F.release-please-manifest.json&query=%24%5B%27extensions%2Fside-quests%27%5D&prefix=v&label=release&color=blue)](https://spicetify.yusufaf.dev/side-quests/changelog/)

Your library is full of music you meant to get back to. Side Quests picks some of it for you: one small quest a day and two albums a week. Just listen, and they complete themselves.

![The Side Quests window with a daily artist quest and two weekly album quests, one of them done](preview.png)

## Features

- **From your own library**: Albums, artists and playlists you saved and then left alone
- **Useful from day one**: Uses the dates Spotify already keeps, so there is no history to build up first
- **Completes itself**: Songs count as you play them, from wherever you start them
- **No pressure**: No streaks and no points. Swap any quest you don't fancy, as often as you like
- **Read-only**: It never changes your library
- **Theme-agnostic**: Uses Spicetify's theme colors
- **Lightweight**: Single file, no dependencies, no build step

## Installation

Requires [Spicetify](https://spicetify.app/docs/getting-started), installed and applied at least once. The Marketplace route also needs the [Spicetify Marketplace](https://spicetify.app/docs/customization/marketplace) custom app.

### From Spicetify Marketplace

1. In Spotify, open **Marketplace** (the shopping-cart icon at the top left) and stay on the **Extensions** tab.
2. Search for `Side Quests`. If it doesn't show up, click **Load more** (» at the bottom of the list) until it does. Marketplace loads extensions in batches and only searches the ones it has loaded.
3. Hover the **Side Quests** card, click its download button, then click **Reload now**.

### Manually

1. Download [`side-quests.js`](https://raw.githubusercontent.com/yusufaf/spicetify-extensions/main/extensions/side-quests/side-quests.js) (right-click → **Save link as…**) into your Spicetify `Extensions` folder:
   - Windows: `%APPDATA%\spicetify\Extensions`
   - macOS / Linux: `~/.config/spicetify/Extensions`
2. Enable it and apply:

   ```bash
   spicetify config extensions side-quests.js
   spicetify apply
   ```

## Usage

Click the flag in the top bar, or open your profile menu (top right) and choose **Side Quests**. The number on the flag is how many quests are open.

| Quest | Picked from | Done when you've played |
|-------|-------------|-------------------------|
| Daily: an artist | Artists you follow, with no recent play found | 3 of their songs |
| Daily: a playlist | Playlists you last played over 6 months ago | 5 songs from the playlist |
| Weekly: return to an album | Albums you last played over 6 months ago | 80% of its songs |
| Weekly: another album | Albums you saved over 6 months ago, with no play on record | 80% of its songs |

The daily quest is one of the two kinds, and changes at midnight. Weekly quests change on Monday. If nothing is 6 months old, 3 months and then 1 month will do.

A song counts once half of it has played, and once per quest. What you were offered doesn't come back for 30 days.

The two arrows swap a quest for another one and drop its progress. In the same window you can hide the flag and turn off the message for finished quests.

## Limitations

- Only songs played while Spotify is open on this computer count. What you play on your phone with it closed doesn't.
- "No play on record" means that Spotify has no date for it. You may well have played it: the dates don't go back forever.
- A playlist quest only counts songs started from that playlist, not from the queue or from a folder. Shuffling it with [Album Shuffle](https://spicetify.yusufaf.dev/album-shuffle/) doesn't count either.
- Singles, EPs, compilations, and albums with fewer than 5 or more than 30 songs are never picked.

## How It Works

Spotify notes when you added each item in your library, and when you last played most of them. Side Quests picks at random from what has been left alone for long enough, favoring what you've neglected the longest, and checks that it has enough playable songs.

Quests and progress are stored on your computer, in Spotify's local storage.

## License

MIT
