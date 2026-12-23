# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A single-file Spicetify (Spotify desktop client) extension: `box-set.js`. No build step, no runtime dependencies. It loads every other extension in this repo from jsDelivr, except those the user turned off or installed separately.

## Commands

```bash
bun run test     # from the repo root: syntax-checks every extension and runs box-set's test/*.test.js
```

- Pure logic is exported through the `module.exports` guard at the end of `box-set.js` and unit-tested in `test/`. In Spotify the guard calls `bsMain()` instead.
- Commits and releases: see the repo-root CLAUDE.md (scope `box-set`).

## Live testing

Use the `spicetify-live-test` skill (CDP). `tests.live.md` has the smoke test and scenarios. Debug output is prefixed `[Box Set]`.

## Architecture

`//#region` blocks, in order: Constants, State, Choosing, Loading, Interface, Styles, Bootstrap.

Key invariants:

- **`BS_EXTENSIONS` matches the root `manifest.json`** (minus Box Set). A unit test enforces it.
- **Opt-outs are stored, not opt-ins**, so extensions added later are on.
- **`Spicetify.Config.extensions` is read again each time the window opens.** Marketplace adds its installs after a copy in the Extensions folder has run. Never add Box Set's own extensions to it, or they'd show as installed separately.
- **Double loading is harmless.** If a separate copy registers too late to be seen, each extension's own guard stops the second copy; Producers replaces the first one instead.
- **`document.currentScript` is read at the top level**, the only time it's set. It gives the jsDelivr host and ref, so Box Set at another ref loads the other extensions from that ref too.
- **Nothing here waits for Spicetify before loading.** Each extension waits for the APIs it needs.

## Style

- JSDoc comments on functions.
- `BS_` constant prefix, `bs-` CSS class / DOM id prefix.
- CSS must not hardcode colors; use Spicetify theme variables.
