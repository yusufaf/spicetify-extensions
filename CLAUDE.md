# CLAUDE.md

Monorepo for yusufaf's Spicetify extensions, their docs site and their tooling. Each extension folder has its own CLAUDE.md with its architecture; this file covers what is shared.

## Layout

- `extensions/<slug>/<file>.js`: one single-file extension per folder, no build step. The path is **permanent**: Marketplace installs and the redirect stubs in the archived per-extension repos load it from `main` by this path. Never rename or move it.
- `manifest.json`: one array of Marketplace entries; `main`, `preview` and `readme` are repo-root-relative. Adding an extension means adding an entry here and in `site/src/data/extensions.mjs` (the site build fails if they disagree), and to `BS_EXTENSIONS` in `extensions/box-set/box-set.js`, which loads every other extension (its unit test fails if it differs from the manifest). That last edit makes the `feat` commit release Box Set too, as it should.
- `shared/<name>.js`: code extensions carry verbatim (the settings footer, in all of them). `bun run sync` copies each file into the region between `// @shared <name>.js start` and `// @shared <name>.js end` in every extension, indented to the marker; never edit inside a region. Shared code reads the file's `EXT` object (`name`, `slug`, `version`, `footerPrefix`), whose `version` sits in an `x-release-please` block. Blocks in `OPT_IN` (`tools/sync-shared.mjs`), today `tracklist-columns.js`, sync only into extensions that carry their markers; add a tracklist column through it, never with your own grid template rule.
- `site/`: Astro + Starlight docs site (spicetify.yusufaf.dev). Its own `package.json` and lockfile; run it with `bun run site <script>`. `prebuild` reads each extension's README and CHANGELOG from this repo.
- `tools/compat/`: Spotify/Spicetify update gate and the `window.__spicetifyHealth` contract every extension implements. `bun run compat <command>`.
- `tools/skills/`: agent skills (`spicetify-live-test`, `spicetify-screenshots`, `spicetify-theme-matrix`) and the per-extension spec templates.

## Commands

```bash
bun run test         # node --check every extension, their test/*.test.js, tools tests, the shared-block check (sync --check), compat tests
bun run sync         # copy shared/*.js into the marked regions of every extension
bun run site test    # site unit tests
bun run site build   # sync extension pages + build the site
bun run compat check # live health check of every extension in the running client
```

## Commits and releases

- Conventional Commits, enforced by commitlint on commit-msg; husky pre-commit runs `bun run test`.
- Scope is the extension slug (`fix(rym): ...`), or `shared`, `site`, `compat`, `skills`, `repo`. A `fix(shared)` that changes every synced region releases every extension, which is usually what a footer fix wants.
- release-please runs in manifest mode: one package per `extensions/<slug>`, tags `<slug>-vX.Y.Z`. It bumps the `x-release-please` marker in the extension file, `version.txt` and `CHANGELOG.md`. Never bump versions by hand.
- A `feat`/`fix` commit touching N extension folders releases all N. Use `chore`/`docs`/`refactor` for changes that shouldn't ship a release.

## Extensions in Spotify

- Spicetify loads every extension as a classic `<script>` sharing one global scope. Keep all code inside the file's IIFE, and keep the `window.__<name>Active` guard at its top so a second copy (Marketplace plus Extensions folder) exits instead of running twice.
- Live testing goes through the `spicetify-live-test` skill (CDP on port 9222).
