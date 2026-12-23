# Box Set

<!-- site:skip-start -->
**Documentation:** https://spicetify.yusufaf.dev/box-set/
<!-- site:skip-end -->

[![Release](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fyusufaf%2Fspicetify-extensions%2Fmain%2F.release-please-manifest.json&query=%24%5B%27extensions%2Fbox-set%27%5D&prefix=v&label=release&color=blue)](https://spicetify.yusufaf.dev/box-set/changelog/)

Installs all of yusufaf's Spicetify extensions in one go, and lets you turn off the ones you don't want.

![The Box Set window, with a checkbox for each extension](preview.png)

## Features

- **One install**: Every extension listed on [spicetify.yusufaf.dev](https://spicetify.yusufaf.dev/), including ones added later
- **Pick and choose**: Turn any of them off, and back on, in one window
- **Stays up to date**: Always loads the current versions
- **Works with what you have**: Extensions you already installed separately are left alone, and their settings stay
- **Theme-agnostic**: Uses Spicetify's theme colors

## Installation

Requires [Spicetify](https://spicetify.app/docs/getting-started), installed and applied at least once. The Marketplace route also needs the [Spicetify Marketplace](https://spicetify.app/docs/customization/marketplace) custom app.

### From Spicetify Marketplace

1. In Spotify, open **Marketplace** (the shopping-cart icon at the top left) and stay on the **Extensions** tab.
2. Search for `Box Set`. If it doesn't show up, click **Load more** (» at the bottom of the list) until it does. Marketplace loads extensions in batches and only searches the ones it has loaded.
3. Hover the **Box Set** card, click its download button, then click **Reload now**.

### Manually

1. Download [`box-set.js`](https://raw.githubusercontent.com/yusufaf/spicetify-extensions/main/extensions/box-set/box-set.js) (right-click → **Save link as…**) into your Spicetify `Extensions` folder:
   - Windows: `%APPDATA%\spicetify\Extensions`
   - macOS / Linux: `~/.config/spicetify/Extensions`
2. Enable it and apply:

   ```bash
   spicetify config extensions box-set.js
   spicetify apply
   ```

## Usage

After installing, every extension is on. To turn some off, open your profile menu (top right), choose **Box Set**, clear their checkboxes and click **Reload to apply**.

**Installed separately** means you also installed that extension on its own. Box Set can't turn that copy off. Remove it in Marketplace or from your Spicetify config if you want Box Set to manage it.

## Limitations

- It needs an internet connection when Spotify starts. Without one, the extensions load once you're back online. If the connection works but jsDelivr can't be reached, Box Set tries for about 35 seconds, and after that you need to reload Spotify.
- Updates can take up to about 12 hours to arrive, and appear the next time Spotify starts.
- New extensions are on when they're added. If you installed Box Set manually, download `box-set.js` again to get them.
- The extensions don't show up as installed in Marketplace.
- Separate installs are recognized by file name. If you use another author's extension with the same file name, Box Set skips its own.

## How It Works

Box Set contains no copies of the extensions. When Spotify starts, it loads each one from this repository through the [jsDelivr](https://www.jsdelivr.com/) CDN, which is also where Marketplace loads extensions from.

## License

MIT
