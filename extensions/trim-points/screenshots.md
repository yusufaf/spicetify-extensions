# Screenshots — Trim Points

How `preview.png` is made. Use the `spicetify-screenshots` skill for the mechanics, starting with `node shoot.mjs stock`.

## Shot list

| File | Shows | Clip |
|------|-------|------|
| `preview.png` | The editor with both points filled in | The dialog |

## Readiness predicate

`document.querySelectorAll('.tp-editor .tp-input').length === 2` and both inputs have a value.

## Fixtures

1. Snapshot the `trim-points-*` keys.
2. Write one trim to `trim-points-data`: "Jimmy Cooks" (`spotify:track:3F5CgOj3wFlRv51JsHbxhe`), start 0:30, end 3:00.
3. Reload, then open the editor from the settings list.
4. Afterwards, restore the snapshot.

## Privacy

Clip to the dialog. The page behind it shows the account's own library. Read the PNG back before committing.
