# Trim Points: design (v1)

Status: approved 2026-12-18. Feasibility checks run the same day on Spotify 1.3.6.1921.

## Why

Spotify has no way to save a start or end point for a track. The request has been open since 2012 and has 2,877 votes ([idea 40013](https://community.spotify.com/forum/discussion/40013)). The one existing extension, Track Trim, hasn't changed since July 2024 and is reported broken on newer Spotify versions.

## What it does

- Right-click a track, choose **Set trim points…**, and enter a start, an end, or both.
- The points apply wherever that track plays on this computer.
- Playback starts at the start point. At the end point it goes to the next track, or back to the start point on repeat-one.
- Dragging the progress bar outside the points is respected, except back to the first second, which counts as restarting.
- The profile menu has settings: on/off, progress bar markers, and the list of trimmed tracks.

Not in v1: import/export, several cuts in one track, different points per playlist.

## Decisions

| Topic | Decision | Reason |
|---|---|---|
| Detecting a new play | `playbackId` | `songchange` doesn't fire when repeat-one loops or a track plays twice in a row |
| Main interface | Modal | The older extension was built on the progress bar's class names and broke with them |
| Progress bar | Markers only, as decoration | Trimming keeps working if Spotify changes the bar |
| Playback or drag | A drag gets ahead of the clock | A slow timer moves both equally, and a stall only leaves the position behind |
| Previous button | A jump back to the first second is a restart | Spotify keeps the same `playbackId`, so it can't be told apart from a drag to 0:00 |
| End point in the last 2 s | Rejected by the editor, ignored if stored | A late skip would land on the track after next |
| Relinked tracks | Look up `item.uri`, then `metadata["save_track.uri"]` | The playing URI can differ from the row's |
| Other devices | No trimming | Seeks and skips arrive too late to be exact |

## Feasibility results

- `playbackId` changes on every repeat-one loop. Toggling repeat or shuffle, seeking, and pausing don't change it.
- Once, a seek right after a repeat-one loop produced a new `playbackId` that reported position 0 while buffering. It didn't happen again. The extension waits until buffering ends before reading the position.
- A seek takes 0.4 to 1.2 s to show in the player state, so a moment of a trimmed intro can be heard.
- Skipping at an end point moved exactly one track.
