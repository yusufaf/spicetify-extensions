# Live Tests — Album Shuffle

Extension file: `album-shuffle.js`
Use skill `spicetify-live-test` for CDP mechanics (reload, eval, screenshot, console). Synthetic DOM events are ignored for menus, so drive those with CDP `Input.dispatchMouseEvent`.

These tests play music. Note the song, position, volume, shuffle and repeat first, mute, and put them back afterwards.

## Storage

| Key | Contents |
|-----|----------|
| `album-shuffle-config` (`Spicetify.LocalStorage`) | JSON `{ singles }` |

## Smoke test (run after every edit)

1. `node --check album-shuffle.js` — syntax gate.
2. CDP reload xpui.
3. Console (filter `Album Shuffle`): expect `[Album Shuffle] Starting...` then `[Album Shuffle] Initialized`, no errors.
4. `window.__spicetifyHealth['album-shuffle']()` returns `ready: true`, `anchors.skipButton` 1 and no errors. The button is hidden unless an album shuffle plays.

## Scenarios

`Spicetify.Platform.PlayerAPI._state` has the current song in `item` and about 50 upcoming ones in `nextItems`. Uids look like `as3of50-7`: song 7 of album 3 of 50, counted from 0.

- **T1:** Right-click a playlist with many albums and choose **Shuffle albums**: a song with uid `as0of…-0` plays, each album number holds one album, its disc and track numbers go up, and a message says how many albums play.
- **T2:** The same for Liked Songs.
- **T3:** **Shuffle my saved albums** in the window: the window closes and up to 50 full albums play.
- **T4:** **Skip album**: the next album's first song plays. Skip again in the last album: "This is the last album", and the song keeps playing.
- **T5:** Play a list with an album of 120 songs (see `asPlayerItems`) and skip: it ends up at the next album within a few seconds.
- **T6:** Queue a song. **Next** plays it, and the album continues after it. **Skip album** while it plays goes to the next album.
- **T7:** With repeat on, skipping in the last album goes back to the first, also when the last album has 70 songs.
- **T8:** Play something else: the button disappears and no song of the shuffle is left in the queue.
- **T9:** Start a shuffle while another one plays: the new one starts from its first song.
- **T10:** Make `Spicetify.GraphQL.Request` fail (it's a getter, so use `Object.defineProperty`): an error message, and the old music keeps playing. Make every second call fail: the other albums play.
- **T11:** Make `PlayerAPI.play` do nothing: after 8 seconds an error message. Clicking again during those seconds does nothing.
- **T12:** Queue 55 songs and skip: "Your queue is too long to skip the album". Clear the queue and skip: the next album plays.
- **T13:** Leave a 60-song album with **Skip album** and play something else right away: no message, and the other music keeps playing.
- **T14:** Focus **Skip album** and press Enter twice: two albums are skipped, and the button keeps the focus.
- **T15:** Right-click Local Files in the library: no **Shuffle albums**. Your Episodes does have it, because Spotify makes it a playlist, and it says "There are no albums to shuffle".
- **T16:** Change **Include singles and EPs**: it's saved, and the window stays open.
