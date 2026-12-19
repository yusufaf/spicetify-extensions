# Live Tests — Linked Tracks

Extension file: `linked-tracks.js`
Use skill `spicetify-live-test` for CDP mechanics (reload, eval, screenshot, console). Synthetic DOM events are ignored for menus, so drive those with CDP `Input.dispatchMouseEvent`.

These tests play music. Note the song, playlist, position, volume, shuffle and repeat first, mute, and put them back afterwards. Use a temporary playlist of about 130 songs, so that some songs aren't loaded at the start.

## Storage

| Key | Contents |
|-----|----------|
| `linked-tracks-data` (`Spicetify.LocalStorage`) | JSON `{ version, playlists: { <uri>: { name, groups: [[{ uri, name, artists }]] } } }` |
| `linked-tracks-data-backup` | The original text, when some of it couldn't be read |

## Smoke test (run after every edit)

1. `node --check linked-tracks.js` — syntax gate.
2. CDP reload xpui.
3. Console (filter `Linked Tracks`): expect `[Linked Tracks] Starting...` then `[Linked Tracks] Initialized`, no errors.
4. `window.__spicetifyHealth['linked-tracks']()` returns `ready: true`, `anchors.queue` 1 and no errors.

## Scenarios

`Spicetify.Platform.PlayerAPI._queue._queue.nextTracks` has the upcoming songs.

- **T1:** Select three songs in a playlist with Ctrl-click and right-click: **Link tracks** is there, and a message names the first song. With one unlinked song selected it isn't.
- **T2:** Right-click a linked song and choose **Edit linked tracks**: the window opens. Reorder and unlink songs with the mouse and the keyboard: the change is saved, the window stays open, and the focus stays on a button.
- **T3:** Link four groups spread over the playlist, start it with shuffle on and skip through all of it: every group plays in one piece, and every song plays once.
- **T4:** The same while skipping as fast as possible, with a pause of 3 seconds every 8 songs.
- **T5:** Queue a song, then click a song further down in the queue: about a second later the queued song is next, and it stays there. This is the case that lost queued songs while the extension didn't wait for the list to settle.
- **T6:** Click the middle song of a group: the songs after it follow.
- **T7:** Turn shuffle off and on again during playback: with shuffle off the playlist's order plays, without copies left over.
- **T8:** Link songs while the playlist is playing: the group is gathered about two seconds later. A linked song that already played doesn't come back.
- **T9:** Start another playlist: none of the copies are left in the queue.
- **T10:** The same as T3 with repeat on, into the second pass.
- **T11:** Link two songs in Liked Songs and shuffle it.
- **T12:** Make `PlayerAPI.reorderQueue` do nothing: one error in the console per song, and the music keeps playing.
