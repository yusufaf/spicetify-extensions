# Screenshots — Local Files+

Read by the `spicetify-screenshots` skill. Keep selectors and rects accurate; they are what
makes a capture run mechanical instead of exploratory.

Extension file: `local-files-plus.js`
Storage keys: `local-files-plus-config`, IndexedDB `local-files-plus`

## Readiness predicate

```js
document.querySelectorAll('#main-view [role=gridcell][data-lfp-col]').length > 20
```

## Verification

```
node shoot.mjs verify "[data-lfp-col=quality]" --min 10 --within "#main-view [role=row]"
```

## Fixtures

No committed fixtures: the rows are the developer's own local files, which they are happy to
show. The folder must already be granted and scanned; automation can't drive the folder
picker. Seed `local-files-plus-config` so only the default columns are on (Quality, Year,
Genre, Album Artist), with no filter or sort. Spotify's own sort should read "Custom order".

## Capture session

```
node shoot.mjs snapshot --prefix "local-files-plus-config" lfp.json
node shoot.mjs stock
node shoot.mjs viewport 1922 1300
node shoot.mjs restore <seed>.json
node shoot.mjs reload                 # REQUIRED: config is read at boot
node shoot.mjs navigate /collection/local-files
node shoot.mjs hover "#lfp-filter-bar"   # keeps the mouse off the rows
```

## Shot list

| Output | Surface | Rect | Used for |
|---|---|---|---|
| `preview.png` | filter bar, header and 10 rows | `--rect 440,486,1042,672 --scale 2` | README hero, Marketplace and homepage card, bitrate guide |

## Framing notes

- The columns need about 900px. At 1440 with both sidebars open, the last ones are cut off.
- The card crops to the centre square, which shows Album to Album Artist.

## Restore

```
node shoot.mjs reset-viewport ; node shoot.mjs restore lfp.json ; node shoot.mjs reload
```
