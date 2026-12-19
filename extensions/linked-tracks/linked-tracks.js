// NAME: Linked Tracks
// AUTHOR: yusufaf
// x-release-please-start-version
// VERSION: 0.0.0
// x-release-please-end-version
// DESCRIPTION: Link songs in a playlist so that shuffle always plays them together and in order

(function () {
'use strict';

// Marketplace and the Extensions folder can both load this file; only the first copy runs.
// Node (unit tests) has no window, and needs the exports at the bottom.
if (typeof window !== 'undefined') {
  if (window.__linkedTracksActive) {
    console.info('[Linked Tracks] Another copy is already running; skipping this one.');
    return;
  }
  window.__linkedTracksActive = true;
}

//#region Constants
/** Read by the shared footer. release-please keeps `version` in sync with the VERSION banner. */
const EXT = {
  name: 'Linked Tracks',
  slug: 'linked-tracks',
  // x-release-please-start-version
  version: '0.0.0',
  // x-release-please-end-version
  footerPrefix: 'lt-window',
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

const LT_LOG = '[Linked Tracks]';
const LT_DATA_KEY = 'linked-tracks-data';
const LT_DATA_BACKUP_KEY = 'linked-tracks-data-backup';
const LT_DATA_VERSION = 1;
const LT_LIKED_SONGS = 'spotify:collection:tracks';
/**
 * A group is gathered once one of its songs is this close. Spotify only loads about 80 songs ahead,
 * so waiting leaves fewer songs that have to be added as a copy.
 */
const LT_NEAR = 20;
/** Changes to the upcoming songs in one go. A few groups need two or three each. */
const LT_MAX_MOVES = 20;
const LT_MOVE_TIMEOUT_MS = 3000;
const LT_SETTLE_MS = 1500;
/** The most songs in a group. Together with `LT_NEAR` it has to stay below the 80 upcoming songs Spotify shows. */
const LT_MAX_SONGS = 50;
const LT_RETRY_MS = 60 * 1000;
//#endregion

//#region State
/**
 * @typedef {{uri: string, name: string, artists: string}} LinkedSong
 * @typedef {{name: string, groups: LinkedSong[][]}} LinkedPlaylist
 * @typedef {{uri: string, uid: string, queued: boolean, copy: boolean}} UpcomingSong `queued` means
 *   the user queued it. `copy` means it was added to the upcoming songs by this extension.
 */
/** @type {{version: number, playlists: Object<string, LinkedPlaylist>}} */
let ltData = { version: LT_DATA_VERSION, playlists: {} };
/**
 * The linked playlist being played. `groups` and `songs`, the URIs of the playlist's songs, are null
 * until the playlist has been read.
 * `failedAt` is the uid of the song during which a change failed. Nothing is tried again until the next one.
 * @type {{key: string, playlist: string, shuffled: boolean, groups: string[][]|null, songs: Set<string>|null, failedAt: string|null}|null}
 */
let ltSession = null;
/** Liked Songs also has a playlist URI, different for each account, which Spotify uses while playing it. */
let ltLikedSongsUri = null;
/**
 * What happened in this round of the playlist or album being played, linked or not, so that songs
 * don't come back when they are linked halfway. `gone` holds songs that played, were skipped or were
 * removed from the upcoming songs, and `copied` those that played as a copy. `isPartial` means the
 * extension started halfway, so that other songs can have played too.
 * @type {{context: string|undefined, isPartial: boolean, gone: Set<string>, copied: Set<string>, upcoming: UpcomingSong[]}}
 */
let ltHistory = { context: undefined, isPartial: false, gone: new Set(), copied: new Set(), upcoming: [] };
let ltBusy = false;
let ltTimer = 0;
/** Spotify's number for the last version of the upcoming songs that was seen. */
let ltRevision = '';
let ltLastError = null;
//#endregion

//#region Keeping Songs Together
/**
 * Where a group gathers: the index in `upcoming` of the song its other songs are placed around, or
 * -1 to leave the group alone. That's the group's earliest song, or the first song after the user's
 * queue when the group is already playing. Songs the user queued keep their place.
 *
 * @param {UpcomingSong[]} upcoming
 * @param {string[]} songs URIs of the group's songs that should still play, in the linked order.
 * @param {boolean} isPlaying Whether one of the group's songs is playing, so that `songs` has to
 *   follow it directly.
 * @returns {number}
 */
function ltGatherAt(upcoming, songs, isPlaying) {
  return upcoming.findIndex((song) => !song.queued && (isPlaying || songs.includes(song.uri)));
}

/**
 * Finds the next change that brings linked songs together, or null when there is nothing to do.
 * Made to be called again after each change, with the upcoming songs read anew.
 * @param {Object} state
 * @param {UpcomingSong|null} state.playing
 * @param {UpcomingSong[]} state.upcoming
 * @param {string[][]} state.groups
 * @param {Set<string>} state.gone URIs of songs that played, were skipped or were removed.
 * @param {Set<string>} state.copied URIs of songs that played as a copy.
 * @param {boolean} [state.isPartial] Whether songs can have played that aren't in `gone`.
 * @returns {{type: 'move'|'add'|'remove', songs: Array<{uri: string, uid?: string}>, where?: {before?: UpcomingSong, after?: UpcomingSong}}|null}
 */
function ltNextMove({ playing, upcoming, groups, gone, copied, isPartial = false }) {
  const copies = new Set([...copied, ...upcoming.filter((song) => song.copy).map((song) => song.uri)]);
  const rows = upcoming.filter((song) => !song.queued && !song.copy && copies.has(song.uri));
  if (rows.length) return { type: 'remove', songs: rows };

  const find = (uri) => upcoming.find((song) => !song.queued && song.uri === uri);
  for (const group of groups) {
    const playingIndex = playing && !playing.queued ? group.indexOf(playing.uri) : -1;
    const isPlaying = playingIndex >= 0;
    // A song that is gone comes back only when Spotify itself brings it back.
    const songs = group.slice(playingIndex + 1).filter((uri) => find(uri) || !(isPartial || gone.has(uri)));
    if (songs.length < (isPlaying ? 1 : 2)) continue;
    if (!isPlaying && !upcoming.slice(0, LT_NEAR).some((song) => !song.queued && songs.includes(song.uri))) continue;

    const at = ltGatherAt(upcoming, songs, isPlaying);
    const anchor = upcoming[at];
    if (!anchor || anchor.queued) continue;
    const position = songs.indexOf(anchor.uri);
    const before = position < 0 ? songs : songs.slice(0, position);
    const after = position < 0 ? [] : songs.slice(position + 1);
    for (const [uris, where, start] of [[before, { before: anchor }, at - before.length], [after, { after: anchor }, at + 1]]) {
      const missing = uris.filter((uri) => !find(uri));
      if (missing.length) return { type: 'add', songs: missing.map((uri) => ({ uri })), where };
      const inPlace = uris.every((uri, i) => upcoming[start + i] === find(uri));
      if (!inPlace) return { type: 'move', songs: uris.map(find), where };
    }
  }
  return null;
}

/**
 * Finds the copies to remove once shuffle is off, when the playlist's own order applies.
 * @param {UpcomingSong[]} upcoming
 * @param {Set<string>} songs URIs of the playlist's songs. Not just the linked ones, because songs can
 *   be unlinked while their copy is upcoming.
 * @returns {ReturnType<typeof ltNextMove>}
 */
function ltLeftovers(upcoming, songs) {
  const copies = upcoming.filter((song) => song.copy && songs.has(song.uri));
  return copies.length ? { type: 'remove', songs: copies } : null;
}

/**
 * Whether a change shows in the upcoming songs.
 * @param {NonNullable<ReturnType<typeof ltNextMove>>} move
 * @param {UpcomingSong[]} upcoming
 * @returns {boolean}
 */
function ltIsDone({ type, songs, where }, upcoming) {
  if (type === 'add') return songs.every(({ uri }) => upcoming.some((song) => song.copy && song.uri === uri));
  const at = (uid) => upcoming.findIndex((song) => song.uid === uid);
  if (type === 'remove') return songs.every(({ uid }) => at(uid) < 0);
  const start = where.before ? at(where.before.uid) - songs.length : at(where.after.uid) + 1;
  return songs.every(({ uid }, i) => upcoming[start + i]?.uid === uid);
}
//#endregion

//#region Links
/**
 * Links songs. Songs that were linked before leave their old group.
 * @param {LinkedSong[][]} groups
 * @param {LinkedSong[]} songs In the order to play them.
 * @returns {LinkedSong[][]}
 */
function ltLink(groups, songs) {
  const linked = new Set(songs.map((song) => song.uri));
  return ltTidy([...groups.map((group) => group.filter((song) => !linked.has(song.uri))), songs]);
}

/**
 * Drops groups with fewer than two songs.
 * @template T
 * @param {T[][]} groups
 * @returns {T[][]}
 */
function ltTidy(groups) {
  return groups.filter((group) => group.length > 1);
}

/**
 * Moves the song at `index` by one place.
 * @param {LinkedSong[]} group
 * @param {number} index
 * @param {1|-1} step
 * @returns {LinkedSong[]}
 */
function ltReorder(group, index, step) {
  const out = [...group];
  const [song] = out.splice(index, 1);
  out.splice(index + step, 0, song);
  return out;
}

/**
 * The key a playlist's links are stored under, or null for anything else. Liked Songs has several URIs.
 * @param {string|null|undefined} uri
 * @returns {string|null}
 */
function ltPlaylistKey(uri) {
  if (/^spotify:(collection(:tracks)?|user:[^:]+:collection)$/.test(uri ?? '')) return LT_LIKED_SONGS;
  const id = /^spotify:(?:user:[^:]+:)?playlist:([^:]+)$/.exec(uri ?? '')?.[1];
  if (!id) return null;
  const key = `spotify:playlist:${id}`;
  return key === ltLikedSongsUri ? LT_LIKED_SONGS : key;
}
//#endregion

//#region Storage
/**
 * Parses the stored links, dropping entries with the wrong shape.
 * @param {string|null} raw
 * @returns {{data: {version: number, playlists: Object<string, LinkedPlaylist>}, damaged: boolean}}
 */
function ltParseData(raw) {
  const data = { version: LT_DATA_VERSION, playlists: {} };
  if (raw == null) return { data, damaged: false };
  let playlists;
  try {
    playlists = JSON.parse(raw)?.playlists;
  } catch {}
  if (!playlists || typeof playlists !== 'object' || Array.isArray(playlists)) return { data, damaged: true };

  let damaged = false;
  const isSong = (song) => ['uri', 'name', 'artists'].every((key) => typeof song?.[key] === 'string');
  for (const [uri, playlist] of Object.entries(playlists)) {
    const all = Array.isArray(playlist?.groups) ? playlist.groups : [];
    const groups = all.filter((group) => Array.isArray(group) && group.length > 1 && group.every(isSong));
    if (!all.length || groups.length < all.length) damaged = true;
    if (groups.length) data.playlists[uri] = { name: String(playlist.name ?? ''), groups };
  }
  return { data, damaged };
}

/** Loads the links, backing up damaged data first. */
function ltLoad() {
  const raw = Spicetify.LocalStorage.get(LT_DATA_KEY);
  const { data, damaged } = ltParseData(raw);
  if (damaged) {
    Spicetify.LocalStorage.set(LT_DATA_BACKUP_KEY, raw);
    console.warn(`${LT_LOG} Some stored links were unreadable and were skipped; the original is kept in ${LT_DATA_BACKUP_KEY}`);
  }
  ltData = data;
}

/**
 * Saves a playlist's groups, and applies them if the playlist is playing.
 * @param {string} key
 * @param {string} name
 * @param {LinkedSong[][]} groups
 */
function ltSetGroups(key, name, groups) {
  const { [key]: _old, ...rest } = ltData.playlists;
  ltData = { ...ltData, playlists: groups.length ? { ...rest, [key]: { name, groups } } : rest };
  Spicetify.LocalStorage.set(LT_DATA_KEY, JSON.stringify(ltData));
  if (ltSession?.playlist === key) ltReadSession(ltSession);
  else ltOnUpdate();
}
//#endregion

//#region Playback
/**
 * Whether this computer is the one playing. Unknown counts as yes.
 * @returns {boolean}
 */
function ltIsLocalPlayback() {
  const device = Spicetify.Platform.ConnectAPI?.getState?.()?.activeDevice;
  return device ? device.isLocal !== false : true;
}

/**
 * @param {string} uri
 * @param {string|null|undefined} uid Songs added by an extension get one that starts with "q".
 * @param {string|undefined} provider "queue" for songs the user queued.
 * @returns {UpcomingSong}
 */
function ltSong(uri, uid, provider) {
  const queued = provider === 'queue';
  return { uri, uid: uid ?? '', queued, copy: !queued && Boolean(uid?.startsWith('q')) };
}

/**
 * The playing song and the upcoming ones. Both come from Spotify's queue, because the player's state
 * changes at another moment: in between, a song would seem to be in neither.
 * `previous` holds up to 20 songs. It's empty for the first song after Spotify made a new order:
 * when the playlist starts or repeats, or shuffle is turned on.
 * @returns {{playing: UpcomingSong|null, upcoming: UpcomingSong[], previous: UpcomingSong[]}}
 */
function ltSnapshot() {
  const { track, nextTracks = [], prevTracks = [] } = Spicetify.Platform.PlayerAPI._queue?._queue ?? {};
  const toSongs = (tracks) => tracks
    .filter((item) => item?.contextTrack)
    .map(({ contextTrack, provider }) => ltSong(contextTrack.uri, contextTrack.uid, provider));
  return { playing: toSongs([track])[0] ?? null, upcoming: toSongs(nextTracks), previous: toSongs(prevTracks) };
}

/**
 * The URI that Spotify's playlist functions accept for a playlist.
 * @param {string} key
 * @returns {Promise<string>}
 */
async function ltPlaylistUri(key) {
  if (key !== LT_LIKED_SONGS) return key;
  const { username } = await Spicetify.Platform.UserAPI.getUser();
  return `spotify:user:${username}:collection`;
}

/** Looks up the playlist URI of Liked Songs, then checks whether it's playing. */
async function ltFindLikedSongs() {
  try {
    const { uri } = await Spicetify.Platform.PlaylistAPI.getMetadata(await ltPlaylistUri(LT_LIKED_SONGS));
    ltLikedSongsUri = uri;
    ltOnUpdate();
  } catch (err) {
    ltLastError = String(err?.message ?? err);
    console.error(`${LT_LOG} Couldn't look up Liked Songs`, err);
    setTimeout(ltFindLikedSongs, LT_RETRY_MS);
  }
}

/**
 * Reads a playlist's songs.
 * @param {string} key
 * @returns {Promise<Object[]>}
 */
async function ltReadPlaylist(key) {
  const uri = await ltPlaylistUri(key);
  return (await Spicetify.Platform.PlaylistAPI.getContents(uri)).items;
}

/**
 * Finds the linked songs a session can use. Songs that left the playlist or can't play are left out.
 * @param {NonNullable<typeof ltSession>} session
 */
async function ltReadSession(session) {
  try {
    const items = await ltReadPlaylist(session.playlist);
    const playable = new Set(items.filter((item) => item.isPlayable !== false).map((item) => item.uri));
    const groups = ltData.playlists[session.playlist]?.groups ?? [];
    session.songs = new Set(items.map((item) => item.uri));
    session.groups = ltTidy(groups.map((group) => group.map((song) => song.uri).filter((uri) => playable.has(uri))));
    ltSchedule();
  } catch (err) {
    ltLastError = String(err?.message ?? err);
    console.error(`${LT_LOG} Couldn't read the playlist`, err);
    setTimeout(() => {
      if (session === ltSession) ltReadSession(session);
    }, LT_RETRY_MS);
  }
}

/** Starts or ends a session when the playlist, shuffle or the device changes. */
function ltUpdateSession() {
  const state = Spicetify.Platform.PlayerAPI._state;
  const playlist = ltIsLocalPlayback() ? ltPlaylistKey(state?.context?.uri) : null;
  // Without links left there can still be copies to clear up.
  if (!playlist || (!ltData.playlists[playlist] && ltSession?.playlist !== playlist)) {
    ltSession = null;
    return;
  }
  const shuffled = Boolean(state.shuffle);
  const key = [playlist, state.sessionId, shuffled].join('|');
  if (ltSession?.key === key) return;
  ltSession = { key, playlist, shuffled, groups: null, songs: null, failedAt: null };
  ltReadSession(ltSession);
}

/**
 * Remembers which songs are gone. Runs on every update, because a song can play and be gone again
 * while a change is still being made.
 * @param {ReturnType<typeof ltSnapshot>} snapshot
 */
function ltRemember({ playing, upcoming, previous }) {
  const context = Spicetify.Platform.PlayerAPI._state?.context?.uri;
  if (!previous.length || context !== ltHistory.context) {
    const isPartial = previous.length > 0 && ltHistory.context === undefined;
    ltHistory = { context, isPartial, gone: new Set(), copied: new Set(), upcoming: [] };
  }
  const { gone, copied } = ltHistory;
  for (const song of [...previous, playing]) {
    if (!song || song.queued) continue;
    gone.add(song.uri);
    if (song.copy) copied.add(song.uri);
  }
  // Songs missing from the end of the list aren't gone: added songs push them out of sight.
  const uids = new Set(upcoming.map((song) => song.uid));
  const last = ltHistory.upcoming.findLastIndex((song) => uids.has(song.uid));
  for (const song of ltHistory.upcoming.slice(0, Math.max(last, 0))) if (!song.queued && !uids.has(song.uid)) gone.add(song.uri);
  ltHistory.upcoming = upcoming;
}

/**
 * Waits until a change shows in the upcoming songs. Spotify doesn't report a change it rejects.
 * @param {NonNullable<ReturnType<typeof ltNextMove>>} move
 * @param {NonNullable<typeof ltSession>} session
 * @param {string} uid The song that was playing when the change was made.
 * @returns {Promise<'done'|'ignored'|'outdated'>} "outdated" when another song or shuffle started first.
 */
async function ltWaitFor(move, session, uid) {
  const end = Date.now() + LT_MOVE_TIMEOUT_MS;
  for (;;) {
    const { playing, upcoming } = ltSnapshot();
    if (ltIsDone(move, upcoming)) return 'done';
    if (playing?.uid !== uid || ltSession !== session) return 'outdated';
    if (Date.now() > end) return 'ignored';
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

/** Brings linked songs together, one change at a time. Stops when another song or shuffle starts. */
async function ltKeepTogether() {
  if (ltBusy) {
    ltSchedule();
    return;
  }
  ltBusy = true;
  const player = Spicetify.Platform.PlayerAPI;
  const session = ltSession;
  try {
    const uid = ltSnapshot().playing?.uid;
    for (let moves = 0; moves < LT_MAX_MOVES; moves++) {
      const snapshot = ltSnapshot();
      if (!session?.groups || session !== ltSession || !uid || snapshot.playing?.uid !== uid || session.failedAt === uid) return;
      const move = session.shuffled
        ? ltNextMove({ ...ltHistory, ...snapshot, groups: session.groups })
        : ltLeftovers(snapshot.upcoming, session.songs);
      if (!move) return;
      const songs = move.songs.map((song) => (song.uid ? { uri: song.uri, uid: song.uid } : { uri: song.uri }));
      if (move.type === 'remove') await player.removeFromQueue(songs);
      else await (move.type === 'add' ? player.insertIntoQueue(songs, move.where) : player.reorderQueue(songs, move.where));
      const result = await ltWaitFor(move, session, uid);
      if (result === 'outdated') return;
      if (result === 'ignored') {
        session.failedAt = uid;
        throw new Error(`Spotify ignored a change (${move.type})`);
      }
    }
  } catch (err) {
    ltLastError = String(err?.message ?? err);
    console.error(`${LT_LOG} Couldn't bring linked songs together`, err);
  } finally {
    ltBusy = false;
  }
}

/**
 * Brings linked songs together once the upcoming songs stop changing. After a jump Spotify shows an
 * incomplete list for about half a second, without the songs the user queued. A change made to that
 * list would lose them.
 */
function ltSchedule() {
  clearTimeout(ltTimer);
  ltTimer = setTimeout(ltKeepTogether, LT_SETTLE_MS);
}

/** Runs whenever the player or the upcoming songs change. */
function ltOnUpdate() {
  ltRemember(ltSnapshot());
  ltUpdateSession();
  if (!ltSession) return;
  const revision = String(Spicetify.Platform.PlayerAPI._queue?._queue?.queueRevision);
  if (revision === ltRevision) return;
  ltRevision = revision;
  ltSchedule();
}
//#endregion

//#region Interface
/**
 * Links the selected songs of a playlist, in the playlist's order.
 * @param {string[]} uris
 * @param {string} contextUri
 */
async function ltLinkSelected(uris, contextUri) {
  const key = ltPlaylistKey(contextUri);
  try {
    const selected = new Set(uris);
    const songs = [];
    for (const item of await ltReadPlaylist(key)) {
      if (!selected.delete(item.uri)) continue;
      songs.push({ uri: item.uri, name: item.name ?? '', artists: (item.artists ?? []).map((artist) => artist.name).join(', ') });
    }
    if (songs.length < 2) {
      Spicetify.showNotification('Select at least two different songs to link', true);
      return;
    }
    if (songs.length > LT_MAX_SONGS) {
      Spicetify.showNotification(`You can link up to ${LT_MAX_SONGS} songs at a time`, true);
      return;
    }
    const name = key === LT_LIKED_SONGS ? 'Liked Songs' : (await Spicetify.Platform.PlaylistAPI.getMetadata(key)).name;
    ltSetGroups(key, name, ltLink(ltData.playlists[key]?.groups ?? [], songs));
    Spicetify.showNotification(`Linked ${songs.length} songs, starting with ${songs[0].name}`);
  } catch (err) {
    ltLastError = String(err?.message ?? err);
    console.error(`${LT_LOG} Couldn't link songs`, err);
    Spicetify.showNotification("Couldn't link the songs", true);
  }
}

/** Adds "Link tracks" and "Edit linked tracks" to the right-click menu of songs in playlists. */
function ltRegisterContextMenu() {
  const isSong = (uri) => /^spotify:(track|local):/.test(uri);
  new Spicetify.ContextMenu.Item(
    'Link tracks',
    (uris, _uids, contextUri) => ltLinkSelected(uris, contextUri),
    (uris, _uids, contextUri) => uris.length > 1 && uris.every(isSong) && ltPlaylistKey(contextUri) !== null,
    'repeat-once',
  ).register();
  new Spicetify.ContextMenu.Item(
    'Edit linked tracks',
    // The menu closes first, and that click would also close the window.
    () => setTimeout(ltOpenWindow, 0),
    (uris, _uids, contextUri) => {
      const groups = ltData.playlists[ltPlaylistKey(contextUri)]?.groups ?? [];
      return groups.flat().some((song) => uris.includes(song.uri));
    },
    'edit',
  ).register();
}

/**
 * @param {string} tag
 * @param {string} className
 * @param {string} [text]
 * @returns {HTMLElement}
 */
function ltElement(tag, className, text = '') {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

/**
 * One linked group: its songs with buttons to reorder and unlink them.
 * @param {LinkedSong[]} group
 * @param {(uri: string, change: (group: LinkedSong[], index: number) => LinkedSong[]) => void} onChange
 *   Called with the song whose button was pressed, and what to do with its group.
 * @returns {HTMLElement}
 */
function ltGroupElement(group, onChange) {
  const list = ltElement('ol', 'lt-group');
  group.forEach((song, index) => {
    const row = ltElement('li', 'lt-row');
    const name = ltElement('span', 'lt-name', song.artists ? `${song.name} · ${song.artists}` : song.name);
    name.title = name.textContent;
    const button = (label, text, disabled, change) => {
      const element = ltElement('button', 'lt-button', text);
      element.type = 'button';
      element.title = label;
      element.setAttribute('aria-label', `${label}: ${song.name}`);
      element.disabled = disabled;
      element.addEventListener('click', () => onChange(song.uri, change));
      return element;
    };
    row.append(
      name,
      button('Play earlier', '↑', index === 0, (songs, at) => ltReorder(songs, at, -1)),
      button('Play later', '↓', index === group.length - 1, (songs, at) => ltReorder(songs, at, 1)),
      button('Unlink', '✕', false, (songs, at) => songs.toSpliced(at, 1)),
    );
    list.append(row);
  });
  return list;
}

/** Opens the window that lists every linked group. */
function ltOpenWindow() {
  const list = ltElement('div', 'lt-list');
  // PopupModal closes on clicks outside it, and a button that was just redrawn counts as outside.
  list.addEventListener('click', (event) => event.stopPropagation());
  list.tabIndex = -1;
  const buttons = () => [...list.querySelectorAll('button')];
  const render = () => {
    list.replaceChildren();
    const playlists = Object.entries(ltData.playlists).sort(([, a], [, b]) => a.name.localeCompare(b.name));
    if (!playlists.length) {
      list.append(ltElement('p', 'lt-hint', 'Nothing linked yet. Select two or more songs in a playlist, right-click them and choose "Link tracks".'));
    }
    for (const [key, { name, groups }] of playlists) {
      list.append(ltElement('h3', 'lt-heading', name));
      for (const group of groups) list.append(ltGroupElement(group, (uri, change) => onChange(key, uri, change)));
    }
  };
  const onChange = (key, uri, change) => {
    const pressed = buttons().indexOf(document.activeElement);
    // Read again, because links can have changed since the list was drawn.
    const { name, groups } = ltData.playlists[key] ?? { name: '', groups: [] };
    let moved = 0;
    const changed = groups.map((group) => {
      const at = group.findIndex((song) => song.uri === uri);
      if (at < 0) return group;
      const songs = change(group, at);
      const to = songs.findIndex((song) => song.uri === uri);
      if (to >= 0) moved = to - at;
      return songs;
    });
    ltSetGroups(key, name, ltTidy(changed));
    render();
    // Keep the focus on the same button of the song that moved, or on the nearest one that works.
    const wanted = pressed + moved * 3;
    const distance = (button) => Math.abs(buttons().indexOf(button) - wanted);
    const nearest = buttons().filter((button) => !button.disabled).sort((a, b) => distance(a) - distance(b))[0];
    (nearest ?? list).focus();
  };
  render();

  const root = ltElement('div', 'lt-window');
  root.append(ltElement('p', 'lt-hint', 'With shuffle on, linked songs play one after the other, in this order.'), list);
  root.insertAdjacentHTML('beforeend', sharedFooterHtml(EXT));
  Spicetify.PopupModal.display({ title: EXT.name, content: root, isLarge: true });
}
//#endregion

//#region Styles
/** Adds the extension's stylesheet once. */
function ltInjectStyles() {
  if (document.getElementById('lt-styles')) return;
  const style = document.createElement('style');
  style.id = 'lt-styles';
  style.textContent = `
    .lt-window { display: flex; flex-direction: column; gap: 12px; color: var(--spice-text); }
    .lt-hint { margin: 0; color: var(--spice-subtext); font-size: 0.875rem; }
    .lt-list:focus { outline: none; }
    .lt-list { display: flex; flex-direction: column; gap: 8px; }
    .lt-heading { margin: 8px 0 0; font-size: 1rem; }
    .lt-group {
      margin: 0;
      padding: 4px 0;
      border-left: 3px solid var(--spice-button);
      border-radius: 4px;
      background: rgba(var(--spice-rgb-text), 0.05);
      list-style: none;
    }
    .lt-row { display: flex; align-items: center; gap: 4px; padding: 4px 8px 4px 12px; }
    .lt-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .lt-button {
      width: 32px;
      height: 32px;
      border: 0;
      border-radius: 4px;
      background: transparent;
      color: var(--spice-subtext);
      font: inherit;
      cursor: pointer;
    }
    .lt-button:hover:not(:disabled) { background: rgba(var(--spice-rgb-text), 0.1); color: var(--spice-text); }
    .lt-button:disabled { opacity: 0.3; cursor: default; }

    /* Spicetify's isLarge PopupModal fills the viewport whatever the content; cap only ours. */
    .main-embedWidgetGenerator-container:has(.lt-window) {
      height: auto !important;
      max-height: min(80vh, 720px) !important;
    }
    .main-trackCreditsModal-mainSection:has(.lt-window) { overflow-y: auto !important; }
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
function ltReady() {
  const platform = Spicetify?.Platform;
  return Boolean(
    Spicetify?.LocalStorage &&
    Spicetify?.Menu?.Item &&
    Spicetify?.ContextMenu?.Item &&
    Spicetify?.PopupModal &&
    platform?.PlayerAPI?._state &&
    platform?.PlayerAPI?._queue &&
    platform?.PlaylistAPI &&
    platform?.UserAPI
  );
}

/**
 * Exposes the extension's state to spicetify-compat's `check`
 * (https://github.com/yusufaf/spicetify-extensions/tree/main/tools/compat#health-hook-contract).
 * It draws nothing on the page, so the anchor is the queue it reads.
 */
function ltRegisterHealthHook() {
  (window.__spicetifyHealth ??= {})['linked-tracks'] = () => ({
    ready: true,
    anchors: { queue: Array.isArray(Spicetify.Platform.PlayerAPI._queue?._queue?.nextTracks) ? 1 : 0 },
    errors: ltLastError ? [ltLastError] : [],
  });
}

/** Waits for Spicetify, then loads the links and starts watching the player. */
async function ltMain() {
  while (!ltReady()) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  console.log(`${LT_LOG} Starting...`);
  ltLoad();
  ltInjectStyles();
  ltRegisterContextMenu();
  new Spicetify.Menu.Item(EXT.name, false, ltOpenWindow).register();
  const events = Spicetify.Platform.PlayerAPI.getEvents();
  events.addListener('update', ltOnUpdate);
  events.addListener('queue_update', ltOnUpdate);
  ltOnUpdate();
  ltFindLikedSongs();
  ltRegisterHealthHook();
  console.log(`${LT_LOG} Initialized`);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    LT_NEAR,
    LT_MAX_SONGS,
    ltGatherAt,
    ltNextMove,
    ltLeftovers,
    ltIsDone,
    ltLink,
    ltTidy,
    ltReorder,
    ltPlaylistKey,
    ltParseData,
    ltSnapshot,
    ltSetGroups,
    ltFindLikedSongs,
    ltOnUpdate,
  };
} else {
  ltMain();
}
//#endregion

})();
