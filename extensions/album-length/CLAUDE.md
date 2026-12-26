# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A single-file Spicetify extension (`album-length.js`, ~1700 lines, no build step) that appends each track's *source album* duration to tracklist rows in Spotify's desktop client. Everything ships as one IIFE: config, storage, fetching, DOM injection, styles, and the settings modal.

## Commands

Run from the repo root: `bun run test` (syntax-checks every extension, including `node --check album-length.js`; and runs its `test/*.test.js`: `layout` and `singles`). Commits and releases: see the repo-root CLAUDE.md.

### Testing changes in the real client

Only the pure functions (layout, singles) have unit tests. The rest is verified by hand against a running Spotify:

1. Copy `album-length.js` to `%APPDATA%\spicetify\Extensions\` (Windows) or `~/.config/spicetify/Extensions/`.
2. `spicetify apply` — Spotify restarts.
3. DevTools (`Ctrl+Shift+J`), filter console for `[Album Length]`.

`tests.live.md` holds the live smoke-test checklist (T1–T8: injection, cache population, config defaults, cache clear, hot-reload, footer links, own column, singles). Use the `spicetify-live-test` skill for CDP mechanics (reload xpui, eval against `Spicetify.*`, screenshot) instead of asking the user to click through manually.

## Architecture

**Single MutationObserver → debounced full sweep.** `setupObserver()` watches `.Root__main-view` (subtree) plus `Spicetify.Platform.History.listen`. Every mutation calls `scheduleInject()` (120 ms debounce) → `injectAll()` walks *all* visible rows → `injectIntoRow()` per row. The same sweep also runs on `aria-colcount` changes, a main-view resize and changes to the grid's inline template (column drag). A separate observer on `<body>` only adds our toggle to Spotify's tracklist menus. There is no per-row observer; rows are re-scanned wholesale because Spotify virtualizes and re-renders them constantly.

**Two-tier fetch with fallback** (`fetchAlbumSummary`): legacy Cosmos `wg://album/v1/album-app/album/<id>/desktop` first, then `Spicetify.GraphQL.Request(Definitions.getAlbum)`. Newer Spotify builds have dropped the Cosmos endpoint, and the GraphQL `albumUnion` shape varies by schema version — hence `collectTracksLegacy`/`collectTracksGraphQL` both probe several shapes. When Spotify breaks the extension, this is almost always where.

**Caching is permanent by design.** Album durations never change, so `albumDurationCache` (in-memory `Map`) is mirrored to `Spicetify.LocalStorage` under `album-length-cache` with no TTL. `inFlight` dedupes concurrent fetches for the same album id. One-track singles are stored as `{ms, single: true}`; whether to hide them is decided at display time by `lengthToShow`, never in the cache. A `null` value is a single cached by 1.2.0 or older without its length: it stays hidden while "Hide for singles" is on, and counts as a cache miss once it's off.

**Idempotency is the hard part.** Spotify renders sibling `.main-trackList-trackListRow` elements at near-identical vertical positions (content row + interaction overlay), and rows can nest. Duplicate badges are guarded at four layers, all intentional:
- `extractAlbumFromRow` — skips an anchor whose `closest(SEL_TRACKLIST_ROW)` isn't this row (nested-row ownership).
- `injectAll` — sorts rows by `getBoundingClientRect().top`, skips any within 4 px of the previous (overlay twins).
- `appendInlineBadge` — refuses if a badge already exists in row scope or visually overlaps (±8 px top, ±240 px left).
- `sweepDuplicateBadges` — runs 250 ms after each sweep, removes visually-overlapping leftovers.

Before simplifying any of these, read the comments above them — each was added for a specific observed bug.

**Own column.** With `ownColumn` on, `updateColumn()` runs at the start of every sweep and decides between a column and the display the user had. `resolveLayout` is the decision; `columnGrid` is its result (the grid our column is in, or null). Things that aren't obvious:
- The grid template is shared with other extensions through `shared/tracklist-columns.js`. Never write a template rule here.
- It refreshes the shared rule *before* reading the computed template. Otherwise it would measure its own stale copy after a native column is added.
- Album ids come only from the Album column's links. Hiding that column removes them all, so the column goes too (`linkMemory`).
- `.pr-active` on the grid means Producers 0.3.0 or older, which overrides the template on its own; we stay in subtext.
- The column width is measured inside `#main-view`, because themes set their font there and some hide elements added straight to `<body>`.
- `scheduleInject` has a second, non-restarting timer that fills the column from the cache while scrolling. Fetches still wait for the debounce, so fast scrolling doesn't request every album it passes.
- Suppressed singles and failed lookups get no cell. Those rows are reprocessed every sweep, so inserting an empty cell would re-trigger the observer forever.

**Row state lives in `dataset` on the row, not the badge**: `alAlbum`, `alMode`, `alPlacement`, `alColor`, `alLayout` form the cache key for "already rendered correctly", which also requires the badge or cell to still exist (`alSkipped` marks rows whose badge a duplicate guard removed on purpose); `alPending` guards the async gap in `injectIntoRow` (the row can be recycled or the config can change mid-await, so both `document.contains(row)` and the `alPending` identity are re-checked after the await).

### Storage keys

| Key | Contents |
|-----|----------|
| `album-length-config` | JSON `AlbumLengthConfig` — see the typedef at the top of the file |
| `album-length-cache` | JSON map albumId → duration ms, `{ms, single: true}` for a one-track single, or `null` for a single cached by 1.2.0 or older |

Config load is defensive: `normalizeHex`, `normalizeThresholds` (forces ascending order), and `normalizeColors` sanitize whatever is in localStorage against `DEFAULT_CONFIG` before use.

### Surfaces

`detectSurface()` maps pathname → `playlist` | `likedSongs` | `queue` | `null`, and each is independently toggleable. A `null` surface means `injectAll()` clears all badges rather than doing nothing — badges must not survive navigation to an unsupported view.

## Conventions

- Keep code in `//#region` blocks; JSDoc on functions (the typedefs at the top drive editor tooling since there's no TypeScript).
- Console output is prefixed `[Album Length]`. Expected-and-handled failures use `console.debug`, unexpected ones `console.warn`.
- Styles are one injected `<style id="al-styles">`; theme colors come from `--spice-*` CSS vars, so changes must be checked against both light and dark themes.
- The version lives in the file header between `x-release-please-start-version` / `x-release-please-end-version` markers, and in `version.txt`. **Don't bump versions by hand** — release-please owns both (at the repo root).
- This extension's Marketplace entry is in the repo-root `manifest.json`; its `preview` must point at a file that actually exists.
