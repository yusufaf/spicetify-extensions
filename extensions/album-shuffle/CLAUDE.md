# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A single-file Spicetify (Spotify desktop client) extension: `album-shuffle.js`. No build step, no runtime dependencies. It plays a playlist, Liked Songs or the saved albums in random album order, each album in track order.

The design, decisions and feasibility results are in `docs/superpowers/specs/2026-12-19-album-shuffle-design.md`. Read it before changing how the list is played.

## Commands

```bash
bun run test     # from the repo root: syntax-checks every extension and runs album-shuffle's test/*.test.js
```

- Pure logic is exported through the `module.exports` guard at the end of `album-shuffle.js` and unit-tested in `test/`. In Spotify the guard calls `asMain()` instead.
- Commits and releases: see the repo-root CLAUDE.md (scope `album-shuffle`).

## Live testing

Use the `spicetify-live-test` skill (CDP). `tests.live.md` has the smoke test and scenarios. Debug output is prefixed `[Album Shuffle]`.

## Architecture

`//#region` blocks, in order: Constants, State, Ordering, Reading Spotify, Playing, Interface, Styles, Bootstrap.

`asStart` takes a function that reads albums (`asReadPlaylist` or `asReadSavedAlbums`, both returning song URIs per album), shuffles them and plays the result with `PlayerAPI.play({ uri, pages: [{ items }] })`. Nothing runs afterwards except `asUpdateSkipButton`.

Key invariants:

- **Every shuffle gets its own address** (`AS_URI_PREFIX` plus the time). Under a playlist's address Spotify ignores the given order. Under the address that is already playing it keeps the current song.
- **The player's state is the only state.** Each song's uid is `as<album>of<albums>-<song>`, so the skip button needs no memory of what was started.
- **Spotify can only jump to the upcoming songs it shows**, about 50 and fewer right after a jump. `asSkipAlbum` jumps several times to leave a longer album, and gives up when the user's queue fills the list.
- **`previousItems` holds only the last song of the shuffle**, never queued ones. That's how `asSkipTarget` knows the album while a queued song plays.
- **It never writes to the queue.** Songs the user queued stay theirs.
- **Spotify doesn't report a list it refuses to play**, so `asStart` waits until the new address shows up in the player's state.

## Style

- JSDoc comments on functions.
- `AS_` constant prefix, `as-` CSS class / DOM id prefix.
- CSS must not hardcode colors; use Spicetify theme variables.
