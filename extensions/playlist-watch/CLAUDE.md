# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A single-file Spicetify (Spotify desktop client) extension: `playlist-watch.js`. No build step, no runtime dependencies. It records what is in the user's playlists and reports songs that left Spotify or a playlist.

The design, decisions and feasibility results are in `docs/superpowers/specs/2026-12-19-playlist-watch-design.md`. Read it before changing what counts as gone.

## Commands

```bash
bun run test     # from the repo root: syntax-checks every extension and runs playlist-watch's test/*.test.js
```

- Pure logic is exported through the `module.exports` guard at the end of `playlist-watch.js` and unit-tested in `test/`. In Spotify the guard calls `pwMain()` instead.
- Commits and releases: see the repo-root CLAUDE.md (scope `playlist-watch`).

## Live testing

Use the `spicetify-live-test` skill (CDP). `tests.live.md` has the smoke test and scenarios. Debug output is prefixed `[Playlist Watch]`.

## Architecture

`//#region` blocks, in order: Constants, State, Comparing, Storage, Reading Spotify, Checking, Report, Styles, Bootstrap.

`pwRunCheck` goes through the playlists that are due. For each, `pwCheckPlaylist` reads the items, asks for the reasons songs are unplayable, and passes both to the pure `pwNextSnapshot`. The report is drawn from the saved snapshots alone.

Key invariants:

- **It never writes to Spotify.** Only to its own IndexedDB database and `playlist-watch-config`.
- **Unplayable isn't gone.** Only `playabilityRestriction` 4 (`NOT_IN_CATALOGUE`) counts.
- **A failed check keeps the old snapshot.** Never save a partial read: the missing songs would be reported as removed.
- **Changes are `goneAt` or `at` equal to the snapshot's `scannedAt`.** `goneAt: 0` means already gone when first seen, and is never reported as new.
- **Blank details never replace known ones.**
- **Clicks in the report stop at `.pw-body`.** `PopupModal` closes on a click whose target is outside it, and a button that was just redrawn is by then.

## Style

- JSDoc comments on functions.
- `PW_` constant prefix, `pw-` CSS class / DOM id prefix.
- CSS must not hardcode colors; use Spicetify theme variables.
