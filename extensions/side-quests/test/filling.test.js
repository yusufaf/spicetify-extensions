const test = require("node:test");
const assert = require("node:assert/strict");

const DAY = 86400000;
const file = require.resolve("../side-quests.js");
const old = (days) => new Date(Date.now() - days * DAY).toISOString();
const albums = (prefix, count, extra) => Array.from({ length: count }, (_, i) => ({ type: "album", albumType: "album", uri: `spotify:album:${prefix}${i}`, name: prefix, artists: [], addedAt: old(900), lastPlayedAt: null, ...extra }));
const artist = { type: "artist", uri: "spotify:artist:a", name: "A", addedAt: old(900), lastPlayedAt: null };
const day = (time) => `${time.getFullYear()}-${String(time.getMonth() + 1).padStart(2, "0")}-${String(time.getDate()).padStart(2, "0")}`;

/** A fresh copy of the extension with a fake Spotify. `songs` gives an album's or artist's song count, or throws. */
function load(items, songs = () => 10) {
  const stored = new Map();
  const notes = [];
  const list = (uri) => Array.from({ length: songs(uri) }, (_, i) => ({ track: { uri: `${uri}:${i}`, playability: { playable: true } } }));
  global.Spicetify = {
    LocalStorage: { get: (key) => stored.get(key) ?? null, set: (key, value) => stored.set(key, value) },
    showNotification: (text) => notes.push(text),
    GraphQL: {
      Definitions: { queryArtistOverview: "artist", queryAlbumTracks: "album" },
      Request: async (kind, { uri }) => ({ data: kind === "artist" ? { artistUnion: { discography: { topTracks: { items: list(uri) } } } } : { albumUnion: { tracksV2: { items: list(uri) } } } }),
    },
    Platform: {
      LibraryAPI: { getContents: async () => ({ items, totalLength: items.length }) },
      PlaylistAPI: { getContents: async (uri) => ({ items: list(uri).map(({ track }) => ({ ...track, type: "track" })) }) },
    },
  };
  delete require.cache[file];
  const { sqFill } = require(file);
  const slots = () => JSON.parse(stored.get("side-quests-state") ?? "{}").users?.[""]?.slots ?? {};
  return { sqFill, slots, notes, stored };
}

const ALL = ["daily", "return", "unheard"];

test.beforeEach((t) => {
  t.mock.method(console, "warn", () => {});
});

test("fills every slot", async () => {
  const { sqFill, slots } = load([artist, ...albums("played", 2, { lastPlayedAt: old(200) }), ...albums("saved", 2)]);
  await sqFill(ALL, false);
  assert.equal(slots().daily.quest.kind, "artist");
  assert.equal(slots().return.quest.kind, "return");
  assert.equal(slots().unheard.quest.kind, "unheard");
  assert.equal(slots().return.quest.goal, 8);
});

test("the other kind stands in after many unfit candidates", async () => {
  const { sqFill, slots } = load([...albums("played", 40, { lastPlayedAt: old(200) }), ...albums("saved", 1)], (uri) => (uri.includes("played") ? 50 : 10));
  await sqFill(["return"], false);
  assert.equal(slots().return.quest.kind, "unheard");
});

test("a slot that fails doesn't keep the others empty", async () => {
  const { sqFill, slots } = load([artist, ...albums("saved", 3)], (uri) => {
    if (uri.includes("artist")) throw new Error("no answer");
    return 10;
  });
  await sqFill(ALL, false);
  assert.equal(slots().daily, undefined);
  assert.ok(slots().return.quest);
  assert.ok(slots().unheard.quest);
  assert.notEqual(slots().return.quest.uri, slots().unheard.quest.uri);
});

test("a weekly slot that is filled later still counts as the first one", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date(2026, 11, 26, 12) });
  const { sqFill, slots } = load([artist, ...albums("saved", 3)]);
  await sqFill(["daily"], false);
  await sqFill(["return"], false);
  assert.equal(slots().return.ends, "2027-01-04");
});

test("swapping keeps the end, unless it has passed", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date(2026, 11, 23, 12) });
  const { sqFill, slots } = load(albums("saved", 5));
  await sqFill(["unheard"], false);
  const first = slots().unheard;
  await sqFill(["unheard"], true);
  assert.notEqual(slots().unheard.quest.uri, first.quest.uri);
  assert.equal(slots().unheard.ends, "2026-12-28");
  t.mock.timers.setTime(new Date(2026, 11, 28, 0, 0, 20).getTime());
  await sqFill(["unheard"], true);
  assert.equal(slots().unheard.ends, "2027-01-04");
});

test("a second pick is ignored while one is running", async () => {
  const { sqFill, slots } = load(albums("saved", 5));
  await Promise.all([sqFill(["unheard"], false), sqFill(["return"], false)]);
  assert.deepEqual(Object.keys(slots()), ["unheard"]);
});

test("an empty library is only believed after a while", async (t) => {
  const { sqFill, slots } = load([]);
  t.mock.method(performance, "now", () => 5000);
  await sqFill(["daily"], false);
  assert.deepEqual(slots(), {});
  performance.now.mock.mockImplementation(() => 10 * 60000);
  await sqFill(["daily"], false);
  assert.deepEqual(slots().daily, { ends: day(new Date(Date.now() + DAY)), quest: null });
});
