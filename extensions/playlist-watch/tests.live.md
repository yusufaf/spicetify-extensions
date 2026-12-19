# Live Tests — Playlist Watch

Extension file: `playlist-watch.js`
Use skill `spicetify-live-test` for CDP mechanics (reload, eval, screenshot, console). Synthetic DOM events are ignored for menus, so drive those with CDP `Input.dispatchMouseEvent`.

## Storage

| Where | Contents |
|-----|----------|
| IndexedDB `playlist-watch`, store `playlists`, key `[username, playlist uri]` | `{ uri, name, scannedAt, tracks: { <track uri>: { name, artists, album, addedAt, goneAt } }, missing: [{ uri, at, ... }] }` |
| `playlist-watch-config` (`Spicetify.LocalStorage`) | JSON `{ enabled, notify }` |

On a client that doesn't have the extension installed, delete both after a run (`indexedDB.deleteDatabase('playlist-watch')`). On one that does, back up the records you change and put them back.

## Smoke test (run after every edit)

1. `node --check playlist-watch.js` — syntax gate.
2. CDP reload xpui.
3. Console (filter `Playlist Watch`): expect `[Playlist Watch] Starting...` then `[Playlist Watch] Initialized`, no errors.
4. `window.__spicetifyHealth['playlist-watch']()` returns `ready: true` and no errors. `anchors.playlists` is 0 until the first check.

## Scenarios

Changes are simulated by editing a saved snapshot, never by editing a real playlist.

- **T1:** With an empty database, open the report: it says nothing was checked yet. Click **Check now**: the status counts up and the button is disabled.
- **T2:** After the first check: every own playlist plus Liked Songs has a record, every `goneAt` is null or 0, `missing` is empty, and no notification appeared.
- **T3:** Compare one playlist's gone songs with Spotify: each is unplayable with restriction 4. No local files are listed.
- **T4:** Set one gone song's `goneAt` to null and check again: one notification, and the song shows today's date at the top, in an open group.
- **T4b:** Do the same for a song that is in two playlists: the notification says 1 song.
- **T5:** Add a made-up song to a saved snapshot and check again: it appears under **No longer in a playlist**. **Clear this list** removes it and the window stays open.
- **T6:** Turn off notifications and repeat T4: no notification.
- **T7:** **Search** closes the window and opens the search page with the title and artists.
- **T8:** Close the window during a check and open it again: the progress is still shown. Nothing is logged as an error.
- **T9:** Make `PlaylistAPI.getContents` return one item too few: the playlist's record doesn't change and the failure is reported.
- **T10:** Reload right after a check: the automatic check a minute later finds nothing due.
- **T10b:** Add a record for a playlist that isn't in the library, last checked 8 days ago, and one checked 2 days ago: the next check drops only the first.
- **T11:** Play music during a check: no stutter.
