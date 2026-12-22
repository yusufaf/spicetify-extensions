# Spicetify Enhanced Folders

<!-- site:skip-start -->
**Documentation:** https://spicetify.yusufaf.dev/enhanced-folders/
<!-- site:skip-end -->

[![Release](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fyusufaf%2Fspicetify-extensions%2Fmain%2F.release-please-manifest.json&query=%24%5B%27extensions%2Fenhanced-folders%27%5D&prefix=v&label=release&color=blue)](https://spicetify.yusufaf.dev/enhanced-folders/changelog/)

Add custom images, descriptions, and inline rename to Spotify playlist folders — the metadata Spotify never exposed natively.

![Six playlist folders in the Your Library sidebar, each showing a custom cover image instead of the default folder icon](preview.png)

## Features

- **Custom image per folder** — replaces the default folder icon in Your Library with any image you upload (auto-cropped to a 354px JPEG, ~150 KB), in list and grid views, with the sidebar collapsed, narrow or expanded (Compact list shows no artwork, so there only the description applies)
- **Folder indicator** — optional corner badge, stacked-card edges or folder-tab shape on folders with a custom image, so they don't pass for playlists in grid view (off by default)
- **Custom description** — free-text per folder, shown as a hover tooltip on the folder's row or card
- **Inline rename** — change the folder name from the same dialog (uses `Spicetify.Platform.RootlistAPI.renameFolder`, no need to open Spotify's separate Rename dialog)
- **Folders filter chip** — a **Folders** chip in the sidebar filter bar (next to Playlists, Albums, …) that swaps the library list for a folders-only view; click a folder to expand its playlists inline. Click any native chip to return to Spotify's list
- **One context-menu entry** — right-click any folder → **Edit folder details**; image picker + description + name fields in one modal
- **Profile-dropdown settings panel** — folder indicator choice, Export / Import folder data as JSON, clean up stale entries, force re-render
- **Theme-aware** — uses Spice CSS variables so the UI matches the active Spicetify theme (parity with Album Length, Listening List, Enhanced Pins)
- **Robust against Spotify UI churn** — multi-strategy URI lookup and selector fallbacks; debounced `MutationObserver` so sidebar re-renders don't thrash

## How It Works

Spotify treats playlist folders as client-side rootlist nodes; they have no first-class metadata API and no native edit dialog. This extension:

1. Enumerates folders via `Spicetify.Platform.RootlistAPI.getContents()` (the modern Platform API — the legacy `sp://core-playlist/v1/rootlist` Cosmos endpoint no longer resolves in current Spotify)
2. Registers an `Edit folder details` item in the folder context menu via `Spicetify.ContextMenu`
3. Persists per-folder image (base64 JPEG, square-cropped to ~354px) and description in `Spicetify.LocalStorage`, keyed by folder ID
4. Decorates the sidebar by finding each folder's row (list views) or card (grid views) via the ids Spotify puts on them (`listrow-title-<uri>`, `card-title-<uri>`, `onClickHint<uri>`), then overlaying the user's image inside the existing artwork box (forces `position: relative` on the box at decoration time so the absolutely-positioned image stays bounded). The image goes under the box's own Play button, so hover-to-play still works
5. Renames via the protobuf-backed `RootlistAPI.renameFolder({uri}, name)` modification, which dispatches a rootlist-changed event that Spotify's React tree picks up automatically — no manual refresh needed

## Installation

Requires [Spicetify](https://spicetify.app/docs/getting-started), installed and applied at least once, and the Spotify desktop app (the web player isn't supported). The Marketplace route also needs the [Spicetify Marketplace](https://spicetify.app/docs/customization/marketplace) custom app.

### From Spicetify Marketplace

1. In Spotify, open **Marketplace** (the shopping-cart icon at the top left) and stay on the **Extensions** tab.
2. Search for `Enhanced Folders`. If it doesn't show up, click **Load more** (» at the bottom of the list) until it does. Marketplace loads extensions in batches and only searches the ones it has loaded.
3. Hover the **Enhanced Folders** card, click its download button, then click **Reload now**.

### Manually

1. Download [`enhanced-folders.js`](https://raw.githubusercontent.com/yusufaf/spicetify-extensions/main/extensions/enhanced-folders/enhanced-folders.js) (right-click → **Save link as…**) into your Spicetify `Extensions` folder:
   - Windows: `%APPDATA%\spicetify\Extensions`
   - macOS / Linux: `~/.config/spicetify/Extensions`
2. Enable it and apply:

   ```bash
   spicetify config extensions enhanced-folders.js
   spicetify apply
   ```

To confirm it loaded, open DevTools (`Ctrl+Shift+J`, requires `spicetify enable-devtools`) and look for `[Enhanced Folders] Booted.` in the console.

## Usage

Right-click any playlist folder in the sidebar → **Edit folder details** → upload an image, type a description, optionally rename, save.

![Edit folder details dialog with a custom cover image, the folder name and a description](edit-dialog.png)

| Action | Where |
| --- | --- |
| Edit folder image / description / name | Folder right-click → **Edit folder details** |
| Export folder data as JSON | Profile dropdown (top-right avatar) → **Enhanced Folders** → Export |
| Import folder data | Profile dropdown → **Enhanced Folders** → Import (Merge or Replace) |
| Clean up entries for deleted folders | Profile dropdown → **Enhanced Folders** → Clean up deleted folders |
| Force a sidebar re-render | Profile dropdown → **Enhanced Folders** → Re-render sidebar |
| Mark folders that have a custom image | Profile dropdown → **Enhanced Folders** → Folder indicator on custom images |

### Folder indicator

A custom image covers Spotify's folder icon, so in grid view a folder can look like a playlist. **Folder indicator on custom images** adds a mark to folders that have an image; it applies as soon as you pick it, in every view that shows artwork. Folders without an image keep Spotify's own icon.

| Corner badge | Stacked cards | Folder tab |
| --- | --- | --- |
| ![Folder art with a small folder badge in its top-left corner](indicator-badge.png) | ![Folder art with two offset card edges peeking out above it](indicator-stack.png) | ![Folder art cut into a folder shape with a tab along its top edge](indicator-tab.png) |

The choice is stored on its own (`enhanced-folders:indicator`), outside Export / Import.

## Backup & Sync

Folder IDs are local to each Spicetify install — they don't sync across devices via Spotify. To move customizations between machines, **Export** to JSON on the source machine and **Import** on the target.

The export format is a single JSON document keyed by folder ID:

```json
{
  "schemaVersion": 1,
  "folders": {
    "bcc91019a404b0f3": {
      "image": "data:image/jpeg;base64,/9j/...",
      "description": "Workout playlists",
      "updatedAt": 1748131200000
    }
  }
}
```

Import keeps only inline `data:image/` images. Any other `image` value (a remote URL, say) is skipped: Merge keeps the folder's local image in its place, Replace leaves the folder without one.

## Troubleshooting

- **Image isn't appearing in the sidebar** — open DevTools (`Ctrl+Shift+J`). If you see `[Enhanced Folders] none of N stored folder(s) is rendered right now`, the folder is scrolled out of view, hidden by a filter, or inside a collapsed folder. If you see `folder row(s) have no artwork box` outside Compact list view (which has no artwork), Spotify's markup changed. If decoration consistently fails after a Spotify update, file an issue with your Spotify version and a snippet of a folder row's HTML.
- **Rename toast says "API unavailable"** — the `RootlistAPI.renameFolder` signature changed in your Spotify version. File an issue with your Spotify version; image/description save will still work.
- **Customizations missing on another device** — expected. Folder IDs are local. Use Export / Import.
- **Lost data after Spotify reinstall** — same reason. Back up via Export regularly.

## Compatibility

Tested against Spotify desktop on Windows with the YourLibraryX sidebar in every view (compact/default list and grid; collapsed, narrow and expanded sidebar), including Spotify 1.3.4.258 and 1.3.6.1921. Spotify 1.3.4.258 dropped the mapped `main-yourLibraryX-*` classes, so each lookup below tries the older selectors first and then falls back to the 1.3.4 structure. Selectors used:
- Row lookup: one pass over every element whose id starts with `listrow-title-` (list rows), `card-title-` (default grid cards) or `onClickHint` (both) and ends in a `:folder:<id>` URI → `.closest('.main-yourLibraryX-listItem, li, [role="treeitem"], [role="row"]')`. Folders only render in Your Library (there is no folder page or Home card), so that is the only surface decorated
- Artwork slot: `.x-entityImage-imageContainer` / `.main-cardImage-imageWrapper` / `.main-yourLibraryX-listItemArtwork` / `.main-yourLibraryX-rowImage` / `[data-testid="entity-image"]` (first match wins). On 1.3.4+, where the row is an Encore ListRow or Card: the first `svg`/`img` not inside a button in `[class*="list-row__header-side"]` (list) or `[data-encore-id="card"]` (grid), at least 32px square, climbing through the ancestors with the same box as its wrapper to the artwork box: the nearest one that is both rounded and clips overflow, else the outermost rounded one, else the nearest one that clips. The icon's wrapper is hidden under the image
- Rootlist enumeration: `Spicetify.Platform.RootlistAPI.getContents()`
- Rename: `Spicetify.Platform.RootlistAPI.renameFolder({uri}, newName)`
- Folders filter chip bar: `[role="listbox"][aria-label="Filter options"]` (react-aria listbox). Each native chip carries `data-encore-id="chip"`; the Folders chip is a clone of one, with the native `e-10451-legacy-chip--selected` classes toggled for its active look
- Folders filter list root (hidden while the Folders view is active): `.main-yourLibraryX-libraryRootlist` / `[data-testid="rootlist"]` / `.main-yourLibraryX-libraryItemContainer` / `.main-yourLibraryX-listItemContainer`. On 1.3.4+: the library `[role="grid"]` (or `treegrid`) inside `#Desktop_LeftSidebar_Id` / `.YourLibraryX`, climbing to its wrapper directly under the scroll content (`[data-overlayscrollbars-viewport] > div`), so the search/sort row stays visible
- Folder indicator: a `data-ef-indicator` attribute on `<html>` plus CSS on our own `.ef-has-image` slot; grid vs list told apart by `[data-encore-id="card"]`. Stacked cards in list rows draw on the slot's parent, which is made `position: relative` while that style is on.

If Spotify renames these classes in a future build, decoration will silently no-op (no errors thrown) and the issue will be a selector update.

## Contributing

See [CONTRIBUTING.md](../../CONTRIBUTING.md).

## License

MIT — see [LICENSE](../../LICENSE).

## Acknowledgments

- [SunsetTechuila/imaged-folders](https://github.com/SunsetTechuila/imaged-folders) — prior art for folder images (now archived); selector patterns referenced here
- [Dribbblish theme](https://github.com/spicetify/spicetify-themes/tree/master/Dribbblish) — first to introduce folder images, theme-locked
- [bespoke-alpha/stdlib](https://github.com/bespoke-alpha/stdlib) — auto-generated Spotify Platform type definitions, invaluable for reverse-engineering `renameFolder`'s signature
