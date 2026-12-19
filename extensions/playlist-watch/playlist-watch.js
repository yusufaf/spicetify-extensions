// NAME: Playlist Watch
// AUTHOR: yusufaf
// x-release-please-start-version
// VERSION: 0.1.0
// x-release-please-end-version
// DESCRIPTION: See which songs in your playlists disappeared from Spotify, and get told when more do

(function () {
'use strict';

// Marketplace and the Extensions folder can both load this file; only the first copy runs.
// Node (unit tests) has no window, and needs the exports at the bottom.
if (typeof window !== 'undefined') {
  if (window.__playlistWatchActive) {
    console.info('[Playlist Watch] Another copy is already running; skipping this one.');
    return;
  }
  window.__playlistWatchActive = true;
}

//#region Constants
/** Read by the shared footer. release-please keeps `version` in sync with the VERSION banner. */
const EXT = {
  name: 'Playlist Watch',
  slug: 'playlist-watch',
  // x-release-please-start-version
  version: '0.1.0',
  // x-release-please-end-version
  footerPrefix: 'pw-report',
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

const PW_LOG = '[Playlist Watch]';
const PW_CONFIG_KEY = 'playlist-watch-config';
const PW_DEFAULT_CONFIG = { enabled: true, notify: true };
const PW_DB_NAME = 'playlist-watch';
const PW_DB_VERSION = 1;
const PW_STORE = 'playlists';

const PW_DAY_MS = 24 * 60 * 60 * 1000;
/** Wait after start-up, so a check never competes with Spotify loading. */
const PW_START_DELAY_MS = 60 * 1000;
/** How often to look for playlists that are due, for sessions that stay open for days. */
const PW_POLL_MS = 30 * 60 * 1000;
/** Pause between playlists, to keep the client responsive. */
const PW_PAUSE_MS = 1000;
/** Wait before the second read that has to confirm a change. */
const PW_CONFIRM_MS = 5000;
const PW_REASON_TIMEOUT_MS = 15 * 1000;
const PW_REASON_BATCH = 50;
/** Spotify's reason code for a song that left its catalogue. Others cover explicit filters, age limits, offline mode and Premium. */
const PW_NOT_IN_CATALOGUE = 4;
/** Songs that left a playlist are listed this long. */
const PW_MISSING_KEEP_MS = 90 * PW_DAY_MS;
/** A playlist has to be out of the library this long before its record is dropped, in case the library was read incompletely. */
const PW_DROP_AFTER_MS = 7 * PW_DAY_MS;
/** Rows drawn per playlist in the report. */
const PW_MAX_ROWS = 200;
//#endregion

//#region State
let pwConfig = { ...PW_DEFAULT_CONFIG };
/** @type {Promise<IDBDatabase>|null} */
let pwDbPromise = null;
/** The running check, or null. @type {Promise<{failed: number, newlyGone: number}>|null} */
let pwCheck = null;
/** @type {{done: number, total: number}} */
let pwProgress = { done: 0, total: 0 };
/** How many playlists the last check found to watch. */
let pwWatchedCount = 0;
let pwLastError = null;
/** Refreshes the open report window, if there is one. @type {((finished: boolean) => void)|null} */
let pwOnProgress = null;
//#endregion

//#region Comparing
/**
 * @typedef {Object} WatchedTrack
 * @property {string} name
 * @property {string} artists
 * @property {string} album
 * @property {string} addedAt ISO date the song was added to the playlist.
 * @property {number|null} goneAt When the song was found to have left Spotify: null if it hasn't,
 *   0 if it was already gone when first seen.
 */
/**
 * @typedef {Object} Snapshot What a playlist held at the last check.
 * @property {string} uri
 * @property {string} name
 * @property {number} scannedAt
 * @property {Object<string, WatchedTrack>} tracks By track URI.
 * @property {Array<WatchedTrack & {uri: string, at: number}>} missing Songs no longer in the playlist.
 */

/**
 * Whether a playlist item is a Spotify song. Local files read as unplayable on every computer
 * that doesn't have them.
 * @param {Object} item
 * @returns {boolean}
 */
function pwIsWatched(item) {
  return item.type === 'track' && !item.isLocal && item.uri.startsWith('spotify:track:');
}

/**
 * Unplayable songs whose reason still has to be looked up.
 * @param {Snapshot|undefined} prev
 * @param {Object[]} items
 * @returns {string[]}
 */
function pwUnexplained(prev, items) {
  const uris = items
    .filter((item) => pwIsWatched(item) && item.isPlayable === false && typeof prev?.tracks[item.uri]?.goneAt !== 'number')
    .map((item) => item.uri);
  return [...new Set(uris)];
}

/**
 * Builds a playlist's next snapshot.
 * @param {Snapshot|undefined} prev
 * @param {{uri: string, name: string}} playlist
 * @param {Object[]} items
 * @param {Set<string>} goneUris Unplayable songs confirmed to have left Spotify's catalogue.
 * @param {number} now
 * @returns {Snapshot}
 */
function pwNextSnapshot(prev, playlist, items, goneUris, now) {
  const tracks = {};
  for (const item of items) {
    if (!pwIsWatched(item)) continue;
    const known = prev?.tracks[item.uri];
    let goneAt = null;
    if (item.isPlayable !== true) goneAt = known?.goneAt ?? (goneUris.has(item.uri) ? (known ? now : 0) : null);
    // Spotify can blank out the details of a song it removed, so the last known ones win over nothing.
    tracks[item.uri] = {
      name: item.name || known?.name || '',
      artists: (item.artists || []).map((a) => a.name).filter(Boolean).join(', ') || known?.artists || '',
      album: item.album?.name || known?.album || '',
      addedAt: item.addedAt || known?.addedAt || '',
      goneAt,
    };
  }
  const stillMissing = (prev?.missing ?? []).filter((m) => !tracks[m.uri] && now - m.at < PW_MISSING_KEEP_MS);
  const newlyMissing = Object.entries(prev?.tracks ?? {})
    .filter(([uri]) => !tracks[uri])
    .map(([uri, track]) => ({ ...track, uri, at: now }));
  return { uri: playlist.uri, name: playlist.name, scannedAt: now, tracks, missing: [...newlyMissing, ...stillMissing] };
}

/**
 * The songs a snapshot recorded as changed at its own check.
 * @param {Snapshot} snapshot
 * @returns {{gone: string[], missing: string[]}}
 */
function pwChanges(snapshot) {
  return {
    gone: Object.keys(snapshot.tracks).filter((uri) => snapshot.tracks[uri].goneAt === snapshot.scannedAt).sort(),
    missing: snapshot.missing.filter((m) => m.at === snapshot.scannedAt).map((m) => m.uri).sort(),
  };
}

/**
 * The playlists to check now: never checked, or not in the last day.
 * @param {Array<{uri: string, name: string}>} playlists
 * @param {Map<string, Snapshot>} snapshots
 * @param {number} now
 * @returns {Array<{uri: string, name: string}>}
 */
function pwDue(playlists, snapshots, now) {
  return playlists.filter(({ uri }) => {
    const scannedAt = snapshots.get(uri)?.scannedAt;
    return scannedAt === undefined || now - scannedAt >= PW_DAY_MS || scannedAt > now;
  });
}

/**
 * The user's own playlists in the library, folders included.
 * @param {Object|null} node RootlistAPI.getContents() result
 * @returns {Array<{uri: string, name: string}>}
 */
function pwOwnPlaylists(node) {
  if (!node || typeof node !== 'object') return [];
  const own = node.type === 'playlist' && node.isOwnedBySelf && node.uri ? [{ uri: node.uri, name: node.name || '' }] : [];
  return [...own, ...(node.items || []).flatMap(pwOwnPlaylists)];
}

/**
 * Groups songs by playlist for the report, the most recent change first.
 * @param {Snapshot[]} snapshots
 * @param {'gone'|'missing'} kind
 * @returns {Array<{name: string, latest: number, songs: Array<{uri: string, name: string, artists: string, album: string, addedAt: string, at: number}>}>}
 */
function pwGroups(snapshots, kind) {
  return snapshots
    .map((snapshot) => {
      const songs = kind === 'missing'
        ? [...snapshot.missing]
        : Object.entries(snapshot.tracks)
          .filter(([, track]) => track.goneAt !== null)
          .map(([uri, track]) => ({ ...track, uri, at: track.goneAt }));
      songs.sort((a, b) => b.at - a.at || a.name.localeCompare(b.name));
      return { name: snapshot.name, latest: songs[0]?.at ?? 0, songs };
    })
    .filter((group) => group.songs.length)
    .sort((a, b) => b.latest - a.latest || a.name.localeCompare(b.name));
}

/**
 * @param {number} n
 * @param {string} noun
 * @returns {string}
 */
function pwCount(n, noun) {
  return `${n} ${noun}${n === 1 ? '' : 's'}`;
}

/**
 * Describes how long ago something happened.
 * @param {number} ms
 * @returns {string}
 */
function pwAgo(ms) {
  const minutes = Math.floor(ms / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${pwCount(minutes, 'minute')} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${pwCount(hours, 'hour')} ago`;
  return `${pwCount(Math.floor(hours / 24), 'day')} ago`;
}
//#endregion

//#region Storage
/**
 * Parses the stored config, merged over defaults.
 * @param {string|null} raw
 * @returns {{enabled: boolean, notify: boolean}}
 */
function pwParseConfig(raw) {
  const config = { ...PW_DEFAULT_CONFIG };
  try {
    const parsed = raw ? JSON.parse(raw) : null;
    for (const key of Object.keys(config)) {
      if (typeof parsed?.[key] === 'boolean') config[key] = parsed[key];
    }
  } catch {}
  return config;
}

/**
 * Opens the database. Snapshots of a few thousand songs don't fit in localStorage.
 * @returns {Promise<IDBDatabase>}
 */
function pwOpenDb() {
  pwDbPromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(PW_DB_NAME, PW_DB_VERSION);
    request.onupgradeneeded = () => request.result.createObjectStore(PW_STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      pwDbPromise = null;
      reject(request.error);
    };
  });
  return pwDbPromise;
}

/**
 * Runs one request in its own transaction and waits until it is saved.
 * @template T
 * @param {IDBTransactionMode} mode
 * @param {(store: IDBObjectStore) => IDBRequest<T>} run
 * @returns {Promise<T>}
 */
async function pwStore(mode, run) {
  const db = await pwOpenDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(PW_STORE, mode);
    const request = run(transaction.objectStore(PW_STORE));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

/**
 * Snapshots are keyed by [username, playlist URI], so accounts sharing a computer stay apart.
 * @param {string} username
 * @returns {Promise<Map<string, Snapshot>>}
 */
async function pwLoadSnapshots(username) {
  const all = await pwStore('readonly', (store) => store.getAll(IDBKeyRange.bound([username], [username, []])));
  return new Map(all.map((snapshot) => [snapshot.uri, snapshot]));
}

/** Forgets every song listed as no longer in a playlist. */
async function pwClearMissing() {
  const { username } = await Spicetify.Platform.UserAPI.getUser();
  for (const snapshot of (await pwLoadSnapshots(username)).values()) {
    if (snapshot.missing.length) await pwStore('readwrite', (store) => store.put({ ...snapshot, missing: [] }, [username, snapshot.uri]));
  }
}
//#endregion

//#region Reading Spotify
/**
 * @param {number} ms
 * @returns {Promise<void>}
 */
function pwSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Reads every item of a playlist. Throws rather than return part of one.
 * @param {string} uri
 * @returns {Promise<Object[]>}
 */
async function pwReadItems(uri) {
  if (!navigator.onLine) throw new Error('Offline');
  const { items, totalLength } = await Spicetify.Platform.PlaylistAPI.getContents(uri);
  if (!Array.isArray(items) || items.length !== totalLength) throw new Error(`Read ${items?.length} of ${totalLength} items`);
  return items;
}

/**
 * Asks Spotify why songs are unplayable.
 * @param {string[]} uris
 * @returns {Promise<Set<string>>} The ones that left the catalogue.
 */
async function pwFindGone(uris) {
  const gone = new Set();
  for (let i = 0; i < uris.length; i += PW_REASON_BATCH) {
    const batch = uris.slice(i, i + PW_REASON_BATCH);
    let unsubscribe;
    let timer;
    try {
      const answers = await new Promise((resolve, reject) => {
        timer = setTimeout(() => reject(new Error('Spotify did not say why songs are unplayable')), PW_REASON_TIMEOUT_MS);
        unsubscribe = Spicetify.Platform.PlayabilityAPI.subscribeToPlayability(batch, resolve);
      });
      for (const answer of answers) {
        if (answer && !answer.isPlayable && answer.playabilityRestriction === PW_NOT_IN_CATALOGUE) gone.add(answer.uri);
      }
    } finally {
      clearTimeout(timer);
      unsubscribe?.();
    }
  }
  return gone;
}

/**
 * Reads a playlist and builds its next snapshot.
 * @param {{uri: string, name: string}} playlist
 * @param {Snapshot|undefined} prev
 * @returns {Promise<Snapshot>}
 */
async function pwReadSnapshot(playlist, prev) {
  const items = await pwReadItems(playlist.uri);
  const goneUris = await pwFindGone(pwUnexplained(prev, items));
  return pwNextSnapshot(prev, playlist, items, goneUris, Date.now());
}

/**
 * Checks one playlist. A change has to show up in two reads before it is believed.
 * @param {{uri: string, name: string}} playlist
 * @param {Snapshot|undefined} prev
 * @returns {Promise<Snapshot>}
 */
async function pwCheckPlaylist(playlist, prev) {
  const first = await pwReadSnapshot(playlist, prev);
  const changes = pwChanges(first);
  if (!changes.gone.length && !changes.missing.length) return first;
  await pwSleep(PW_CONFIRM_MS);
  const second = await pwReadSnapshot(playlist, prev);
  if (JSON.stringify(pwChanges(second)) !== JSON.stringify(changes)) throw new Error('Two reads disagreed');
  return second;
}
//#endregion

//#region Checking
/**
 * Checks every playlist that is due, one at a time.
 * @param {boolean} everything Also check playlists already checked today.
 * @returns {Promise<{failed: number, newlyGone: number}>}
 */
async function pwRunCheck(everything) {
  const { username } = await Spicetify.Platform.UserAPI.getUser();
  const own = pwOwnPlaylists(await Spicetify.Platform.RootlistAPI.getContents());
  const playlists = [{ uri: `spotify:user:${username}:collection`, name: 'Liked Songs' }, ...own];
  pwWatchedCount = playlists.length;
  const snapshots = await pwLoadSnapshots(username);

  const now = Date.now();
  const watched = new Set(playlists.map(({ uri }) => uri));
  for (const { uri, scannedAt } of snapshots.values()) {
    if (!watched.has(uri) && now - scannedAt > PW_DROP_AFTER_MS) await pwStore('readwrite', (store) => store.delete([username, uri]));
  }

  const due = everything ? playlists : pwDue(playlists, snapshots, now);
  pwProgress = { done: 0, total: due.length };
  let failed = 0;
  const gone = new Set();
  for (const playlist of due) {
    pwOnProgress?.(false);
    try {
      const snapshot = await pwCheckPlaylist(playlist, snapshots.get(playlist.uri));
      await pwStore('readwrite', (store) => store.put(snapshot, [username, playlist.uri]));
      pwChanges(snapshot).gone.forEach((uri) => gone.add(uri));
    } catch (err) {
      // The old snapshot stays, so the playlist is still due and the next check compares against it.
      failed++;
      console.warn(`${PW_LOG} Couldn't check ${playlist.uri}`, err);
    }
    pwProgress.done++;
    await pwSleep(PW_PAUSE_MS);
  }
  return { failed, newlyGone: gone.size };
}

/**
 * Starts a check, or joins the one already running.
 * @param {boolean} everything
 * @returns {Promise<{failed: number, newlyGone: number}>}
 */
function pwStartCheck(everything) {
  pwCheck ??= pwRunCheck(everything)
    .then((result) => {
      pwLastError = null;
      if (result.newlyGone && pwConfig.notify) {
        Spicetify.showNotification(`${pwCount(result.newlyGone, 'song')} in your playlists left Spotify. Open Playlist Watch in your profile menu to see which.`, false, 8000);
      }
      return result;
    })
    .catch((err) => {
      pwLastError = String(err);
      console.error(`${PW_LOG} Check failed`, err);
      throw err;
    })
    .finally(() => {
      pwCheck = null;
      pwProgress = { done: 0, total: 0 };
      pwOnProgress?.(true);
    });
  return pwCheck;
}

/** Checks whatever is due, if daily checks are on and Spotify is online. */
function pwCheckIfDue() {
  if (pwConfig.enabled && navigator.onLine) pwStartCheck(false).catch(() => {});
}
//#endregion

//#region Report
/**
 * @param {string} tag
 * @param {string} className
 * @param {string} [text]
 * @returns {HTMLElement}
 */
function pwElement(tag, className, text) {
  const el = document.createElement(tag);
  el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

/**
 * @param {string} text
 * @param {() => void} onClick
 * @returns {HTMLButtonElement}
 */
function pwButton(text, onClick) {
  const button = pwElement('button', 'pw-button', text);
  button.type = 'button';
  button.addEventListener('click', onClick);
  return button;
}

/**
 * Formats a date for the report.
 * @param {number|string} date
 * @returns {string}
 */
function pwDate(date) {
  return new Date(date).toLocaleDateString(undefined, { dateStyle: 'medium' });
}

/**
 * One song in the report.
 * @param {{name: string, artists: string, album: string, addedAt: string, at: number}} song
 * @param {'gone'|'missing'} kind
 * @returns {HTMLElement}
 */
function pwSongRow(song, kind) {
  const row = pwElement('div', 'pw-row');
  const text = pwElement('div', 'pw-row-text');
  const title = pwElement('div', 'pw-row-title', song.name || 'Unknown song');
  const when = song.at ? `${kind === 'gone' ? 'Gone' : 'Missing'} since ${pwDate(song.at)}` : 'Gone before the first check';
  text.append(title, pwElement('div', 'pw-hint', [song.artists, when].filter(Boolean).join(' · ')));
  text.title = [song.album, song.addedAt && `added ${pwDate(song.addedAt)}`].filter(Boolean).join(', ');
  row.append(text);
  if (song.name) {
    row.append(pwButton('Search', () => {
      Spicetify.PopupModal.hide();
      Spicetify.Platform.History.push(`/search/${encodeURIComponent(`${song.name} ${song.artists}`.trim())}`);
    }));
  }
  return row;
}

/**
 * The songs of one playlist, folded unless something changed since the first check.
 * @param {ReturnType<typeof pwGroups>[number]} group
 * @param {'gone'|'missing'} kind
 * @returns {HTMLElement}
 */
function pwGroupElement(group, kind) {
  const details = pwElement('details', 'pw-group');
  details.open = kind === 'gone' && group.latest > 0;
  const summary = pwElement('summary', 'pw-group-name', group.name);
  summary.append(pwElement('span', 'pw-hint', ` · ${pwCount(group.songs.length, 'song')}`));
  details.append(summary, ...group.songs.slice(0, PW_MAX_ROWS).map((song) => pwSongRow(song, kind)));
  if (group.songs.length > PW_MAX_ROWS) details.append(pwElement('p', 'pw-hint', `And ${group.songs.length - PW_MAX_ROWS} more.`));
  return details;
}

/**
 * A settings checkbox.
 * @param {'enabled'|'notify'} key
 * @param {string} text
 * @returns {HTMLLabelElement}
 */
function pwToggle(key, text) {
  const label = pwElement('label', 'pw-setting');
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = pwConfig[key];
  box.addEventListener('change', () => {
    pwConfig = { ...pwConfig, [key]: box.checked };
    Spicetify.LocalStorage.set(PW_CONFIG_KEY, JSON.stringify(pwConfig));
  });
  label.append(pwElement('span', '', text), box);
  return label;
}

/**
 * What the report says about the last or running check.
 * @param {Snapshot[]} snapshots
 * @returns {string}
 */
function pwStatusText(snapshots) {
  if (pwCheck) return pwProgress.total ? `Checking ${Math.min(pwProgress.done + 1, pwProgress.total)} of ${pwCount(pwProgress.total, 'playlist')}…` : 'Checking…';
  if (!snapshots.length) return 'Nothing checked yet. The first check records what is in your playlists now, and later ones compare against it.';
  const last = Math.max(...snapshots.map((s) => s.scannedAt));
  return `Watching ${pwCount(snapshots.length, 'playlist')}. Last checked ${pwAgo(Date.now() - last)}.`;
}

/** Opens the report: status, options, and the songs that left Spotify or a playlist. */
function pwOpenReport() {
  const status = pwElement('p', 'pw-hint');
  status.setAttribute('role', 'status');
  const check = pwButton('Check now', () => {
    if (!navigator.onLine) {
      Spicetify.showNotification("Spotify is offline, so playlists can't be checked", true);
      return;
    }
    pwStartCheck(true).then(
      ({ failed }) => failed && Spicetify.showNotification(`${pwCount(failed, 'playlist')} couldn't be checked. Playlist Watch will try again later.`, true),
      () => Spicetify.showNotification("Couldn't check your playlists", true),
    );
    refreshStatus();
  });
  const top = pwElement('div', 'pw-top');
  top.append(status, check);
  const lists = pwElement('div', 'pw-lists');
  const clear = pwButton('Clear this list', async () => {
    await pwClearMissing();
    refresh();
  });

  /** @type {Snapshot[]} */
  let snapshots = [];
  const refreshStatus = () => {
    status.textContent = pwStatusText(snapshots);
    check.disabled = Boolean(pwCheck);
    // A running check would save the list it read before the clear.
    clear.disabled = Boolean(pwCheck);
  };
  const section = (kind, title, hint) => {
    const groups = pwGroups(snapshots, kind);
    const total = groups.reduce((sum, group) => sum + group.songs.length, 0);
    const heading = pwElement('h3', 'pw-heading', `${title} (${total})`);
    return [heading, pwElement('p', 'pw-hint', total ? hint : 'None.'), ...groups.map((group) => pwGroupElement(group, kind))];
  };
  const refresh = async () => {
    try {
      const { username } = await Spicetify.Platform.UserAPI.getUser();
      snapshots = [...(await pwLoadSnapshots(username)).values()];
    } catch (err) {
      console.error(`${PW_LOG} Couldn't read the saved playlists`, err);
      status.textContent = "Couldn't read the saved playlists.";
      return;
    }
    refreshStatus();
    if (!snapshots.length) return;
    lists.replaceChildren(
      ...section('gone', 'No longer on Spotify', 'Still in your playlist, but Spotify no longer has them in your country. Search may find another version.'),
      ...section('missing', 'No longer in a playlist', 'Left a playlist in the last 90 days, including songs you removed yourself.'),
    );
    if (snapshots.some((s) => s.missing.length)) lists.append(clear);
  };

  const body = pwElement('div', 'pw-body');
  // PopupModal closes on clicks outside it, and a button that was just redrawn counts as outside.
  body.addEventListener('click', (event) => event.stopPropagation());
  body.append(top, pwToggle('enabled', 'Check my playlists every day'), pwToggle('notify', 'Notify me when songs leave Spotify'), lists);
  const root = pwElement('div', 'pw-report');
  root.append(body);
  root.insertAdjacentHTML('beforeend', sharedFooterHtml(EXT));
  Spicetify.PopupModal.display({ title: 'Playlist Watch', content: root, isLarge: true });

  pwOnProgress = (finished) => {
    if (!root.isConnected) pwOnProgress = null;
    else if (finished) refresh();
    else refreshStatus();
  };
  refresh();
}
//#endregion

//#region Styles
/** Adds the extension's stylesheet once. */
function pwInjectStyles() {
  if (document.getElementById('pw-styles')) return;
  const style = document.createElement('style');
  style.id = 'pw-styles';
  style.textContent = `
    .pw-report, .pw-body, .pw-lists { display: flex; flex-direction: column; gap: 12px; color: var(--spice-text); }
    .pw-lists > .pw-button { align-self: flex-start; }
    .pw-top, .pw-setting, .pw-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
    .pw-hint { margin: 0; color: var(--spice-subtext); font-size: 0.875rem; font-weight: 400; }
    .pw-heading { margin: 12px 0 0; font-size: 1rem; }
    .pw-setting input { accent-color: var(--spice-button); width: 16px; height: 16px; }
    .pw-group-name { padding: 6px 0; font-weight: 700; cursor: pointer; }
    .pw-row { padding: 6px 8px 6px 16px; border-radius: 4px; }
    .pw-row:hover { background: rgba(var(--spice-rgb-text), 0.1); }
    .pw-row-text { min-width: 0; }
    .pw-row-title, .pw-row .pw-hint { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .pw-button {
      flex-shrink: 0;
      padding: 4px 12px;
      border: 1px solid rgba(var(--spice-rgb-subtext), 0.5);
      border-radius: 999px;
      background: transparent;
      color: var(--spice-text);
      font: inherit;
      font-size: 0.8125rem;
      font-weight: 700;
      cursor: pointer;
    }
    .pw-button:hover:not(:disabled) { border-color: var(--spice-text); }
    .pw-button:disabled { opacity: 0.5; cursor: default; }

    /* Spicetify's isLarge PopupModal can fill the viewport whatever the content; cap only ours. */
    .main-embedWidgetGenerator-container:has(.pw-report) {
      height: auto !important;
      max-height: min(80vh, 720px) !important;
    }
    .main-trackCreditsModal-mainSection:has(.pw-report) { overflow-y: auto !important; }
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
function pwReady() {
  const platform = Spicetify?.Platform;
  return Boolean(
    Spicetify?.LocalStorage &&
    Spicetify?.Menu?.Item &&
    Spicetify?.PopupModal &&
    platform?.UserAPI &&
    platform?.RootlistAPI &&
    platform?.PlaylistAPI &&
    platform?.PlayabilityAPI
  );
}

/**
 * Exposes the extension's state to spicetify-compat's `check`
 * (https://github.com/yusufaf/spicetify-extensions/tree/main/tools/compat#health-hook-contract).
 * It draws nothing on Spotify's pages, so the anchor is the number of playlists it found to watch.
 */
function pwRegisterHealthHook() {
  (window.__spicetifyHealth ??= {})['playlist-watch'] = () => ({
    ready: true,
    anchors: { playlists: pwWatchedCount },
    errors: pwLastError ? [pwLastError] : [],
  });
}

/** Waits for Spicetify, then adds the menu entry and schedules the checks. */
async function pwMain() {
  while (!pwReady()) {
    await pwSleep(100);
  }
  console.log(`${PW_LOG} Starting...`);
  pwConfig = pwParseConfig(Spicetify.LocalStorage.get(PW_CONFIG_KEY));
  pwInjectStyles();
  new Spicetify.Menu.Item('Playlist Watch', false, pwOpenReport).register();
  setTimeout(pwCheckIfDue, PW_START_DELAY_MS);
  setInterval(pwCheckIfDue, PW_POLL_MS);
  pwRegisterHealthHook();
  console.log(`${PW_LOG} Initialized`);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    PW_DAY_MS,
    pwUnexplained,
    pwNextSnapshot,
    pwChanges,
    pwDue,
    pwOwnPlaylists,
    pwGroups,
    pwAgo,
    pwParseConfig,
  };
} else {
  pwMain();
}
//#endregion

})();
