const test = require("node:test");
const assert = require("node:assert/strict");
const { PW_DAY_MS, pwDue, pwOwnPlaylists, pwGroups, pwAgo, pwMarker, pwParseConfig } = require("../playlist-watch.js");

const track = (name, goneAt) => ({ name, artists: "Artist", album: "Album", addedAt: "", goneAt });

test("checks playlists that are new or a day old", () => {
  const now = 10 * PW_DAY_MS;
  const playlists = ["new", "old", "recent", "future"].map((uri) => ({ uri, name: uri }));
  const snapshots = new Map([
    ["old", { scannedAt: now - PW_DAY_MS }],
    ["recent", { scannedAt: now - PW_DAY_MS + 1 }],
    ["future", { scannedAt: now + 5000 }],
  ]);
  assert.deepEqual(pwDue(playlists, snapshots, now).map((p) => p.uri), ["new", "old", "future"]);
});

test("finds the user's own playlists, inside folders too", () => {
  const root = {
    type: "folder",
    items: [
      { type: "playlist", uri: "mine", name: "Mine", isOwnedBySelf: true },
      { type: "playlist", uri: "theirs", name: "Theirs", isOwnedBySelf: false },
      { type: "folder", items: [{ type: "playlist", uri: "nested", name: "Nested", isOwnedBySelf: true }] },
    ],
  };
  assert.deepEqual(pwOwnPlaylists(root), [{ uri: "mine", name: "Mine" }, { uri: "nested", name: "Nested" }]);
  assert.deepEqual(pwOwnPlaylists(null), []);
});

test("groups gone songs by playlist, newest change first", () => {
  const groups = pwGroups([
    { name: "Before", tracks: { a: track("A", 0), b: track("B", null) }, missing: [] },
    { name: "Clean", tracks: { c: track("C", null) }, missing: [] },
    { name: "Recent", tracks: { d: track("D", 100), e: track("E", 300), f: track("F", 0) }, missing: [] },
  ], "gone");
  assert.deepEqual(groups.map((g) => [g.name, g.latest, g.songs.map((s) => s.name)]), [
    ["Recent", 300, ["E", "D", "F"]],
    ["Before", 0, ["A"]],
  ]);
});

test("groups songs that left a playlist", () => {
  const missing = [{ ...track("A", null), uri: "a", at: 100 }, { ...track("B", null), uri: "b", at: 200 }];
  const groups = pwGroups([{ name: "Mix", tracks: {}, missing }], "missing");
  assert.deepEqual(groups[0].songs.map((s) => s.uri), ["b", "a"]);
  assert.equal(missing[0].uri, "a", "the snapshot isn't reordered");
});

test("says how long ago something was", () => {
  assert.equal(pwAgo(30_000), "just now");
  assert.equal(pwAgo(60_000), "1 min ago");
  assert.equal(pwAgo(5 * 60 * 60_000), "5 hr ago");
  assert.equal(pwAgo(PW_DAY_MS), "1 day ago");
  assert.equal(pwAgo(29 * PW_DAY_MS), "29 days ago");
  assert.equal(pwAgo(30 * PW_DAY_MS), "1 mo ago");
  assert.equal(pwAgo(364 * PW_DAY_MS), "12 mo ago");
  assert.equal(pwAgo(800 * PW_DAY_MS), "2 yr ago");
});

const DEFAULTS = {
  enabled: true,
  notify: true,
  markers: true,
  colorMarkers: true,
  colors: { recent: "#1ed760", aging: "#ffd24c", old: "#ff8a3d", stale: "#ff5c5c" },
  days: { recent: 30, aging: 90, old: 180 },
};

test("picks a marker's color tier by age", () => {
  const now = 1000 * PW_DAY_MS;
  const tier = (days) => pwMarker(now - days * PW_DAY_MS, now, DEFAULTS.days).tier;
  assert.deepEqual([0, 29, 30, 89, 90, 179, 180, 900].map(tier), ["recent", "recent", "aging", "aging", "old", "old", "stale", "stale"]);
  assert.deepEqual(pwMarker(now + 5000, now, DEFAULTS.days), { text: "just now", tier: "recent" });
});

test("doesn't claim a playlist without a date was never played", () => {
  assert.deepEqual(pwMarker(null, 1000, DEFAULTS.days), { text: "No play on record", tier: "none" });
});

test("merges stored config over defaults and ignores garbage", () => {
  assert.deepEqual(pwParseConfig('{"notify":false,"extra":1}'), { ...DEFAULTS, notify: false });
  for (const raw of [null, "x", "[1]", "null", '{"enabled":"no","colors":{"old":"red"},"days":"x"}']) assert.deepEqual(pwParseConfig(raw), DEFAULTS);
});

test("keeps valid colors and puts day limits in order", () => {
  const config = pwParseConfig('{"colors":{"old":"#123ABC","stale":"#12"},"days":{"recent":100,"aging":50,"old":0}}');
  assert.deepEqual(config.colors, { ...DEFAULTS.colors, old: "#123ABC" });
  assert.deepEqual(config.days, { recent: 100, aging: 101, old: 180 });
});
