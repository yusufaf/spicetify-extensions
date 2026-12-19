# Screenshots — Trim Points

How `preview.png` and the README image are made. Use the `spicetify-screenshots` skill for the mechanics, starting with `node shoot.mjs stock`.

## Shot list

| File | Shows | Clip |
|------|-------|------|
| `preview.png` | The editor with both points filled in | Square around the dialog, over a public album page |
| `screenshots/progress-bar.png` | Both markers on the progress bar | `[data-testid="playback-progressbar"]`, `--pad 3` |

## Readiness predicate

`document.querySelectorAll('.tp-editor .tp-input').length === 2` and both inputs have a value.

## Fixtures

1. Snapshot the `trim-points-*` keys.
2. Write one trim to `trim-points-data`: "Jimmy Cooks" (`spotify:track:3F5CgOj3wFlRv51JsHbxhe`), start 0:30, end 3:00.
3. Reload and go to `/album/3cf4iSSKd8ffTncbtKljXw`. For the progress bar, play "Jimmy Cooks" for a few seconds and pause.
4. For the preview, open the editor from the settings list.
5. Afterwards, restore the snapshot, the playing track and the volume.

## Privacy

The square shows the page behind the dialog, so open a public album first, never a playlist, Liked Songs or Local Files. Read the PNG back before committing.
