// NAME: Box Set
// AUTHOR: yusufaf
// x-release-please-start-version
// VERSION: 0.2.0
// x-release-please-end-version
// DESCRIPTION: Install all of yusufaf's extensions at once, and turn off the ones you don't want.

(function () {
'use strict';

// Marketplace and the Extensions folder can both load this file; only the first copy runs.
// Node (unit tests) has no window, and needs the exports at the bottom.
if (typeof window !== 'undefined') {
  if (window.__boxSetActive) {
    console.info('[Box Set] Another copy is already running; skipping this one.');
    return;
  }
  window.__boxSetActive = true;
}

//#region Constants
/** Read by the shared footer. release-please keeps `version` in sync with the VERSION banner. */
const EXT = {
  name: 'Box Set',
  slug: 'box-set',
  // x-release-please-start-version
  version: '0.2.0',
  // x-release-please-end-version
  footerPrefix: 'bs-window',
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

const BS_LOG = '[Box Set]';
/**
 * JSON array of the slugs the user turned off. Storing those, rather than the ones left on, is what
 * turns on extensions added later.
 */
const BS_DISABLED_KEY = 'box-set:disabled';
const BS_DEFAULT_BASE = 'https://cdn.jsdelivr.net/gh/yusufaf/spicetify-extensions@main/';
const BS_BASE_RE = /^(https:\/\/cdn\.jsdelivr\.(?:net|xyz)\/gh\/yusufaf\/spicetify-extensions@.+?\/)extensions\/box-set\//;
/** Pauses before trying again when both hosts fail. */
const BS_RETRY_DELAYS_MS = [5000, 30000];
/** Every other extension in the root manifest.json, in its order. A unit test fails if they differ. */
const BS_EXTENSIONS = [
  { slug: 'album-length', file: 'album-length.js', name: 'Album Length' },
  { slug: 'enhanced-folders', file: 'enhanced-folders.js', name: 'Enhanced Folders' },
  { slug: 'enhanced-pins', file: 'enhanced-pins.js', name: 'Enhanced Pins' },
  { slug: 'listening-list', file: 'listening-list.js', name: 'Listening List' },
  { slug: 'local-files-plus', file: 'local-files-plus.js', name: 'Local Files+' },
  { slug: 'producers', file: 'producers.js', name: 'Producers' },
  { slug: 'rym', file: 'rym-integration.js', name: 'RateYourMusic Integration' },
  { slug: 'smart-add', file: 'smart-add.js', name: 'Smart Add' },
  { slug: 'trim-points', file: 'trim-points.js', name: 'Trim Points' },
  { slug: 'playlist-watch', file: 'playlist-watch.js', name: 'Playlist Watch' },
  { slug: 'album-shuffle', file: 'album-shuffle.js', name: 'Album Shuffle' },
  { slug: 'linked-tracks', file: 'linked-tracks.js', name: 'Linked Tracks' },
  { slug: 'side-quests', file: 'side-quests.js', name: 'Side Quests' },
];
/** Only set while this file is being evaluated, so it has to be read here. */
const BS_SCRIPT_URL = typeof document === 'undefined' ? undefined : document.currentScript?.src;
//#endregion

//#region State
/** Slugs that were off when Spotify started. @type {string[]} */
let bsDisabledAtStart = [];
/** Slugs this file loaded. @type {Set<string>} */
const bsLoaded = new Set();
/** Slugs that couldn't be loaded. @type {Set<string>} */
const bsFailed = new Set();
//#endregion

//#region Choosing
/**
 * Reads the stored opt-outs. Anything unreadable counts as none, so every extension loads.
 * @param {string|null} text
 * @returns {string[]}
 */
function bsParseDisabled(text) {
  try {
    const value = JSON.parse(text);
    return Array.isArray(value) ? value.filter((slug) => typeof slug === 'string') : [];
  } catch {
    return [];
  }
}

/**
 * Decides what happens to each extension.
 * - `separate`: the user also installed it on its own, so Box Set leaves it alone.
 * - `disabled`: turned off in Box Set.
 * - `load`: Box Set loads it.
 * @param {{ slug: string, file: string, name: string }[]} extensions
 * @param {string[]} disabled Slugs, which may include ones that no longer exist.
 * @param {string[]} installed File names in Spicetify.Config.extensions.
 * @returns {{ slug: string, file: string, name: string, status: 'separate'|'disabled'|'load' }[]}
 */
function bsStatuses(extensions, disabled, installed) {
  return extensions.map((extension) => {
    let status = 'load';
    // Checked first: a separate copy runs whether or not it's turned off here.
    if (installed.includes(extension.file)) status = 'separate';
    else if (disabled.includes(extension.slug)) status = 'disabled';
    return { ...extension, status };
  });
}

/** File names of the extensions installed on their own. Marketplace adds its own after start-up. */
function bsInstalled() {
  return (typeof Spicetify !== 'undefined' && Spicetify?.Config?.extensions) || [];
}
//#endregion

//#region Loading
/**
 * The address the extensions are loaded from: where this file came from if that's jsDelivr, since
 * Marketplace picks a host that works, or else the default.
 * @param {string|undefined} scriptUrl
 * @returns {string}
 */
function bsBase(scriptUrl) {
  return scriptUrl?.match(BS_BASE_RE)?.[1] ?? BS_DEFAULT_BASE;
}

/** The same address on jsDelivr's other host. @param {string} base */
function bsOtherHost(base) {
  return base.startsWith('https://cdn.jsdelivr.net/')
    ? base.replace('jsdelivr.net', 'jsdelivr.xyz')
    : base.replace('jsdelivr.xyz', 'jsdelivr.net');
}

/** What bsLoad needs from the browser. */
const BS_BROWSER = {
  /** Runs a script. Resolves to whether it could be fetched. @param {string} url */
  inject: (url) => new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = url;
    script.onload = () => resolve(true);
    script.onerror = () => {
      script.remove();
      resolve(false);
    };
    document.head.appendChild(script);
  }),
  isOnline: () => navigator.onLine,
  untilOnline: () => new Promise((resolve) => window.addEventListener('online', resolve, { once: true })),
  wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

/**
 * Loads one extension, trying jsDelivr's other host if the first fails. Spotify can start before the
 * network works, so it waits for a connection when there is none, and otherwise retries a few times.
 * @param {{ slug: string, file: string }} extension
 * @param {string} base
 * @param {typeof BS_BROWSER} [browser]
 * @returns {Promise<boolean>} Whether it loaded.
 */
async function bsLoad({ slug, file }, base, browser = BS_BROWSER) {
  const delays = [...BS_RETRY_DELAYS_MS];
  while (true) {
    for (const host of [base, bsOtherHost(base)]) {
      // jsDelivr lets browsers keep a branch's files for 7 days; the time makes updates arrive sooner.
      if (await browser.inject(`${host}extensions/${slug}/${file}?time=${Date.now()}`)) return true;
    }
    if (!browser.isOnline()) await browser.untilOnline();
    else if (delays.length) await browser.wait(delays.shift());
    else return false;
  }
}

/** Loads every extension that is on and not installed on its own. */
function bsLoadAll() {
  bsDisabledAtStart = bsParseDisabled(localStorage.getItem(BS_DISABLED_KEY));
  const base = bsBase(BS_SCRIPT_URL);
  for (const extension of bsStatuses(BS_EXTENSIONS, bsDisabledAtStart, bsInstalled())) {
    if (extension.status !== 'load') continue;
    bsLoad(extension, base).then((loaded) => {
      (loaded ? bsLoaded : bsFailed).add(extension.slug);
      if (!loaded) console.error(`${BS_LOG} Could not load ${extension.name}`);
    });
  }
}
//#endregion

//#region Interface
/** Opens the window with a checkbox per extension. */
function bsOpenWindow() {
  let disabled = bsParseDisabled(localStorage.getItem(BS_DISABLED_KEY));
  const statuses = bsStatuses(BS_EXTENSIONS, disabled, bsInstalled());
  const root = document.createElement('div');
  root.className = 'bs-window';
  root.innerHTML = `
    <p class="bs-hint">Changes apply when Spotify reloads.</p>
    <div class="bs-list">
      ${statuses.map(({ slug, name, status }) => `
        <label class="bs-setting">
          <span>${name}${bsNote(slug, status)}</span>
          <input type="checkbox" data-slug="${slug}" ${status === 'disabled' ? '' : 'checked'} ${status === 'separate' ? 'disabled' : ''}>
        </label>`).join('')}
    </div>
    ${statuses.some(({ status }) => status === 'separate')
      ? '<p class="bs-hint">To turn off an extension that is installed separately, remove it in Marketplace or from your Spicetify config.</p>'
      : ''}
    <button type="button" class="bs-button" hidden>Reload to apply</button>
    ${sharedFooterHtml(EXT)}
  `;
  const button = root.querySelector('.bs-button');
  const update = () => {
    button.hidden = BS_EXTENSIONS.every(({ slug }) => disabled.includes(slug) === bsDisabledAtStart.includes(slug));
  };
  root.querySelector('.bs-list').addEventListener('change', ({ target }) => {
    const { slug } = target.dataset;
    disabled = disabled.filter((other) => other !== slug);
    if (!target.checked) disabled.push(slug);
    localStorage.setItem(BS_DISABLED_KEY, JSON.stringify(disabled));
    update();
  });
  button.addEventListener('click', () => location.reload());
  update();
  Spicetify.PopupModal.display({ title: EXT.name, content: root });
}

/**
 * The remark after an extension's name, if there is something to say.
 * @param {string} slug
 * @param {string} status
 */
function bsNote(slug, status) {
  let note = '';
  if (status === 'separate') note = 'Installed separately';
  else if (bsFailed.has(slug)) note = 'Failed to load';
  return note && ` <small class="bs-note">${note}</small>`;
}
//#endregion

//#region Styles
/** Adds the extension's stylesheet once. */
function bsInjectStyles() {
  if (document.getElementById('bs-styles')) return;
  const style = document.createElement('style');
  style.id = 'bs-styles';
  style.textContent = `
    .bs-window { display: flex; flex-direction: column; gap: 16px; color: var(--spice-text); }
    .bs-list { display: flex; flex-direction: column; gap: 12px; }
    .bs-hint { margin: 0; color: var(--spice-subtext); font-size: 0.875rem; }
    .bs-note { margin-left: 8px; color: var(--spice-subtext); font-size: 0.75rem; }
    .bs-setting { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
    .bs-setting input { accent-color: var(--spice-button); width: 16px; height: 16px; }
    .bs-button {
      align-self: flex-start;
      padding: 8px 20px;
      border: 0;
      border-radius: 999px;
      background: var(--spice-button);
      color: var(--spice-main);
      font: inherit;
      font-weight: 700;
      cursor: pointer;
    }
    .bs-button[hidden] { display: none; }
    .bs-button:hover { background: var(--spice-button-active); }
    ${sharedFooterCss(EXT, { sticky: true })}
  `;
  document.head.append(style);
}
//#endregion

//#region Bootstrap
/**
 * Exposes the extension's state to spicetify-compat's `check`
 * (https://github.com/yusufaf/spicetify-extensions/tree/main/tools/compat#health-hook-contract).
 * `loaded` is 0 when every extension is installed on its own.
 */
function bsRegisterHealthHook() {
  (window.__spicetifyHealth ??= {})['box-set'] = () => ({
    ready: true,
    anchors: { loaded: bsLoaded.size },
    errors: [...bsFailed].map((slug) => `Could not load ${slug}`),
  });
}

/** Loads the extensions right away, as each waits for Spicetify itself, then adds the menu entry. */
async function bsMain() {
  console.log(`${BS_LOG} Starting...`);
  bsLoadAll();
  while (!(typeof Spicetify !== 'undefined' && Spicetify?.Menu?.Item && Spicetify?.PopupModal)) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  bsInjectStyles();
  new Spicetify.Menu.Item(EXT.name, false, bsOpenWindow).register();
  bsRegisterHealthHook();
  console.log(`${BS_LOG} Initialized`);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { BS_EXTENSIONS, bsParseDisabled, bsStatuses, bsBase, bsLoad };
} else {
  bsMain();
}
//#endregion

})();
