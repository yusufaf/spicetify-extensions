const test = require("node:test");
const assert = require("node:assert/strict");
const { PW_DAY_MS, pwDue, pwOwnPlaylists, pwGroups, pwAgo, pwParseConfig } = require("../playlist-watch.js");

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

test("says how long ago a check was", () => {
  assert.equal(pwAgo(30_000), "just now");
  assert.equal(pwAgo(60_000), "1 minute ago");
  assert.equal(pwAgo(5 * 60 * 60_000), "5 hours ago");
  assert.equal(pwAgo(3 * PW_DAY_MS), "3 days ago");
});

test("merges stored config over defaults and ignores garbage", () => {
  const defaults = { enabled: true, notify: true };
  assert.deepEqual(pwParseConfig('{"notify":false,"extra":1}'), { ...defaults, notify: false });
  for (const raw of [null, "x", "[1]", '{"enabled":"no"}']) assert.deepEqual(pwParseConfig(raw), defaults);
});
