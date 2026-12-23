# Live Tests — Box Set

Extension file: `box-set.js`
Use skill `spicetify-live-test` for CDP mechanics (reload, eval, screenshot, console).

## Storage

| Key | Contents |
|-----|----------|
| `box-set:disabled` (`localStorage`) | JSON array of the slugs that are off |

## Smoke test (run after every edit)

1. `node --check box-set.js` — syntax gate.
2. CDP reload xpui.
3. Console (filter `Box Set`): expect `[Box Set] Starting...` then `[Box Set] Initialized`, no errors.
4. `window.__spicetifyHealth['box-set']()` returns `ready: true` and no errors. `anchors.loaded` is the number of extensions Box Set loaded.

## Scenarios

Other health hooks are keyed by file name, so RYM's is `rym-integration`. `Spicetify.Config.extensions` has to list the separately installed extensions; a hand-patched `xpui/index.html` can be out of date.

- **T1:** With every extension installed separately: all rows say "Installed separately", their checkboxes are disabled, and no jsDelivr request is made.
- **T2:** With none installed separately: all of them load from jsDelivr and every health hook reports ready.
- **T3:** Turn one off: **Reload to apply** appears, and disappears when it's turned back on. Turn it off and reload: its health hook is missing and the others are ready.
- **T4:** Block one extension's address on both hosts with CDP `Network.setBlockedURLs`: the others load, and after about 35 seconds of retries its row says "Failed to load".
- **T5:** Block it on `cdn.jsdelivr.net` only: it loads from `cdn.jsdelivr.xyz`.
- **T6:** Set `box-set:disabled` to `{`: everything loads.
