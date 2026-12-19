# Screenshots — Playlist Watch

How `preview.png` is made. Use the `spicetify-screenshots` skill for the mechanics, starting with `node shoot.mjs stock`.

## Shot list

| File | Shows | Clip |
|------|-------|------|
| `preview.png` | The report with two playlists of gone songs | Square over the top of the window, `--rect 388,90,650,650` at 1440x900 |

## Readiness predicate

`document.querySelectorAll('.pw-row').length >= 4`

## Fixtures

The report is drawn from the database alone, so the fixture is made-up playlists holding made-up songs:

1. Back up and delete the `playlist-watch` database.
2. Write two records for the current username: **Road Trip** and **Late Night**, each with a few invented songs and artists whose `goneAt` is a recent date. Real songs would claim something false about them.
3. Open a public album page, then open the report and shoot within a minute of loading the extension. Don't click **Check now**: that check, like the automatic one, adds the account's real playlists.
4. Afterwards, delete the database and restore the backup.

## Privacy

With real data the report lists the account's own playlists. Never shoot it without the fixture. Read the PNG back before committing.
