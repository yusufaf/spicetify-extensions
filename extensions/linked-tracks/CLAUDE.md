# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A single-file Spicetify (Spotify desktop client) extension: `linked-tracks.js`. No build step, no runtime dependencies. It keeps songs that the user linked in a playlist together and in order while Spotify's shuffle plays it.

The design, decisions and feasibility results are in `docs/superpowers/specs/2026-12-19-linked-tracks-design.md`. Read it before changing how songs are moved.

## Commands

```bash
bun run test     # from the repo root: syntax-checks every extension and runs linked-tracks' test/*.test.js
```

- Pure logic is exported through the `module.exports` guard at the end of `linked-tracks.js` and unit-tested in `test/`. In Spotify the guard calls `ltMain()` instead.
- `test/together.test.js` plays whole playlists against a model of Spotify's upcoming songs, and `test/playback.test.js` runs `ltOnUpdate` against a fake player. Extend the models when Spotify turns out to behave differently.
- Commits and releases: see the repo-root CLAUDE.md (scope `linked-tracks`).

## Live testing

Use the `spicetify-live-test` skill (CDP). `tests.live.md` has the smoke test and scenarios. Debug output is prefixed `[Linked Tracks]`.

## Architecture

`//#region` blocks, in order: Constants, State, Keeping Songs Together, Links, Storage, Playback, Interface, Styles, Bootstrap.

`ltOnUpdate` runs on every player and queue update. `ltUpdateSession` decides whether a linked playlist is playing on this device. Once the upcoming songs have stopped changing, `ltKeepTogether` asks `ltNextMove` for one change, applies it, waits until it shows, and asks again until there is nothing to do. With shuffle off it only removes leftover copies (`ltLeftovers`).

Key invariants:

- **`ltNextMove` is pure and works from the current upcoming songs.** There is no stored plan, so skips and new songs can't make one stale.
- **Never change a list that hasn't settled.** Every change sends the whole list back to Spotify. For about half a second after a jump that list is incomplete, without the songs the user queued, and a change then loses them. `ltSchedule` waits for `LT_SETTLE_MS` without a new version of the list, and `ltKeepTogether` stops when the song changes.
- **The playing song comes from the queue, not from `_state.item`**, which lags behind. Mixing them makes a song seem to be missing, and a copy of it would be added.
- **Songs the user queued are never moved**, and nothing is placed among them.
- **Spotify doesn't report a change it rejects**, so `ltWaitFor` reads the upcoming songs back. After a failed change nothing is tried until the next song.
- **Added copies have a uid that starts with `q`.** While a copy is upcoming, or after it played, the song's own row is removed.
- **A copy is only added for a song that hasn't been loaded yet.** `ltHistory` tracks the songs that played, were skipped or were removed, also when nothing is linked or another device plays. Without it, linking a song that already played would bring it back.
- **`ltHistory` starts over when `prevTracks` is empty.** That's the first song of a new order: the playlist started or repeated, or shuffle was turned on. `prevTracks` itself holds only 20 songs.
- **`LT_NEAR` plus `LT_MAX_SONGS` stays below 80**, the number of upcoming songs Spotify shows. Longer groups push their own songs out of sight, and it took up to 128 changes to bring them together.
- **Liked Songs plays as `spotify:playlist:<id>`**, with a different id for each account. `ltFindLikedSongs` looks it up at startup, so that `ltPlaylistKey` gives the same key for every address.
- **Links are stored by song URI**, so they survive removing and adding a song again. The playlist is read once per session to leave out songs that are gone or can't play.

## Style

- JSDoc comments on functions.
- `LT_` constant prefix, `lt-` CSS class / DOM id prefix.
- CSS must not hardcode colors; use Spicetify theme variables.
