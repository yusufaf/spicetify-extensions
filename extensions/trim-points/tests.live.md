# Live Tests — Trim Points

Extension file: `trim-points.js`
Use skill `spicetify-live-test` for CDP mechanics (reload, eval, screenshot, console). Synthetic DOM events are ignored for right-click and menus, so drive those with CDP `Input.dispatchMouseEvent`.

## Storage keys (`Spicetify.LocalStorage.get(key)`)

| Key | Contents |
|-----|----------|
| `trim-points-data` | JSON `{ version, trims: { <track uri>: { start, end, name, artists, duration, updatedAt } } }`, times in ms, `end` may be null |
| `trim-points-config` | JSON `{ enabled, showMarkers }` |
| `trim-points-data-backup` | Raw `trim-points-data` saved when it was unreadable at startup |

Snapshot the `trim-points-*` keys, volume, repeat, shuffle, and the playing track and position before a run, and restore them after. Set the volume to 0 during playback scenarios.

## Smoke test (run after every edit)

1. `node --check trim-points.js` — syntax gate.
2. CDP reload xpui.
3. Console (filter `Trim Points`): expect `[Trim Points] Starting...` then `[Trim Points] Initialized`, no errors.
4. `window.__spicetifyHealth['trim-points']()` returns `ready: true`, `anchors.progressBar: 1`, no errors.

## Scenarios

- **T1:** Right-click a track → **Set trim points…** opens the editor with the track's name, artists and length.
- **T2:** Save a start of 0:30, play the track from its start: position jumps to about 0:30 within 1.5 s.
- **T3:** Save an end point, seek to 3 s before it: playback moves to the next track, and only one track on.
- **T4:** Repeat-one with both points: the track loops between them at least twice.
- **T5:** Seek past the end point, then before the start point: playback continues from there both times.
- **T6:** Pause and resume inside the trim, and toggle shuffle and repeat: nothing jumps. Pause about 0.5 s before the end point (a pause takes about 0.35 s to apply) and resume: it still skips. Pause, drag past the end point, and resume: it keeps playing.
- **T6b:** Press Previous in the middle of the trim: the track restarts at the start point.
- **T7:** Turn off **Apply trim points**: the track plays untouched and the markers disappear.
- **T7b:** With trimming off, play past the end point, then turn it on: the track keeps playing.
- **T8:** Markers sit at the right spots on the progress bar and change with the track. Remove them from the DOM during playback: they come back. Screenshot.
- **T9:** Editor rejects `abc`, an end before the start, an end in the last 2 seconds, and a start past the track's end, with a message for each.
- **T10:** Save with both fields empty on a trimmed track: the trim is removed.
- **T11:** Settings list: **Edit** opens the editor and returns to settings after saving; **Delete** removes the row and the window stays open.
- **T12:** Load the file a second time: the console says another copy is already running, and end points still skip one track.
- **T13:** Playing on another Connect device: nothing is trimmed.
- **T14:** Spotify minimized for over 5 minutes: start and end points still apply.
- **T15:** A local file can be trimmed.
