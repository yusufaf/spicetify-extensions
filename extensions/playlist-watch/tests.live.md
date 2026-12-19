# Live Tests — Playlist Watch

Extension file: `playlist-watch.js`
Use skill `spicetify-live-test` for CDP mechanics (reload, eval, screenshot, console). Synthetic DOM events are ignored for menus, so drive those with CDP `Input.dispatchMouseEvent`.

## Storage

| Where | Contents |
|-----|----------|
| IndexedDB `playlist-watch`, store `playlists`, key `[username, playlist uri]` | `{ uri, name, scannedAt, tracks: { <track uri>: { name, artists, album, addedAt, goneAt } }, missing: [{ uri, at, ... }] }` |
| `playlist-watch-config` (`Spicetify.LocalStorage`) | JSON `{ enabled, notify, markers, colorMarkers, colors: { recent, aging, old, stale }, days: { recent, aging, old } }` |

On a client that doesn't have the extension installed, delete both after a run (`indexedDB.deleteDatabase('playlist-watch')`). On one that does, back up the records you change and put them back.

## Smoke test (run after every edit)

1. `node --check playlist-watch.js` — syntax gate.
2. CDP reload xpui.
3. Console (filter `Playlist Watch`): expect `[Playlist Watch] Starting...` then `[Playlist Watch] Initialized`, no errors.
4. `window.__spicetifyHealth['playlist-watch']()` returns `ready: true` and no errors. `anchors.playlists` is 0 until the first check, and `anchors.markers` is above 0 when the library shows playlists as a default list.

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
- **T12:** In the default list view, every playlist row in Your Library has one marker, also after scrolling. Liked Songs has none. `document.elementFromPoint` at a marker returns the row's button, and its `title` matches `lastPlayedAt` from `LibraryAPI.getContents`.
- **T13:** A playlist page shows "Played … ago" after the song count, with a single dot before it. Try one of your own, one made for you, one by Spotify and one with several members.
- **T14:** Under **Last-played colors**, type 120 in the first day field and click the third one: the second becomes 121, the third keeps the focus, the window stays open and the colors change. **Reset** brings back 30, 90 and 180.
- **T15:** Turn off **Color by how long ago**: the markers take the color of the text around them. Turn off **Show when playlists were last played**: they disappear, and no row keeps a "Last played" `title`.
- **T16:** With Enhanced Pins enabled, its rows have markers in the list view and none in the compact and grid views.
- **T17:** Play a playlist last played over an hour ago: its marker says "just now" a few seconds later.
- **T17b:** Make `LibraryAPI.getContents` fail while the extension loads: no markers, the menu entry is there, and the markers appear within about a minute of it working again.
- **T18:** Remove a marker in the console: it comes back once. With the page idle, no `.pw-marker` changes are recorded.
