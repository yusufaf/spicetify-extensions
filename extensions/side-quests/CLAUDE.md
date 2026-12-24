# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A single-file Spicetify (Spotify desktop client) extension: `side-quests.js`. No build step, no runtime dependencies. It offers one daily and two weekly listening quests from the user's neglected library items, and completes them as songs play.

The design, decisions and feasibility results are in `docs/superpowers/specs/2026-12-23-side-quests-design.md`. Read it before changing what gets picked or what counts.

## Commands

```bash
bun run test     # from the repo root: syntax-checks every extension and runs side-quests' test/*.test.js
```

- Pure logic is exported through the `module.exports` guard at the end of `side-quests.js` and unit-tested in `test/`; `test/filling.test.js` runs `sqFill` against a fake Spotify. In Spotify the guard calls `sqMain()` instead.
- Commits and releases: see the repo-root CLAUDE.md (scope `side-quests`).

## Live testing

Use the `spicetify-live-test` skill (CDP). `tests.live.md` has the smoke test and scenarios. Debug output is prefixed `[Side Quests]`.

## Architecture

`//#region` blocks, in order: Constants, State, Dates, Choosing, Progress, Storage, Reading Spotify, Interface, Styles, Bootstrap.

`sqRefresh` runs at startup, every minute and when the window opens. It passes the slots that are over (`sqDue`) to `sqFill`, which reads the library, picks with `sqChoose` and saves. `sqOnProgress` runs several times a second and counts the current song with the pure `sqApplySong`. Every change goes through `sqSetUser`, which also redraws.

Key invariants:

- **A missing play date isn't "never played".** Spotify's dates only go back so far. No text may claim that something wasn't played.
- **An artist's own date isn't enough.** It doesn't cover plays from their albums, so `sqCandidates` also looks at the saved albums that credit them.
- **`since` is kept in the quest.** Playing the item changes Spotify's date.
- **There is no once-per-song latch.** `sqApplySong` returns the same object when nothing changed, and a quest that was swapped in halfway through a song still counts it.
- **One pick at a time, and the state is read again after every wait.** Songs can count, and a quest can finish, while `sqFill` waits for Spotify.
- **A failed read changes nothing.** The old quests stay and `sqRefresh` tries again. For the first minutes an empty library counts as a failure, because it can still be loading. An empty slot (`quest: null`) means that nothing fits, and lasts a day.
- **State from a newer version is never touched** (`sqNewer`).
- **Clicks in the window stop at `.sq-body`.** `PopupModal` closes on a click whose target is outside it, and a button that was just redrawn is by then.

## Style

- JSDoc comments on functions.
- `SQ_` constant prefix, `sq-` CSS class / DOM id prefix.
- CSS must not hardcode colors; use Spicetify theme variables.
