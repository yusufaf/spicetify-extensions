# Playlist Watch: design (v1)

Status: approved 2026-12-18. Feasibility checks run 2026-12-18 and 2026-12-19 on Spotify 1.3.6.1921.

## Why

Songs leave Spotify without notice. By default the app hides them, so a playlist just gets shorter. A warning has been requested for years and has 1,038 votes ([idea 1390114](https://community.spotify.com/forum/discussion/1390114)). On 2026-12-19 it was still a live idea, and no extension for it was found.

## What it does

- Records what is in Liked Songs and the user's own playlists, at most once a day.
- Lists songs that are still in a playlist but no longer on Spotify, with a search button to find another version.
- Lists songs that left a playlist in the last 90 days.
- Shows one notification when a check finds songs that newly left Spotify.

- Shows when each playlist was last played, in Your Library and on playlist pages, colored by how long ago (added in a second PR).

Not planned for v1: last-played markers in compact, grid and collapsed library views, export, podcast episodes, playlists owned by others.

## Decisions

| Topic | Decision | Reason |
|---|---|---|
| What counts as gone | Unplayable, and Spotify's reason is `NOT_IN_CATALOGUE` | Explicit filters, age limits, offline mode and Premium also make songs unplayable |
| First check | Records everything, reports nothing as new | Otherwise the first notification would list years of removals |
| Songs already gone at the first check | Listed, marked "Gone before the first check" | They are useful to see, but their date is unknown |
| Believing a change | Two reads, five seconds apart, must agree | A failed or partial read would look like removed songs |
| Partial reads | Rejected when the item count differs from `totalLength` | Same |
| Songs missing from a playlist | A separate, quiet list | Nothing says who removed them, and it's usually the user |
| Storage | IndexedDB, one record per playlist, keyed by username | Snapshots are too big for `localStorage`, and accounts can share a computer |
| Scheduling | Per playlist, by its own last check | An interrupted check picks up where it stopped |
| Deleted playlists | Their record is dropped after a week out of the library | An incomplete library read would otherwise wipe their history |
| Last-played source | `lastPlayedAt` from `LibraryAPI.getContents` | Spotify already keeps it, so nothing has to be tracked and it works from the start |
| Playlists without a date | "No play on record", without a color | Spotify's dates only go back so far, so "never played" could be false |
| Marker colors | Four tiers with editable colors and days, as in Album Length | The text carries the meaning, the color only supports it |
| Local files | Skipped | They read as unplayable on every computer that doesn't have them |

## Feasibility results

- `PlaylistAPI.getContents('spotify:user:<username>:collection')` returns Liked Songs with unavailable songs included. `LibraryAPI.getTracks` hides them.
- `RootlistAPI.getContents()` reports `isOwnedBySelf` correctly even for playlists that haven't loaded (`isLoaded: false`).
- A 4,179-song playlist reads in about 6 seconds, complete.
- `PlayabilityAPI.subscribeToPlayability(uris, callback)` gives the reason for every unavailable song asked about.
- In one library of 981 Liked Songs, 24 were unplayable: 15 were local files and 9 had left Spotify.
- `lastPlayedAt` was filled in for 99 of 155 playlists, those in folders included. The oldest date was 2025-05-30. One read of all playlists takes about 50 ms, and a few seconds of play updates the date.
- Not tested: whether plays on a phone update the date, and what reads return while offline. The extension doesn't check while `navigator.onLine` is false.
