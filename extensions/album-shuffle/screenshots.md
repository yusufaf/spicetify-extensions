# Screenshots — Album Shuffle

How the images are made. Use the `spicetify-screenshots` skill for the mechanics, starting with `node shoot.mjs viewport 1440 900` and `node shoot.mjs stock`.

## Shot list

| File | Shows | Clip |
|------|-------|------|
| `preview.png` | The queue during an album shuffle, with the end of one album and two more | The queue panel, `--rect 1052,140,380,608` |
| `window.png` | The Album Shuffle window | The whole window, `--rect 458,281,524,337` |
| `skip-album.png` | The skip button at the start of the player bar's right side | `--rect 1012,832,420,48` |

## Readiness predicate

`document.querySelectorAll('[id^="listrow-title-as"]').length >= 9` with the queue open.

## Fixtures

1. Note the song, position, volume, shuffle and repeat, and mute.
2. Play any 11 songs of one public album as a list of three albums with 4, 3 and 4 songs, with uids as in `asPlayerItems`. Jump to the third song and pause.
3. Open the queue and hide the Jam invitation.
4. Replace titles, artists and covers with made-up ones, one color per album. The rows have ids such as `listrow-title-as0of3-1`.
5. For `window.png`, set the version in the footer to the one being released.
6. Reload Spotify and put everything from step 1 back.

## Privacy

With real data the queue shows the account's own music. Never shoot it without the fixture. Read the PNGs back before committing.
