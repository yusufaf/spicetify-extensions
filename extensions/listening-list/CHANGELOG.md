# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.1](https://github.com/yusufaf/spicetify-extensions/compare/listening-list-v1.1.0...listening-list-v1.1.1) (2026-12-23)


### Bug Fixes

* **listening-list:** keep badges visible under themes with faint button colours ([#61](https://github.com/yusufaf/spicetify-extensions/issues/61)) ([38eddde](https://github.com/yusufaf/spicetify-extensions/commit/38eddde247ec7655552fe30a23618123b5782a76))

## [1.1.0](https://github.com/yusufaf/spicetify-listening-list/compare/v1.0.0...v1.1.0) (2026-10-24)


### Features

* add want-to-listen list for albums ([bf52931](https://github.com/yusufaf/spicetify-listening-list/commit/bf52931f00e06bba4cf3617a18700251814475b3))
* add want-to-listen list for albums ([9404d4f](https://github.com/yusufaf/spicetify-listening-list/commit/9404d4f591206124aa02744a6f8f9a63f5c1b0b5))
* expose a health check for spicetify-compat ([#8](https://github.com/yusufaf/spicetify-listening-list/issues/8)) ([de2a29e](https://github.com/yusufaf/spicetify-listening-list/commit/de2a29e4b10becf5295d95d2717aca131bb0c351))
* link the docs from settings and spell out Marketplace install ([#7](https://github.com/yusufaf/spicetify-listening-list/issues/7)) ([73f6a2f](https://github.com/yusufaf/spicetify-listening-list/commit/73f6a2f2ad8db39479f25f65bdbc819a0804710b))


### Bug Fixes

* album header badge deleted itself on first observer tick ([#2](https://github.com/yusufaf/spicetify-listening-list/issues/2)) ([8eba762](https://github.com/yusufaf/spicetify-listening-list/commit/8eba762f1fb15bc76f710617dd80d1e1bfdba6c0))
* badges no longer shift the page layout ([c61cebc](https://github.com/yusufaf/spicetify-listening-list/commit/c61cebcab909ed7bfae58d6468348056bbabf906))
* find tracklist rows by ARIA on Spotify 1.3.3+ ([#9](https://github.com/yusufaf/spicetify-listening-list/issues/9)) ([dd02c4d](https://github.com/yusufaf/spicetify-listening-list/commit/dd02c4d4a1054e7dfc34e4899681331f34a7d403))
* flip the now-playing badge margin, refresh the header screenshot ([58d1cbb](https://github.com/yusufaf/spicetify-listening-list/commit/58d1cbb58f89c1aff0940f37877b189f21846e6c))
* harden album completion fetch and clear-all prompt ([bb94d4d](https://github.com/yusufaf/spicetify-listening-list/commit/bb94d4d8f38a91ef414a8dfd02edb1c418ac193d))
* keep the now-playing badge inside the clipped title area ([e443c57](https://github.com/yusufaf/spicetify-listening-list/commit/e443c57bfb67ff1b8e92e57b1e0e00a7911545ce))
* stop header and now-playing badges from shifting the page ([7c90f3f](https://github.com/yusufaf/spicetify-listening-list/commit/7c90f3fa883fb4f98eca96f33e4938bcd62d5390))

## [1.0.0] - 2026-05-16

### Added
- Mark albums and tracks as listened via context menu (manual)
- Inline badge surfaces: tracklist rows, album page header, album cards, now-playing bar (each toggleable)
- Auto-seed listened albums from playlists with configurable minimum-tracks threshold
- Auto-mark tracks on play once a configurable progress threshold is crossed
- Export and import full listening list as versioned JSON
- Viewer tab (sortable, filterable) and Stats tab in a profile-menu modal
- Three badge styles: checkmark, dot, text
- Schema-versioned LocalStorage with forward-compatible migration
- MIT licensed

[1.0.0]: https://github.com/yusufaf/spicetify-listening-list/releases/tag/v1.0.0
