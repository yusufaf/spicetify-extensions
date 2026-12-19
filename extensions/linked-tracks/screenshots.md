# Screenshots — Linked Tracks

How the image is made. Use the `spicetify-screenshots` skill for the mechanics, starting with `node shoot.mjs viewport 1440 900` and `node shoot.mjs stock`.

## Shot list

| File | Shows | Clip |
|------|-------|------|
| `preview.png` | The Linked Tracks window with two linked groups in one playlist and one in another | The whole window |

## Readiness predicate

`document.querySelectorAll('.lt-row').length === 7` with the window open.

## Fixtures

1. Back up `linked-tracks-data` (`Spicetify.LocalStorage`), then replace it with made-up playlists, songs and artists. The window only reads this key, so nothing else has to be changed.
2. Reload Spotify, and set the version in the footer to the one being released.
3. Open the window from the profile menu.
4. Put the backup back and reload.

## Privacy

With real data the window shows the account's own playlists and songs. Never shoot it without the fixture. Read the PNG back before committing.
