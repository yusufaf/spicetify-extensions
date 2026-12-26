// NAME: Album Length
// AUTHOR: yusufaf
// x-release-please-start-version
// VERSION: 1.2.1
// x-release-please-end-version
// DESCRIPTION: Show the length of each track's source album/EP inline in playlists, Liked Songs, and the Queue.

(function () {
'use strict';

// Prevent the extension from running more than once per page session (e.g. if
// Spicetify injects the script multiple times without a full page reload).
// `window` is missing when the unit tests load this file under Node.
if (typeof window !== 'undefined') {
  if (window.__albumLengthActive) return;
  window.__albumLengthActive = true;
}

//#region Type Definitions

/**
 * @typedef {Object} AlbumLengthConfig
 * @property {'inline'|'tooltip'} displayMode
 * @property {'album'|'duration'} placement
 * @property {boolean} ownColumn - Use a column of its own where it fits; displayMode and placement apply elsewhere.
 * @property {'short'|'colon'|'long'|'auto'} format
 * @property {{playlist: boolean, likedSongs: boolean, queue: boolean}} surfaces
 * @property {boolean} hideSingles
 * @property {boolean} colorCoding
 * @property {{short: string, medium: string, long: string, xlong: string}} colors - Hex color per length tier.
 * @property {{short: number, medium: number, long: number}} thresholds - Tier boundaries in minutes, ascending.
 */

/**
 * A cached album: its length in ms, or for a one-track single the length marked as such, so that
 * hiding singles stays a display choice. null is a single cached by 1.2.0 or older, which didn't
 * keep the length.
 * @typedef {number|{ms: number, single: true}|null} AlbumCacheEntry
 */

//#endregion

//#region Constants

/** LocalStorage key for config */
const CONFIG_KEY = 'album-length-config';

/** LocalStorage key for cached album durations */
const CACHE_KEY = 'album-length-cache';

/** Container/menu identifiers */
const BADGE_CLASS = 'al-badge';
const BADGE_DATA_ATTR = 'data-al-album';
const TOOLTIP_ID = 'al-tooltip';
const STYLE_ID = 'al-styles';
const CELL_CLASS = 'al-cell';
const HEADER_CLASS = 'al-header';

/** Read by the shared footer. release-please keeps `version` in sync with the VERSION banner. */
const EXT = {
  name: 'Album Length',
  slug: 'album-length',
  // x-release-please-start-version
  version: '1.2.1',
  // x-release-please-end-version
  footerPrefix: 'al-settings',
};

// @shared footer.js start — edit shared/footer.js, then run pnpm sync
/**
 * Settings footer shared by every extension: version, Docs, More extensions and a
 * report-an-issue link. Reads the file's EXT config; class names are built from
 * EXT.footerPrefix (`${footerPrefix}-footer`, `-footer-links`, `-version`, `-github-link`, `-github-icon`).
 */
const SHARED_HUB_URL = 'https://spicetify.yusufaf.dev/';

/** GitHub mark icon path (16x16 viewBox, Bootstrap Icons github, MIT) */
const SHARED_GITHUB_ICON_PATH = 'M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z';

/** @param {{ name: string, slug: string, version: string, footerPrefix: string }} ext */
function sharedFooterHtml(ext) {
  const p = ext.footerPrefix;
  const issueUrl = `https://github.com/yusufaf/spicetify-extensions/issues/new?template=${ext.slug}.yml`;
  return `
    <div class="${p}-footer">
      <span class="${p}-version">v${ext.version}</span>
      <div class="${p}-footer-links">
        <a href="${SHARED_HUB_URL}${ext.slug}/" target="_blank" rel="noopener noreferrer" title="${ext.name} documentation">Docs</a>
        <a href="${SHARED_HUB_URL}" target="_blank" rel="noopener noreferrer" title="More Spicetify extensions by yusufaf">More extensions</a>
        <a class="${p}-github-link" href="${issueUrl}" target="_blank" rel="noopener noreferrer" title="Report an issue on GitHub" aria-label="Report an issue on GitHub">
          <svg viewBox="0 0 16 16" class="${p}-github-icon" aria-hidden="true"><path d="${SHARED_GITHUB_ICON_PATH}"/></svg>
        </a>
      </div>
    </div>
  `;
}

/**
 * CSS for sharedFooterHtml, to append to the extension's own stylesheet.
 * `sticky` pins the footer to the bottom of Spicetify's PopupModal while the content scrolls.
 * @param {{ footerPrefix: string }} ext
 * @param {{ sticky?: boolean }} [options]
 */
function sharedFooterCss(ext, { sticky = false } = {}) {
  const p = ext.footerPrefix;
  const stickyRules = sticky
    ? `
      position: sticky;
      bottom: 0;
      padding: 10px 0 2px;
      /* Matches Spicetify's popup container, so the sticky footer blends in under any theme */
      background: var(--spice-player, var(--background-elevated-base, #121212));`
    : '';
  return `
    .${p}-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      border-top: 1px solid rgba(255, 255, 255, 0.1);${stickyRules}
    }
    .${p}-version {
      color: var(--spice-subtext, #b3b3b3);
      font-size: 0.75rem;
    }
    .${p}-footer-links {
      display: inline-flex;
      align-items: center;
      gap: 12px;
      flex-shrink: 0;
      white-space: nowrap;
    }
    .${p}-footer a[href] {
      display: inline-flex;
      align-items: center;
      color: var(--spice-subtext, #b3b3b3);
      font-size: 0.75rem;
      text-decoration: none;
    }
    .${p}-footer a[href]:hover {
      color: var(--spice-text, #fff);
      text-decoration: underline;
    }
    .${p}-footer a[href]:focus-visible {
      outline: 2px solid var(--spice-text, #fff);
      outline-offset: 2px;
      border-radius: 2px;
    }
    .${p}-github-icon {
      width: 16px;
      height: 16px;
      fill: currentColor;
    }
  `;
}
// @shared footer.js end

// @shared tracklist-columns.js start — edit shared/tracklist-columns.js, then run pnpm sync
/**
 * Extra tracklist columns, shared by the extensions that add one. Spotify's grid template can
 * only be overridden by one rule, so each extension registers its column on the page and one
 * stylesheet holds the template with all of them. Opt-in: see OPT_IN in tools/sync-shared.mjs.
 */
const SHARED_COLUMNS_CLASS = 'yusufaf-tracklist-columns';
const SHARED_COLUMNS_STYLE_ID = 'yusufaf-tracklist-columns-style';

/**
 * Inserts the columns right before Spotify's [last] (duration) track.
 * @param {string} native  Spotify's own --grid-template-columns value
 * @param {{ line: string, width: string, order: number }[]} columns
 * @returns {string|null} null without columns or a [last] line to anchor on
 */
function sharedGridTemplate(native, columns) {
  if (!columns.length || !native || !native.includes('[last]')) return null;
  const tracks = [...columns].sort((a, b) => a.order - b.order).map((c) => `[${c.line}] ${c.width}`);
  return native.replace('[last]', () => `${tracks.join(' ')} [last]`);
}

/**
 * Registers, updates or (with null) removes one extension's column, then rebuilds the template
 * from Spotify's current one. An entry only counts for the grid and page it was registered on,
 * so a column never carries over to the next page before its owner has caught up.
 * @param {string} slug
 * @param {{ line: string, width: string, order: number }|null} column
 * @param {HTMLElement|null} grid  null when removing a column without a grid at hand
 * @param {string} page  current pathname
 */
function sharedSetColumn(slug, column, grid, page) {
  const entries = (window.__yusufafTracklistColumns = window.__yusufafTracklistColumns || new Map());
  if (column && grid) entries.set(slug, { ...column, grid, page });
  else entries.delete(slug);

  const target = grid || document.querySelector(`.${SHARED_COLUMNS_CLASS}`);
  const columns = [...entries.values()].filter((e) => e.grid === target && e.page === page);
  // Spotify writes its template inline on the grid; an !important stylesheet rule wins over it
  // without touching a React-owned attribute.
  const template = target && sharedGridTemplate(target.style.getPropertyValue('--grid-template-columns'), columns);

  let style = document.getElementById(SHARED_COLUMNS_STYLE_ID);
  if (!style) {
    style = document.createElement('style');
    style.id = SHARED_COLUMNS_STYLE_ID;
    document.head.appendChild(style);
  }
  const css = template ? `[role="grid"].${SHARED_COLUMNS_CLASS} { --grid-template-columns: ${template} !important; }` : '';
  if (style.textContent !== css) style.textContent = css;
  document.querySelectorAll(`.${SHARED_COLUMNS_CLASS}`).forEach((el) => {
    if (el !== target) el.classList.remove(SHARED_COLUMNS_CLASS);
  });
  if (target) target.classList.toggle(SHARED_COLUMNS_CLASS, !!template);
}

/** Text of an element's own text nodes only, so injected child elements never count. */
function sharedDirectText(el) {
  let text = '';
  for (const node of el.childNodes) if (node.nodeType === 3) text += node.textContent;
  return text;
}

/** The deepest element under `root` whose own text is `text`. */
function sharedFindTextElement(root, text) {
  return [...root.querySelectorAll('*')].reverse().find((el) => sharedDirectText(el).trim() === text) || null;
}

/**
 * Puts a column toggle in Spotify's tracklist menus. There are two shapes:
 *  - a "Columns" section of checkboxes: we clone a column item.
 *  - "View as" only (the List button's menu): we add a heading and a checkmark item, cloned from
 *    the selected view item so it reuses Spotify's own checkmark.
 * Clones carry no React props, so Spotify's delegated handlers ignore them and our listener owns
 * the click. They are marked with data-yusufaf-toggle so no extension clones another's item.
 * @param {Element} added  a node just added to <body>
 * @param {{ key: string, columnId: string, title: string, viewLabel: string, mainView: Element|null,
 *   isOn: () => boolean, toggle: () => void }} options
 */
function sharedAugmentColumnsMenu(added, options) {
  const menus = added.matches('[role="menu"]') ? [added] : [...added.querySelectorAll('[role="menu"]')];
  for (const menu of menus) {
    if (menu.querySelector(`[data-yusufaf-toggle="${options.key}"]`)) continue;
    const columnItems = menu.querySelectorAll('button[role="menuitemcheckbox"][data-column]:not([data-yusufaf-toggle])');
    if (columnItems.length) {
      sharedAddColumnCheckbox(columnItems[columnItems.length - 1], options);
      continue;
    }
    // Only the tracklist's own List button's menu: its aria-controls names the menu's id. Other
    // menus with the same shape (Your Library's sort menu) are left alone.
    if (!menu.id || !options.mainView || !options.mainView.querySelector(`[aria-controls="${CSS.escape(menu.id)}"]`)) continue;
    // On playlists "Sort by" comes before "View as"; the last checked radio is the view item.
    const checked = menu.querySelectorAll('button[role="menuitemradio"][aria-checked="true"]');
    const heading = menu.querySelector('li > span');
    if (checked.length && heading) sharedAddViewMenuToggle(menu, heading.closest('li'), checked[checked.length - 1], options);
  }
}

function sharedBindToggle(btn, options, sync) {
  sync();
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    options.toggle();
    sync();
  });
}

function sharedAddColumnCheckbox(templateBtn, options) {
  const templateLi = templateBtn.closest('li');
  if (!templateLi) return;
  const li = /** @type {HTMLElement} */ (templateLi.cloneNode(true));
  const btn = li.querySelector('button');
  const input = li.querySelector('input[type="checkbox"]');
  const label = li.querySelector('label');
  const text = btn.querySelector('span');
  btn.dataset.column = options.columnId;
  btn.dataset.yusufafToggle = options.key;
  btn.setAttribute('aria-label', options.title);
  if (text) text.textContent = options.title;
  if (input) {
    input.id = `column-visibility-${options.columnId}`;
    input.setAttribute('aria-label', options.title);
  }
  if (label) label.htmlFor = `column-visibility-${options.columnId}`;
  sharedBindToggle(btn, options, () => {
    const on = options.isOn();
    btn.setAttribute('aria-checked', String(on));
    if (input) input.checked = on;
  });
  templateLi.after(li);
}

function sharedAddViewMenuToggle(menu, headingLi, selectedBtn, options) {
  const selectedLi = selectedBtn.closest('li');
  const headingText = sharedFindTextElement(headingLi, headingLi.textContent.trim());
  const viewLabel = selectedBtn.textContent.trim();
  if (!selectedLi || !headingText || !viewLabel) return;

  const heading = /** @type {HTMLElement} */ (headingLi.cloneNode(true));
  heading.dataset.yusufafHeading = options.key;
  sharedFindTextElement(heading, headingText.textContent.trim()).textContent = options.title;
  const li = /** @type {HTMLElement} */ (selectedLi.cloneNode(true));
  const btn = li.querySelector('button');
  const label = btn && sharedFindTextElement(btn, viewLabel);
  if (!label) return;
  // The selected view item is [icon, label, checkmark]: drop what comes before the label's
  // top-level part (the view icon) and keep what comes after it (the checkmark).
  const parts = [...btn.children];
  const labelPart = parts.find((el) => el === label || el.contains(label));
  if (!labelPart) return;
  parts.slice(0, parts.indexOf(labelPart)).forEach((el) => el.remove());
  const check = parts.slice(parts.indexOf(labelPart) + 1).pop() || null;
  label.textContent = options.viewLabel;
  btn.setAttribute('role', 'menuitemcheckbox');
  btn.dataset.yusufafToggle = options.key;
  btn.removeAttribute('data-roving-interactive');
  btn.tabIndex = -1;
  sharedBindToggle(btn, options, () => {
    const on = options.isOn();
    btn.setAttribute('aria-checked', String(on));
    if (check) check.style.visibility = on ? 'visible' : 'hidden';
  });
  // Into the list that holds the items, which isn't always the [role="menu"] element itself.
  (selectedLi.parentElement || menu).append(heading, li);
}

/** Removes one extension's toggles from any menu that is still open. */
function sharedRemoveMenuToggles(key) {
  document.querySelectorAll(`[data-yusufaf-heading="${key}"]`).forEach((el) => el.remove());
  document.querySelectorAll(`[data-yusufaf-toggle="${key}"]`).forEach((el) => (el.closest('li') || el).remove());
}
// @shared tracklist-columns.js end

/**
 * Tracklist row selector. From Spotify 1.3.3 Spicetify no longer maps the
 * `.main-trackList-*` classes, so rows are found by ARIA structure first and the
 * readable class is kept for older builds. The structural part matches the
 * `role=presentation` child of `[role=row]` because that is the element the class
 * sat on; matching the row itself would nest the two alternatives and break the
 * ownership check in `extractAlbumFromRow`. The header row has no presentation
 * child. `#main-view` keeps out the Your Library sidebar, which is also a grid.
 */
const SEL_TRACKLIST_ROW =
  '.main-trackList-trackListRow, #main-view [role="grid"] [role="row"][aria-rowindex] > [role="presentation"]';
/** Anchor inside a row that links to the album the track belongs to. */
const SEL_ALBUM_LINK = 'a[href^="/album/"]';

/** A page's main tracklist. The "Recommended" one under a playlist comes after it and has no header. */
const SEL_MAIN_GRID = '#main-view [role="grid"][aria-rowcount]';

/** Name of our line in Spotify's grid template, and our place among other extensions' columns. */
const COLUMN_LINE = 'album-length';
const COLUMN_ORDER = 20;
const COLUMN_TITLE = 'Album length';

/** Spare pixels the row must have beyond its minimum, so the last column never touches the edge. */
const COLUMN_FIT_MARGIN = 8;

/** Longest realistic length, for sizing the column. */
const COLUMN_SAMPLE_MS = (12 * 3600 + 59 * 60 + 59) * 1000;

/** Default config */
/** @type {AlbumLengthConfig} */
const DEFAULT_CONFIG = {
  displayMode: 'inline',
  placement: 'album',
  ownColumn: false,
  format: 'short',
  surfaces: { playlist: true, likedSongs: true, queue: true },
  hideSingles: true,
  colorCoding: false,
  colors: {
    short: '#1ed760',
    medium: '#ffd24c',
    long: '#ff8a3d',
    xlong: '#ff5c5c'
  },
  thresholds: {
    short: 30,
    medium: 60,
    long: 120
  }
};

/** Length tiers, ordered shortest to longest. Drives the palette and the settings UI. */
const COLOR_TIERS = ['short', 'medium', 'long', 'xlong'];

/** The three editable tier boundaries (xlong is open-ended, so it has no boundary of its own). */
const THRESHOLD_TIERS = ['short', 'medium', 'long'];

//#endregion

//#region State

/** @type {Map<string, AlbumCacheEntry>} by album id */
const albumDurationCache = new Map();

/** @type {Map<string, Promise<AlbumCacheEntry|undefined>>} albumId -> in-flight fetch */
const inFlight = new Map();

/** @type {AlbumLengthConfig} */
let currentConfig = { ...DEFAULT_CONFIG };

/** @type {MutationObserver|null} */
let tracklistObserver = null;

/** @type {HTMLElement|null} Singleton tooltip element (tooltip mode) */
let tooltipElement = null;

/** Debounce timer for re-injection */
let injectDebounceTimer = null;

/** Timer for the cached-only passes that keep the column filled while scrolling */
let columnPassTimer = null;

/** @type {HTMLElement|null} The grid our column is in, or null while lengths show as subtext/tooltip */
let columnGrid = null;

/** Whether album links were seen in this grid with this set of columns: hiding Album removes them all. */
let linkMemory = { grid: null, page: '', colcount: '', seen: false };

/** Measured column width and what it was measured for */
let columnWidth = { key: '', px: 0 };

/** @type {MutationObserver|null} Watches the grid's inline template, rewritten by column resizing */
let gridStyleObserver = null;
let observedGrid = null;

//#endregion

//#region Storage

/**
 * Coerces a user-entered color to a canonical `#rrggbb` string.
 * Accepts `#rgb` shorthand (expanded) and any letter casing.
 * @param {unknown} value
 * @param {string} fallback - Returned when the value isn't a valid hex color.
 * @returns {string}
 */
function normalizeHex(value, fallback) {
  if (typeof value !== 'string') return fallback;
  const hex = value.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(hex)) return hex;
  if (/^#[0-9a-f]{3}$/.test(hex)) {
    return `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`;
  }
  return fallback;
}

/**
 * Coerces the tier boundaries to whole ascending minutes. Each value falls back to
 * the default when unparseable, then boundaries are pushed apart so that no tier
 * can become unreachable (e.g. a `medium` below `short` would never match).
 * @param {Partial<AlbumLengthConfig['thresholds']>} raw
 * @returns {AlbumLengthConfig['thresholds']}
 */
function normalizeThresholds(raw) {
  const clamp = (value, fallback) => {
    const n = Math.round(Number(value));
    if (!Number.isFinite(n)) return fallback;
    return Math.min(Math.max(n, 1), 100000);
  };
  const source = raw || {};
  const short = clamp(source.short, DEFAULT_CONFIG.thresholds.short);
  const medium = Math.max(clamp(source.medium, DEFAULT_CONFIG.thresholds.medium), short + 1);
  const long = Math.max(clamp(source.long, DEFAULT_CONFIG.thresholds.long), medium + 1);
  return { short, medium, long };
}

/**
 * Normalizes the color palette, falling back to the defaults for any missing or
 * malformed entry.
 * @param {Partial<AlbumLengthConfig['colors']>} raw
 * @returns {AlbumLengthConfig['colors']}
 */
function normalizeColors(raw) {
  const source = raw || {};
  const colors = {};
  for (const tier of COLOR_TIERS) {
    colors[tier] = normalizeHex(source[tier], DEFAULT_CONFIG.colors[tier]);
  }
  return colors;
}

/** @returns {AlbumLengthConfig} */
function loadConfig() {
  try {
    const raw = Spicetify.LocalStorage.get(CONFIG_KEY);
    if (!raw) return { ...DEFAULT_CONFIG };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_CONFIG,
      ...parsed,
      surfaces: { ...DEFAULT_CONFIG.surfaces, ...(parsed.surfaces || {}) },
      colors: normalizeColors(parsed.colors),
      thresholds: normalizeThresholds(parsed.thresholds)
    };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

/** @param {AlbumLengthConfig} config */
function saveConfig(config) {
  Spicetify.LocalStorage.set(CONFIG_KEY, JSON.stringify(config));
}

function loadCache() {
  try {
    const raw = Spicetify.LocalStorage.get(CACHE_KEY);
    if (!raw) return;
    const obj = JSON.parse(raw);
    for (const [id, ms] of Object.entries(obj)) {
      albumDurationCache.set(id, ms);
    }
  } catch (e) {
    console.warn('[Album Length] Failed to load cache', e);
  }
}

function persistCache() {
  const obj = {};
  for (const [id, ms] of albumDurationCache.entries()) obj[id] = ms;
  try {
    Spicetify.LocalStorage.set(CACHE_KEY, JSON.stringify(obj));
  } catch (e) {
    console.warn('[Album Length] Failed to persist cache', e);
  }
}

function clearCache() {
  albumDurationCache.clear();
  try {
    Spicetify.LocalStorage.remove(CACHE_KEY);
  } catch {
    Spicetify.LocalStorage.set(CACHE_KEY, '{}');
  }
  // Remove any existing badges so they re-render
  clearAllBadges();
  scheduleInject();
}

//#endregion

//#region Metadata Fetching

/**
 * What to show for a cached album.
 * @param {AlbumCacheEntry|undefined} entry
 * @param {boolean} hideSingles
 * @returns {number|null|undefined} Length in ms, null to show nothing, undefined if it must be fetched.
 */
function lengthToShow(entry, hideSingles) {
  if (entry === null) return hideSingles ? null : undefined;
  if (typeof entry === 'object') return hideSingles ? null : entry.ms;
  return entry;
}

/**
 * Returns the album's cache entry, fetching it if the cache can't answer yet.
 * Tries the legacy Cosmos endpoint first, then falls back to GraphQL.
 * @param {string} albumId
 * @returns {Promise<AlbumCacheEntry|undefined>} undefined if the lookup failed
 */
async function getAlbumEntry(albumId) {
  const cached = albumDurationCache.get(albumId);
  if (lengthToShow(cached, currentConfig.hideSingles) !== undefined) return cached;
  if (inFlight.has(albumId)) {
    return inFlight.get(albumId);
  }

  const promise = (async () => {
    try {
      const result = await fetchAlbumSummary(albumId);
      if (!result) return undefined;

      const { totalMs, isSingleOneTrack } = result;
      const entry = isSingleOneTrack ? { ms: totalMs, single: true } : totalMs;
      albumDurationCache.set(albumId, entry);
      persistCache();
      return entry;
    } finally {
      inFlight.delete(albumId);
    }
  })();

  inFlight.set(albumId, promise);
  return promise;
}

/**
 * @param {string} albumId
 * @returns {Promise<{totalMs: number, isSingleOneTrack: boolean}|null>}
 */
async function fetchAlbumSummary(albumId) {
  // 1) Legacy Cosmos endpoint — fastest, but deprecated on newer builds.
  try {
    const res = await Spicetify.CosmosAsync.get(
      `wg://album/v1/album-app/album/${albumId}/desktop`
    );
    const tracks = collectTracksLegacy(res);
    if (tracks.length > 0) {
      const totalMs = tracks.reduce((sum, t) => sum + (t?.duration?.milliseconds || t?.duration || 0), 0);
      const albumType = (res?.type || res?.album_type || '').toLowerCase();
      return { totalMs, isSingleOneTrack: albumType === 'single' && tracks.length === 1 };
    }
  } catch (e) {
    // Fall through to GraphQL.
    console.debug('[Album Length] wg:// fetch failed', albumId, e?.message || e);
  }

  // 2) GraphQL fallback (matches enhanced-pins.js getAlbum usage).
  try {
    if (Spicetify?.GraphQL?.Request && Spicetify?.GraphQL?.Definitions?.getAlbum) {
      const res = await Spicetify.GraphQL.Request(
        Spicetify.GraphQL.Definitions.getAlbum,
        {
          uri: `spotify:album:${albumId}`,
          locale: Spicetify.Locale?.getLocale?.() || 'en',
          limit: 500,
          offset: 0
        }
      );
      const album = res?.data?.albumUnion;
      if (album) {
        const trackItems = collectTracksGraphQL(album);
        const totalMs = trackItems.reduce((sum, ms) => sum + ms, 0);
        const albumType = (album.type || '').toLowerCase();
        if (totalMs > 0) {
          return { totalMs, isSingleOneTrack: albumType === 'single' && trackItems.length === 1 };
        }
      }
    }
  } catch (e) {
    console.warn('[Album Length] GraphQL fetch failed for', albumId, e?.message || e);
    return null;
  }

  console.warn('[Album Length] No usable album data for', albumId);
  return null;
}

/**
 * Legacy desktop endpoint may return tracks under res.discs[].tracks or res.tracks.
 * @param {*} res
 * @returns {Array<{duration: any}>}
 */
function collectTracksLegacy(res) {
  if (!res) return [];
  if (Array.isArray(res.tracks)) return res.tracks;
  if (Array.isArray(res.discs)) {
    return res.discs.flatMap((d) => Array.isArray(d.tracks) ? d.tracks : []);
  }
  return [];
}

/**
 * GraphQL albumUnion can use a few shapes depending on schema version. Pull
 * track-duration milliseconds out of each.
 * @param {*} album
 * @returns {number[]} per-track duration ms
 */
function collectTracksGraphQL(album) {
  const containers = [album.tracksV2, album.tracks];
  for (const container of containers) {
    if (!container?.items) continue;
    const out = [];
    for (const item of container.items) {
      const track = item.track || item;
      const ms =
        track?.duration?.totalMilliseconds ??
        track?.duration?.milliseconds ??
        (typeof track?.duration === 'number' ? track.duration : null) ??
        track?.trackDuration?.totalMilliseconds ??
        null;
      if (typeof ms === 'number') out.push(ms);
    }
    if (out.length > 0) return out;
  }
  return [];
}

//#endregion

//#region Formatters

/**
 * Format album duration ms according to current format setting.
 * @param {number} ms
 * @param {'short'|'colon'|'long'|'auto'} mode
 * @returns {string}
 */
function formatDuration(ms, mode) {
  const totalSeconds = Math.round(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  switch (mode) {
    case 'colon': return formatColon(hours, minutes, seconds);
    case 'long':  return formatLong(hours, minutes);
    case 'auto':  return formatAuto(totalSeconds, hours, minutes, seconds);
    case 'short':
    default:      return formatShort(hours, minutes);
  }
}

function formatShort(h, m) {
  if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`;
  return `${m}m`;
}

function formatColon(h, m, s) {
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${m}:${ss}`;
}

function formatLong(h, m) {
  const parts = [];
  if (h > 0) parts.push(`${h} ${h === 1 ? 'hour' : 'hours'}`);
  if (m > 0) parts.push(`${m} ${m === 1 ? 'minute' : 'minutes'}`);
  return parts.length ? parts.join(' ') : '0 minutes';
}

/**
 * Auto-hybrid: for under 10 minutes shows m:ss, otherwise short human.
 */
function formatAuto(totalSeconds, h, m, s) {
  if (totalSeconds < 600) return formatColon(0, m, s);
  return formatShort(h, m);
}

//#endregion

//#region Column Layout (pure)

/**
 * The narrowest a tracklist row can get before its columns overflow: every track's minimum,
 * plus the gaps between tracks and the row's side padding.
 *
 * Tracks look like `[index] 16px`, `[first] minmax(180px, 4fr)` or `[producers] minmax(160px, 22%)`.
 * @param {string} template - A grid template with its var()s resolved.
 * @param {number} gap - Pixels between two tracks.
 * @param {number} padding - Left plus right padding of the row, in pixels.
 * @returns {number} Infinity if any track's minimum can't be read, so unknown formats never "fit".
 */
function minGridWidth(template, gap, padding) {
  const tracks = template.split(/\[[^\]]+\]/).map((t) => t.trim()).filter(Boolean);
  if (!tracks.length) return Infinity;
  let total = padding + gap * (tracks.length - 1);
  for (const track of tracks) {
    const min = track.match(/^(?:minmax\()?([\d.]+)px(?:,.*\))?$/);
    if (!min) return Infinity;
    total += Number(min[1]);
  }
  return total;
}

/**
 * Decides whether album lengths get their own column in a tracklist.
 * @param {Object} o
 * @param {boolean} o.ownColumn
 * @param {boolean} o.hasHeader
 * @param {boolean} o.linkSeen - The grid's rows have album links, which is where lengths come from.
 * @param {boolean} o.legacyProducers - An older Producers overrides the template on its own.
 * @param {string} o.template - Resolved template, without our column.
 * @param {number} o.columnPx
 * @param {number} o.gridWidth
 * @param {number} o.gap
 * @param {number} o.padding
 * @returns {'column'|'subtext'}
 */
function resolveLayout({ ownColumn, hasHeader, linkSeen, legacyProducers, template, columnPx, gridWidth, gap, padding }) {
  if (!ownColumn || !hasHeader || !linkSeen || !columnPx || legacyProducers) return 'subtext';
  const withColumn = sharedGridTemplate(template, [{ line: COLUMN_LINE, width: `${columnPx}px`, order: COLUMN_ORDER }]);
  if (!withColumn) return 'subtext';
  return minGridWidth(withColumn, gap, padding) + COLUMN_FIT_MARGIN <= gridWidth ? 'column' : 'subtext';
}

/** Drops our own column from a template. */
function withoutOwnColumn(template) {
  return template.replace(new RegExp(`\\[${COLUMN_LINE}\\] [\\d.]+px `), '');
}

//#endregion

//#region Surface Detection

/**
 * Returns the active surface key based on current location, or null if the
 * current view is not a tracklist surface we care about.
 * @returns {'playlist'|'likedSongs'|'queue'|null}
 */
function detectSurface() {
  const path = Spicetify?.Platform?.History?.location?.pathname || location.pathname || '';
  if (path.startsWith('/playlist/')) return 'playlist';
  if (path === '/collection/tracks') return 'likedSongs';
  if (path === '/queue') return 'queue';
  return null;
}

/** True if the user has the current surface enabled in config. */
function surfaceEnabled() {
  const surface = detectSurface();
  if (!surface) return false;
  return !!currentConfig.surfaces[surface];
}

//#endregion

//#region Column

function currentPage() {
  return Spicetify?.Platform?.History?.location?.pathname || '';
}

/**
 * Width that fits the header and the longest length in the current format and font; 0 if it can't
 * be measured. Measured inside the main view: themes set its font there, and some hide elements
 * added straight to <body>.
 * @param {Element} container
 */
function measureColumnWidth(container) {
  const key = `${currentConfig.format}|${getComputedStyle(container).fontFamily}`;
  if (columnWidth.key === key) return columnWidth.px;
  const probe = document.createElement('div');
  probe.style.cssText = 'display: block; position: absolute; visibility: hidden; width: max-content;';
  for (const [className, text] of [
    [HEADER_CLASS, COLUMN_TITLE],
    [`${CELL_CLASS} color-xlong`, formatDuration(COLUMN_SAMPLE_MS, currentConfig.format)]
  ]) {
    const line = document.createElement('div');
    line.className = className;
    line.textContent = text;
    probe.appendChild(line);
  }
  container.appendChild(probe);
  const width = probe.getBoundingClientRect().width;
  probe.remove();
  if (!width) return 0;
  columnWidth = { key, px: Math.ceil(width) + 2 };
  return columnWidth.px;
}

/** Re-runs on column resizing, which rewrites only the grid's inline template. */
function watchGridStyle(grid) {
  if (grid === observedGrid || !gridStyleObserver) return;
  gridStyleObserver.disconnect();
  observedGrid = grid;
  if (grid) gridStyleObserver.observe(grid, { attributes: true, attributeFilter: ['style'] });
}

function removeColumn() {
  watchGridStyle(null);
  if (!columnGrid) return;
  columnGrid = null;
  sharedSetColumn(EXT.slug, null, null, currentPage());
  document.querySelectorAll(`.${CELL_CLASS}, .${HEADER_CLASS}`).forEach((el) => el.remove());
}

/** Adds, refreshes or removes our column on the page's main tracklist. */
function updateColumn() {
  const surface = detectSurface();
  const grid = currentConfig.ownColumn && (surface === 'playlist' || surface === 'likedSongs')
    ? /** @type {HTMLElement|null} */ (document.querySelector(SEL_MAIN_GRID))
    : null;
  if (!grid) return removeColumn();
  watchGridStyle(grid);

  const page = currentPage();
  const colcount = grid.getAttribute('aria-colcount') || '';
  if (linkMemory.grid !== grid || linkMemory.page !== page || linkMemory.colcount !== colcount) {
    linkMemory = { grid, page, colcount, seen: false };
  }
  // Links with text only, as in extractAlbumFromRow: artwork can link to the album too.
  linkMemory.seen ||= [...grid.querySelectorAll(SEL_ALBUM_LINK)].some((a) => a.textContent.trim());

  const columnPx = grid.clientWidth ? measureColumnWidth(grid.closest('#main-view') || grid) : 0;
  const column = { line: COLUMN_LINE, width: `${columnPx}px`, order: COLUMN_ORDER };
  // Rebuild from Spotify's current template first: while our column is on, the computed value
  // read below is the shared rule's copy, which is stale after a native column was added.
  sharedSetColumn(EXT.slug, columnGrid === grid ? column : null, grid, page);
  const rowEl = grid.querySelector('[role="row"] > [role="presentation"]');
  const rowStyle = rowEl ? getComputedStyle(rowEl) : null;
  const headers = grid.querySelectorAll(`[role="columnheader"]:not(.${HEADER_CLASS})`);
  const layout = resolveLayout({
    ownColumn: true,
    hasHeader: headers.length > 0,
    linkSeen: linkMemory.seen,
    legacyProducers: grid.classList.contains('pr-active'),
    template: withoutOwnColumn(getComputedStyle(grid).getPropertyValue('--grid-template-columns')),
    columnPx,
    gridWidth: grid.clientWidth,
    gap: parseFloat(rowStyle?.columnGap || '') || 0,
    padding: (parseFloat(rowStyle?.paddingLeft || '') || 0) + (parseFloat(rowStyle?.paddingRight || '') || 0)
  });
  if (layout === 'subtext') {
    removeColumn();
    watchGridStyle(grid);
    return;
  }

  if (columnGrid !== grid) {
    columnGrid = grid;
    sharedSetColumn(EXT.slug, column, grid, page);
  }
  if (!grid.querySelector(`.${HEADER_CLASS}`)) {
    const last = headers[headers.length - 1];
    const header = document.createElement('div');
    header.className = HEADER_CLASS;
    header.setAttribute('role', 'columnheader');
    header.textContent = COLUMN_TITLE;
    last.parentElement.insertBefore(header, last);
  }
}

function appendColumnCell(row, text, ms) {
  const cells = row.querySelectorAll('[role="gridcell"]');
  const last = cells[cells.length - 1];
  if (!last) return;
  const cell = document.createElement('div');
  cell.className = CELL_CLASS;
  cell.setAttribute('role', 'gridcell');
  cell.setAttribute('aria-label', `Album length: ${text}`);
  cell.textContent = text;
  if (currentConfig.colorCoding) cell.classList.add(colorClassFor(ms, currentConfig.thresholds));
  last.parentElement.insertBefore(cell, last);
}

/** Toggle in Spotify's tracklist menus, next to its own column checkboxes. */
function augmentColumnsMenu(added) {
  const surface = detectSurface();
  if ((surface !== 'playlist' && surface !== 'likedSongs') || !currentConfig.surfaces[surface]) return;
  sharedAugmentColumnsMenu(added, {
    key: EXT.slug,
    columnId: 'AL_ALBUM_LENGTH',
    title: COLUMN_TITLE,
    viewLabel: 'Show album length column',
    mainView: document.querySelector('#main-view'),
    isOn: () => currentConfig.ownColumn,
    toggle: () => {
      currentConfig = { ...currentConfig, ownColumn: !currentConfig.ownColumn };
      saveConfig(currentConfig);
      clearAllBadges();
      injectAll();
      if (currentConfig.ownColumn && !columnGrid) {
        Spicetify.showNotification?.(document.querySelector(`${SEL_MAIN_GRID}.pr-active`)
          ? 'Update the Producers extension to show the album length column next to it'
          : 'The album length column needs the Album column and more room here');
      }
    }
  });
}

//#endregion

//#region DOM Injection

/**
 * Extracts the album id from a tracklist row.
 *
 * Rows typically contain TWO /album/ anchors: one wrapping the artwork in the
 * title cell (no text content), and one in the Album column (the album name as
 * text). We want the textual one — appending to the artwork link puts the
 * badge behind the image where it can't be seen.
 *
 * @param {HTMLElement} row
 * @returns {{albumId: string, albumLink: HTMLAnchorElement, durationCell: Element|null}|null}
 */
function extractAlbumFromRow(row) {
  const anchors = row.querySelectorAll(SEL_ALBUM_LINK);
  if (anchors.length === 0) return null;

  // The duration column is the row's last gridcell, and the time is its one
  // non-button child. Readable class/testid first, for builds that still map them.
  const gridcells = row.querySelectorAll(':scope > [role="gridcell"]');
  const durationCell = row.querySelector('.main-trackList-duration') || row.querySelector('.main-trackList-rowDuration') || row.querySelector('[data-testid="tracklist-duration"]')
    || gridcells[gridcells.length - 1]?.querySelector(':scope > :not(button)') || null;

  for (const a of anchors) {
    if (!a.textContent.trim()) continue;
    // Only claim this anchor for `row` if `row` is its nearest tracklist-row
    // ancestor. If a nested element also carries SEL_TRACKLIST_ROW, that inner
    // element owns the anchor — not the outer one. This prevents the same
    // anchor being processed by multiple levels of a nested row hierarchy,
    // which would produce one badge per nesting level.
    if (a.closest(SEL_TRACKLIST_ROW) !== row) continue;
    const href = a.getAttribute('href') || '';
    const match = href.match(/^\/album\/([A-Za-z0-9]+)/);
    if (!match) continue;
    return { albumId: match[1], albumLink: a, durationCell };
  }
  return null;
}

/**
 * Creates or returns the singleton tooltip element.
 * @returns {HTMLElement}
 */
function getTooltipElement() {
  if (tooltipElement && document.body.contains(tooltipElement)) return tooltipElement;
  tooltipElement = document.createElement('div');
  tooltipElement.id = TOOLTIP_ID;
  tooltipElement.className = 'al-tooltip';
  document.body.appendChild(tooltipElement);
  return tooltipElement;
}

function showTooltip(target, text) {
  const tip = getTooltipElement();
  tip.textContent = text;
  const rect = target.getBoundingClientRect();
  let left = rect.left;
  let top = rect.bottom + 6;
  if (left + 200 > window.innerWidth) left = window.innerWidth - 210;
  if (top + 32 > window.innerHeight) top = rect.top - 32;
  tip.style.left = `${left}px`;
  tip.style.top = `${top}px`;
  tip.classList.add('visible');
}

function hideTooltip() {
  if (tooltipElement) tooltipElement.classList.remove('visible');
}

/** Removes everything we added to a row, and what we remember about it. */
function resetRow(row) {
  row.querySelectorAll(`.${BADGE_CLASS}, .${CELL_CLASS}`).forEach((el) => el.remove());
  row.querySelectorAll('.al-has-badge').forEach((el) => el.classList.remove('al-has-badge'));
  row.querySelectorAll('a, div').forEach((el) => detachTooltipHandlers(el));
  for (const key of ['alAlbum', 'alMode', 'alPlacement', 'alColor', 'alLayout', 'alSkipped', 'alPending']) delete row.dataset[key];
}

function layoutFor(row) {
  return columnGrid && columnGrid.contains(row) ? 'column' : 'subtext';
}

/** False when Spotify re-rendered the row's cells and dropped what we added. */
function isStillRendered(row, layout) {
  if (layout === 'column') return !!row.querySelector(`.${CELL_CLASS}`);
  // alSkipped: a duplicate guard removed or refused this row's badge, so its absence is intended.
  return currentConfig.displayMode === 'tooltip' || !!row.dataset.alSkipped || !!row.querySelector(`.${BADGE_CLASS}`);
}

/**
 * Injects (or refreshes) the length on a row according to the active layout and display mode.
 * @param {HTMLElement} row
 * @param {{cachedOnly?: boolean}} [options] - cachedOnly skips albums that would need a fetch.
 */
async function injectIntoRow(row, { cachedOnly = false } = {}) {
  const info = extractAlbumFromRow(row);
  if (!info) {
    // Recycled for a track without an album link, or the Album column was hidden.
    if (row.dataset.alAlbum || row.dataset.alPending) resetRow(row);
    return;
  }
  const { albumId, albumLink, durationCell } = info;

  // We attach data to the row instead of the link so it persists when switching placement modes
  if (row.dataset.alAlbum === albumId &&
      row.dataset.alMode === currentConfig.displayMode &&
      row.dataset.alPlacement === currentConfig.placement &&
      row.dataset.alColor === String(currentConfig.colorCoding) &&
      row.dataset.alLayout === layoutFor(row) &&
      isStillRendered(row, layoutFor(row))) {
    return;
  }
  if (row.dataset.alPending === albumId) return;

  resetRow(row);
  if (cachedOnly && lengthToShow(albumDurationCache.get(albumId), currentConfig.hideSingles) === undefined) return;

  row.dataset.alPending = albumId;
  const entry = await getAlbumEntry(albumId);

  if (!document.contains(row)) return;
  if (row.dataset.alPending !== albumId) return;
  delete row.dataset.alPending;

  const ms = lengthToShow(entry, currentConfig.hideSingles);
  if (typeof ms !== 'number') return;

  const text = formatDuration(ms, currentConfig.format);
  // Read after the await: the column can come or go while an album is being fetched.
  const layout = layoutFor(row);
  const targetCell = currentConfig.placement === 'duration' && durationCell ? durationCell : albumLink;

  if (layout === 'column') {
    appendColumnCell(row, text, ms);
  } else if (currentConfig.displayMode === 'tooltip') {
    attachTooltipHandlers(targetCell, text);
  } else {
    appendInlineBadge(targetCell, text, ms, currentConfig.placement);
    if (!row.querySelector(`.${BADGE_CLASS}`)) row.dataset.alSkipped = 'true';
  }

  row.dataset.alAlbum = albumId;
  row.dataset.alMode = currentConfig.displayMode;
  row.dataset.alPlacement = currentConfig.placement;
  row.dataset.alColor = String(currentConfig.colorCoding);
  row.dataset.alLayout = layout;
}

function appendInlineBadge(targetCell, text, ms, placement) {
  const cell = targetCell.parentElement;
  if (!cell && targetCell.tagName !== 'DIV') return;
  
  const rowScope = targetCell.closest(SEL_TRACKLIST_ROW) || cell;
  if (rowScope && rowScope.querySelector(`.${BADGE_CLASS}`)) return;
  
  // Visual guard
  const cellRect = (cell || targetCell).getBoundingClientRect();
  const existingBadges = document.querySelectorAll(`.${BADGE_CLASS}`);
  for (const existing of existingBadges) {
    const r = existing.getBoundingClientRect();
    if (Math.abs(r.top - cellRect.top) < 8 && Math.abs(r.left - cellRect.left) < 240) {
      return;
    }
  }
  
  const badge = document.createElement('span');
  badge.className = BADGE_CLASS;
  
  if (placement === 'duration') {
    badge.textContent = text;
    badge.classList.add('al-placement-duration');
  } else {
    badge.textContent = `${text}`;
    badge.classList.add('al-placement-album');
  }

  if (currentConfig.colorCoding) {
    badge.classList.add(colorClassFor(ms, currentConfig.thresholds));
  }

  badge.setAttribute('aria-label', `Album length: ${text}`);

  if (placement === 'duration') {
    // Stack the badge below the song length and right-align both (the duration
    // column is right-aligned in Spotify). al-has-badge turns the time cell into
    // a column flex so the time sits on top and the album length directly below.
    targetCell.classList.add('al-has-badge');
    targetCell.appendChild(badge);
  } else {
    cell.appendChild(badge);
  }
}

/**
 * Picks the palette class for a duration. Boundaries are user-configurable minutes.
 * @param {number} ms
 * @param {AlbumLengthConfig['thresholds']} thresholds
 * @returns {string}
 */
function colorClassFor(ms, thresholds) {
  if (ms < thresholds.short * 60000) return 'color-short';
  if (ms < thresholds.medium * 60000) return 'color-medium';
  if (ms < thresholds.long * 60000) return 'color-long';
  return 'color-xlong';
}

/**
 * Pushes the configured palette onto `:root` as CSS custom properties. The stylesheet
 * injected at startup is never re-run, so this is how color edits take effect live —
 * updating the variables repaints existing badges without re-rendering any rows.
 * @param {AlbumLengthConfig} config
 */
function applyColorVars(config) {
  const root = document.documentElement;
  for (const tier of COLOR_TIERS) {
    root.style.setProperty(`--al-color-${tier}`, config.colors[tier]);
  }
}

function attachTooltipHandlers(albumLink, text) {
  const onEnter = () => showTooltip(albumLink, text);
  const onLeave = () => hideTooltip();
  albumLink.addEventListener('mouseenter', onEnter);
  albumLink.addEventListener('mouseleave', onLeave);
  albumLink._alTooltipHandlers = { onEnter, onLeave };
}

function detachTooltipHandlers(albumLink) {
  const handlers = albumLink._alTooltipHandlers;
  if (!handlers) return;
  albumLink.removeEventListener('mouseenter', handlers.onEnter);
  albumLink.removeEventListener('mouseleave', handlers.onLeave);
  delete albumLink._alTooltipHandlers;
}

/**
 * Removes every badge and our column (used when surface is disabled or after
 * config changes that require a full re-render).
 */
function clearAllBadges() {
  removeColumn();
  document.querySelectorAll(SEL_TRACKLIST_ROW).forEach(resetRow);
  document.querySelectorAll(`.${BADGE_CLASS}`).forEach((el) => el.remove());
}

/**
 * Walks the visible tracklist rows and injects lengths where missing.
 * @param {{cachedOnly?: boolean}} [options]
 */
function injectAll(options) {
  if (!surfaceEnabled()) {
    clearAllBadges();
    return;
  }
  updateColumn();
  // Spotify renders sibling track-row elements per visual
  // track (e.g. a content row plus an interaction-overlay row) at the same —
  // or near-identical, sub-pixel-off — vertical position. Sort by `.top` and
  // skip any row that lands within a small pixel threshold of the previous
  // one, so the overlay copy doesn't also receive a badge. A strict equality
  // check (previous approach) missed pairs that differed by fractions of a
  // pixel from CSS transforms/virtualization.
  const rows = Array.from(document.querySelectorAll(SEL_TRACKLIST_ROW));
  rows.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
  let lastTop = -Infinity;
  for (const row of rows) {
    const top = row.getBoundingClientRect().top;
    if (top - lastTop < 4) continue;
    lastTop = top;
    injectIntoRow(row, options);
  }
}

function scheduleInject() {
  // The debounce below only fires once scrolling stops, which would leave the column blank until
  // then. Fill it from the cache meanwhile; albums that need a fetch still wait, so scrolling past
  // hundreds of rows doesn't request them all.
  if (currentConfig.ownColumn && !columnPassTimer) {
    columnPassTimer = setTimeout(() => {
      columnPassTimer = null;
      injectAll({ cachedOnly: true });
    }, 100);
  }
  clearTimeout(injectDebounceTimer);
  injectDebounceTimer = setTimeout(() => {
    injectAll();
    // After injections settle, sweep for any visually-duplicate badges that
    // slipped past the per-append guards (a final safety net).
    setTimeout(sweepDuplicateBadges, 250);
  }, 120);
}

/**
 * Removes any badge whose visual position overlaps an earlier badge. Belt-and-
 * suspenders for the duplicate-badge bug: even if two injections race past
 * every prior guard, this cleans the result.
 */
function sweepDuplicateBadges() {
  const badges = document.querySelectorAll(`.${BADGE_CLASS}`);
  /** @type {Array<{top: number, left: number}>} */
  const seen = [];
  badges.forEach((badge) => {
    const r = badge.getBoundingClientRect();
    for (const s of seen) {
      if (Math.abs(s.top - r.top) < 8 && Math.abs(s.left - r.left) < 240) {
        const row = badge.closest(SEL_TRACKLIST_ROW);
        if (row) row.dataset.alSkipped = 'true';
        badge.remove();
        return;
      }
    }
    seen.push({ top: r.top, left: r.left });
  });
}

//#endregion

//#region Tracklist Observer

function setupObserver() {
  if (tracklistObserver) tracklistObserver.disconnect();

  // Observe the entire main view container — Spotify swaps this subtree on
  // navigation between playlist/Liked Songs/queue, and rows are added inside.
  const target = document.querySelector('#main-view') || document.querySelector('.Root__main-view') || document.body;

  tracklistObserver = new MutationObserver(() => scheduleInject());
  // aria-colcount changes with Spotify's own column toggles. Never watch other attributes: React rewrites them.
  tracklistObserver.observe(target, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-colcount'] });

  gridStyleObserver = new MutationObserver(() => scheduleInject());
  // Sidebars open and close without a window resize, so watch the view itself.
  new ResizeObserver(() => scheduleInject()).observe(target);
  // Menus are portalled to <body>; only added nodes are inspected.
  new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeType !== 1) continue;
        try {
          augmentColumnsMenu(node);
        } catch (e) {
          console.warn("[Album Length] Couldn't add the column toggle to this menu", e);
        }
      }
    }
  }).observe(document.body, { childList: true, subtree: true });
  // A theme's font can arrive late and change how wide the column must be.
  document.fonts?.ready.then(() => {
    columnWidth = { key: '', px: 0 };
    scheduleInject();
  });

  // Re-run on Spicetify navigation events.
  if (Spicetify?.Platform?.History?.listen) {
    Spicetify.Platform.History.listen(() => scheduleInject());
  }
}

//#endregion

//#region Styles

function injectStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .${BADGE_CLASS} {
      color: var(--spice-subtext, #b3b3b3);
      pointer-events: none;
      white-space: nowrap;
    }
    .${BADGE_CLASS}.al-placement-album {
      display: block;
      font-size: 0.9em;
      margin-top: 2px;
    }
    .${BADGE_CLASS}.al-placement-duration {
      display: block;
      text-align: right;
      font-size: 0.85em;
      opacity: 0.8;
      margin-top: 2px;
    }
    /* Placed by line name, not DOM order: React inserts newly enabled native columns after ours. */
    .${CELL_CLASS}, .${HEADER_CLASS} {
      grid-area: 1 / ${COLUMN_LINE};
      display: flex;
      align-items: center;
      min-width: 0;
      overflow: hidden;
      white-space: nowrap;
      font-size: 0.875rem;
      color: var(--spice-subtext, #b3b3b3);
    }
    /* Make the duration cell stack the song length and album length vertically,
       right-aligned to match Spotify's right-aligned duration column. Scoped by
       our own class only: Spotify renames the cell (.main-trackList-duration →
       .main-trackList-rowDuration) and styles it display:flex row, so a
       Spotify-class-qualified selector silently stops matching. */
    .al-has-badge {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
    }
    /*
     * On hover/focus Spotify reveals the add-to-playlist (check) and more (...)
     * buttons inside the duration column. The add button is pinned to the left
     * of the duration, and the cell is a fixed 5ch wide, so our badge overflows
     * leftward underneath it. Hide the badge while the row is hovered or focused
     * so those buttons reclaim their native space; the album length reappears
     * once the row is no longer interacted with.
     */
    :is(${SEL_TRACKLIST_ROW}):hover .${BADGE_CLASS}.al-placement-duration,
    :is(${SEL_TRACKLIST_ROW}):focus-within .${BADGE_CLASS}.al-placement-duration {
      display: none;
    }
    /* Graduated palette — distinct hues so each tier reads differently and none
       collide with the default subtext gray. The hex values are user-configurable;
       applyColorVars() writes them to :root, and the literals below are the
       fallbacks used before that runs. */
    :is(.${BADGE_CLASS}, .${CELL_CLASS}).color-short {
      color: var(--al-color-short, #1ed760); /* shortest tier — green */
    }
    :is(.${BADGE_CLASS}, .${CELL_CLASS}).color-medium {
      color: var(--al-color-medium, #ffd24c); /* yellow */
    }
    :is(.${BADGE_CLASS}, .${CELL_CLASS}).color-long {
      color: var(--al-color-long, #ff8a3d); /* orange */
    }
    :is(.${BADGE_CLASS}, .${CELL_CLASS}).color-xlong {
      color: var(--al-color-xlong, #ff5c5c); /* longest tier — red */
      font-weight: 600;
    }
    .al-tooltip {
      position: fixed;
      z-index: 99999;
      background: var(--spice-card, #282828);
      color: var(--spice-text, #fff);
      border: 1px solid var(--spice-button-disabled, #555);
      border-radius: 4px;
      padding: 4px 8px;
      font-size: 12px;
      pointer-events: none;
      opacity: 0;
      transition: opacity 120ms ease;
    }
    .al-tooltip.visible { opacity: 1; }

    /* Settings modal */
    .al-settings { display: flex; flex-direction: column; gap: 16px; min-width: 480px; }
    .al-settings h3 { margin: 0 0 6px; font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--spice-subtext, #b3b3b3); }
    .al-settings label { display: flex; align-items: center; gap: 8px; cursor: pointer; padding: 4px 0; }
    .al-settings input[type="radio"], .al-settings input[type="checkbox"] { accent-color: var(--spice-button, #1ed760); }
    .al-settings .al-row { display: flex; flex-direction: column; gap: 4px; }
    .al-settings .al-actions { display: flex; gap: 8px; margin-top: 8px; }
    .al-settings button.al-btn {
      background: var(--spice-button, #1ed760);
      color: var(--spice-button-text, #000);
      border: none; border-radius: 999px;
      padding: 6px 14px; font-weight: 600; cursor: pointer;
    }
    .al-settings button.al-btn.secondary {
      background: transparent;
      color: var(--spice-text, #fff);
      border: 1px solid var(--spice-button-disabled, #555);
    }
    .al-settings .al-disabled { opacity: 0.5; cursor: not-allowed; }

    /* Palette editor: one row per tier — boundary input, swatch, hex field. */
    .al-settings [data-section="colors"][hidden] { display: none; }
    .al-settings .al-color-row { display: flex; align-items: center; gap: 10px; padding: 3px 0; }
    .al-settings .al-color-label { flex: 1; display: flex; align-items: center; gap: 6px; cursor: default; padding: 0; }
    .al-settings .al-color-label input[type="number"] { width: 62px; }
    .al-settings input[type="number"], .al-settings input[type="text"] {
      background: var(--spice-card, #282828);
      color: var(--spice-text, #fff);
      border: 1px solid var(--spice-button-disabled, #555);
      border-radius: 4px;
      padding: 3px 6px;
      font-size: 13px;
    }
    .al-settings input[type="text"] { width: 86px; font-family: monospace; }
    .al-settings input[type="color"] {
      width: 28px; height: 24px; padding: 0; cursor: pointer;
      background: none;
      border: 1px solid var(--spice-button-disabled, #555);
      border-radius: 4px;
    }
    .al-settings input.al-invalid { border-color: #ff5c5c; }

    /* Spicetify's isLarge PopupModal stretches its dialog to fill the whole
       viewport regardless of content length; scope the cap to just our modal
       (:has) so other isLarge modals in Spotify/other extensions are untouched. */
    .main-embedWidgetGenerator-container:has(.al-settings) {
      height: auto !important;
      max-height: min(80vh, 720px) !important;
    }
    .main-trackCreditsModal-mainSection:has(.al-settings) {
      overflow-y: auto !important;
    }

    ${sharedFooterCss(EXT, { sticky: true })}
    .al-settings-footer {
      margin-top: 4px;
    }
  `;
  document.head.appendChild(style);
}

//#endregion

//#region Settings UI

function showSettingsModal() {
  const config = loadConfig();
  const container = document.createElement('div');
  container.className = 'al-settings';

  container.innerHTML = `
    <div class="al-row">
      <h3>Display Mode</h3>
      <label><input type="radio" name="al-mode" value="inline"  ${config.displayMode === 'inline'  ? 'checked' : ''}> Subtext (persistent text)</label>
      <label><input type="radio" name="al-mode" value="tooltip" ${config.displayMode === 'tooltip' ? 'checked' : ''}> Tooltip (on hover)</label>
    </div>

    <div class="al-row">
      <h3>Placement</h3>
      <label><input type="radio" name="al-placement" value="album" ${config.placement === 'album' ? 'checked' : ''}> Album column (below album name)</label>
      <label><input type="radio" name="al-placement" value="duration" ${config.placement === 'duration' ? 'checked' : ''}> Duration column (below song length)</label>
      <label><input type="checkbox" name="al-own-column" ${config.ownColumn ? 'checked' : ''}> Show in its own column (uses the option above when there isn't room)</label>
    </div>

    <div class="al-row">
      <h3>Format</h3>
      <label><input type="radio" name="al-format" value="short" ${config.format === 'short' ? 'checked' : ''}> Short human (42m / 1h 23m)</label>
      <label><input type="radio" name="al-format" value="colon" ${config.format === 'colon' ? 'checked' : ''}> Colon (42:13 / 1:23:00)</label>
      <label><input type="radio" name="al-format" value="long"  ${config.format === 'long'  ? 'checked' : ''}> Long human (1 hour 23 minutes)</label>
      <label><input type="radio" name="al-format" value="auto"  ${config.format === 'auto'  ? 'checked' : ''}> Auto (m:ss under 10 min, otherwise short)</label>
    </div>

    <div class="al-row">
      <h3>Show On</h3>
      <label><input type="checkbox" name="al-surface-playlist"   ${config.surfaces.playlist   ? 'checked' : ''}> Playlists</label>
      <label><input type="checkbox" name="al-surface-likedSongs" ${config.surfaces.likedSongs ? 'checked' : ''}> Liked Songs</label>
      <label><input type="checkbox" name="al-surface-queue"      ${config.surfaces.queue      ? 'checked' : ''}> Queue</label>
    </div>

    <div class="al-row">
      <h3>Behavior</h3>
      <label><input type="checkbox" name="al-hide-singles" ${config.hideSingles ? 'checked' : ''}> Hide for singles (1-track albums)</label>
      <label><input type="checkbox" name="al-color-coding" ${config.colorCoding ? 'checked' : ''}> Color-code badges by length</label>
    </div>

    <div class="al-row" data-section="colors">
      <h3>Badge Colors</h3>
      <div class="al-color-row">
        <span class="al-color-label">Under <input type="number" name="al-threshold-short" min="1" max="100000" value="${config.thresholds.short}"> min</span>
        <input type="color" name="al-color-short" value="${config.colors.short}">
        <input type="text" name="al-hex-short" value="${config.colors.short}" maxlength="7" spellcheck="false" aria-label="Short tier hex color">
      </div>
      <div class="al-color-row">
        <span class="al-color-label"><span data-bound="short">${config.thresholds.short}</span> &ndash; <input type="number" name="al-threshold-medium" min="1" max="100000" value="${config.thresholds.medium}"> min</span>
        <input type="color" name="al-color-medium" value="${config.colors.medium}">
        <input type="text" name="al-hex-medium" value="${config.colors.medium}" maxlength="7" spellcheck="false" aria-label="Medium tier hex color">
      </div>
      <div class="al-color-row">
        <span class="al-color-label"><span data-bound="medium">${config.thresholds.medium}</span> &ndash; <input type="number" name="al-threshold-long" min="1" max="100000" value="${config.thresholds.long}"> min</span>
        <input type="color" name="al-color-long" value="${config.colors.long}">
        <input type="text" name="al-hex-long" value="${config.colors.long}" maxlength="7" spellcheck="false" aria-label="Long tier hex color">
      </div>
      <div class="al-color-row">
        <span class="al-color-label">Over <span data-bound="long">${config.thresholds.long}</span> min</span>
        <input type="color" name="al-color-xlong" value="${config.colors.xlong}">
        <input type="text" name="al-hex-xlong" value="${config.colors.xlong}" maxlength="7" spellcheck="false" aria-label="Extra long tier hex color">
      </div>
      <div class="al-actions">
        <button type="button" class="al-btn secondary" data-action="reset-colors">Reset colors &amp; thresholds</button>
      </div>
    </div>

    <div class="al-actions">
      <button type="button" class="al-btn secondary" data-action="clear-cache">Clear cached album lengths</button>
    </div>

    ${sharedFooterHtml(EXT)}
  `;

  const colorSection = container.querySelector('[data-section="colors"]');
  const swatchFor = (tier) => container.querySelector(`input[name="al-color-${tier}"]`);
  const hexFieldFor = (tier) => container.querySelector(`input[name="al-hex-${tier}"]`);
  const thresholdFieldFor = (tier) => container.querySelector(`input[name="al-threshold-${tier}"]`);

  /** Everything except `colors` — a change here means badges must be re-rendered. */
  const structuralKey = (cfg) => JSON.stringify({ ...cfg, colors: undefined });

  /** Reflects normalized values back into the controls and shows/hides the section. */
  const syncColorSection = (cfg) => {
    for (const tier of THRESHOLD_TIERS) {
      thresholdFieldFor(tier).value = String(cfg.thresholds[tier]);
      const bound = colorSection.querySelector(`[data-bound="${tier}"]`);
      if (bound) bound.textContent = String(cfg.thresholds[tier]);
    }
    // Color coding never applies to tooltips (they don't receive a duration), so hide the
    // palette rather than offer settings that do nothing.
    colorSection.hidden = !cfg.colorCoding || (cfg.displayMode === 'tooltip' && !cfg.ownColumn);
  };

  const applyChange = () => {
    const previous = currentConfig;
    const thresholds = normalizeThresholds({
      short: thresholdFieldFor('short').value,
      medium: thresholdFieldFor('medium').value,
      long: thresholdFieldFor('long').value
    });
    const colors = {};
    for (const tier of COLOR_TIERS) {
      // The swatch is always a valid color; the hex field is only mirrored into it
      // once it parses, so reading the swatch keeps half-typed input from applying.
      colors[tier] = normalizeHex(swatchFor(tier).value, previous.colors[tier]);
    }

    const updated = {
      displayMode: container.querySelector('input[name="al-mode"]:checked')?.value || 'inline',
      placement: container.querySelector('input[name="al-placement"]:checked')?.value || 'album',
      ownColumn: container.querySelector('input[name="al-own-column"]').checked,
      format: container.querySelector('input[name="al-format"]:checked')?.value || 'short',
      surfaces: {
        playlist: container.querySelector('input[name="al-surface-playlist"]').checked,
        likedSongs: container.querySelector('input[name="al-surface-likedSongs"]').checked,
        queue: container.querySelector('input[name="al-surface-queue"]').checked
      },
      hideSingles: container.querySelector('input[name="al-hide-singles"]').checked,
      colorCoding: container.querySelector('input[name="al-color-coding"]').checked,
      colors,
      thresholds
    };

    const needsRerender = structuralKey(updated) !== structuralKey(previous);
    currentConfig = updated;
    saveConfig(updated);
    applyColorVars(updated);
    syncColorSection(updated);

    // Dragging the OS color picker fires `input` continuously; re-injecting every
    // frame would thrash the track list, and the CSS variables already repainted
    // the existing badges. Only rebuild when something else actually changed.
    if (needsRerender) {
      clearAllBadges();
      scheduleInject();
    }
  };

  for (const tier of COLOR_TIERS) {
    const swatch = swatchFor(tier);
    const hexField = hexFieldFor(tier);

    swatch.addEventListener('input', () => {
      hexField.value = swatch.value;
      hexField.classList.remove('al-invalid');
      applyChange();
    });

    hexField.addEventListener('input', () => {
      const parsed = normalizeHex(hexField.value, null);
      // Don't rewrite the field while it's being typed into — only flag it.
      hexField.classList.toggle('al-invalid', parsed === null);
      if (parsed === null) return;
      swatch.value = parsed;
      applyChange();
    });

    hexField.addEventListener('blur', () => {
      hexField.value = swatch.value;
      hexField.classList.remove('al-invalid');
    });
  }

  container.querySelectorAll('input[type="radio"], input[type="checkbox"], input[type="number"]').forEach((input) => {
    input.addEventListener('change', applyChange);
  });

  container.querySelector('[data-action="reset-colors"]').addEventListener('click', () => {
    for (const tier of COLOR_TIERS) {
      swatchFor(tier).value = DEFAULT_CONFIG.colors[tier];
      hexFieldFor(tier).value = DEFAULT_CONFIG.colors[tier];
      hexFieldFor(tier).classList.remove('al-invalid');
    }
    for (const tier of THRESHOLD_TIERS) {
      thresholdFieldFor(tier).value = String(DEFAULT_CONFIG.thresholds[tier]);
    }
    applyChange();
  });

  syncColorSection(config);

  container.querySelector('[data-action="clear-cache"]').addEventListener('click', () => {
    clearCache();
    Spicetify.showNotification?.('[Album Length] Cache cleared');
  });

  Spicetify.PopupModal.display({
    title: 'Album Length',
    content: container,
    isLarge: true
  });
}

function registerMenuItem() {
  if (!Spicetify?.Menu?.Item) return;
  const item = new Spicetify.Menu.Item('Album Length', false, showSettingsModal);
  item.register();
}

//#endregion

//#region Node/browser dual-environment export

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { lengthToShow, minGridWidth, resolveLayout, withoutOwnColumn };
}
if (typeof document === 'undefined') return;

//#endregion

//#region Bootstrap

(async function main() {
  // The main view is waited for only briefly; setupObserver falls back to document.body without it.
  const mainViewDeadline = Date.now() + 5000;
  while (
    !Spicetify?.Platform?.History ||
    !Spicetify?.CosmosAsync ||
    !Spicetify?.LocalStorage ||
    !Spicetify?.Menu?.Item ||
    !Spicetify?.PopupModal ||
    (!document.querySelector('#main-view, .Root__main-view') && Date.now() < mainViewDeadline)
  ) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  console.log('[Album Length] Starting...');

  currentConfig = loadConfig();
  loadCache();
  injectStyles();
  applyColorVars(currentConfig);
  registerMenuItem();
  setupObserver();
  scheduleInject();

  // Read by spicetify-compat's `check`. Tooltip mode adds no badge, so it counts annotated rows instead.
  (window.__spicetifyHealth ??= {})['album-length'] = () => ({
    ready: true,
    anchors: columnGrid
      ? { cells: document.querySelectorAll(`.${CELL_CLASS}`).length }
      : currentConfig.displayMode === 'tooltip'
      ? { rows: document.querySelectorAll(`[${BADGE_DATA_ATTR}]`).length }
      : { badges: document.querySelectorAll(`.${BADGE_CLASS}`).length },
    errors: []
  });

  console.log('[Album Length] Initialized');
})();

//#endregion

})();
