// NAME: Producers
// AUTHOR: yusufaf
// x-release-please-start-version
// VERSION: 0.3.0
// x-release-please-end-version
// DESCRIPTION: Show each track's producers, from Spotify's own credits, as a column on album and playlist pages.
//
// No build step. Single IIFE. The pure helpers (credits parsing, row matching,
// cache) run under `node` for testing — see the `module.exports`
// guard in the middle of the file. Everything after that guard touches the DOM.

(function Producers() {
  "use strict";

  // Claimed synchronously at evaluation, so if two copies are both still waiting to start
  // (installed file + a re-injected one), the newest evaluated one wins rather than the slowest.
  const instanceToken = {};
  if (typeof window !== "undefined") window.__producersLatest = instanceToken;

  //#region Constants

  /** Read by the shared footer. release-please keeps `version` in sync with the VERSION banner. */
  const EXT = {
    name: "Producers",
    slug: "producers",
    // x-release-please-start-version
    version: "0.3.0",
    // x-release-please-end-version
    footerPrefix: "pr-settings",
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

  const LOG_PREFIX = "[Producers]";

  const CONFIG_KEY = "producers-config";
  const CACHE_KEY = "producers-cache";
  const STYLE_ID = "pr-styles";

  /** Roles that count as "producer", compared lowercased. Spotify sends English display strings. */
  const PRODUCER_ROLES = ["producer", "co-producer", "studio producer"];

  const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
  const CACHE_MAX_ENTRIES = 5000;
  const CACHE_SAVE_DELAY_MS = 2000;

  const MAX_CONCURRENT = 4;
  const MAX_PER_MINUTE = 120;
  const BACKOFF_BASE_MS = 2000;
  const BACKOFF_MAX_MS = 60000;

  /** Names shown before the "+N" chip. */
  const MAX_VISIBLE_NAMES = 2;

  /** Below this tracklist width there's no room for another column, so producers go inline under the title. */
  const COLUMN_MIN_GRID_WIDTH = 900;

  // A percentage, not fr: Spotify rescales its own fr tracks (e.g. 57fr/14fr) as columns are resized.
  const PRODUCERS_COLUMN = { line: "producers", width: "minmax(160px, 22%)", order: 10 };

  const DEFAULT_CONFIG = { albums: true, playlists: true };

  //#endregion

  //#region Pure: credits parsing

  /**
   * @typedef {Object} Producer
   * @property {string} name
   * @property {string} role       Spotify's role string as sent, e.g. "Producer", "Studio Producer"
   * @property {string|null} uri   spotify:artist:… when the person has an artist page
   */

  /**
   * Picks the producers out of a raw `queryTrackCreditsGroupedModal` response.
   *
   * Contributors live at `data.trackUnion.creditsTrait.contributors.items`, each
   * `{ name, role, roleGroup: { name }, uri, url }`. Keep only roles in
   * PRODUCER_ROLES (case-insensitive), in the order Spotify lists them, and list
   * each person once even if they hold two producer roles. Return [] for any
   * response that doesn't have that shape.
   *
   * @param {any} response
   * @returns {Producer[]}
   */
  function extractProducers(response) {
    const items = response?.data?.trackUnion?.creditsTrait?.contributors?.items;
    if (!Array.isArray(items)) return [];
    const seen = new Set();
    const producers = [];
    for (const item of items) {
      if (!item || typeof item.name !== "string" || typeof item.role !== "string") continue;
      if (!PRODUCER_ROLES.includes(item.role.toLowerCase())) continue;
      // An artist uri identifies a person even if their name is spelled two ways; without one, the name is all we have.
      const id = item.uri || `name:${item.name.toLowerCase()}`;
      if (seen.has(id)) continue;
      seen.add(id);
      producers.push({ name: item.name, role: item.role, uri: item.uri || null });
    }
    return producers;
  }

  /**
   * Groups producers by role for the popover, in PRODUCER_ROLES order, skipping
   * empty groups.
   * @param {Producer[]} producers
   * @returns {{ role: string, people: Producer[] }[]}
   */
  function groupByRole(producers) {
    const groups = [];
    for (const wanted of PRODUCER_ROLES) {
      const people = producers.filter((p) => p.role.toLowerCase() === wanted);
      if (people.length) groups.push({ role: people[0].role, people });
    }
    return groups;
  }

  /**
   * @param {Producer[]} producers
   * @param {number} max
   * @returns {{ shown: Producer[], hiddenCount: number }}
   */
  function splitForDisplay(producers, max = MAX_VISIBLE_NAMES) {
    return { shown: producers.slice(0, max), hiddenCount: Math.max(0, producers.length - max) };
  }

  //#endregion

  //#region Pure: row matching

  /** Formats a duration the way Spotify's tracklist does: seconds floored, "m:ss" or "h:mm:ss". */
  function formatDuration(ms) {
    const total = Math.floor(ms / 1000);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = String(total % 60).padStart(2, "0");
    return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
  }

  function rowKey(title, durationText) {
    return title.trim().toLowerCase() + "|" + durationText.trim();
  }

  /**
   * @param {{ name: string, durationMs: number, uri: string }[]} tracks
   * @returns {Map<string, string>} rowKey -> track uri. Identical title+duration pairs
   *   are indistinguishable from the row, so the first one wins.
   */
  function buildTrackIndex(tracks) {
    const index = new Map();
    for (const t of tracks) {
      if (!t || !t.name || !t.uri || typeof t.durationMs !== "number") continue;
      const key = rowKey(t.name, formatDuration(t.durationMs));
      if (!index.has(key)) index.set(key, t.uri);
    }
    return index;
  }

  //#endregion

  //#region Pure: cache

  /**
   * LRU cache of track uri -> producers, with a TTL. Map insertion order is the
   * recency order: a hit re-inserts the entry at the end, eviction drops the front.
   */
  function createCache({ ttlMs = CACHE_TTL_MS, maxEntries = CACHE_MAX_ENTRIES, now = () => Date.now() } = {}) {
    /** @type {Map<string, { t: number, p: Producer[] }>} */
    const entries = new Map();

    function get(uri) {
      const e = entries.get(uri);
      if (!e) return undefined;
      if (now() - e.t > ttlMs) {
        entries.delete(uri);
        return undefined;
      }
      entries.delete(uri);
      entries.set(uri, e);
      return e.p;
    }

    function set(uri, producers, t = now()) {
      entries.delete(uri);
      entries.set(uri, { t, p: producers });
      while (entries.size > maxEntries) entries.delete(entries.keys().next().value);
    }

    function evictOldest(count) {
      for (let i = 0; i < count && entries.size; i++) entries.delete(entries.keys().next().value);
    }

    /** Compact form for localStorage: [uri, timestamp, [[name, role, artistId|null], …]]. */
    function serialize() {
      const out = [];
      for (const [uri, e] of entries) {
        out.push([uri, e.t, e.p.map((p) => [p.name, p.role, p.uri ? p.uri.split(":")[2] : null])]);
      }
      return JSON.stringify(out);
    }

    function load(json) {
      let rows;
      try {
        rows = JSON.parse(json);
      } catch {
        return;
      }
      if (!Array.isArray(rows)) return;
      for (const row of rows) {
        if (!Array.isArray(row) || row.length !== 3 || !Array.isArray(row[2])) continue;
        const [uri, t, people] = row;
        if (typeof uri !== "string" || typeof t !== "number" || now() - t > ttlMs) continue;
        if (!people.every((p) => Array.isArray(p) && typeof p[0] === "string" && typeof p[1] === "string")) continue;
        set(uri, people.map(([name, role, id]) => ({ name, role, uri: id ? `spotify:artist:${id}` : null })), t);
      }
    }

    return { get, set, evictOldest, serialize, load, get size() { return entries.size; } };
  }

  //#endregion

  //#region Node/browser dual-environment export

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      PRODUCER_ROLES,
      extractProducers,
      groupByRole,
      splitForDisplay,
      formatDuration,
      rowKey,
      buildTrackIndex,
      createCache,
    };
  }

  //#endregion

  // Everything below this line touches the DOM / Spicetify APIs and is skipped
  // entirely when this file is `require()`d under Node for testing.
  if (typeof document === "undefined" || typeof window === "undefined") return;

  //#region Selectors
  // Spotify 1.3.x hashes tracklist class names, so only ARIA roles are stable.

  // #main-view on 1.3.x; .Root__main-view on older builds.
  const SEL_MAIN_VIEW = "#main-view, .Root__main-view";
  const SEL_GRID = '[role="grid"][aria-rowcount]:not([aria-label="Your Library"])';
  const SEL_ROW = '[role="row"][aria-rowindex]';
  const SEL_HEADER_CELL = '[role="columnheader"]';
  const SEL_CELL = '[role="gridcell"]';
  const DURATION_RE = /^\d+:\d{2}(:\d{2})?$/;

  //#endregion

  //#region Config

  let config = { ...DEFAULT_CONFIG };

  function loadConfig() {
    try {
      const raw = Spicetify.LocalStorage.get(CONFIG_KEY);
      if (raw) config = { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
    } catch (e) {
      console.warn(LOG_PREFIX, "Couldn't read settings, using defaults.", e);
    }
  }

  function saveConfig() {
    Spicetify.LocalStorage.set(CONFIG_KEY, JSON.stringify(config));
  }

  //#endregion

  //#region Cache persistence

  const cache = createCache();
  let saveTimer = null;

  function loadCache() {
    const raw = Spicetify.LocalStorage.get(CACHE_KEY);
    if (raw) cache.load(raw);
  }

  function saveCache() {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        Spicetify.LocalStorage.set(CACHE_KEY, cache.serialize());
        return;
      } catch (e) {
        // localStorage is shared with Spotify; on quota errors give back half and retry.
        cache.evictOldest(Math.ceil(cache.size / 2));
      }
    }
    console.warn(LOG_PREFIX, "Couldn't save the credits cache.");
  }

  // Debounced: one write per burst of fetches, not one per track.
  function scheduleCacheSave() {
    if (saveTimer || destroyed) return;
    saveTimer = setTimeout(() => {
      saveTimer = null;
      saveCache();
    }, CACHE_SAVE_DELAY_MS);
  }

  function flushCacheSave() {
    if (!saveTimer) return;
    clearTimeout(saveTimer);
    saveTimer = null;
    saveCache();
  }

  //#endregion

  //#region Credits fetching (rate-limited queue)

  /** @type {string[]} */
  let queue = [];
  /** URIs on rendered rows right now; queued work for anything else is dropped. */
  let wanted = new Set();
  const inFlight = new Set();
  /** Per-track failure counts; after MAX_ATTEMPTS a track shows "—" for the rest of the session (not cached). */
  const attempts = new Map();
  const givenUp = new Set();
  const MAX_ATTEMPTS = 3;
  const startedAt = [];
  let failures = 0;
  let pausedUntil = 0;
  let pumpTimer = null;
  /** Read from the console via window.__producersExtension.stats when checking rate limiting. */
  const stats = { fetched: 0, failed: 0, maxInFlight: 0 };

  async function fetchCredits(uri) {
    const def = Spicetify.GraphQL.Definitions.queryTrackCreditsGroupedModal;
    if (!def) throw new Error("queryTrackCreditsGroupedModal is missing from this Spotify version");
    const res = await Spicetify.GraphQL.Request(def, { trackUri: uri });
    if (res && res.errors && res.errors.length && !(res.data && res.data.trackUnion)) {
      throw new Error(res.errors[0].message || "GraphQL error");
    }
    return extractProducers(res);
  }

  function enqueue(uri) {
    if (!givenUp.has(uri) && cache.get(uri) === undefined && !inFlight.has(uri) && !queue.includes(uri)) queue.push(uri);
    pump();
  }

  function pump() {
    if (pumpTimer || destroyed) return;
    const now = Date.now();
    while (startedAt.length && now - startedAt[0] >= 60000) startedAt.shift();

    let waitMs = 0;
    if (now < pausedUntil) waitMs = pausedUntil - now;
    else if (startedAt.length >= MAX_PER_MINUTE) waitMs = Math.max(1, 60000 - (now - startedAt[0]));
    if (waitMs > 0) {
      pumpTimer = setTimeout(() => {
        pumpTimer = null;
        pump();
      }, waitMs);
      return;
    }

    while (inFlight.size < MAX_CONCURRENT && queue.length && startedAt.length < MAX_PER_MINUTE) {
      const uri = queue.shift();
      if (!wanted.has(uri) || cache.get(uri) !== undefined) continue;
      inFlight.add(uri);
      stats.fetched++;
      stats.maxInFlight = Math.max(stats.maxInFlight, inFlight.size);
      startedAt.push(Date.now());
      fetchCredits(uri)
        .then((producers) => {
          if (failures) {
            // A success after failures means the network is back: retry tracks that ran out of attempts.
            givenUp.clear();
            attempts.clear();
          }
          failures = 0;
          cache.set(uri, producers);
          scheduleCacheSave();
        })
        .catch((e) => {
          // Back off the whole queue, not just this track, and don't cache the failure.
          failures++;
          stats.failed++;
          pausedUntil = Date.now() + Math.min(BACKOFF_MAX_MS, BACKOFF_BASE_MS * 2 ** (failures - 1));
          const n = (attempts.get(uri) || 0) + 1;
          attempts.set(uri, n);
          if (n >= MAX_ATTEMPTS) givenUp.add(uri);
          else if (wanted.has(uri)) queue.push(uri);
          console.warn(LOG_PREFIX, `Credits fetch failed (${failures} in a row), pausing.`, e);
        })
        .finally(() => {
          inFlight.delete(uri);
          scheduleInject();
          pump();
        });
    }
  }

  //#endregion

  //#region Page track index

  let currentSurface = null;
  /** @type {Map<string, string>} */
  let trackIndex = new Map();
  let indexLoadToken = 0;

  function detectSurface() {
    const path = Spicetify.Platform.History.location.pathname || "";
    const m = path.match(/^\/(album|playlist)\/([A-Za-z0-9]+)/);
    if (!m) return null;
    const kind = m[1];
    if ((kind === "album" && !config.albums) || (kind === "playlist" && !config.playlists)) return null;
    return { kind, uri: `spotify:${kind}:${m[2]}` };
  }

  /**
   * Spicetify.Locale loads late on a cold start (and some builds lack it), so wait briefly. The
   * fallback is the primary subtag: navigator.language can be "en-Latn-US", not Spotify's "en".
   */
  let localeWaited = false;
  async function spotifyLocale() {
    if (!localeWaited) {
      const deadline = Date.now() + 5000;
      await waitFor(() => (Spicetify.Locale && Spicetify.Locale.getLocale) || Date.now() > deadline);
      localeWaited = true;
    }
    const locale = Spicetify.Locale && Spicetify.Locale.getLocale && Spicetify.Locale.getLocale();
    return locale || (navigator.language || "en").split("-")[0];
  }

  async function loadAlbumTracks(uri) {
    const tracks = [];
    const locale = await spotifyLocale();
    for (let offset = 0; ; offset += 300) {
      const res = await Spicetify.GraphQL.Request(Spicetify.GraphQL.Definitions.getAlbum, {
        uri,
        locale,
        limit: 300,
        offset,
      });
      const page = res && res.data && res.data.albumUnion && res.data.albumUnion.tracksV2;
      const items = (page && page.items) || [];
      for (const { track } of items) {
        if (track) tracks.push({ name: track.name, durationMs: track.duration && track.duration.totalMilliseconds, uri: track.uri });
      }
      if (!items.length || offset + items.length >= ((page && page.totalCount) || 0)) break;
    }
    return tracks;
  }

  async function loadPlaylistTracks(uri) {
    const res = await Spicetify.Platform.PlaylistAPI.getContents(uri);
    return ((res && res.items) || []).map((it) => ({
      name: it.name,
      durationMs: it.duration && it.duration.milliseconds,
      uri: it.uri,
    }));
  }

  const INDEX_REFRESH_MS = 15000;
  const INDEX_RETRY_MS = [2000, 10000, 30000];
  let lastIndexRefresh = 0;
  let indexRetryTimer = null;
  let indexFailed = false;
  /** Row keys seen without a match. A key still missing after a reload is "unmatched" for this page. */
  let missingKeys = new Set();
  let unmatchedKeys = new Set();

  /**
   * A row with no match usually means tracks were added to the playlist after it loaded.
   * Each new missing key earns at most one reload; it is never retried on this page after that.
   */
  function noteMissingKey(key) {
    if (unmatchedKeys.has(key) || missingKeys.has(key)) return;
    missingKeys.add(key);
    if (!currentSurface || Date.now() - lastIndexRefresh < INDEX_REFRESH_MS) return;
    lastIndexRefresh = Date.now();
    loadIndex(currentSurface);
  }

  async function loadIndex(surface, attempt = 0) {
    const token = ++indexLoadToken;
    const asked = new Set(missingKeys);
    try {
      const tracks = surface.kind === "album" ? await loadAlbumTracks(surface.uri) : await loadPlaylistTracks(surface.uri);
      if (token !== indexLoadToken || destroyed) return;
      trackIndex = buildTrackIndex(tracks);
      for (const key of asked) if (!trackIndex.has(key)) unmatchedKeys.add(key);
      missingKeys = new Set([...missingKeys].filter((k) => !asked.has(k)));
      scheduleInject();
    } catch (e) {
      if (token !== indexLoadToken || destroyed) return;
      console.warn(LOG_PREFIX, "Couldn't load this page's tracks.", e);
      if (attempt < INDEX_RETRY_MS.length) {
        indexRetryTimer = setTimeout(() => {
          if (currentSurface && currentSurface.uri === surface.uri) loadIndex(surface, attempt + 1);
        }, INDEX_RETRY_MS[attempt]);
      } else {
        indexFailed = true;
        scheduleInject();
      }
    }
  }

  async function onNavigate() {
    const surface = detectSurface();
    const same = surface && currentSurface && surface.uri === currentSurface.uri;
    currentSurface = surface;
    if (same) return scheduleInject();

    trackIndex = new Map();
    missingKeys = new Set();
    unmatchedKeys = new Set();
    indexFailed = false;
    clearTimeout(indexRetryTimer);
    queue = [];
    closePopover();
    scheduleInject();
    if (!surface) return;
    lastIndexRefresh = Date.now();
    await loadIndex(surface);
  }

  //#endregion

  //#region Row reading

  function rowCells(row) {
    return [...row.querySelectorAll(SEL_CELL)].filter((c) => !c.classList.contains("pr-cell"));
  }

  function readRow(row) {
    const cells = rowCells(row);
    const titleCell = cells.find((c) => c.getAttribute("aria-colindex") === "2");
    const lastCell = cells[cells.length - 1];
    if (!titleCell || !lastCell) return null;

    const titleEl = [...titleCell.querySelectorAll("div")].find((d) => sharedDirectText(d).trim());
    const durationEl = [...lastCell.querySelectorAll("div, span")].find((d) => DURATION_RE.test(sharedDirectText(d).trim()));
    if (!titleEl || !durationEl) return null;

    const artistLinks = [...titleCell.querySelectorAll('a[href^="/artist/"]')];
    return {
      key: rowKey(sharedDirectText(titleEl), sharedDirectText(durationEl)),
      titleCell,
      subtitleEl: artistLinks.length ? artistLinks[0].parentElement : null,
      artistNames: new Set(artistLinks.map((a) => a.textContent.trim().toLowerCase())),
      lastCell,
    };
  }

  //#endregion

  //#region Rendering

  function stopRowHandlers(el) {
    for (const type of ["click", "dblclick", "mousedown", "pointerdown"]) {
      el.addEventListener(type, (e) => e.stopPropagation());
    }
    // Enter/Space would otherwise reach the row's key handler (play/select); the element's own
    // default action (click) still runs.
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") e.stopPropagation();
    });
    el.setAttribute("draggable", "false");
    el.addEventListener("dragstart", (e) => {
      e.preventDefault();
      e.stopPropagation();
    });
  }

  function nameNode(p) {
    if (!p.uri) {
      const span = document.createElement("span");
      span.className = "pr-name";
      span.textContent = p.name;
      return span;
    }
    const a = document.createElement("a");
    a.className = "pr-name pr-link";
    a.textContent = p.name;
    a.href = `/artist/${p.uri.split(":")[2]}`;
    stopRowHandlers(a);
    a.addEventListener("click", (e) => {
      e.preventDefault();
      closePopover();
      Spicetify.Platform.History.push(`/artist/${p.uri.split(":")[2]}`);
    });
    return a;
  }

  const STATE_TEXT = { loading: "…", none: "—", error: "?" };
  const STATE_TITLE = {
    loading: "Loading credits…",
    none: "Spotify lists no producer for this track",
    error: "Couldn't load credits for this track",
  };

  /**
   * Fills a cell (column or inline span) for one track.
   * @param {HTMLElement} el
   * @param {"loading"|"none"|"error"|"done"} state
   * @param {Producer[]} producers
   */
  function fillProducers(el, state, producers) {
    el.textContent = "";
    el.removeAttribute("title");
    if (state !== "done") {
      el.classList.add("pr-muted");
      el.textContent = STATE_TEXT[state];
      el.title = STATE_TITLE[state];
      return;
    }
    el.classList.remove("pr-muted");
    const { shown, hiddenCount } = splitForDisplay(producers);
    const names = document.createElement("span");
    names.className = "pr-names";
    names.title = producers.map((p) => p.name).join(", ");
    shown.forEach((p, i) => {
      if (i) names.appendChild(document.createTextNode(", "));
      names.appendChild(nameNode(p));
    });
    el.appendChild(names);
    if (hiddenCount) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "pr-more";
      chip.textContent = `+${hiddenCount}`;
      chip.setAttribute("aria-label", `Show all ${producers.length} producers`);
      chip.setAttribute("aria-haspopup", "dialog");
      stopRowHandlers(chip);
      bindPopover(chip, producers);
      el.appendChild(chip);
    }
  }

  /** @returns {{ state: "loading"|"none"|"error"|"done", producers: Producer[] }} */
  function rowState(key, uri) {
    if (!trackIndex.size) return { state: indexFailed ? "error" : "loading", producers: [] };
    if (!uri) return { state: unmatchedKeys.has(key) ? "error" : "loading", producers: [] };
    return stateFor(uri);
  }

  function stateFor(uri) {
    if (!uri.startsWith("spotify:track:")) return { state: "none", producers: [] };
    if (givenUp.has(uri)) return { state: "error", producers: [] };
    const cached = cache.get(uri);
    if (cached === undefined) return { state: "loading", producers: [] };
    return cached.length ? { state: "done", producers: cached } : { state: "none", producers: [] };
  }

  function renderRow(row, mode) {
    const info = readRow(row);
    if (!info) return;
    const uri = trackIndex.get(info.key) || null;
    if (!uri && trackIndex.size) noteMissingKey(info.key);
    if (uri && uri.startsWith("spotify:track:")) {
      wanted.add(uri);
      enqueue(uri);
    }
    const { state, producers } = rowState(info.key, uri);
    const stamp = `${mode}|${uri}|${state}|${producers.length}`;

    const existingCell = row.querySelector(":scope .pr-cell");
    const existingInline = info.titleCell.querySelector(".pr-inline");
    const target = mode === "column" ? existingCell : existingInline;
    if (target && target.dataset.prStamp === stamp) return;

    if (mode === "column") {
      if (existingInline) existingInline.remove();
      let cell = existingCell;
      if (!cell) {
        cell = document.createElement("div");
        cell.className = "pr-cell";
        cell.setAttribute("role", "gridcell");
        info.lastCell.parentElement.insertBefore(cell, info.lastCell);
      }
      cell.dataset.prStamp = stamp;
      fillProducers(cell, state, producers);
    } else {
      if (existingCell) existingCell.remove();
      if (!info.subtitleEl) return;
      let span = existingInline;
      if (!span) {
        span = document.createElement("span");
        span.className = "pr-inline";
      }
      // Re-append every time: a recycled row can gain artist links that React appends after our span.
      info.subtitleEl.appendChild(span);
      span.dataset.prStamp = stamp;
      span.textContent = "";
      // Space under the title is scarce: skip producers already named as the track's artists.
      const others = producers.filter((p) => !info.artistNames.has(p.name.toLowerCase()));
      if (state === "done" && others.length) {
        const sep = document.createElement("span");
        sep.className = "pr-inline-sep";
        sep.textContent = " · Prod. ";
        const body = document.createElement("span");
        body.className = "pr-inline-body";
        fillProducers(body, state, others);
        span.append(sep, body);
      }
    }
  }

  function renderHeader(grid, mode) {
    const header = grid.querySelector('[role="row"][aria-rowindex="1"]');
    if (!header) return;
    const existing = header.querySelector(".pr-header");
    if (mode !== "column") {
      if (existing) existing.remove();
      return;
    }
    if (existing) return;
    const cells = [...header.querySelectorAll(SEL_HEADER_CELL)];
    const last = cells[cells.length - 1];
    if (!last) return;
    const cell = document.createElement("div");
    cell.className = "pr-header";
    cell.setAttribute("role", "columnheader");
    cell.textContent = "Producers";
    last.parentElement.insertBefore(cell, last);
  }

  function clearAll() {
    document.querySelectorAll(".pr-cell, .pr-header, .pr-inline").forEach((el) => el.remove());
    sharedSetColumn(EXT.slug, null, null, Spicetify.Platform.History.location.pathname);
  }

  let observedGrid = null;
  // Resizing a column rewrites only the grid's inline --grid-template-columns, which the subtree
  // observer doesn't watch, so our !important copy would go stale. We never write grid.style.
  const gridStyleObserver = new MutationObserver(scheduleInject);

  function watchGridStyle(grid) {
    if (grid === observedGrid) return;
    gridStyleObserver.disconnect();
    observedGrid = grid;
    if (grid) gridStyleObserver.observe(grid, { attributes: true, attributeFilter: ["style"] });
  }

  function injectAll() {
    const mainView = document.querySelector(SEL_MAIN_VIEW);
    const grid = currentSurface && mainView && mainView.querySelector(SEL_GRID);
    watchGridStyle(grid || null);
    if (!grid) {
      wanted = new Set();
      clearAll();
      return;
    }
    // Width, not aria-colcount: colcount also drops when the user hides Spotify's own columns.
    const mode = grid.clientWidth >= COLUMN_MIN_GRID_WIDTH ? "column" : "inline";
    sharedSetColumn(EXT.slug, mode === "column" ? PRODUCERS_COLUMN : null, grid, Spicetify.Platform.History.location.pathname);
    renderHeader(grid, mode);

    wanted = new Set();
    for (const row of grid.querySelectorAll(SEL_ROW)) {
      if (row.getAttribute("aria-rowindex") === "1") continue;
      renderRow(row, mode);
    }
  }

  let injectTimer = null;
  function scheduleInject() {
    if (injectTimer || destroyed) return;
    injectTimer = setTimeout(() => {
      injectTimer = null;
      try {
        injectAll();
      } catch (e) {
        console.error(LOG_PREFIX, "Render failed.", e);
      }
    }, 100);
  }

  //#endregion

  //#region Popover

  let popoverEl = null;
  let popoverAnchor = null;
  let openTimer = null;
  let closeTimer = null;

  function ensurePopover() {
    if (popoverEl) return popoverEl;
    popoverEl = document.createElement("div");
    popoverEl.className = "pr-popover";
    popoverEl.setAttribute("role", "dialog");
    popoverEl.setAttribute("aria-label", "Producers");
    popoverEl.hidden = true;
    popoverEl.addEventListener("mouseenter", () => clearTimeout(closeTimer));
    popoverEl.addEventListener("mouseleave", scheduleClose);
    popoverEl.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        const anchor = popoverAnchor;
        closePopover();
        if (anchor) anchor.focus();
      }
    });
    document.body.appendChild(popoverEl);
    return popoverEl;
  }

  function openPopover(anchor, producers) {
    const pop = ensurePopover();
    clearTimeout(closeTimer);
    popoverAnchor = anchor;
    pop.textContent = "";
    for (const group of groupByRole(producers)) {
      const h = document.createElement("div");
      h.className = "pr-popover-role";
      h.textContent = group.people.length > 1 ? `${group.role}s` : group.role;
      pop.appendChild(h);
      for (const p of group.people) {
        const line = document.createElement("div");
        line.className = "pr-popover-person";
        line.appendChild(nameNode(p));
        pop.appendChild(line);
      }
    }
    pop.hidden = false;
    const r = anchor.getBoundingClientRect();
    const pr = pop.getBoundingClientRect();
    const left = Math.min(Math.max(8, r.right - pr.width), window.innerWidth - pr.width - 8);
    const below = r.bottom + 6 + pr.height <= window.innerHeight - 8;
    pop.style.left = `${left}px`;
    pop.style.top = `${below ? r.bottom + 6 : Math.max(8, r.top - pr.height - 6)}px`;
    anchor.setAttribute("aria-expanded", "true");
  }

  function closePopover() {
    clearTimeout(openTimer);
    clearTimeout(closeTimer);
    if (popoverAnchor) popoverAnchor.setAttribute("aria-expanded", "false");
    popoverAnchor = null;
    if (popoverEl) popoverEl.hidden = true;
  }

  function scheduleClose() {
    clearTimeout(closeTimer);
    closeTimer = setTimeout(closePopover, 200);
  }

  function bindPopover(chip, producers) {
    chip.setAttribute("aria-expanded", "false");
    chip.addEventListener("mouseenter", () => {
      clearTimeout(closeTimer);
      clearTimeout(openTimer);
      openTimer = setTimeout(() => openPopover(chip, producers), 150);
    });
    chip.addEventListener("mouseleave", () => {
      clearTimeout(openTimer);
      scheduleClose();
    });
    chip.addEventListener("click", () => {
      if (popoverAnchor === chip) closePopover();
      else openPopover(chip, producers);
    });
    chip.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closePopover();
    });
  }

  //#endregion

  //#region Styles

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const el = document.createElement("style");
    el.id = STYLE_ID;
    el.textContent = `
      /* Placed by line name, not DOM order: React inserts newly enabled native columns next to its own cells, after ours. */
      .pr-cell, .pr-header { grid-column: producers; display: flex; align-items: center; min-width: 0; overflow: hidden; white-space: nowrap; font-size: 0.875rem; }
      .pr-cell { color: var(--text-subdued, #b3b3b3); gap: 6px; }
      .pr-header { color: var(--text-subdued, #b3b3b3); }
      .pr-names { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
      .pr-muted { color: var(--text-subdued, #b3b3b3); opacity: 0.6; }
      .pr-cell a.pr-link, .pr-inline a.pr-link, .pr-popover a.pr-link { color: inherit; text-decoration: none; }
      .pr-cell a.pr-link:hover, .pr-inline a.pr-link:hover, .pr-popover a.pr-link:hover { color: var(--text-base, #fff); text-decoration: underline; }
      [role="row"]:hover .pr-cell { color: var(--text-base, #fff); }
      .pr-link:focus-visible, .pr-more:focus-visible { outline: 2px solid var(--text-base, #fff); outline-offset: 2px; border-radius: 2px; }
      .pr-more { flex: none; border: 0; border-radius: 9999px; padding: 1px 7px; font-size: 0.75rem; font-weight: 700; cursor: pointer;
        color: var(--text-base, #fff); background: rgba(255, 255, 255, 0.1); }
      .pr-more:hover, .pr-more[aria-expanded="true"] { background: rgba(255, 255, 255, 0.2); }
      /* Inline mode: Spotify's subtitle is a one-line ellipsis block, which would hide anything appended
         at its end. Flex it (via :has, so no React-owned attribute changes) and let each artist link
         ellipsize on its own while the producers keep their space. */
      /* Any tag: Spotify renders this container as a div or a span depending on the build/layout.
         !important so a theme restyling it can't push the producers out of view. */
      [role="gridcell"][aria-colindex="2"] :has(> .pr-inline:not(:empty)) { display: flex !important; align-items: baseline; min-width: 0; overflow: hidden; white-space: pre !important; }
      [role="gridcell"][aria-colindex="2"] :has(> .pr-inline:not(:empty)) > a { flex: 0 0.05 auto; min-width: 3ch; overflow: hidden; text-overflow: ellipsis; }
      [role="gridcell"][aria-colindex="2"] :has(> .pr-inline:not(:empty)) > a:only-of-type { flex-shrink: 0; max-width: 70%; }
      /* Flex shrink is weighted by width, so several artist links get a near-zero factor and a lone
         artist (capped at 70%) none: the producers give up space first, down to 10ch or the 30% a
         lone artist leaves, and the artists, Spotify's own info, stay readable. */
      .pr-inline { display: inline-flex; align-items: baseline; flex: 0 1 auto; min-width: min(10ch, 30%); white-space: nowrap; overflow: hidden; }
      .pr-inline:empty { display: none; }
      .pr-inline-sep { flex: none; white-space: pre; }
      .pr-inline-body { display: inline-flex; align-items: baseline; min-width: 0; gap: 4px; }
      .pr-inline-body .pr-names { overflow: hidden; text-overflow: ellipsis; }
      .pr-popover { position: fixed; z-index: 9999; min-width: 180px; max-width: 320px; max-height: 60vh; overflow-y: auto;
        padding: 8px 0; border-radius: 6px; background: #282828; color: var(--text-base, #fff);
        box-shadow: 0 16px 24px rgba(0, 0, 0, 0.3), 0 6px 8px rgba(0, 0, 0, 0.2); font-size: 0.875rem; }
      .pr-popover[hidden] { display: none; }
      .pr-popover-role { padding: 8px 14px 4px; font-size: 0.6875rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase;
        color: var(--text-subdued, #b3b3b3); }
      .pr-popover-person { padding: 5px 14px; }
      .pr-popover-person .pr-name:not(.pr-link) { color: var(--text-subdued, #b3b3b3); }
      ${sharedFooterCss(EXT, { sticky: true })}
    `;
    document.head.appendChild(el);
  }

  //#endregion

  //#region Spotify's "Columns" menu

  /**
   * Puts a Producers toggle in Spotify's tracklist menus. That's the one dependable way into the
   * settings: on Spotify 1.3.3 Spicetify's profile-menu entries don't render for any extension.
   * @param {Element} added
   */
  function augmentColumnsMenu(added) {
    const surface = detectSurfaceKind();
    if (!surface) return;
    sharedAugmentColumnsMenu(added, {
      key: EXT.slug,
      columnId: "PR_PRODUCERS",
      title: "Producers",
      viewLabel: "Show producers",
      mainView: document.querySelector(SEL_MAIN_VIEW),
      isOn: () => !!config[surface],
      toggle: () => {
        if (!destroyed) setSurfaceEnabled(surface, !config[surface]);
      },
    });
  }

  /** The one place a page-type switch changes: settings modal and List-menu toggles both go here. */
  function setSurfaceEnabled(surface, on) {
    config[surface] = on;
    saveConfig();
    currentSurface = null;
    onNavigate();
  }

  /** "albums" | "playlists" for the page in view, ignoring whether it's enabled. */
  function detectSurfaceKind() {
    const path = Spicetify.Platform.History.location.pathname || "";
    if (path.startsWith("/album/")) return "albums";
    if (path.startsWith("/playlist/")) return "playlists";
    return null;
  }

  //#endregion

  //#region Settings

  function openSettings() {
    const wrap = document.createElement("div");
    wrap.style.cssText = "display:flex;flex-direction:column;gap:12px;";
    const toggles = [
      ["albums", "Show on album pages"],
      ["playlists", "Show on playlist pages"],
    ];
    for (const [key, label] of toggles) {
      const row = document.createElement("label");
      row.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:16px;cursor:pointer;";
      const text = document.createElement("span");
      text.textContent = label;
      const box = document.createElement("input");
      box.type = "checkbox";
      box.checked = !!config[key];
      box.addEventListener("change", () => setSurfaceEnabled(key, box.checked));
      row.append(text, box);
      wrap.appendChild(row);
    }
    wrap.insertAdjacentHTML("beforeend", sharedFooterHtml(EXT));
    Spicetify.PopupModal.display({ title: "Producers", content: wrap });
  }

  //#endregion

  //#region Init

  /** @type {(() => void)[]} */
  const teardown = [];
  let destroyed = false;

  function setupObservers() {
    const main = document.querySelector(SEL_MAIN_VIEW);
    if (main) {
      // childList for virtualized row recycling; aria-colcount (read-only to us) so the header
      // follows Spotify's own column toggles. Never observe other attributes: React rewrites them.
      const observer = new MutationObserver(scheduleInject);
      observer.observe(main, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["aria-colcount"],
      });
      main.addEventListener("scroll", closePopover, { capture: true, passive: true });
      // Sidebars open and close without a window resize, so watch the view itself.
      const resizeObserver = new ResizeObserver(scheduleInject);
      resizeObserver.observe(main);
      teardown.push(
        () => observer.disconnect(),
        () => resizeObserver.disconnect(),
        () => main.removeEventListener("scroll", closePopover, { capture: true }),
      );
    }
    // Menus are portalled to <body>; only added nodes are inspected.
    const menuObserver = new MutationObserver((records) => {
      for (const r of records) {
        for (const n of r.addedNodes) {
          if (n.nodeType !== 1) continue;
          try {
            augmentColumnsMenu(n);
          } catch (e) {
            console.warn(LOG_PREFIX, "Couldn't add the Producers toggle to this menu.", e);
          }
        }
      }
    });
    menuObserver.observe(document.body, { childList: true, subtree: true });
    teardown.push(() => menuObserver.disconnect());
    const unlisten = Spicetify.Platform.History.listen(onNavigate);
    if (typeof unlisten === "function") teardown.push(unlisten);
  }

  /** Removes everything this instance added, so a re-injected copy (live testing) starts clean. */
  function destroy() {
    destroyed = true;
    teardown.splice(0).forEach((fn) => fn());
    gridStyleObserver.disconnect();
    clearTimeout(injectTimer);
    clearTimeout(pumpTimer);
    clearTimeout(indexRetryTimer);
    flushCacheSave();
    queue = [];
    closePopover();
    clearAll();
    // Toggles in a menu that's still open would otherwise outlive this instance.
    sharedRemoveMenuToggles(EXT.slug);
    if (popoverEl) popoverEl.remove();
    const styles = document.getElementById(STYLE_ID);
    if (styles) styles.remove();
    if (window.__spicetifyHealth && window.__spicetifyHealth.producers === health) delete window.__spicetifyHealth.producers;
  }

  /** Read by spicetify-compat's `check`. */
  function health() {
    const errors = [];
    if (indexFailed) errors.push("Couldn't load this page's tracks");
    if (failures) errors.push(`Credits fetch failed ${failures} time(s) in a row`);
    if (givenUp.size) errors.push(`Gave up on credits for ${givenUp.size} track(s)`);
    return {
      ready: !destroyed,
      anchors: {
        rows: document.querySelectorAll("[data-pr-stamp]").length,
        names: document.querySelectorAll("[data-pr-stamp] .pr-name").length,
      },
      errors,
    };
  }

  /**
   * Polls until `ready()` holds. Resolves false if this instance is destroyed first (a
   * re-injected copy took over), so callers can bail out instead of touching the page.
   * @param {() => any} ready
   */
  async function waitFor(ready) {
    while (!ready()) {
      // A newer evaluated copy (re-injection over the installed file) supersedes this one.
      if (destroyed || window.__producersLatest !== instanceToken) return false;
      await new Promise((r) => setTimeout(r, 100));
    }
    return !destroyed;
  }

  /**
   * Menu.Item renders through React, whose JSX runtime Spotify loads after the Platform
   * APIs on a cold start (constructing it earlier throws "reading 'jsx'"). React itself is
   * waited for without a limit, as main() does.
   */
  async function registerMenuEntry() {
    if (!(await waitFor(() => Spicetify.React && Spicetify.ReactDOM && Spicetify.Menu && Spicetify.Menu.Item))) return;
    // Spicetify builds that render menus through the JSX runtime expose Spicetify.ReactJSX; older
    // ones don't have it at all, so give it 30s of real time and then try regardless.
    const deadline = Date.now() + 30000;
    if (!(await waitFor(() => (Spicetify.ReactJSX && Spicetify.ReactJSX.jsx) || Date.now() > deadline))) return;
    try {
      const menuItem = new Spicetify.Menu.Item("Producers", false, openSettings);
      menuItem.register();
      teardown.push(() => menuItem.deregister());
    } catch (e) {
      console.error(LOG_PREFIX, "Couldn't add the profile-menu entry.", e);
    }
  }

  async function main() {
    const started = await waitFor(
      () =>
        Spicetify.Platform && Spicetify.Platform.History && Spicetify.Platform.PlaylistAPI &&
        Spicetify.GraphQL && Spicetify.GraphQL.Definitions && Spicetify.LocalStorage &&
        Spicetify.PopupModal && document.querySelector(SEL_MAIN_VIEW),
    );
    if (!started || window.__producersLatest !== instanceToken) return;
    if (window.__producersExtension) window.__producersExtension.destroy();
    window.__producersExtension = { destroy, version: EXT.version, stats, cache };

    loadConfig();
    loadCache();
    injectStyles();
    // Not awaited: the column doesn't depend on the menu entry.
    registerMenuEntry();
    setupObservers();
    onNavigate();
    (window.__spicetifyHealth = window.__spicetifyHealth || {}).producers = health;
    console.log(LOG_PREFIX, `v${EXT.version} initialized, ${cache.size} cached tracks.`);
  }

  main().catch((e) => console.error(LOG_PREFIX, "Fatal init error.", e));

  //#endregion
})();
