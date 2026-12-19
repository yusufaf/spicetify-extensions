// NAME: Album Shuffle
// AUTHOR: yusufaf
// x-release-please-start-version
// VERSION: 0.1.0
// x-release-please-end-version
// DESCRIPTION: Play a playlist or your saved albums in random album order, with each album's songs in sequence

(function () {
'use strict';

// Marketplace and the Extensions folder can both load this file; only the first copy runs.
// Node (unit tests) has no window, and needs the exports at the bottom.
if (typeof window !== 'undefined') {
  if (window.__albumShuffleActive) {
    console.info('[Album Shuffle] Another copy is already running; skipping this one.');
    return;
  }
  window.__albumShuffleActive = true;
}

//#region Constants
/** Read by the shared footer. release-please keeps `version` in sync with the VERSION banner. */
const EXT = {
  name: 'Album Shuffle',
  slug: 'album-shuffle',
  // x-release-please-start-version
  version: '0.1.0',
  // x-release-please-end-version
  footerPrefix: 'as-window',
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

const AS_LOG = '[Album Shuffle]';
const AS_CONFIG_KEY = 'album-shuffle-config';
const AS_DEFAULT_CONFIG = { singles: true };
/**
 * Every shuffle plays as a list of its own, under an address starting with this. Under a playlist's
 * address Spotify would use the playlist's order, and under an address that is already playing it
 * would keep the current song.
 */
const AS_URI_PREFIX = 'spotify:internal:album-shuffle:';
/** Saved albums per shuffle. Their songs are read one album at a time, and 50 albums last over a day. */
const AS_MAX_SAVED = 50;
const AS_PARALLEL_READS = 5;
const AS_LIBRARY_PAGE = 500;
const AS_ALBUM_PAGE = 300;
const AS_START_TIMEOUT_MS = 8000;
const AS_JUMP_TIMEOUT_MS = 4000;
const AS_UPCOMING_TIMEOUT_MS = 1000;
const AS_SKIP_ICON = '<svg height="16" width="16" viewBox="0 0 16 16" fill="currentColor"><path d="M6.5 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm0 1.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9z"/><circle cx="6.5" cy="8" r="1.5"/><path d="M14 2h1.5v12H14z"/></svg>';
//#endregion

//#region State
let asConfig = { ...AS_DEFAULT_CONFIG };
/** Whether a shuffle is being put together. */
let asBusy = false;
let asSkipping = false;
let asLastError = null;
/** The player bar button, shown while an album shuffle plays. @type {HTMLButtonElement|null} */
let asSkipButton = null;
//#endregion

//#region Ordering
/**
 * Returns the items in random order, each order equally likely (Fisher-Yates).
 * @template T
 * @param {T[]} items
 * @param {() => number} [random]
 * @returns {T[]}
 */
function asShuffled(items, random = Math.random) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Groups a playlist's playable songs by album, each album in its own track order.
 * Songs without track numbers keep the playlist's order. Repeated songs are dropped.
 * @param {Object[]} items Playlist items.
 * @returns {string[][]} Song URIs per album.
 */
function asGroupByAlbum(items) {
  const albums = new Map();
  const seen = new Set();
  for (const item of items) {
    if (item.type !== 'track' || item.isPlayable === false || seen.has(item.uri)) continue;
    seen.add(item.uri);
    // Local files without an album tag still have an album address, shared by all of the artist's files.
    const key = (item.album?.name && item.album.uri) || item.uri;
    if (!albums.has(key)) albums.set(key, []);
    albums.get(key).push(item);
  }
  const position = (song) => (song.discNumber || 0) * 10000 + (song.trackNumber || 0);
  return [...albums.values()].map((songs) => songs.sort((a, b) => position(a) - position(b)).map((song) => song.uri));
}

/**
 * Turns albums into player items. Each song's uid holds its album's number and the number of
 * albums, so that the player's state alone tells where an album ends and whether it's the last.
 * @param {string[][]} albums
 * @returns {Array<{type: string, uri: string, uid: string, provider: null}>}
 */
function asPlayerItems(albums) {
  return albums.flatMap((songs, a) => songs.map((uri, i) => ({ type: 'track', uri, uid: `as${a}of${albums.length}-${i}`, provider: null })));
}

/**
 * Which album of the shuffle a player item belongs to, or null for songs the shuffle didn't add.
 * @param {{uid?: string}|null|undefined} item
 * @returns {{album: number, isLast: boolean}|null}
 */
function asPlace(item) {
  const match = /^as(\d+)of(\d+)-\d+$/.exec(item?.uid ?? '');
  return match && { album: Number(match[1]), isLast: Number(match[1]) === match[2] - 1 };
}

/**
 * Finds where to jump to leave the current album.
 * @param {{item: Object, previousItems: Object[], nextItems: Object[], repeat?: number}} state The
 *   player's state.
 * @returns {{song: Object|null, arrived: boolean}|null} `song` is null in the last album. `arrived`
 *   is false when the album goes on past the upcoming songs Spotify shows (it can't jump further than
 *   those), and another jump has to follow. Null when Spotify shows none of the shuffle's songs.
 */
function asSkipTarget({ item, previousItems, nextItems, repeat }) {
  const upcoming = nextItems.filter(asPlace);
  // A song the user queued can be playing in the middle of an album.
  const current = asPlace(item) ?? asPlace([...previousItems].reverse().find(asPlace));
  const song = upcoming.find((next) => asPlace(next).album !== current?.album);
  if (song) return { song, arrived: true };
  // A shuffle of one album has nowhere to go, even when it repeats.
  if (current?.isLast && (!repeat || current.album === 0)) return { song: null, arrived: false };
  return upcoming.length ? { song: upcoming.at(-1), arrived: false } : null;
}

/**
 * Whether a URI is Liked Songs. Your Episodes and Local Files are collections too.
 * @param {string} uri
 * @returns {boolean}
 */
function asIsLikedSongs(uri) {
  return /^spotify:(collection(:tracks)?|user:[^:]+:collection)$/.test(uri);
}

/**
 * Parses the stored config, merged over defaults.
 * @param {string|null} raw
 * @returns {{singles: boolean}}
 */
function asParseConfig(raw) {
  let parsed = null;
  try {
    parsed = raw ? JSON.parse(raw) : null;
  } catch {}
  return { singles: typeof parsed?.singles === 'boolean' ? parsed.singles : AS_DEFAULT_CONFIG.singles };
}

/**
 * @param {number} n
 * @param {string} noun
 * @returns {string}
 */
function asCount(n, noun) {
  return `${n} ${noun}${n === 1 ? '' : 's'}`;
}
//#endregion

//#region Reading Spotify
/**
 * Reads a playlist's songs, grouped by album. Also takes Liked Songs.
 * @param {string} uri
 * @returns {Promise<string[][]>}
 */
async function asReadPlaylist(uri) {
  let source = uri;
  if (asIsLikedSongs(uri)) {
    const { username } = await Spicetify.Platform.UserAPI.getUser();
    source = `spotify:user:${username}:collection`;
  }
  const { items } = await Spicetify.Platform.PlaylistAPI.getContents(source);
  return asGroupByAlbum(items);
}

/**
 * The URIs of every album saved in the library.
 * @returns {Promise<string[]>}
 */
async function asSavedAlbums() {
  const uris = [];
  for (let offset = 0, total = 1; offset < total; offset += AS_LIBRARY_PAGE) {
    const page = await Spicetify.Platform.LibraryAPI.getContents({ flattenTree: true, offset, limit: AS_LIBRARY_PAGE });
    total = page.totalLength;
    for (const { type, uri, albumType } of page.items) {
      if (type === 'album' && (asConfig.singles || !/^(single|ep)$/i.test(albumType))) uris.push(uri);
    }
  }
  return uris;
}

/**
 * Reads the playable songs of an album, in order.
 * @param {string} uri
 * @returns {Promise<string[]>}
 */
async function asReadAlbum(uri) {
  const songs = [];
  for (let offset = 0, total = 1; offset < total; offset += AS_ALBUM_PAGE) {
    const { data, errors } = await Spicetify.GraphQL.Request(Spicetify.GraphQL.Definitions.queryAlbumTracks, { uri, offset, limit: AS_ALBUM_PAGE });
    const page = data?.albumUnion?.tracksV2;
    if (!page?.items) throw new Error(errors?.[0]?.message ?? `No songs returned for ${uri}`);
    total = page.totalCount;
    for (const { track } of page.items) {
      if (track?.uri && track.playability?.playable !== false) songs.push(track.uri);
    }
  }
  return songs;
}

/**
 * Picks random saved albums and reads their songs. Albums that can't be read are left out.
 * @returns {Promise<string[][]>}
 */
async function asReadSavedAlbums() {
  const picked = asShuffled(await asSavedAlbums()).slice(0, AS_MAX_SAVED);
  const albums = [];
  let next = 0;
  let failure = null;
  const read = async () => {
    while (next < picked.length) {
      const index = next++;
      try {
        albums[index] = await asReadAlbum(picked[index]);
      } catch (err) {
        failure = err;
        console.warn(`${AS_LOG} Couldn't read ${picked[index]}`, err);
      }
    }
  };
  await Promise.all(Array.from({ length: AS_PARALLEL_READS }, read));
  const readable = albums.filter((songs) => songs?.length);
  if (!readable.length && failure) throw failure;
  return readable;
}
//#endregion

//#region Playing
/**
 * Waits until a condition holds.
 * @param {() => boolean} condition
 * @param {number} timeout
 * @returns {Promise<boolean>} Whether it held in time.
 */
async function asWaitFor(condition, timeout) {
  const end = Date.now() + timeout;
  while (!condition()) {
    if (Date.now() > end) return false;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return true;
}

/**
 * Reads albums and plays them in random order.
 * @param {() => Promise<string[][]>} readAlbums
 */
async function asStart(readAlbums) {
  if (asBusy) return;
  asBusy = true;
  asLastError = null;
  Spicetify.showNotification('Shuffling albums…');
  try {
    const albums = asShuffled(await readAlbums());
    if (!albums.length) {
      Spicetify.showNotification('There are no albums to shuffle', true);
      return;
    }
    const player = Spicetify.Platform.PlayerAPI;
    const uri = AS_URI_PREFIX + Date.now().toString(36);
    await player.play({ uri, pages: [{ items: asPlayerItems(albums) }] }, { featureIdentifier: EXT.slug }, { shuffle: false });
    // Spotify doesn't report a list it refuses to play.
    if (!(await asWaitFor(() => player._state?.context?.uri === uri, AS_START_TIMEOUT_MS))) throw new Error('Spotify did not start playing');
    Spicetify.showNotification(`Playing ${asCount(albums.length, 'album')} in random order`);
  } catch (err) {
    asLastError = String(err?.message ?? err);
    console.error(`${AS_LOG} Couldn't shuffle albums`, err);
    Spicetify.showNotification("Couldn't shuffle albums", true);
  } finally {
    asBusy = false;
  }
}

/** Jumps to the first song of the next album. Stops when the user plays something else meanwhile. */
async function asSkipAlbum() {
  if (asSkipping) return;
  asSkipping = true;
  // Not `disabled`, which would take the keyboard focus away.
  asSkipButton.setAttribute('aria-disabled', 'true');
  const player = Spicetify.Platform.PlayerAPI;
  const list = player._state?.context?.uri;
  const left = () => player._state?.context?.uri !== list;
  try {
    for (let arrived = false; !arrived; ) {
      let target = null;
      // Right after a jump Spotify can show few upcoming songs.
      await asWaitFor(() => left() || (target = asSkipTarget(player._state)), AS_UPCOMING_TIMEOUT_MS);
      if (left()) return;
      if (!target?.song) {
        // Queued songs come first, so they hide the shuffle's songs only when they reach the end.
        const queueIsFull = player._state.nextItems.at(-1)?.provider === 'queue';
        Spicetify.showNotification(target ? 'This is the last album' : queueIsFull ? 'Your queue is too long to skip the album' : 'No other album is coming up');
        return;
      }
      const { uri, uid } = target.song;
      await player.skipTo({ uri, uid });
      const jumped = await asWaitFor(() => left() || player._state?.item?.uid === uid, AS_JUMP_TIMEOUT_MS);
      if (left()) return;
      if (!jumped) throw new Error('Spotify did not skip');
      arrived = target.arrived;
    }
  } catch (err) {
    asLastError = String(err?.message ?? err);
    console.error(`${AS_LOG} Couldn't skip the album`, err);
    Spicetify.showNotification("Couldn't skip the album", true);
  } finally {
    asSkipping = false;
    asSkipButton.removeAttribute('aria-disabled');
  }
}

/** Shows the skip button while an album shuffle plays. */
function asUpdateSkipButton() {
  const playing = Spicetify.Platform.PlayerAPI._state?.context?.uri?.startsWith(AS_URI_PREFIX);
  asSkipButton.style.display = playing ? '' : 'none';
}
//#endregion

//#region Interface
/** Adds the player bar button. It stays hidden until an album shuffle plays. */
function asRegisterSkipButton() {
  asSkipButton = new Spicetify.Playbar.Button('Skip album', AS_SKIP_ICON, asSkipAlbum).element;
  asSkipButton.classList.add('as-skip');
  asSkipButton.setAttribute('aria-label', 'Skip album');
  Spicetify.Platform.PlayerAPI.getEvents().addListener('update', asUpdateSkipButton);
  asUpdateSkipButton();
}

/** Adds "Shuffle albums" to the right-click menu of playlists and Liked Songs. */
function asRegisterContextMenu() {
  new Spicetify.ContextMenu.Item(
    'Shuffle albums',
    ([uri]) => asStart(() => asReadPlaylist(uri)),
    (uris) => uris.length === 1 && (Spicetify.URI.isPlaylistV1OrV2(uris[0]) || asIsLikedSongs(uris[0])),
    'shuffle',
  ).register();
}

/** Opens the window with the saved albums button and the settings. */
function asOpenWindow() {
  const root = document.createElement('div');
  root.className = 'as-window';
  root.innerHTML = `
    <p class="as-hint">Plays up to ${AS_MAX_SAVED} random albums from Your Library, each from its first song to its last.</p>
    <button type="button" class="as-button">Shuffle my saved albums</button>
    <label class="as-setting"><span>Include singles and EPs</span><input type="checkbox"></label>
    <p class="as-hint">To shuffle the albums in a playlist or in Liked Songs, right-click it and choose <strong>Shuffle albums</strong>.</p>
    ${sharedFooterHtml(EXT)}
  `;
  root.querySelector('.as-button').addEventListener('click', () => {
    Spicetify.PopupModal.hide();
    asStart(asReadSavedAlbums);
  });
  const singles = root.querySelector('input');
  singles.checked = asConfig.singles;
  singles.addEventListener('change', () => {
    asConfig = { ...asConfig, singles: singles.checked };
    Spicetify.LocalStorage.set(AS_CONFIG_KEY, JSON.stringify(asConfig));
  });
  Spicetify.PopupModal.display({ title: EXT.name, content: root });
}
//#endregion

//#region Styles
/** Adds the extension's stylesheet once. */
function asInjectStyles() {
  if (document.getElementById('as-styles')) return;
  const style = document.createElement('style');
  style.id = 'as-styles';
  style.textContent = `
    .as-window { display: flex; flex-direction: column; gap: 16px; color: var(--spice-text); }
    .as-hint { margin: 0; color: var(--spice-subtext); font-size: 0.875rem; }
    .as-button {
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
    .as-button:hover { background: var(--spice-button-active); }
    .as-skip[aria-disabled="true"] { opacity: 0.5; }
    .as-setting { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
    .as-setting input { accent-color: var(--spice-button); width: 16px; height: 16px; }
    ${sharedFooterCss(EXT, { sticky: true })}
  `;
  document.head.append(style);
}
//#endregion

//#region Bootstrap
/**
 * Whether every Spicetify API the extension uses has loaded.
 * @returns {boolean}
 */
function asReady() {
  const platform = Spicetify?.Platform;
  return Boolean(
    Spicetify?.LocalStorage &&
    Spicetify?.Menu?.Item &&
    Spicetify?.ContextMenu?.Item &&
    Spicetify?.Playbar?.Button &&
    Spicetify?.PopupModal &&
    Spicetify?.GraphQL?.Request &&
    Spicetify?.URI &&
    platform?.PlayerAPI?._state &&
    platform?.PlaylistAPI &&
    platform?.LibraryAPI &&
    platform?.UserAPI
  );
}

/**
 * Exposes the extension's state to spicetify-compat's `check`
 * (https://github.com/yusufaf/spicetify-extensions/tree/main/tools/compat#health-hook-contract).
 * The anchor is the player bar button, which is there on every route even while hidden.
 */
function asRegisterHealthHook() {
  (window.__spicetifyHealth ??= {})['album-shuffle'] = () => ({
    ready: true,
    anchors: { skipButton: document.querySelectorAll('.as-skip').length },
    errors: asLastError ? [asLastError] : [],
  });
}

/** Waits for Spicetify, then adds the menu entries and the player bar button. */
async function asMain() {
  while (!asReady()) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  console.log(`${AS_LOG} Starting...`);
  asConfig = asParseConfig(Spicetify.LocalStorage.get(AS_CONFIG_KEY));
  asInjectStyles();
  asRegisterContextMenu();
  new Spicetify.Menu.Item(EXT.name, false, asOpenWindow).register();
  asRegisterSkipButton();
  asRegisterHealthHook();
  console.log(`${AS_LOG} Initialized`);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    asShuffled,
    asGroupByAlbum,
    asPlayerItems,
    asPlace,
    asSkipTarget,
    asIsLikedSongs,
    asParseConfig,
    asRegisterSkipButton,
  };
} else {
  asMain();
}
//#endregion

})();
