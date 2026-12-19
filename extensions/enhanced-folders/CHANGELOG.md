# Changelog

## [1.3.0](https://github.com/yusufaf/spicetify-extensions/compare/enhanced-folders-v1.2.0...enhanced-folders-v1.3.0) (2026-12-18)


### Features

* **enhanced-folders:** add an optional folder indicator for custom images ([#37](https://github.com/yusufaf/spicetify-extensions/issues/37)) ([11da74e](https://github.com/yusufaf/spicetify-extensions/commit/11da74e8291084650c509374daf2b90e88dd1f2f))
* **enhanced-folders:** show custom folder images in grid view ([#34](https://github.com/yusufaf/spicetify-extensions/issues/34)) ([8a6d2d7](https://github.com/yusufaf/spicetify-extensions/commit/8a6d2d77cf72ecb49d170822709641f01a6797e5)), closes [#17](https://github.com/yusufaf/spicetify-extensions/issues/17)


### Bug Fixes

* **enhanced-folders:** harden grid-image decoration and reopen Import/Export ([#36](https://github.com/yusufaf/spicetify-extensions/issues/36)) ([0965b1c](https://github.com/yusufaf/spicetify-extensions/commit/0965b1c9b630dd98a6e547168e85084468a49b01))

## [1.2.0](https://github.com/yusufaf/spicetify-enhanced-folders/compare/v1.1.0...v1.2.0) (2026-10-24)


### Features

* add a Marketplace preview, link the docs and spell out install ([#6](https://github.com/yusufaf/spicetify-enhanced-folders/issues/6)) ([0de00bc](https://github.com/yusufaf/spicetify-enhanced-folders/commit/0de00bc758aa8ad9f66acfa2fdefce4242bb85ab))
* expose a health check for spicetify-compat ([#9](https://github.com/yusufaf/spicetify-enhanced-folders/issues/9)) ([8fd6a76](https://github.com/yusufaf/spicetify-enhanced-folders/commit/8fd6a76bd47d79d6f2e375eb60e22856cf130b08))


### Bug Fixes

* drop manifest.preview pointing at a missing file ([#4](https://github.com/yusufaf/spicetify-enhanced-folders/issues/4)) ([91dc079](https://github.com/yusufaf/spicetify-enhanced-folders/commit/91dc07996174d545681be471eec80fc6ef10836b))
* find folder artwork and the library list on Spotify 1.3.4 ([#8](https://github.com/yusufaf/spicetify-enhanced-folders/issues/8)) ([e4e7f9c](https://github.com/yusufaf/spicetify-enhanced-folders/commit/e4e7f9c7d7543241b76a61fb465ac1fbaebcefdc))
* widen Enhanced Folders settings modal ([cffa84d](https://github.com/yusufaf/spicetify-enhanced-folders/commit/cffa84d66d571c81afc250171b1b7703ab885b31))

## [1.1.0](https://github.com/yusufaf/spicetify-enhanced-folders/compare/v1.0.0...v1.1.0) (2026-06-07)


### Features

* add Folders filter chip to library sidebar ([ce99d1e](https://github.com/yusufaf/spicetify-enhanced-folders/commit/ce99d1e598f040f6db9debae956bcdcf1c2ded4c))

## 1.0.0 (2026-05-26)


### Features

* editable folder name, align modal layout, apply Spice theme vars ([8ebc937](https://github.com/yusufaf/spicetify-enhanced-folders/commit/8ebc93763ef84aead31d325104025531fffa8c1b))
* implement v1 (modal, image, description, sidebar decoration, export/import) ([031f433](https://github.com/yusufaf/spicetify-enhanced-folders/commit/031f4332adae42febd3fe0b332578cde7444aefd))


### Bug Fixes

* bootstrap crash, oversized image, URI mismatch in row lookup ([e799338](https://github.com/yusufaf/spicetify-enhanced-folders/commit/e79933834be0c7a6efdd0a00fb605b53bff811e5))
* call renameFolder with single object arg per Spotify Platform types ([ad120ec](https://github.com/yusufaf/spicetify-enhanced-folders/commit/ad120ec586d0c88e4c72ac47a18c4c125dac2de2))
* call renameFolder with two args ({uri}, name) per its source ([9fd0ef7](https://github.com/yusufaf/spicetify-enhanced-folders/commit/9fd0ef75cdc5653a0aa495f5030d3e1c507e8058))
* use Platform.RootlistAPI (Cosmos sp://core-playlist is gone) ([1ac69a3](https://github.com/yusufaf/spicetify-enhanced-folders/commit/1ac69a33eeb80a0946ec3adbdf3e68079f83b691))

## Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
