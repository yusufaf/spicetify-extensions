# Screenshots — Playlist Watch

How the images are made. Use the `spicetify-screenshots` skill for the mechanics, starting with `node shoot.mjs stock`.

## Shot list

| File | Shows | Clip |
|------|-------|------|
| `preview.png` | The report with two playlists of gone songs | Square over the top of the window, `--rect 388,90,650,650` at 1440x900 |
| `last-played.png` | Six playlists in Your Library with markers, one per color plus one without a date | The six rows, `--rect 16,206,404,400` at 1440x900 |

## Readiness predicate

- `preview.png`: `document.querySelectorAll('.pw-row').length >= 4`
- `last-played.png`: `document.querySelectorAll('#Desktop_LeftSidebar_Id .pw-marker').length >= 6`

## Fixtures

The report is drawn from the database alone, so the fixture is made-up playlists holding made-up songs:

1. Back up and delete the `playlist-watch` database.
2. Write two records for the current username: **Road Trip** and **Late Night**, each with a few invented songs and artists whose `goneAt` is a recent date. Real songs would claim something false about them.
3. Open a public album page, then open the report and shoot within a minute of loading the extension. Don't click **Check now**: that check, like the automatic one, adds the account's real playlists.
4. Afterwards, delete the database and restore the backup.

For `last-played.png`, before loading the extension with the library in its default list view:

1. Hide every row in Your Library except six playlists, and the Enhanced Pins section if it's there.
2. Replace their titles, owners and covers with made-up ones.
3. Wrap `LibraryAPI.getContents` so those six return a `lastPlayedAt` of 7 hours, 12, 47, 130 and 420 days ago, and null.

Reload Spotify afterwards.

## Privacy

With real data both images show the account's own playlists. Never shoot them without the fixture. Read the PNG back before committing.
