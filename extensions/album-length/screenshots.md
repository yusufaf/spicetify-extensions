# Screenshots — Album Length

Read by the `spicetify-screenshots` skill. Keep selectors and rects accurate; they are what
makes a capture run mechanical instead of exploratory.

Extension file: `album-length.js`
Storage keys: `album-length-config`, `album-length-cache`

## Readiness predicate

```js
document.querySelectorAll('.al-badge').length > 5                    // default mode
document.querySelectorAll('[data-al-mode=tooltip]').length > 5       // tooltip mode
document.querySelectorAll('.al-cell').length > 5                     // own column
```

## Verification

```
node shoot.mjs verify ".al-badge" --min 10 --within "#main-view [role=row]"
node shoot.mjs verify ".al-tooltip.visible" --min 1
```

## Fixtures

No committed fixtures. `album-length-config` is `null` (defaults) for every shot except the
tooltip, which seeds `{"displayMode":"tooltip"}`, and the column, which seeds `{"ownColumn":true}`. Leave `album-length-cache` alone.

The page is the developer's public playlist "Albums to Listen To"
(`/playlist/1D3sekhxS1jlX255u1WtXt`), which they are happy to show. Any public playlist mixing
tracks from different albums works, but measure the scroll offset and rects again for it.

If the Producers extension is installed, seed `producers-config` with
`{"albums":false,"playlists":false}`, or its names appear under the titles.

## Capture session

```
node shoot.mjs snapshot --prefix "album-length-config" al.json
node shoot.mjs snapshot --prefix "producers-config" pr.json
node shoot.mjs stock
node shoot.mjs viewport 1440 1000
node shoot.mjs restore <seed>.json
node shoot.mjs reload                 # REQUIRED: config is read at boot
node shoot.mjs navigate /playlist/1D3sekhxS1jlX255u1WtXt
```

Then scroll the main view's `[data-overlayscrollbars-viewport]` to 363, so the sticky header
sits at y=128 and the second track starts right under it at y=165.

## Shot list

| Output | Surface | Rect | Used for |
|---|---|---|---|
| `album-inline.png` | header and 12 rows | `--rect 436,128,708,709 --scale 2` | README hero |
| `album-column.png` | own column, header and 7 rows | `viewport 1700 1000`, `--rect 112,144,1100,450 --scale 2` | README own column |
| `preview.png` | Album column, 4 rows | `--rect 784,128,261,261 --scale 3` | Marketplace and homepage card |
| `album-tooltip.png` | tooltip mode, second visible row hovered | `--rect 436,128,696,205 --scale 2` | README Display modes |
| `album-length-settings.png` | settings modal, profile menu → **Album Length** | `viewport 1440 1100`, `--rect 390,192,660,636 --scale 2` | README Settings |

## Framing notes

- Spotify shows its own tooltip with the album name about a second after ours. Run `shot`
  straight after `hover '#main-view [aria-rowindex="4"] a[href^="/album/"]'`.
- The settings body scrolls inside a 720px modal. The rect stops after **Show on**, above the
  row that the sticky footer cuts in half.
- The full width would show the sidebar and the now-playing panel. Keep to these rects.

## Restore

```
node shoot.mjs reset-viewport ; node shoot.mjs restore al.json ; node shoot.mjs restore pr.json ; node shoot.mjs reload
```
