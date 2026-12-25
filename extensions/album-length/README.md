# Album Length

<!-- site:skip-start -->
**Documentation:** https://spicetify.yusufaf.dev/album-length/
<!-- site:skip-end -->

[![Release](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fyusufaf%2Fspicetify-extensions%2Fmain%2F.release-please-manifest.json&query=%24%5B%27extensions%2Falbum-length%27%5D&prefix=v&label=release&color=blue)](https://spicetify.yusufaf.dev/album-length/changelog/)

A [Spicetify](https://spicetify.app/) extension that surfaces the length of each track's source album / EP inline in playlists, Liked Songs, and the Queue — so you can see at a glance how long the whole project is without clicking into the album.

![A playlist with each track's album length under the album name](album-inline.png)

## Why

If you keep playlists made of tracks pulled from different albums and EPs, Spotify shows you the track duration but never the album duration. To know whether a song belongs to a 22-minute EP or a 70-minute LP, you have to click into the album. This extension shows that number where you can already see the album name.

## Features

- Album length shown under the album name in the existing **Album** column (or under the song length, if you prefer).
- Or in a column of its own on playlists and Liked Songs, next to the song length.
- Works in **Playlists**, **Liked Songs**, and the **Queue** — toggle each surface independently.
- Format options: `42m` / `1h 23m`, `42:13`, `1 hour 23 minutes`, or auto-hybrid.
- Tooltip mode if you'd rather see the length on hover.
- Optional color-coding by album length, with customizable colors and tier boundaries.
- Singles auto-hidden — when a track *is* the album, the redundant badge is suppressed.
- Album durations are cached indefinitely (album lengths don't change). Cache lives in `Spicetify.LocalStorage`.
- Settings live in the **profile menu** (top-right avatar dropdown → "Album Length").

## Install

Requires [Spicetify](https://spicetify.app/docs/getting-started), installed and applied at least once. The Marketplace route also needs the [Spicetify Marketplace](https://spicetify.app/docs/customization/marketplace) custom app.

### From Spicetify Marketplace

1. In Spotify, open **Marketplace** (the shopping-cart icon at the top left) and stay on the **Extensions** tab.
2. Search for `Album Length`. If it doesn't show up, click **Load more** (» at the bottom of the list) until it does. Marketplace loads extensions in batches and only searches the ones it has loaded.
3. Hover the **Album Length** card, click its download button, then click **Reload now**.

### Manually

1. Download [`album-length.js`](https://raw.githubusercontent.com/yusufaf/spicetify-extensions/main/extensions/album-length/album-length.js) (right-click → **Save link as…**) into your Spicetify `Extensions` folder:
   - Windows: `%APPDATA%\spicetify\Extensions`
   - macOS / Linux: `~/.config/spicetify/Extensions`
2. Enable it and apply:

   ```bash
   spicetify config extensions album-length.js
   spicetify apply
   ```

## Display modes

Subtext (default) always shows the length under the album name. Tooltip mode hides it until you hover the album name.

| Tooltip on hover |
| --- |
| ![Tooltip showing album length on hover](album-tooltip.png) |

### A column of its own

Turn on **Show in its own column** in the settings, or tick **Album length** in the tracklist's own menus: right-click the column headers, or click the sort/view button above the list.

The column shows on playlists and Liked Songs when it fits. When it doesn't, lengths go back to the display mode and placement you chose. It also needs Spotify's **Album** column, because that's where each track's album comes from. It works alongside the [Producers](https://spicetify.yusufaf.dev/producers/) column, from Producers 0.3.1 on.

![A playlist with an Album length column next to the song length](album-column.png)

## Settings

Open the Spotify profile dropdown (top-right) → **Album Length**.

![Album Length settings modal](album-length-settings.png)

| Setting | Description |
| --- | --- |
| Display mode | `Subtext` (default) or `Tooltip` |
| Placement | Under the album name (default) or under the song length |
| Own column | Shows lengths in a separate column where there's room (off by default) |
| Format | `Short` (`1h 23m`), `Colon` (`1:23:00`), `Long` (`1 hour 23 minutes`), `Auto` |
| Show on | Playlists / Liked Songs / Queue — toggle each |
| Hide singles | Suppresses the badge for 1-track "albums" (default on) |
| Color-code badges | Tints each badge by album length (off by default) |
| Badge colors | Per-tier color (swatch or `#rrggbb`) and the minute boundary between tiers |
| Clear cache | Forces a refetch of all album durations |

### Badge colors

With color-coding enabled, badges are tinted across four length tiers — by default green
under 30 min, yellow to 60 min, orange to 120 min, red beyond. Each tier's color and the
boundary between tiers are editable: pick from the swatch or type a hex value (`#rrggbb`
or `#rgb` shorthand). Boundaries are kept in ascending order automatically, and **Reset
colors & thresholds** restores the defaults.

## How it works

Each tracklist row contains a link to the album it came from (`/album/<id>`). When the row is rendered, the extension extracts that id and fetches the album's track list — first via Spicetify's internal Cosmos endpoint (`wg://album/v1/album-app/album/<id>/desktop`), falling back to GraphQL (`getAlbum`) on newer Spotify builds where the legacy endpoint is gone. Track durations are summed and the total is persisted to `Spicetify.LocalStorage` indefinitely. A single `MutationObserver` on the main view container handles re-injection when Spotify re-renders rows.

## License

MIT — see [LICENSE](../../LICENSE).
