# Themes — RateYourMusic Integration

Read by the `spicetify-theme-matrix` skill.

The card shows the current track, so load one before a run and leave the right sidebar on Now
Playing. Any public album works. The captures are evidence for the sweep, not for publishing.

- Set `rym-extension-config` to `null` first and restore it afterwards, as in `screenshots.md`.
  The sweep expects all three links, and a configured companion API adds your own ratings to the
  captures.
- Block Spicy Lyrics for the run: it recolours the card, so the sweep would measure its colours.
- "Surface not ready" on a random theme usually means Spotify came back from the reload with no
  track loaded (`Spicetify.Player.data` is empty). Rerun that theme with `--themes`.
- Look at the images too. The contrast check can't see the gradient that Spotify hangs from the
  Canvas video, which used to cover the title while the check passed it.

```json theme-matrix
{
  "name": "RateYourMusic Integration",
  "extensionFile": "rym-integration.js",
  "consoleFilter": "RYM Extension:",
  "viewport": { "width": 1440, "height": 1000 },

  "surfaces": {
    "card": {
      "path": "/album/4LH4d3cOWNNsVw41Gqt2kv",
      "ready": "document.querySelector('#rym-container .rym-link-text') !== null",
      "shot": "#rym-container"
    }
  },

  "elements": [
    { "label": "title", "selector": "#rym-container .rym-section-title", "kind": "text", "surface": "card" },
    { "label": "links", "selector": "#rym-container .rym-link-text", "kind": "text", "surface": "card", "min": 3 },
    { "label": "gear", "selector": "#rym-container .rym-settings-btn", "kind": "icon", "surface": "card" }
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

## Known theme incompatibilities

Default Dynamic takes its text colour from the album art, so the card can fail with some tracks.
