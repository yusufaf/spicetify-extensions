# Album Shuffle: design (v1)

Status: approved 2026-12-18, changed 2026-12-19 to play a list instead of filling the queue. Feasibility checks run 2026-12-18 and 2026-12-19 on Spotify 1.3.6.1921.

## Why

Spotify shuffles songs, not albums. Album shuffle has been requested since 2012 and has 1,061 votes ([idea 18457](https://community.spotify.com/t5/Live-Ideas/Music-Shuffle-by-Album/idi-p/18457)). A new idea for it was posted in November 2025. On 2026-12-19 no release of it was found, and no extension dedicated to it.

## What it does

- Right-click a playlist or Liked Songs and choose **Shuffle albums**: its songs play grouped by album, in album order, with the albums in random order.
- The profile menu opens a window that plays up to 50 random saved albums in full, with or without singles and EPs.
- While an album shuffle plays, the player bar has a **Skip album** button.

Not in v1: an artist's discography, folders, podcast episodes, adding albums while it plays.

## Approaches

| Approach | For | Against |
|---|---|---|
| Keep the next two albums in the queue (the approved plan) | Uses a public Spicetify call | Has to watch playback, clean up leftovers, and tell its songs from the user's |
| **Play the whole order as one list (chosen)** | Nothing runs or is left behind, Previous works, the user's queue is untouched | Spotify doesn't show the playlist as what is playing |

The second approach was found while starting the build. Spotify's own pages play lists this way.

## Decisions

| Topic | Decision | Reason |
|---|---|---|
| The list's address | `spotify:internal:album-shuffle:<time>`, new for every shuffle | With a playlist's address Spotify uses the playlist's order, and with the address already playing it keeps the current song |
| Finding the album's end | The album's number and the number of albums are in each song's uid | Works from the player's state alone |
| Saved albums | 50 per shuffle | Their songs need one request per album, and 50 albums last longer than a day |
| Order within an album | Disc and track number, not playlist order | It's what the request asks for |
| Spotify's shuffle | Turned off at the start | It would mix the songs |
| Repeat | Left as the user has it | Repeating the list works |

## Feasibility results

- A list of 8,000 songs starts in about a second. Reading a playlist of 4,179 songs takes about 6 seconds, and reading 30 albums about 1 second.
- Next, Previous and songs the user queued work as in any list.
- `skipTo` only reaches the upcoming songs in the player's state, usually 50. After a jump there are briefly fewer. The user's queue counts towards them.
- Starting a shuffle of a playlist doesn't change when that playlist was last played.
- Local files play in the list like other songs. Their album's address is made from the artist and album tags, so files without an album tag share one per artist. Those play on their own.
- While queued songs play, `previousItems` keeps the last song of the list.
- Songs hidden in a playlist probably play, because Spotify stores them under the playlist's address. Not tested, since it changes the account.
- Not tested: playing on another device, and what is left of the list after Spotify restarts.
