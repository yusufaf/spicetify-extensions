# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A single-file Spicetify (Spotify desktop) extension that adds custom images, descriptions, and inline rename to Spotify playlist folders — metadata Spotify exposes no native API for. All runtime code lives in `enhanced-folders.js`. There is **no build step and no bundler**; the file shipped is the file run.

## Commands

```bash
# Install/load the extension locally (manual test loop — there is no dev server)
cp enhanced-folders.js ~/.config/spicetify/Extensions/   # macOS/Linux
copy enhanced-folders.js "%APPDATA%\spicetify\Extensions\"  # Windows
spicetify config extensions enhanced-folders.js          # first time only
spicetify apply                                          # reload Spotify with changes
```

- Run `bun run test` from the repo root: it only syntax-checks (`node --check`) this extension; there are no unit tests. Verification is manual: `spicetify apply`, then open DevTools (`Ctrl+Shift+J`, needs `spicetify enable-devtools`) and look for `[Enhanced Folders]`-prefixed console output. Boot success logs `[Enhanced Folders] Booted.`
- **Commits and releases** follow the repo-root CLAUDE.md (use `enhanced-folders` as the commit scope). Don't hand-edit version numbers or `CHANGELOG.md`; release-please owns the version at the repo root.

## Architecture

`enhanced-folders.js` is one IIFE, organized into `//#region` blocks (keep this convention). Flow:

1. **Boot guard** — polls `while (!window.Spicetify || ...)` until the needed Spicetify APIs exist, then sets a `window.__enhancedFoldersActive` flag to prevent double-load.
2. **Storage** — folder data persists in `Spicetify.LocalStorage` under `enhanced-folders:data`, shape `{ schemaVersion, folders: { [folderId]: { image, description, updatedAt } } }`. `setFolderData` strips empty fields and deletes fully-empty entries to avoid bloat. Bump `SCHEMA_VERSION` only with a migration story — mismatched schemas are **reset, not migrated**. The folder-indicator choice lives under its own key (`enhanced-folders:indicator`, `none`/`badge`/`stack`/`tab`, unknown reads as `none`), outside the schema and Export/Import; it is applied as `data-ef-indicator` on `<html>`.
3. **Rootlist enumeration** — folders are discovered via `Spicetify.Platform.RootlistAPI.getContents()` walked recursively (`walkNode`). The legacy Cosmos endpoint `sp://core-playlist/v1/rootlist` is gone in current Spotify — do not reintroduce it. The folder map (`folderId → {uri, name}`) is cached 30s with an in-flight promise dedupe for the settings and Folders-view code that reads it. Sidebar decoration doesn't use it: it reads folder ids straight from the row anchors.
4. **Sidebar decoration** — the core fragile part. `collectFolderRows` makes one pass, inside `libraryRoot()` only (the same anchor ids appear in Now Playing and the queue), over the ids Spotify puts inside every rendered row or card (`listrow-title-<uri>` in list views, `card-title-<uri>` in default grid, `onClickHint<uri>` in both) and maps folder ID → rows; keep it a single pass, since it runs on every debounced sidebar mutation. A row holding more than one item is skipped. `findArtworkSlot` tries legacy selectors, then `findEncoreArtworkSlot` takes the first non-button icon whose wrapper is a square of at least 32px and climbs over same-box ancestors to the artwork box (nearest rounded-and-clipping, else outermost rounded, else nearest clipping), comparing boxes and computed styles, never hashed class names. `decorateRow` prepends an absolutely-positioned `<img class="ef-folder-img">` with no z-index, so the box's own hover Play button (a later positioned sibling) still paints on top, and tags the icon's wrapper `ef-hidden-icon` (opacity 0). In a legacy slot the image is appended with `ef-folder-img-legacy` (z-index 2), so it stays above that older markup's overlays, and the slot gets `ef-legacy-slot`: the CSS that hides a legacy slot's native icon is keyed on that class, because in an Encore grid card the artwork box also holds the hover Play button, whose icon those rules would hide. `removeImages` clears the class with `ef-has-image`. An intact decoration takes a fast path with no layout reads (one computed-style read checks the slot is still positioned); any missing mark sends it through the full path again. `decorateAllFolders` reads entries through `usableEntry` (non-objects skipped, wrong-typed fields and images that are not `data:image/` URLs unset; the sweep uses the same test; Import drops such images too), catches per row and around the whole pass so it never throws into save, import or the observer, and retries up to 3 times when a laid-out row has no artwork box, since a row caught mid-transition may never mutate again. Everything it changes on native elements is marked (`data-ef-decorated=<folderId>` on the row, `data-ef-title` with the row's own title and `data-ef-title-set` with ours, `data-ef-positioned`) so `sweepStaleDecorations` can undo exactly that when a row's folder changes, its entry is deleted, or it sits outside `libraryRoot()`; the sweep looks document-wide. Description becomes the row's `title` tooltip. Re-decoration is debounced (`scheduleDecorate`, 150ms) and driven by a `MutationObserver` scoped to the library rootlist plus `Platform.History` navigation events.
5. **Rename** — `tryRenameFolder` calls `RootlistAPI.renameFolder({uri}, name)` (an **object** carrying `.uri` as arg 1, name string as arg 2 — verified from the minified source via `.toString()`; the bespoke-alpha autogen types were wrong), with a fallback to the inlined `applyModification` payload. Failure is non-fatal: image/description still save.
6. **UI** — three modal surfaces built as raw DOM + `innerHTML`, all themed via `--spice-*` CSS variables (injected once under `#enhanced-folders-styles`): the **Edit folder details** modal (registered on folder right-click via `Spicetify.ContextMenu.Item`), and the **Enhanced Folders** settings modal with the folder-indicator `<select>` and Export/Import/cleanup/re-render (registered in the profile dropdown via `Spicetify.Menu.Item`). Export and Import open their own modal through `setTimeout(…, 0)`: displayed synchronously inside the button's click, the new modal is closed by that same click, so neither would ever appear.

## Conventions & gotchas

- `// @ts-check` is on — keep the JSDoc type annotations valid; type errors surface in editors.
- **Decoration must fail silently.** When Spotify renames a CSS class, selector lookups should no-op (no thrown errors) — the only consequence is a missing image, surfaced as a `console.debug`. Preserve this; never let a decoration miss throw.
- Any user-supplied string injected into `innerHTML` goes through `escapeHtml` first. Keep this when adding fields.
- Uploaded images are center-cropped to a square `IMAGE_TARGET_SIZE` (354px) JPEG at `IMAGE_JPEG_QUALITY` (0.85) via canvas before storage — base64 lives in LocalStorage, so keep images small.
- Folder IDs are local to each Spicetify install and never sync via Spotify; Export/Import JSON is the only cross-device path. Don't assume IDs are portable.
- When touching selectors, update the **Compatibility** section of `README.md` to match — it documents the exact selectors as the contract for issue triage.
