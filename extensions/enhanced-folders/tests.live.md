# Live Tests — Enhanced Folders

Extension file: `enhanced-folders.js`  
Use skill `spicetify-live-test` for CDP mechanics (reload, eval, screenshot, console).

## Storage keys (`Spicetify.LocalStorage.get(key)` or `localStorage.getItem(key)`)

| Key | Contents |
|-----|----------|
| `enhanced-folders:data` | JSON — folder metadata, schema-versioned (`{ schemaVersion, folders: {} }`) |

## Smoke test (run after every edit)

1. `node --check enhanced-folders.js` — syntax gate.
2. CDP reload xpui.
3. Console (filter `Enhanced Folders`): expect `[Enhanced Folders] Booted. Schema v<N>, <M> stored folder(s).`
   - No `failed to load storage` or `unknown schema` errors.
4. Screenshot: verify folders visible in Spotify sidebar library.

```js
// Eval to verify storage readable
JSON.parse(Spicetify.LocalStorage.get('enhanced-folders:data') || 'null')
// → { schemaVersion: N, folders: { ... } } or null (first run)
```

## T1: Storage schema valid

- Eval: `(() => { const d = JSON.parse(Spicetify.LocalStorage.get('enhanced-folders:data') || '{}'); return { schema: d.schemaVersion, count: Object.keys(d.folders || {}).length }; })()`
- Assert: `schema` is a number, `count` matches the boot log message.

## T2: Double-load guard

- Eval the guard check directly:
  ```js
  // Look for the already-loaded log in console
  ```
- Or reload xpui twice and assert only one `Booted.` line in console (no duplicate).

## T3: Unknown schema version reset

- Inject a bad schema version into storage:
  ```js
  (() => {
    const d = JSON.parse(Spicetify.LocalStorage.get('enhanced-folders:data') || '{"schemaVersion":1,"folders":{}}');
    d.schemaVersion = 999;
    Spicetify.LocalStorage.set('enhanced-folders:data', JSON.stringify(d));
  })()
  ```
- CDP reload.
- Console: expect `[Enhanced Folders] unknown schema 999; resetting` warning.
- Assert: extension still boots successfully (`Booted.` in console).

## T4: Stale-entry cleanup logged

- Console after boot: if any stale entries exist, expect `[Enhanced Folders] cleaned up N stale entr(y/ies).`
- (This fires async after boot; capture console for 3–5 s post-reload.)

## T5: Folder rename via UI

- Screenshot before: note a folder name in the sidebar.
- Right-click a folder → trigger rename option if present.
- Type a new name.
- Screenshot after: new name visible.
- Eval: `JSON.parse(Spicetify.LocalStorage.get('enhanced-folders:data')).folders` → new name persisted.

## T6: Hot-reload sanity

- Add `console.log('[Enhanced Folders] HOT-RELOAD-MARKER')` near the Booted log.
- CDP reload; console filter `HOT-RELOAD-MARKER`: must appear.
- Revert.

## T7: Images in every Your Library view

- Snapshot `enhanced-folders:data` first. Give a folder that holds playlists an image (it gets a hover Play button) and an empty folder an image.
- For each view in the sort/view menu (Compact list, Default list, Compact grid, Default grid), in the narrow and the expanded sidebar, scroll both folders into view. Also collapse the sidebar to its icon-only strip: the images show there too (48px tiles).
- Assert in list and grid views: the folder's row has `data-ef-decorated="<folderId>"`, one `img.ef-folder-img` is the first child of the rounded artwork box, the image has the box's border radius, and the folder icon's wrapper (or the icon itself, when its wrapper is the artwork box) has `ef-hidden-icon` (opacity 0) while the Play button and its icon do not. In Default grid, hover the card: the Play button's icon is visible (`visibility: visible`, opacity above 0).
- Hover the non-empty folder: `document.elementFromPoint` at the artwork centre is inside the Play button, not the image.
- Compact list has no artwork: assert no `img.ef-folder-img` there, and the description tooltip still shows.
- Assert no `img.ef-folder-img` sits in a row whose `onClickHint` id is not a stored folder.

## T8: Removing a customization updates the row live

- With a decorated folder visible, delete its `image` from storage, then cause a sidebar mutation (scroll). Assert the image is gone, no `ef-hidden-icon`/`data-ef-positioned` marks remain in the row, the folder icon is visible, and the tooltip remains.
- Delete the folder's entry entirely and cause another mutation. Assert the row loses its `title` and `data-ef-decorated`.
- Restore the storage snapshot.

## T9: Bad storage entries and stray anchors never throw

- Set the entry of a folder that is rendered right now to `null`, and add an entry whose value is a string. Cause a sidebar mutation. Assert no uncaught error, other folders keep their images, and the null folder is not decorated.
- Replace a decorated folder's entry with a string, then with `{ image: 123 }`. After a mutation each time: no image, the folder icon visible (no `ef-hidden-icon`), no tooltip.
- Open the Folders view (chip): no "markup changed" debug note is logged while the native list is hidden. Close it: images come back.
- Play a folder so Now Playing or the queue shows it: assert no element outside `#Desktop_LeftSidebar_Id` gets `data-ef-decorated`.
- Restore the storage snapshot.
