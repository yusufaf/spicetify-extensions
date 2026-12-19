# Linked Tracks: design (v1)

Status: approved 2026-12-18. Feasibility checks run 2026-12-18 and 2026-12-19 on Spotify 1.3.6.1921.

## Why

Linking tracks so that shuffle keeps them together has been requested since 2012, and the [current idea](https://community.spotify.com/t5/Live-Ideas/Playlists-Ability-to-link-together-Tracks-in-Playlists/idi-p/1244603) has 2,218 votes. On 2026-12-19 no release of it was found. One extension does something similar, Shuffle in Chains, but it can't list what is chained.

## What it does

- Select two or more songs in a playlist, right-click and choose **Link tracks**.
- With shuffle on, the group plays in one piece and in order.
- A window lists every group, with buttons to reorder and unlink songs.

Not in v1: marks on linked rows, linking across playlists, import and export.

## Approaches

| Approach | For | Against |
|---|---|---|
| Play an own list, as Album Shuffle does | Nothing to correct while it plays | Needs its own way to start a playlist, and Spotify no longer shows the playlist as playing |
| **Correct Spotify's upcoming songs (chosen)** | Works with Spotify's own shuffle button, and the playlist stays the one playing | Has to react while music plays, and Spotify only loads about 80 songs ahead |

## Decisions

| Topic | Decision | Reason |
|---|---|---|
| Where a group gathers | At its earliest upcoming song | Simple and stable. Gathering at the group's first song would be closer to a fair shuffle, but that song is often not loaded yet |
| When | Once a song of the group is within the next 20 | Waiting means more of the group has been loaded, so fewer copies |
| Songs that aren't loaded yet | Add a copy, and remove the song's own row when it shows up | Otherwise it would play twice |
| When to change the list | Only after 1.5 seconds without a new version of it | See the incomplete list below |
| Which songs get a copy | Only ones that weren't loaded yet in this round. Songs that played, were skipped or were removed don't come back | Linking songs halfway would otherwise replay them |
| Group size | At most 50 songs | A longer group pushes its own songs out of the 80 that Spotify shows |
| Shuffle turned off | Remove copies that are still upcoming | The playlist's own order applies |
| A song from the middle is already playing | Only the songs after it follow | Going back would repeat or interrupt music |
| Changing the list | One change at a time, each worked out from the list as it is now | Skips and new songs can't make a plan stale |
| What a link stores | Song URIs per playlist. The approved plan said row uid plus URI | Survives removing and adding a song again, and works for Liked Songs |
| Order when linking | The playlist's order | Predictable, and easy to change in the window |

## Feasibility results

- `reorderQueue` and `insertIntoQueue` keep songs part of the playlist when they are placed next to a playlist song. Next to a song the user queued, they become queued songs.
- Added copies get a uid that starts with `q`. A song removed by uid doesn't come back.
- The upcoming songs hold 80 entries and refill as songs play.
- After a jump, Spotify shows an incomplete list for up to about 0.6 seconds: three songs, or all but the ones the user queued. Changing the list in that time lost a queued song.
- During a skip, the queue's `track` and `nextTracks` change together, and the player state's `item` later.
- `prevTracks` holds up to 20 songs, and is empty after the playlist starts or shuffle is turned on.
- Liked Songs plays under its own playlist URI, `spotify:playlist:<id>`. `PlaylistAPI.getMetadata('spotify:user:<username>:collection')` returns it.
- Spotify keeps the changed order when the same shuffle continues later, also after a reload.
