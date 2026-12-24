# Live Tests — Side Quests

Extension file: `side-quests.js`
Use skill `spicetify-live-test` for CDP mechanics (reload, eval, screenshot, console).

Back up both storage keys first and put them back afterwards. The running copy keeps the state in memory and saves over it, so after editing the state, reload at once.

## Storage

| Key (`Spicetify.LocalStorage`) | Contents |
|-----|----------|
| `side-quests-state` | JSON `{ version, users: { <username>: { slots: { daily, return, unheard: { ends, quest } }, finished, offered: { <uri>: ms } } } }` |
| `side-quests-state-backup` | The original text, when some of it couldn't be read |
| `side-quests-config` | JSON `{ button, notify }` |

## Smoke test (run after every edit)

1. `node --check side-quests.js` — syntax gate.
2. CDP reload xpui.
3. Console (filter `Side Quests`): expect `[Side Quests] Starting...` then `[Side Quests] Initialized`, no errors.
4. `window.__spicetifyHealth['side-quests']()` returns `ready: true`, `anchors.button` 1 and no errors.

## Scenarios

- **T1:** Remove the state and reload: within a few seconds there are three quests, and the flag shows 3.
- **T2:** Swap a weekly quest with a quick double-click: it changes once, `offered` grows by one, the window stays open and the focus stays on the button.
- **T3:** Set the daily quest to the playing song's artist and a weekly one to its album with `goal` 1, then reload: past half of the song both count it, once. The album quest is done, with one message, and `finished` goes up by one.
- **T4:** Set a slot's `ends` to a past day and reload: only that slot gets a new quest.
- **T5:** Play a playlist quest's playlist: its songs count, a queued song doesn't.
- **T6:** The play button starts an album, a playlist and an artist.
- **T7:** Reload: quests and progress are still there.
- **T8:** Turn the top bar button off and on. While it's off, the profile menu still opens the window.
- **T9:** Set `version` to 2 and reload: the window asks for an update, and the state isn't changed.
- **T10:** Make `LibraryAPI.getContents` fail and set a slot's `ends` to a past day: the old quest stays, and the slot is filled within about a minute of it working again.
