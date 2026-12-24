# Screenshots — Side Quests

How the image is made. Use the `spicetify-screenshots` skill for the mechanics, starting with `node shoot.mjs viewport 1440 900` and `node shoot.mjs stock`.

## Shot list

| File | Shows | Clip |
|------|-------|------|
| `preview.png` | The Side Quests window with a daily artist quest at 1/3 and two weekly albums, one of them done | The whole window |

## Readiness predicate

`document.querySelectorAll('.sq-row').length === 3` with the window open, and every `.sq-cover img` has `complete` set.

## Fixtures

1. Back up `side-quests-state` (`Spicetify.LocalStorage`), then replace the current user's slots with well-known public albums and artists, `ends` tomorrow and next Monday, and `finished` 14. The window only reads this key.
2. Reload Spotify, and set the version in the footer to the one being released.
3. Open the window from the flag.
4. Put the backup back and reload.

## Privacy

With real data the window shows the account's own library. Never shoot it without the fixture. Read the PNG back before committing.
