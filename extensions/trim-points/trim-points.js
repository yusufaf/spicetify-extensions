// NAME: Trim Points
// AUTHOR: yusufaf
// x-release-please-start-version
// VERSION: 0.0.0
// x-release-please-end-version
// DESCRIPTION: Save a start and end point for any track, and Spotify skips the rest every time it plays

(function () {
'use strict';

// Marketplace and the Extensions folder can both load this file; only the first copy runs.
// Node (unit tests) has no window, and needs the exports at the bottom.
if (typeof window !== 'undefined') {
  if (window.__trimPointsActive) {
    console.info('[Trim Points] Another copy is already running; skipping this one.');
    return;
  }
  window.__trimPointsActive = true;
}

//#region Constants
/** Read by the shared footer. release-please keeps `version` in sync with the VERSION banner. */
const EXT = {
  name: 'Trim Points',
  slug: 'trim-points',
  // x-release-please-start-version
  version: '0.0.0',
  // x-release-please-end-version
  footerPrefix: 'tp-settings',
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

const TP_LOG = '[Trim Points]';
const TP_DATA_KEY = 'trim-points-data';
const TP_CONFIG_KEY = 'trim-points-config';
const TP_DATA_BACKUP_KEY = 'trim-points-data-backup';
const TP_DATA_VERSION = 1;
const TP_DEFAULT_CONFIG = { enabled: true, showMarkers: true };
/** An end point this close to the track's own end is dropped: a late skip would land on the wrong track. */
const TP_END_GUARD_MS = 2000;
/** How far position may get ahead of elapsed time and still count as playback rather than a manual seek. */
const TP_DRIFT_MS = 1000;
/** Jumping back to within this much of the beginning restarts the track, as the Previous button does. */
const TP_RESTART_MS = 1000;
/** Seeks take up to about 1.2 s to show in the player state. */
const TP_SETTLE_MS = 1500;
//#endregion

//#region State
let tpData = { version: TP_DATA_VERSION, trims: {} };
let tpConfig = { ...TP_DEFAULT_CONFIG };
/**
 * The playback being watched. `prev` is null until its first settled position is seen, and
 * `at` (when that was) is null after a pause.
 * Nothing is decided before `holdUntil`, so a seek or skip can take effect first.
 * @type {{id: string|null, prev: number|null, at: number|null, holdUntil: number}}
 */
let tpPlay = { id: null, prev: null, at: null, holdUntil: 0 };
let tpLastError = null;
//#endregion

//#region Trim Logic
/**
 * @typedef {{start: number, end: number|null, name: string, artists: string, duration: number, updatedAt: number}} Trim
 * Times are milliseconds. `start` 0 means no start point, `end` null means no end point.
 */

/**
 * Decides what to do at one playback step.
 *
 * @param {Object} step
 * @param {number|null} step.prev Position at the last step, or null if this playback just began.
 * @param {number} step.pos Position now.
 * @param {number} step.elapsed Playing time since the last step, 0 after a pause.
 * @param {{start: number, end: number|null}} step.trim
 * @param {boolean} step.repeatOne
 * @returns {'none'|'seek'|'next'} 'seek' jumps to `trim.start`.
 */
function tpNextAction({ prev, pos, elapsed, trim, repeatOne }) {
  const restarted = prev === null || (pos < TP_RESTART_MS && prev - pos > TP_RESTART_MS);
  if (restarted) return pos < trim.start ? 'seek' : 'none';

  const crossedEnd = trim.end !== null && prev < trim.end && pos >= trim.end;
  // Playback never gets ahead of the clock, however late the timer. A drag does.
  const played = pos - prev <= elapsed + TP_DRIFT_MS;
  if (!crossedEnd || !played) return 'none';
  return repeatOne ? 'seek' : 'next';
}

/**
 * Parses "1:23", "83", "1:02:03" or "1:23.5" to milliseconds, in the tenths tpFormatTime shows.
 * @param {string} text
 * @returns {number|null} null when it isn't a time.
 */
function tpParseTime(text) {
  const match = /^(?:(?:(\d+):)?(\d+):)?(\d+(?:\.\d{1,3})?)$/.exec(String(text).trim());
  if (!match) return null;
  const [, hours, minutes, seconds] = match;
  if (minutes !== undefined && Number(seconds) >= 60) return null;
  if (hours !== undefined && Number(minutes) >= 60) return null;
  return Math.round(((Number(hours || 0) * 60 + Number(minutes || 0)) * 60 + Number(seconds)) * 10) * 100;
}

/**
 * Formats milliseconds as m:ss or h:mm:ss, keeping tenths when there are any.
 * @param {number} ms
 * @returns {string}
 */
function tpFormatTime(ms) {
  const tenths = Math.round(ms / 100);
  const total = Math.floor(tenths / 10);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, '0');
  const fraction = tenths % 10 ? `.${tenths % 10}` : '';
  return hours
    ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}${fraction}`
    : `${minutes}:${seconds}${fraction}`;
}

/**
 * Explains why a pair of points can't be saved.
 * @param {number} start
 * @param {number|null} end
 * @param {number} duration 0 when unknown.
 * @returns {string|null} null when the pair is fine.
 */
function tpTrimProblem(start, end, duration) {
  if (duration && start >= duration) return `The start must be before the track ends (${tpFormatTime(duration)}).`;
  if (duration && end !== null && end > duration) return `The end can't be after the track ends (${tpFormatTime(duration)}).`;
  if (duration && end !== null && end > duration - TP_END_GUARD_MS) return 'An end in the last 2 seconds has no effect. Leave it empty to play to the end.';
  if (end !== null && end - start < 1000) return 'The end must be at least a second after the start.';
  return null;
}

/**
 * The trim to apply to a playback, without an end point too close to the track's own end.
 * @param {{start: number, end: number|null}|null} trim
 * @param {number} duration
 * @returns {{start: number, end: number|null}|null} null when nothing is left to do.
 */
function tpEffectiveTrim(trim, duration) {
  if (!trim) return null;
  const start = duration && trim.start >= duration ? 0 : trim.start;
  const end = trim.end !== null && duration && trim.end > duration - TP_END_GUARD_MS ? null : trim.end;
  return start || end !== null ? { start, end } : null;
}

/**
 * Finds the trim for a playing item. Spotify can play a relinked copy of the track in the row;
 * `save_track.uri` then holds the row's own URI.
 * @param {Object<string, Trim>} trims
 * @param {{uri?: string, metadata?: Object}|null|undefined} item
 * @returns {Trim|null}
 */
function tpFindTrim(trims, item) {
  if (!item) return null;
  return trims[item.uri] ?? trims[item.metadata?.['save_track.uri']] ?? null;
}
//#endregion

//#region Storage
/**
 * Whether a stored trim has the shape the extension relies on.
 * @param {any} t
 * @returns {boolean}
 */
function tpIsValidTrim(t) {
  return Boolean(t) && typeof t === 'object'
    && Number.isFinite(t.start) && t.start >= 0
    && (t.end === null || (Number.isFinite(t.end) && t.end > t.start))
    && typeof t.name === 'string' && typeof t.artists === 'string'
    && Number.isFinite(t.duration);
}

/**
 * Parses the stored trims, dropping entries with the wrong shape.
 * @param {string|null} raw
 * @returns {{data: {version: number, trims: Object<string, Trim>}, corrupt: boolean, dropped: number}}
 */
function tpParseData(raw) {
  const empty = () => ({ version: TP_DATA_VERSION, trims: {} });
  if (raw == null) return { data: empty(), corrupt: false, dropped: 0 };
  try {
    const trims = JSON.parse(raw)?.trims;
    if (!trims || typeof trims !== 'object' || Array.isArray(trims)) return { data: empty(), corrupt: true, dropped: 0 };
    const kept = Object.fromEntries(Object.entries(trims).filter(([, t]) => tpIsValidTrim(t)));
    return {
      data: { version: TP_DATA_VERSION, trims: kept },
      corrupt: false,
      dropped: Object.keys(trims).length - Object.keys(kept).length,
    };
  } catch {
    return { data: empty(), corrupt: true, dropped: 0 };
  }
}

/**
 * Parses the stored config, merged over defaults.
 * @param {string|null} raw
 * @returns {{enabled: boolean, showMarkers: boolean}}
 */
function tpParseConfig(raw) {
  const config = { ...TP_DEFAULT_CONFIG };
  try {
    const parsed = raw ? JSON.parse(raw) : null;
    for (const key of Object.keys(config)) {
      if (typeof parsed?.[key] === 'boolean') config[key] = parsed[key];
    }
  } catch {}
  return config;
}

/** Loads data and config into module state, backing up unreadable data first. */
function tpLoad() {
  const raw = Spicetify.LocalStorage.get(TP_DATA_KEY);
  const { data, corrupt, dropped } = tpParseData(raw);
  if (corrupt || dropped) {
    Spicetify.LocalStorage.set(TP_DATA_BACKUP_KEY, raw);
    console.warn(`${TP_LOG} Some stored trims were unreadable and were skipped; the original is kept in ${TP_DATA_BACKUP_KEY}`);
  }
  tpData = data;
  tpConfig = tpParseConfig(Spicetify.LocalStorage.get(TP_CONFIG_KEY));
}

/** Writes trims to storage. */
function tpSaveData() {
  Spicetify.LocalStorage.set(TP_DATA_KEY, JSON.stringify(tpData));
}

/** Writes config to storage. */
function tpSaveConfig() {
  Spicetify.LocalStorage.set(TP_CONFIG_KEY, JSON.stringify(tpConfig));
}

/**
 * Saves or, with null, removes a track's trim.
 * @param {string} uri
 * @param {Trim|null} trim
 */
function tpSetTrim(uri, trim) {
  const { [uri]: _old, ...rest } = tpData.trims;
  tpData = { ...tpData, trims: trim ? { ...rest, [uri]: trim } : rest };
  tpSaveData();
  tpRenderMarkers();
}
//#endregion

//#region Playback
/**
 * Whether this computer is the one playing. Unknown counts as yes.
 * @returns {boolean}
 */
function tpIsLocalPlayback() {
  const device = Spicetify.Platform.ConnectAPI?.getState?.()?.activeDevice;
  return device ? device.isLocal !== false : true;
}

/**
 * One playback step. Runs on every progress event.
 *
 * A playback is identified by `playbackId`, because `songchange` doesn't fire when
 * repeat-one loops or the same track plays twice in a row.
 */
function tpStep() {
  const player = Spicetify.Platform.PlayerAPI;
  const state = player._state;
  const item = state?.item;
  if (!item || state.isPaused) return;

  if (state.playbackId !== tpPlay.id) {
    tpPlay = { id: state.playbackId, prev: null, at: null, holdUntil: 0 };
    tpRenderMarkers();
  }
  // Positions are unreliable while buffering: a seek during a repeat-one loop can report 0.
  const now = performance.now();
  if (state.isBuffering || now < tpPlay.holdUntil) return;

  const pos = Spicetify.Player.getProgress();
  const { prev, at } = tpPlay;
  tpPlay.prev = pos;
  tpPlay.at = now;
  // Checked after recording the position, so turning trimming on mid-track doesn't act on an old one.
  if (!tpConfig.enabled || !tpIsLocalPlayback()) return;
  const trim = tpEffectiveTrim(tpFindTrim(tpData.trims, item), Spicetify.Player.getDuration());
  if (!trim) return;
  // Spotify can draw the bar late, or redraw it without the markers.
  if (tpConfig.showMarkers && !document.querySelector('.tp-marker')) tpRenderMarkers();

  const elapsed = at === null ? 0 : now - at;
  const action = tpNextAction({ prev, pos, elapsed, trim, repeatOne: Spicetify.Player.getRepeat() === 2 });
  if (action === 'none') return;
  tpPlay.holdUntil = now + TP_SETTLE_MS;
  if (action === 'seek') {
    tpPlay.prev = trim.start;
    player.seekTo(trim.start);
  } else {
    player.skipToNext();
  }
}

/** Forgets when the last step ran: progress events stop during a pause, so the gap isn't playing time. */
function tpOnPlayPause() {
  tpPlay.at = null;
}

/** Runs tpStep without letting an error reach Spicetify's event loop. */
function tpOnProgress() {
  try {
    tpStep();
  } catch (err) {
    if (tpLastError !== String(err)) console.error(`${TP_LOG} Couldn't apply a trim`, err);
    tpLastError = String(err);
  }
}
//#endregion

//#region Progress Bar Markers
/** Draws the playing track's points on the progress bar. Decoration only: trimming works without it. */
function tpRenderMarkers() {
  try {
    document.querySelectorAll('.tp-marker').forEach((el) => el.remove());
    if (!tpConfig.enabled || !tpConfig.showMarkers) return;
    const item = Spicetify.Platform.PlayerAPI._state?.item;
    const duration = Spicetify.Player.getDuration();
    const trim = tpEffectiveTrim(tpFindTrim(tpData.trims, item), duration);
    const bar = document.querySelector('[data-testid="playback-progressbar"] [data-testid="progress-bar"]');
    if (!trim || !bar || !duration) return;
    for (const ms of [trim.start || null, trim.end]) {
      if (ms === null) continue;
      const marker = document.createElement('div');
      marker.className = 'tp-marker';
      marker.style.left = `${(ms / duration) * 100}%`;
      bar.append(marker);
    }
  } catch (err) {
    console.warn(`${TP_LOG} Couldn't draw the progress bar markers`, err);
  }
}
//#endregion

//#region Editor
/**
 * Reads a local file's details from its URI: spotify:local:<artist>:<album>:<title>:<seconds>.
 * @param {string} uri
 * @returns {{name: string, artists: string, duration: number}}
 */
function tpLocalTrackInfo(uri) {
  const decode = (part) => {
    try {
      return decodeURIComponent((part || '').replace(/\+/g, ' '));
    } catch {
      return part;
    }
  };
  const [artist, , title, seconds] = uri.split(':').slice(2);
  return { name: decode(title) || 'Local file', artists: decode(artist), duration: (Number(seconds) || 0) * 1000 };
}

/**
 * Name, artists and duration of a track, from the player, the URI (local files) or Spotify.
 * @param {string} uri
 * @returns {Promise<{name: string, artists: string, duration: number}>}
 */
async function tpTrackInfo(uri) {
  const playing = Spicetify.Player.data?.item;
  if (playing?.uri === uri) {
    return {
      name: playing.name,
      artists: (playing.artists || []).map((a) => a.name).join(', '),
      duration: Spicetify.Player.getDuration(),
    };
  }
  if (uri.startsWith('spotify:local:')) return tpLocalTrackInfo(uri);
  const { data } = await Spicetify.GraphQL.Request(Spicetify.GraphQL.Definitions.getTrack, { uri });
  const track = data.trackUnion;
  const artists = [...(track.firstArtist?.items || []), ...(track.otherArtists?.items || [])];
  return {
    name: track.name,
    artists: artists.map((a) => a.profile.name).join(', '),
    duration: track.duration?.totalMilliseconds || 0,
  };
}

/**
 * @param {string} text
 * @param {() => void} onClick
 * @param {boolean} [primary]
 * @returns {HTMLButtonElement}
 */
function tpButton(text, onClick, primary = false) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = primary ? 'tp-button tp-button--primary' : 'tp-button';
  button.textContent = text;
  button.addEventListener('click', onClick);
  return button;
}

/**
 * Opens the editor for one track.
 * @param {string} uri
 * @param {() => void} [onDone] Opened once the editor closes through one of its buttons.
 */
async function tpOpenEditor(uri, onDone) {
  const saved = tpData.trims[uri] ?? null;
  let info = saved;
  try {
    info = await tpTrackInfo(uri);
  } catch (err) {
    console.error(`${TP_LOG} Couldn't look up ${uri}`, err);
    if (!saved) {
      Spicetify.showNotification("Couldn't load that track", true);
      return;
    }
  }

  const length = info.duration ? tpFormatTime(Math.floor(info.duration / 1000) * 1000) : '';
  const track = document.createElement('p');
  track.className = 'tp-hint';
  track.textContent = [info.name, info.artists, length].filter(Boolean).join(' · ');

  const field = (label, value, placeholder) => {
    const row = document.createElement('div');
    row.className = 'tp-field';
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'tp-input';
    input.id = `tp-${label.toLowerCase()}`;
    input.value = value;
    input.placeholder = placeholder;
    const name = document.createElement('label');
    name.htmlFor = input.id;
    name.textContent = label;
    const use = tpButton('Use current position', () => {
      if (tpFindTrim({ [uri]: true }, Spicetify.Platform.PlayerAPI._state?.item) === null) {
        Spicetify.showNotification('Play this track first to use its position', true);
        return;
      }
      input.value = tpFormatTime(Spicetify.Player.getProgress());
    });
    row.append(name, input, use);
    return { row, input };
  };
  const start = field('Start', saved?.start ? tpFormatTime(saved.start) : '', '0:00');
  const end = field('End', saved && saved.end !== null ? tpFormatTime(saved.end) : '', length);

  const error = document.createElement('p');
  error.className = 'tp-error';
  error.setAttribute('role', 'alert');

  const close = () => {
    Spicetify.PopupModal.hide();
    // A PopupModal opened in the same tick as another closes doesn't show.
    if (onDone) setTimeout(onDone, 0);
  };
  const clear = () => {
    tpSetTrim(uri, null);
    Spicetify.showNotification(`Trim cleared for ${info.name}`);
    close();
  };
  const save = () => {
    const startText = start.input.value.trim();
    const endText = end.input.value.trim();
    const startMs = startText ? tpParseTime(startText) : 0;
    const endMs = endText ? tpParseTime(endText) : null;
    if (startMs === null || (endText && endMs === null)) {
      error.textContent = 'Write times as minutes and seconds, like 1:23.';
      return;
    }
    if (!startMs && endMs === null) {
      if (saved) clear();
      else close();
      return;
    }
    const problem = tpTrimProblem(startMs, endMs, info.duration);
    if (problem) {
      error.textContent = problem;
      return;
    }
    tpSetTrim(uri, { start: startMs, end: endMs, name: info.name, artists: info.artists, duration: info.duration, updatedAt: Date.now() });
    Spicetify.showNotification(`Trim saved for ${info.name}`);
    close();
  };

  const actions = document.createElement('div');
  actions.className = 'tp-actions';
  if (saved) actions.append(tpButton('Clear', clear));
  actions.append(tpButton('Cancel', close), tpButton('Save', save, true));

  const root = document.createElement('div');
  root.className = 'tp-editor';
  root.addEventListener('input', () => {
    error.textContent = '';
  });
  root.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.isComposing && event.target.matches('input')) save();
  });
  root.append(track, start.row, end.row, error, actions);
  Spicetify.PopupModal.display({ title: 'Trim points', content: root });
}

/** Registers the right-click entry for tracks and local files. */
function tpRegisterContextMenu() {
  new Spicetify.ContextMenu.Item(
    'Set trim points…',
    ([uri]) => tpOpenEditor(uri),
    (uris) => uris.length === 1 && (Spicetify.URI.isTrack(uris[0]) || uris[0].startsWith('spotify:local:')),
    'clock',
  ).register();
}
//#endregion

//#region Settings
/** Opens the settings modal: options and the list of trimmed tracks. */
function tpOpenSettings() {
  const toggle = (key, text) => {
    const label = document.createElement('label');
    label.className = 'tp-setting';
    const span = document.createElement('span');
    span.textContent = text;
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = tpConfig[key];
    box.addEventListener('change', () => {
      tpConfig = { ...tpConfig, [key]: box.checked };
      tpSaveConfig();
      tpRenderMarkers();
    });
    label.append(span, box);
    return label;
  };

  const heading = document.createElement('h3');
  heading.className = 'tp-heading';
  heading.textContent = 'Trimmed tracks';
  const list = document.createElement('div');
  list.className = 'tp-list';
  // PopupModal closes on clicks outside it, and a button whose row was just deleted counts as outside.
  list.addEventListener('click', (event) => event.stopPropagation());
  const render = () => {
    const entries = Object.entries(tpData.trims).sort(([, a], [, b]) => a.name.localeCompare(b.name));
    list.replaceChildren();
    if (!entries.length) {
      const empty = document.createElement('p');
      empty.className = 'tp-hint';
      empty.textContent = 'Nothing trimmed yet. Right-click a track and choose "Set trim points…".';
      list.append(empty);
    }
    for (const [uri, trim] of entries) {
      const name = document.createElement('span');
      name.className = 'tp-row-name';
      name.textContent = trim.artists ? `${trim.name} · ${trim.artists}` : trim.name;
      name.title = name.textContent;
      const range = document.createElement('span');
      range.className = 'tp-hint';
      range.textContent = `${tpFormatTime(trim.start)} to ${trim.end === null ? 'end' : tpFormatTime(trim.end)}`;
      const row = document.createElement('div');
      row.className = 'tp-row';
      row.append(
        name,
        range,
        tpButton('Edit', () => {
          Spicetify.PopupModal.hide();
          setTimeout(() => tpOpenEditor(uri, tpOpenSettings), 0);
        }),
        tpButton('Delete', () => {
          tpSetTrim(uri, null);
          render();
        }),
      );
      list.append(row);
    }
  };
  render();

  const root = document.createElement('div');
  root.className = 'tp-editor tp-settings';
  root.append(toggle('enabled', 'Apply trim points'), toggle('showMarkers', 'Show points on the progress bar'), heading, list);
  root.insertAdjacentHTML('beforeend', sharedFooterHtml(EXT));
  Spicetify.PopupModal.display({ title: 'Trim Points', content: root, isLarge: true });
}

/** Adds "Trim Points" to the profile menu. */
function tpRegisterSettings() {
  if (!Spicetify.Menu?.Item) return;
  new Spicetify.Menu.Item('Trim Points', false, tpOpenSettings).register();
}
//#endregion

//#region Styles
/** Adds the extension's stylesheet once. */
function tpInjectStyles() {
  if (document.getElementById('tp-styles')) return;
  const style = document.createElement('style');
  style.id = 'tp-styles';
  style.textContent = `
    .tp-marker {
      position: absolute;
      top: 50%;
      width: 3px;
      height: 12px;
      border-radius: 2px;
      background: var(--spice-text);
      transform: translate(-50%, -50%);
      pointer-events: none;
      z-index: 1;
    }
    .tp-editor { display: flex; flex-direction: column; gap: 12px; color: var(--spice-text); }
    .tp-hint { margin: 0; color: var(--spice-subtext); font-size: 0.875rem; }
    .tp-error { margin: 0; min-height: 1.25em; color: var(--spice-notification-error, var(--spice-text)); font-size: 0.875rem; }
    .tp-field { display: grid; grid-template-columns: 48px 1fr auto; align-items: center; gap: 12px; }
    .tp-input {
      min-width: 0;
      padding: 8px 12px;
      border: 1px solid transparent;
      border-radius: 4px;
      background: rgba(var(--spice-rgb-text), 0.07);
      color: var(--spice-text);
      font: inherit;
    }
    .tp-input:focus { border-color: var(--spice-text); outline: none; }
    .tp-actions { display: flex; justify-content: flex-end; gap: 8px; }
    .tp-button {
      padding: 8px 20px;
      border: 1px solid rgba(var(--spice-rgb-subtext), 0.5);
      border-radius: 999px;
      background: transparent;
      color: var(--spice-text);
      font: inherit;
      font-weight: 700;
      cursor: pointer;
    }
    .tp-button:hover { border-color: var(--spice-text); }
    .tp-button--primary { border-color: var(--spice-button); background: var(--spice-button); color: var(--spice-main); }
    .tp-button--primary:hover { background: var(--spice-button-active); border-color: var(--spice-button-active); }
    .tp-field .tp-button, .tp-row .tp-button { padding: 4px 12px; font-size: 0.8125rem; }
    .tp-setting { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
    .tp-setting input { accent-color: var(--spice-button); width: 16px; height: 16px; }
    .tp-heading { margin: 8px 0 0; font-size: 1rem; }
    .tp-list { display: flex; flex-direction: column; max-height: min(45vh, 440px); overflow-y: auto; }
    .tp-row { display: flex; align-items: center; gap: 12px; padding: 6px 8px; border-radius: 4px; }
    .tp-row:hover { background: rgba(var(--spice-rgb-text), 0.1); }
    .tp-row .tp-hint { white-space: nowrap; }
    .tp-row-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

    /* Spicetify's isLarge PopupModal fills the viewport whatever the content; cap only ours. */
    .main-embedWidgetGenerator-container:has(.tp-settings) {
      height: auto !important;
      max-height: min(80vh, 720px) !important;
    }
    .main-trackCreditsModal-mainSection:has(.tp-settings) { overflow-y: auto !important; }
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
function tpReady() {
  return Boolean(
    Spicetify?.LocalStorage &&
    Spicetify?.Platform?.PlayerAPI?._state &&
    Spicetify?.Player?.addEventListener &&
    Spicetify?.ContextMenu &&
    Spicetify?.GraphQL?.Request &&
    Spicetify?.URI
  );
}

/**
 * Exposes the extension's state to spicetify-compat's `check`
 * (https://github.com/yusufaf/spicetify-extensions/tree/main/tools/compat#health-hook-contract).
 * The anchor is the progress bar the markers sit on, which is there on every route.
 */
function tpRegisterHealthHook() {
  (window.__spicetifyHealth ??= {})['trim-points'] = () => ({
    ready: true,
    anchors: {
      progressBar: document.querySelectorAll('[data-testid="playback-progressbar"] [data-testid="progress-bar"]').length,
    },
    errors: tpLastError ? [tpLastError] : [],
  });
}

/** Waits for Spicetify, then loads state and installs every hook. */
async function tpMain() {
  while (!tpReady()) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  console.log(`${TP_LOG} Starting...`);
  tpLoad();
  tpInjectStyles();
  Spicetify.Player.addEventListener('onprogress', tpOnProgress);
  Spicetify.Player.addEventListener('onplaypause', tpOnPlayPause);
  tpRegisterContextMenu();
  tpRegisterSettings();
  tpRenderMarkers();
  tpRegisterHealthHook();
  console.log(`${TP_LOG} Initialized`);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    tpNextAction,
    tpParseTime,
    tpFormatTime,
    tpTrimProblem,
    tpEffectiveTrim,
    tpFindTrim,
    tpParseData,
    tpParseConfig,
    tpLocalTrackInfo,
  };
} else {
  tpMain();
}
//#endregion

})();
