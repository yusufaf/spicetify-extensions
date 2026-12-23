# Screenshots — Box Set

How the image is made. Use the `spicetify-screenshots` skill for the mechanics, starting with `node shoot.mjs viewport 1440 900` and `node shoot.mjs stock`.

## Shot list

| File | Shows | Clip |
|------|-------|------|
| `preview.png` | The Box Set window with every extension on | Inside the window, `--rect 461,161,518,518 --scale 2` |

Measure the window again when an extension is added, because it gets taller.

## Readiness predicate

`document.querySelectorAll('.bs-setting').length` equals the number of other extensions, with the window open and no "Installed separately" or "Failed to load" remarks.

## Fixtures

None of the extensions may be installed separately while Spotify loads (T2 in `tests.live.md`), and `box-set:disabled` must be unset. Put both back afterwards.

## Privacy

The clip stays inside the window, which covers the account's library. Read the PNG back before committing.
