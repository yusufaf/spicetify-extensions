# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A single-file Spicetify (Spotify desktop client) extension: `trim-points.js`. No build step, no runtime dependencies. It saves a start and end point per track and applies them during playback.

The design, decisions and feasibility results are in `docs/superpowers/specs/2026-12-18-trim-points-design.md`. Read it before changing the playback code.

## Commands

```bash
bun run test     # from the repo root: syntax-checks every extension and runs trim-points' test/*.test.js
```

- Pure logic is exported through the `module.exports` guard at the end of `trim-points.js` and unit-tested in `test/`. In Spotify the guard calls `tpMain()` instead.
- Commits and releases: see the repo-root CLAUDE.md (scope `trim-points`).

## Live testing

Use the `spicetify-live-test` skill (CDP). `tests.live.md` has the smoke test and scenarios. Debug output is prefixed `[Trim Points]`.

## Architecture

`//#region` blocks, in order: Constants, State, Trim Logic, Storage, Playback, Progress Bar Markers, Editor, Settings, Styles, Bootstrap.

`tpStep` runs on every `onprogress` event, reads the player state, and asks the pure function `tpNextAction` what to do.

Key invariants:

- **A playback is a `playbackId`, not a `songchange`.** `songchange` doesn't fire when repeat-one loops or the same track plays twice in a row.
- **Don't read the position while `isBuffering`.** It can report 0 in the middle of a track.
- **Only natural playback crosses the end point.** `tpNextAction` checks that the position didn't get ahead of elapsed time, so dragging past the end keeps playing and a throttled timer still skips.
- **No progress events fire while paused.** `tpOnPlayPause` clears `tpPlay.at`, so the length of a pause can't pass for playing time.
- **A jump back to the first second is a restart.** The Previous button restarts a track without a new `playbackId`.
- **Clicks in the settings list stop at the list.** `PopupModal` closes on a click whose target is outside it, and a deleted row's button is by then.
- **Nothing is decided for 1.5 s after a seek or skip** (`tpPlay.holdUntil`), so a slow skip can't turn into two.
- **Markers are decoration.** Nothing in Playback may depend on the progress bar's DOM.
- **Persistence is `Spicetify.LocalStorage` only**, keys `trim-points-data` and `trim-points-config`. Names, artists and durations in a trim are display caches.

## Style

- JSDoc comments on functions.
- `TP_` constant prefix, `tp-` CSS class / DOM id prefix.
- CSS must not hardcode colors; use Spicetify theme variables.
