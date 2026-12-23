# Themes — Listening List

Read by the `spicetify-theme-matrix` skill. The sweep behind the theme gallery at
[spicetify.yusufaf.dev/listening-list/themes](https://spicetify.yusufaf.dev/listening-list/themes/).

Before a run, seed `screenshots/fixtures/albums-8.json` and switch Producers off
(`producers-config` to `{"albums":false,"playlists":false}`), or its names appear under the
track titles. Seed first: the sweep puts storage back to how it was when it started. Restore
both afterwards, as in `screenshots.md`.

```json theme-matrix
{
  "name": "Listening List",
  "extensionFile": "listening-list.js",
  "consoleFilter": "[Listening List]",
  "viewport": { "width": 1440, "height": 900 },

  "surfaces": {
    "tracklist": {
      "path": "/album/1bt6q2SruMsBtcerNVtpZB",
      "ready": "document.querySelectorAll('#main-view [role=grid] [role=row][aria-rowindex]').length > 8",
      "shot": "#main-view [role=grid] [role=row][aria-rowindex]:not([aria-rowindex='1'])",
      "shotCount": 8,
      "scale": 2
    }
  },

  "elements": [
    { "label": "badge", "selector": ".ll-badge--tracklist", "kind": "icon", "surface": "tracklist",
      "min": 8, "within": "#main-view [role=row]", "svgPath": "M13.485" }
  ],

  "schemes": {
    "sleek": ["Wealthy", "Nord"],
    "dribbblish": ["base", "white"],
    "comfy": ["Comfy", "rose-pine-dawn"],
    "bloom": ["dark", "light"],
    "catppuccin": ["mocha", "latte"],
    "hazy": ["Base"],
    "default-dynamic": ["Dark-Base"],
    "wmpotify": ["light", "dark"],
    "fluent": ["light", "dark"]
  },

  "skip": {
    "lucid": "its pinned files changed upstream, and the new 1 MB script has not been reviewed"
  }
}
```

The page is a public album, so no personal playlist is in frame.
