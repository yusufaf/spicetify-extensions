// NAME: Side Quests
// AUTHOR: yusufaf
// x-release-please-start-version
// VERSION: 0.1.0
// x-release-please-end-version
// DESCRIPTION: A few listening quests from your own library, daily and weekly, that complete themselves as you listen

(function () {
'use strict';

// Marketplace and the Extensions folder can both load this file; only the first copy runs.
// Node (unit tests) has no window, and needs the exports at the bottom.
if (typeof window !== 'undefined') {
  if (window.__sideQuestsActive) {
    console.info('[Side Quests] Another copy is already running; skipping this one.');
    return;
  }
  window.__sideQuestsActive = true;
}

//#region Constants
/** Read by the shared footer. release-please keeps `version` in sync with the VERSION banner. */
const EXT = {
  name: 'Side Quests',
  slug: 'side-quests',
  // x-release-please-start-version
  version: '0.1.0',
  // x-release-please-end-version
  footerPrefix: 'sq-window',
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

const SQ_LOG = '[Side Quests]';
const SQ_CONFIG_KEY = 'side-quests-config';
const SQ_STATE_KEY = 'side-quests-state';
const SQ_BACKUP_KEY = 'side-quests-state-backup';
const SQ_STATE_VERSION = 1;
const SQ_DEFAULT_CONFIG = { button: true, notify: true };
const SQ_DAY_MS = 86400000;
/** What counts as neglected, in days. The next one is only tried when the one before has nothing to offer. */
const SQ_NEGLECTED_DAYS = [180, 90, 30];
/** Days before the same album, artist or playlist can be offered again. */
const SQ_REST_DAYS = 30;
/** Quests never end further ahead than this. If one seems to, the computer's clock was wrong when it was picked. */
const SQ_MAX_DAYS = 15;
/** Candidates to look up before giving up on a kind of quest. */
const SQ_MAX_TRIES = 10;
const SQ_LIBRARY_PAGE = 500;
const SQ_ALBUM_PAGE = 300;
const SQ_ALBUM_MIN = 5;
const SQ_ALBUM_MAX = 30;
const SQ_ALBUM_SHARE = 0.8;
const SQ_ARTIST_SONGS = 3;
const SQ_PLAYLIST_SONGS = 5;
/** Share of a song that has to be reached for it to count. */
const SQ_HEARD_SHARE = 0.5;
const SQ_POLL_MS = 60000;
/** How long after a start an empty library may only be one that is still loading. */
const SQ_LOADING_MS = 3 * 60000;
/** The quests on offer. A slot's first kind is preferred; the daily one is shuffled. */
const SQ_SLOTS = {
  daily: ['artist', 'playlist'],
  return: ['return', 'unheard'],
  unheard: ['unheard', 'return'],
};
const SQ_ICON = '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M3 1h1.5v14H3zM5.5 2H14l-2.5 3.5L14 9H5.5z"/></svg>';
const SQ_PLAY_ICON = '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M3 1.7a.7.7 0 0 1 1.05-.6l10.9 6.3a.7.7 0 0 1 0 1.2L4.05 14.9A.7.7 0 0 1 3 14.3z"/></svg>';
const SQ_SWAP_ICON = '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M1.5 5h12M10.5 2l3 3-3 3M14.5 11h-12M5.5 8l-3 3 3 3"/></svg>';
//#endregion

//#region State
/**
 * @typedef {'artist'|'playlist'|'return'|'unheard'} Kind
 * @typedef {'daily'|'return'|'unheard'} SlotName
 *
 * @typedef {Object} Quest
 * @property {Kind} kind
 * @property {string} uri What to play.
 * @property {string} name
 * @property {string} by The album's artists, or ''.
 * @property {string} image
 * @property {number} since When it was last played, saved or followed, as it was when picked. Playing it changes Spotify's date.
 * @property {number} goal Songs needed.
 * @property {string[]} heard Songs that counted.
 * @property {number|null} doneAt
 *
 * @typedef {{ ends: string, quest: Quest|null }} Slot `ends` is the local day (YYYY-MM-DD) on which it is replaced.
 * @typedef {{ slots: Partial<Record<SlotName, Slot>>, finished: number, offered: Record<string, number> }} User
 */
let sqConfig = SQ_DEFAULT_CONFIG;
/** Kept in memory while Spotify runs; every change is written through sqSetUser. */
let sqState = { version: SQ_STATE_VERSION, users: {} };
/** Whether a newer version wrote the state. Nothing is picked, counted or saved then. */
let sqNewer = false;
let sqUsername = '';
/** Only one pick runs at a time, or two could fill the same slot. */
let sqPicking = false;
let sqLastError = null;
/** @type {Spicetify.Topbar.Button|null} */
let sqButton = null;
/** @type {(() => void)|null} Redraws the open window. */
let sqRedraw = null;
//#endregion

//#region Dates
/**
 * A local calendar day, which sorts as text.
 * @param {number} time
 * @param {number} [offset] Days to add.
 * @returns {string} YYYY-MM-DD
 */
function sqDay(time, offset = 0) {
  const date = new Date(time);
  date.setHours(12);
  date.setDate(date.getDate() + offset);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

/**
 * The day a slot filled now is replaced: tomorrow, or the next Monday.
 * @param {SlotName} slot
 * @param {number} now
 * @param {boolean} first Whether these are the user's first quests. From Friday on, those also get the week after.
 * @returns {string}
 */
function sqEnds(slot, now, first) {
  if (slot === 'daily') return sqDay(now, 1);
  const sinceMonday = (new Date(now).getDay() + 6) % 7;
  return sqDay(now, 7 - sinceMonday + (first && sinceMonday >= 4 ? 7 : 0));
}

/**
 * The slots that need a new quest.
 * @param {User|undefined} user
 * @param {number} now
 * @returns {SlotName[]}
 */
function sqDue(user, now) {
  return Object.keys(SQ_SLOTS).filter((name) => {
    const ends = user?.slots[name]?.ends;
    return !ends || ends <= sqDay(now) || ends > sqDay(now, SQ_MAX_DAYS);
  });
}
//#endregion

//#region Choosing
/**
 * Drops what was offered long enough ago to come back.
 * @param {Record<string, number>} offered
 * @param {number} now
 * @returns {Record<string, number>}
 */
function sqRecent(offered, now) {
  return Object.fromEntries(Object.entries(offered).filter(([, at]) => now - at < SQ_REST_DAYS * SQ_DAY_MS));
}

/**
 * The library items that fit a kind of quest.
 * @param {Object[]} items Everything in the library, from LibraryAPI.getContents.
 * @param {Kind} kind
 * @param {number} days How long ago counts as neglected.
 * @param {number} now
 * @param {Record<string, number>} offered Recently offered URIs.
 * @returns {Array<{ kind: Kind, uri: string, name: string, by: string, image: string, since: number }>}
 */
function sqCandidates(items, kind, days, now, offered) {
  const old = (time) => time > 0 && now - time > days * SQ_DAY_MS;
  // An artist's own date only covers plays from their page, so their saved albums count too.
  const active = new Set();
  if (kind === 'artist') {
    for (const { type, artists, lastPlayedAt } of items) {
      const played = Date.parse(lastPlayedAt);
      if (type === 'album' && played && !old(played)) artists?.forEach(({ uri }) => active.add(uri));
    }
  }
  const candidates = [];
  for (const item of items) {
    if (offered[item.uri]) continue;
    const played = Date.parse(item.lastPlayedAt) || 0;
    const added = Date.parse(item.addedAt) || 0;
    const isAlbum = item.type === 'album' && /^album$/i.test(item.albumType);
    let since = 0;
    if (kind === 'return' && isAlbum) since = played;
    else if (kind === 'unheard' && isAlbum && !played) since = added;
    else if (kind === 'playlist' && item.type === 'playlist' && !item.madeForName && !item.isEmpty) since = played;
    else if (kind === 'artist' && item.type === 'artist' && !active.has(item.uri) && (!played || old(played))) since = added;
    if (!old(since)) continue;
    candidates.push({
      kind,
      uri: item.uri,
      name: item.name,
      by: isAlbum ? (item.artists ?? []).map(({ name }) => name).join(', ') : '',
      image: sqImage(item.images),
      since,
    });
  }
  return candidates;
}

/**
 * Picks the candidate to offer. The longer one was neglected, the likelier it is. The square root keeps
 * the oldest saves from winning every time: 4 times as long is only twice as likely.
 * @template {{ since: number }} T
 * @param {T[]} candidates At least one, all with `since` before `now`.
 * @param {number} now
 * @param {() => number} random Returns 0 up to, but not including, 1.
 * @returns {T}
 */
function sqPick(candidates, now, random) {
  const weights = candidates.map(({ since }) => Math.sqrt(now - since));
  let left = random() * weights.reduce((sum, weight) => sum + weight, 0);
  const index = weights.findIndex((weight) => (left -= weight) < 0);
  // Rounding can leave a sliver after the last weight.
  return candidates.at(index);
}

/**
 * The address of a cover that an <img> can load.
 * @param {Array<{ url: string }>|undefined} images
 * @returns {string}
 */
function sqImage(images) {
  const url = images?.[0]?.url ?? '';
  if (url.startsWith('spotify:image:')) return `https://i.scdn.co/image/${url.slice('spotify:image:'.length)}`;
  return url.startsWith('https://') ? url : '';
}
//#endregion

//#region Progress
/**
 * Counts a song toward a quest.
 * @param {Quest} quest
 * @param {{ uri: string, album?: string, artists: string[], context?: string, provider?: string }} song
 * @param {number} now
 * @returns {Quest} The same object when nothing changed.
 */
function sqApplySong(quest, song, now) {
  if (quest.doneAt || quest.heard.includes(song.uri)) return quest;
  const fromContext = song.context === quest.uri && song.provider !== 'queue' && song.provider !== 'autoplay';
  const counts = quest.kind === 'artist'
    ? song.artists.includes(quest.uri)
    // Spotify can play a song from another release in an album's place.
    : fromContext || (quest.kind !== 'playlist' && song.album === quest.uri);
  if (!counts) return quest;
  const heard = [...quest.heard, song.uri];
  return { ...quest, heard, doneAt: heard.length >= quest.goal ? now : null };
}

/** Counts the current song once enough of it has played. Runs several times a second. */
function sqOnProgress() {
  try {
    const user = sqState.users[sqUsername];
    const data = Spicetify.Player.data;
    const item = data?.item;
    if (sqNewer || !user || item?.type !== 'track') return;
    const duration = Spicetify.Player.getDuration();
    if (!duration || Spicetify.Player.getProgress() < duration * SQ_HEARD_SHARE) return;
    const song = {
      uri: item.uri,
      album: item.album?.uri,
      artists: (item.artists ?? []).map(({ uri }) => uri),
      context: data.context?.uri,
      provider: item.provider,
    };
    const slots = { ...user.slots };
    const done = [];
    let changed = false;
    for (const [name, slot] of Object.entries(user.slots)) {
      const quest = slot.quest && sqApplySong(slot.quest, song, Date.now());
      if (quest === slot.quest) continue;
      slots[name] = { ...slot, quest };
      changed = true;
      if (quest.doneAt) done.push(quest);
    }
    if (!changed) return;
    sqSetUser({ ...user, slots, finished: user.finished + done.length });
    if (sqConfig.notify) done.forEach((quest) => Spicetify.showNotification(`Quest done: ${sqTexts(quest).title}`));
  } catch (err) {
    sqLastError = String(err);
    console.error(`${SQ_LOG} Couldn't count a song`, err);
  }
}
//#endregion

//#region Storage
/**
 * Whether a stored value is a quest.
 * @param {any} quest
 * @returns {boolean}
 */
function sqIsQuest(quest) {
  return Boolean(quest) && ['artist', 'playlist', 'return', 'unheard'].includes(quest.kind) &&
    typeof quest.uri === 'string' && quest.goal > 0 && Array.isArray(quest.heard);
}

/**
 * Reads the stored state. Slots that can't be read are dropped, so they get a new quest.
 * @param {string|null} raw
 * @returns {{ state: { version: number, users: Record<string, User> }, damaged: boolean, newer: boolean }}
 */
function sqParseState(raw) {
  const state = { version: SQ_STATE_VERSION, users: {} };
  if (!raw) return { state, damaged: false, newer: false };
  let stored;
  try {
    stored = JSON.parse(raw);
  } catch {
    return { state, damaged: true, newer: false };
  }
  if (stored?.version > SQ_STATE_VERSION) return { state, damaged: false, newer: true };
  if (typeof stored?.users !== 'object' || !stored.users) return { state, damaged: true, newer: false };
  let damaged = false;
  for (const [username, user] of Object.entries(stored.users)) {
    const slots = {};
    for (const name of Object.keys(SQ_SLOTS)) {
      const slot = user?.slots?.[name];
      if (!slot) continue;
      if (typeof slot.ends === 'string' && (slot.quest === null || sqIsQuest(slot.quest))) slots[name] = slot;
      else damaged = true;
    }
    const offered = Object.fromEntries(Object.entries(user?.offered ?? {}).filter(([, at]) => typeof at === 'number'));
    state.users[username] = { slots, finished: Number(user?.finished) || 0, offered };
  }
  return { state, damaged, newer: false };
}

/**
 * Reads the settings. Anything unreadable gets its default.
 * @param {string|null} raw
 * @returns {typeof SQ_DEFAULT_CONFIG}
 */
function sqParseConfig(raw) {
  let stored = null;
  try {
    stored = JSON.parse(raw);
  } catch {
    // Keeps the defaults.
  }
  return Object.fromEntries(Object.entries(SQ_DEFAULT_CONFIG).map(([key, value]) => [key, typeof stored?.[key] === 'boolean' ? stored[key] : value]));
}

/** Loads the state, keeping a copy of the original when some of it can't be read. */
function sqLoadState() {
  const raw = Spicetify.LocalStorage.get(SQ_STATE_KEY);
  const { state, damaged, newer } = sqParseState(raw);
  if (damaged) {
    console.warn(`${SQ_LOG} Some saved quests couldn't be read; the original is in ${SQ_BACKUP_KEY}`);
    Spicetify.LocalStorage.set(SQ_BACKUP_KEY, raw);
  }
  sqState = state;
  sqNewer = newer;
}

/**
 * Replaces the current user's quests, saves them, and updates what's on screen.
 * @param {User} user
 */
function sqSetUser(user) {
  sqState = { ...sqState, users: { ...sqState.users, [sqUsername]: user } };
  Spicetify.LocalStorage.set(SQ_STATE_KEY, JSON.stringify(sqState));
  sqUpdate();
}
//#endregion

//#region Reading Spotify
/**
 * Everything in the library, folders opened.
 * @returns {Promise<Object[]>}
 */
async function sqReadLibrary() {
  const items = [];
  for (let offset = 0, total = 1; offset < total; offset += SQ_LIBRARY_PAGE) {
    const page = await Spicetify.Platform.LibraryAPI.getContents({ flattenTree: true, offset, limit: SQ_LIBRARY_PAGE });
    total = page.totalLength;
    items.push(...page.items);
  }
  const empty = !items.some(({ type }) => type === 'album' || type === 'artist' || type === 'playlist');
  if (empty && performance.now() < SQ_LOADING_MS) throw new Error("The library hasn't loaded yet");
  return items;
}

/**
 * How many songs a quest for this item takes.
 * @param {{ kind: Kind, uri: string }} candidate
 * @returns {Promise<number>} 0 when it has too few playable songs, or too many.
 */
async function sqGoal({ kind, uri }) {
  const { Request, Definitions } = Spicetify.GraphQL;
  if (kind === 'playlist') {
    const { items } = await Spicetify.Platform.PlaylistAPI.getContents(uri);
    const songs = new Set(items.filter(({ type, isPlayable }) => type === 'track' && isPlayable !== false).map((item) => item.uri));
    return songs.size >= SQ_PLAYLIST_SONGS ? SQ_PLAYLIST_SONGS : 0;
  }
  if (kind === 'artist') {
    const { data, errors } = await Request(Definitions.queryArtistOverview, { uri, locale: Spicetify.Locale?.getLocale?.() || 'en', includePrerelease: false });
    const top = data?.artistUnion?.discography?.topTracks?.items;
    if (!top) throw new Error(errors?.[0]?.message ?? `No songs returned for ${uri}`);
    return top.filter(({ track }) => track?.playability?.playable !== false).length >= SQ_ARTIST_SONGS ? SQ_ARTIST_SONGS : 0;
  }
  const { data, errors } = await Request(Definitions.queryAlbumTracks, { uri, offset: 0, limit: SQ_ALBUM_PAGE });
  const page = data?.albumUnion?.tracksV2;
  if (!page?.items) throw new Error(errors?.[0]?.message ?? `No songs returned for ${uri}`);
  const songs = page.items.filter(({ track }) => track?.uri && track.playability?.playable !== false).length;
  return songs >= SQ_ALBUM_MIN && songs <= SQ_ALBUM_MAX ? Math.ceil(songs * SQ_ALBUM_SHARE) : 0;
}

/**
 * Finds a quest for a slot.
 * @param {SlotName} slot
 * @param {Object[]} library
 * @param {Record<string, number>} offered
 * @returns {Promise<Quest|null>} Null when nothing in the library fits.
 */
async function sqChoose(slot, library, offered) {
  const kinds = [...SQ_SLOTS[slot]];
  if (slot === 'daily' && Math.random() < 0.5) kinds.reverse();
  const skip = { ...offered };
  let failure = null;
  for (const kind of kinds) {
    let tries = 0;
    for (const days of SQ_NEGLECTED_DAYS) {
      let candidates = sqCandidates(library, kind, days, Date.now(), skip);
      while (candidates.length && tries < SQ_MAX_TRIES) {
        const picked = sqPick(candidates, Date.now(), Math.random);
        tries++;
        try {
          const goal = await sqGoal(picked);
          if (goal) return { ...picked, goal, heard: [], doneAt: null };
        } catch (err) {
          failure = err;
        }
        skip[picked.uri] = 1;
        candidates = candidates.filter(({ uri }) => uri !== picked.uri);
      }
    }
  }
  if (failure) throw failure;
  return null;
}

/**
 * Puts a new quest in a slot. What happened during the search is kept: the state is read again after
 * it, and a quest that was finished during a swap stays.
 * @param {SlotName} name
 * @param {Object[]} library
 * @param {boolean} swap
 * @returns {Promise<void>}
 */
async function sqFillSlot(name, library, swap) {
  const quest = await sqChoose(name, library, sqRecent(sqState.users[sqUsername]?.offered ?? {}, Date.now()));
  const user = sqState.users[sqUsername] ?? { slots: {}, finished: 0, offered: {} };
  const slot = user.slots[name];
  const now = Date.now();
  if (swap && slot?.quest?.doneAt) return;
  if (swap && !quest) {
    Spicetify.showNotification('Nothing else in your library fits right now');
    return;
  }
  const offered = sqRecent(user.offered, now);
  if (quest) offered[quest.uri] = now;
  const ends = swap && slot?.ends > sqDay(now)
    ? slot.ends
    // An empty slot is tried again the next day, in case the library changed.
    : sqEnds(quest ? name : 'daily', now, !slot);
  sqSetUser({ ...user, offered, slots: { ...user.slots, [name]: { ends, quest } } });
}

/**
 * Puts new quests in slots, one at a time. A slot that fails doesn't hold up the others.
 * @param {SlotName[]} names
 * @param {boolean} swap Whether the user asked for another quest before this one was over.
 * @returns {Promise<void>}
 */
async function sqFill(names, swap) {
  if (sqPicking || sqNewer || !names.length) return;
  sqPicking = true;
  sqUpdate();
  let failure = null;
  try {
    const library = await sqReadLibrary();
    for (const name of names) {
      await sqFillSlot(name, library, swap).catch((err) => {
        failure = err;
      });
    }
  } catch (err) {
    failure = err;
  }
  sqPicking = false;
  sqLastError = failure && String(failure);
  if (failure) {
    console.warn(`${SQ_LOG} Couldn't pick a quest`, failure);
    if (swap) Spicetify.showNotification("Couldn't find another quest. Try again in a moment.", true);
  }
  sqUpdate();
}

/** Replaces quests whose day or week is over. */
function sqRefresh() {
  if (navigator.onLine) sqFill(sqDue(sqState.users[sqUsername], Date.now()), false);
}
//#endregion

//#region Interface
/**
 * What a quest says.
 * @param {Quest} quest
 * @returns {{ title: string, reason: string }}
 */
function sqTexts({ kind, name, by, goal, since }) {
  const date = new Date(since);
  const album = `“${name}”${by ? ` by ${by}` : ''}`;
  const lastPlayed = `Last played ${date.toLocaleDateString('en', { month: 'long', year: 'numeric' })}`;
  switch (kind) {
    case 'artist': return { title: `Play ${goal} songs by ${name}`, reason: `Followed in ${date.getFullYear()}, no recent play found` };
    case 'playlist': return { title: `Play ${goal} songs from “${name}”`, reason: lastPlayed };
    case 'return': return { title: `Return to ${album}`, reason: lastPlayed };
    // Spotify's dates don't go back forever, so this must not claim that it was never played.
    default: return { title: `Play ${album}`, reason: `Saved in ${date.getFullYear()}, no play on record` };
  }
}

/**
 * Creates an element.
 * @param {string} tag
 * @param {string} className
 * @param {string} [text]
 * @returns {HTMLElement}
 */
function sqElement(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  if (text) element.textContent = text;
  return element;
}

/**
 * A round icon button. `key` finds it again after a redraw, to keep the focus on it.
 * @param {string} key
 * @param {string} label
 * @param {string} icon
 * @param {() => void} onClick
 * @returns {HTMLButtonElement}
 */
function sqIconButton(key, label, icon, onClick) {
  const button = sqElement('button', 'sq-icon-button');
  button.type = 'button';
  button.dataset.key = key;
  button.title = label;
  button.setAttribute('aria-label', label);
  button.innerHTML = icon;
  button.addEventListener('click', onClick);
  return button;
}

/**
 * One quest in the window.
 * @param {SlotName} name
 * @param {Slot|undefined} slot
 * @returns {HTMLElement}
 */
function sqRow(name, slot) {
  const quest = slot?.quest;
  if (!quest) {
    const waiting = sqPicking ? 'Looking through your library…' : "Couldn't look through your library yet. Trying again in a minute.";
    return sqElement('p', 'sq-hint', slot ? 'Nothing in your library fits right now.' : waiting);
  }
  const { title, reason } = sqTexts(quest);
  const row = sqElement('div', quest.doneAt ? 'sq-row sq-done' : 'sq-row');
  const cover = sqElement('div', 'sq-cover');
  if (quest.image) {
    const image = document.createElement('img');
    image.src = quest.image;
    image.alt = '';
    cover.append(image);
  } else {
    cover.innerHTML = SQ_ICON;
  }
  const text = sqElement('div', 'sq-text');
  const heading = sqElement('div', 'sq-title', title);
  heading.title = title;
  text.append(heading, sqElement('div', 'sq-hint', reason));
  row.append(cover, text, sqElement('span', 'sq-progress', quest.doneAt ? '✓ Done' : `${quest.heard.length}/${quest.goal}`));
  row.append(sqIconButton(`${name}-play`, `Play ${quest.name}`, SQ_PLAY_ICON, () => sqPlay(quest)));
  if (!quest.doneAt) {
    const swap = sqIconButton(`${name}-swap`, 'Swap for another quest', SQ_SWAP_ICON, () => sqFill([name], true));
    // Not `disabled`, which would drop the keyboard focus. sqFill ignores the click.
    swap.setAttribute('aria-disabled', String(sqPicking));
    row.append(swap);
  }
  return row;
}

/**
 * Starts what a quest is about.
 * @param {Quest} quest
 */
async function sqPlay({ uri, name }) {
  try {
    await Spicetify.Player.playUri(uri);
  } catch (err) {
    console.error(`${SQ_LOG} Couldn't play ${uri}`, err);
    Spicetify.showNotification(`Couldn't play ${name}`, true);
  }
}

/**
 * A settings checkbox.
 * @param {keyof typeof SQ_DEFAULT_CONFIG} key
 * @param {string} text
 * @returns {HTMLElement}
 */
function sqToggle(key, text) {
  const label = sqElement('label', 'sq-setting');
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = sqConfig[key];
  box.addEventListener('change', () => {
    sqConfig = { ...sqConfig, [key]: box.checked };
    Spicetify.LocalStorage.set(SQ_CONFIG_KEY, JSON.stringify(sqConfig));
    sqUpdate();
  });
  label.append(sqElement('span', '', text), box);
  return label;
}

/** Opens the window with the quests and the settings. */
function sqOpenWindow() {
  const quests = sqElement('div', 'sq-quests');
  const draw = () => {
    if (sqNewer) {
      quests.replaceChildren(sqElement('p', 'sq-hint', 'A newer version of Side Quests saved your quests. Update this one to see them.'));
      return;
    }
    const user = sqState.users[sqUsername];
    const focused = quests.contains(document.activeElement) ? document.activeElement.dataset.key : '';
    const finished = user?.finished ?? 0;
    quests.replaceChildren(
      sqElement('h3', 'sq-heading', 'Today'),
      sqRow('daily', user?.slots.daily),
      sqElement('h3', 'sq-heading', 'This week'),
      sqRow('return', user?.slots.return),
      sqRow('unheard', user?.slots.unheard),
      sqElement('p', 'sq-hint', `${finished} ${finished === 1 ? 'quest' : 'quests'} finished`),
    );
    if (focused) quests.querySelector(`[data-key="${focused}"]`)?.focus();
  };
  const body = sqElement('div', 'sq-body');
  // PopupModal closes on clicks outside it, and a button that was just redrawn counts as outside.
  body.addEventListener('click', (event) => event.stopPropagation());
  body.append(quests, sqToggle('button', 'Show the button in the top bar'), sqToggle('notify', 'Notify me when a quest is done'));
  const root = sqElement('div', 'sq-window');
  root.append(body);
  root.insertAdjacentHTML('beforeend', sharedFooterHtml(EXT));
  draw();
  Spicetify.PopupModal.display({ title: EXT.name, content: root, isLarge: true });
  sqRedraw = () => {
    if (root.isConnected) draw();
    else sqRedraw = null;
  };
  sqRefresh();
}

/** Brings the top bar button and the open window up to date. */
function sqUpdate() {
  sqRedraw?.();
  if (!sqButton) return;
  const slots = Object.values(sqState.users[sqUsername]?.slots ?? {});
  const open = slots.filter(({ quest }) => quest && !quest.doneAt).length;
  sqButton.label = open ? `${EXT.name}, ${open} open` : EXT.name;
  sqButton.element.style.display = sqConfig.button ? '' : 'none';
  const badge = sqButton.element.querySelector('.sq-badge');
  badge.textContent = String(open);
  badge.hidden = !open;
}

/** Adds the top bar button with its count. */
function sqRegisterButton() {
  sqButton = new Spicetify.Topbar.Button(EXT.name, SQ_ICON, sqOpenWindow);
  sqButton.element.classList.add('sq-topbar');
  const badge = sqElement('span', 'sq-badge');
  badge.setAttribute('aria-hidden', 'true');
  sqButton.element.append(badge);
  sqUpdate();
}
//#endregion

//#region Styles
/** Adds the extension's stylesheet once. */
function sqInjectStyles() {
  if (document.getElementById('sq-styles')) return;
  const style = document.createElement('style');
  style.id = 'sq-styles';
  style.textContent = `
    .sq-window, .sq-body { display: flex; flex-direction: column; gap: 12px; color: var(--spice-text); }
    .sq-quests { display: flex; flex-direction: column; gap: 8px; }
    .sq-heading { margin: 4px 0 0; font-size: 1rem; }
    .sq-hint { margin: 0; color: var(--spice-subtext); font-size: 0.875rem; }
    .sq-row { display: flex; align-items: center; gap: 12px; }
    .sq-cover {
      display: flex;
      flex-shrink: 0;
      align-items: center;
      justify-content: center;
      width: 48px;
      height: 48px;
      border-radius: 4px;
      background: rgba(var(--spice-rgb-text), 0.1);
      overflow: hidden;
    }
    .sq-cover img { width: 100%; height: 100%; object-fit: cover; }
    .sq-text { flex: 1; min-width: 0; }
    .sq-title { overflow: hidden; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
    .sq-done .sq-title { font-weight: 400; }
    .sq-progress { flex-shrink: 0; font-variant-numeric: tabular-nums; }
    .sq-icon-button {
      display: inline-flex;
      flex-shrink: 0;
      padding: 8px;
      border: 0;
      border-radius: 50%;
      background: transparent;
      color: var(--spice-text);
      cursor: pointer;
    }
    .sq-icon-button:hover { background: rgba(var(--spice-rgb-text), 0.1); }
    .sq-icon-button[aria-disabled="true"] { opacity: 0.5; cursor: default; }
    .sq-setting { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
    .sq-setting input { accent-color: var(--spice-button); width: 16px; height: 16px; }
    .sq-topbar { position: relative; }
    .sq-badge {
      position: absolute;
      top: 0;
      right: -2px;
      min-width: 16px;
      padding: 0 4px;
      border-radius: 8px;
      background: var(--spice-text);
      color: var(--spice-main);
      font-size: 0.6875rem;
      font-weight: 700;
      line-height: 16px;
      text-align: center;
      pointer-events: none;
    }
    .sq-badge[hidden] { display: none; }

    /* Spicetify's isLarge PopupModal can fill the viewport whatever the content; cap only ours. */
    .main-embedWidgetGenerator-container:has(.sq-window) {
      height: auto !important;
      max-height: min(80vh, 720px) !important;
    }
    .main-trackCreditsModal-mainSection:has(.sq-window) { overflow-y: auto !important; }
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
function sqReady() {
  const platform = Spicetify?.Platform;
  return Boolean(
    Spicetify?.LocalStorage &&
    Spicetify?.Menu?.Item &&
    Spicetify?.Topbar?.Button &&
    Spicetify?.PopupModal &&
    Spicetify?.showNotification &&
    Spicetify?.GraphQL?.Request &&
    Spicetify?.Player?.playUri &&
    platform?.PlaylistAPI &&
    platform?.LibraryAPI &&
    platform?.UserAPI
  );
}

/**
 * Exposes the extension's state to spicetify-compat's `check`
 * (https://github.com/yusufaf/spicetify-extensions/tree/main/tools/compat#health-hook-contract).
 * The anchor is the top bar button, which is there even while hidden.
 */
function sqRegisterHealthHook() {
  (window.__spicetifyHealth ??= {})['side-quests'] = () => ({
    ready: true,
    anchors: { button: document.querySelectorAll('.sq-topbar').length },
    errors: sqLastError ? [sqLastError] : [],
  });
}

/** Waits for Spicetify, then adds the button and the menu entry and starts counting. */
async function sqMain() {
  while (!sqReady()) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  console.log(`${SQ_LOG} Starting...`);
  sqConfig = sqParseConfig(Spicetify.LocalStorage.get(SQ_CONFIG_KEY));
  sqLoadState();
  ({ username: sqUsername } = await Spicetify.Platform.UserAPI.getUser());
  sqInjectStyles();
  sqRegisterButton();
  new Spicetify.Menu.Item(EXT.name, false, sqOpenWindow).register();
  Spicetify.Player.addEventListener('onprogress', sqOnProgress);
  setInterval(sqRefresh, SQ_POLL_MS);
  sqRegisterHealthHook();
  sqRefresh();
  console.log(`${SQ_LOG} Initialized`);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    sqEnds,
    sqDue,
    sqRecent,
    sqCandidates,
    sqPick,
    sqApplySong,
    sqParseState,
    sqParseConfig,
    sqTexts,
    sqFill,
  };
} else {
  sqMain();
}
//#endregion

})();
