const test = require("node:test");
const assert = require("node:assert/strict");
const { PW_DAY_MS, pwUnexplained, pwNextSnapshot, pwChanges } = require("../playlist-watch.js");

const PLAYLIST = { uri: "spotify:playlist:p", name: "Mix" };
const uri = (id) => `spotify:track:${id}`;
const song = (id, overrides) => ({
  type: "track",
  uri: uri(id),
  name: `Song ${id}`,
  artists: [{ name: "Artist" }, { name: "Guest" }],
  album: { name: "Album" },
  addedAt: "2025-01-01T00:00:00.000Z",
  isLocal: false,
  isPlayable: true,
  ...overrides,
});
const gone = (id, overrides) => song(id, { isPlayable: false, ...overrides });
const snap = (prev, items, goneIds = [], now = 1000) => pwNextSnapshot(prev, PLAYLIST, items, new Set(goneIds.map(uri)), now);

test("the first check records songs without reporting any as new", () => {
  const first = snap(undefined, [song("a"), gone("b")], ["b"]);
  assert.deepEqual(first.tracks[uri("a")], { name: "Song a", artists: "Artist, Guest", album: "Album", addedAt: "2025-01-01T00:00:00.000Z", goneAt: null });
  assert.equal(first.tracks[uri("b")].goneAt, 0);
  assert.deepEqual(pwChanges(first), { gone: [], missing: [] });
});

test("a song that leaves Spotify after the first check is a change", () => {
  const next = snap(snap(undefined, [song("a"), song("b")]), [song("a"), gone("b")], ["b"], 2000);
  assert.equal(next.tracks[uri("b")].goneAt, 2000);
  assert.deepEqual(pwChanges(next), { gone: [uri("b")], missing: [] });
});

test("a song that is unplayable for another reason isn't a change", () => {
  const next = snap(snap(undefined, [song("a")]), [gone("a")], [], 2000);
  assert.equal(next.tracks[uri("a")].goneAt, null);
  assert.deepEqual(pwChanges(next), { gone: [], missing: [] });
});

test("a gone song keeps its date, and loses it when it comes back", () => {
  const second = snap(snap(undefined, [song("a")]), [gone("a")], ["a"], 2000);
  const third = snap(second, [gone("a")], [], 3000);
  assert.equal(third.tracks[uri("a")].goneAt, 2000);
  assert.deepEqual(pwChanges(third).gone, []);
  assert.equal(snap(third, [song("a")], [], 4000).tracks[uri("a")].goneAt, null);
});

test("a gone song keeps its date when Spotify doesn't say whether it plays", () => {
  const second = snap(snap(undefined, [song("a")]), [gone("a")], ["a"], 2000);
  assert.equal(snap(second, [song("a", { isPlayable: undefined })], [], 3000).tracks[uri("a")].goneAt, 2000);
  assert.equal(snap(undefined, [song("a", { isPlayable: undefined })]).tracks[uri("a")].goneAt, null);
});

test("a song added while already unavailable isn't a change", () => {
  const next = snap(snap(undefined, [song("a")]), [song("a"), gone("b")], ["b"], 2000);
  assert.equal(next.tracks[uri("b")].goneAt, 0);
});

test("keeps the last known details when Spotify blanks them", () => {
  const blank = gone("a", { name: "", artists: [], album: null, addedAt: null });
  const next = snap(snap(undefined, [song("a")]), [blank], ["a"], 2000);
  assert.deepEqual(next.tracks[uri("a")], { name: "Song a", artists: "Artist, Guest", album: "Album", addedAt: "2025-01-01T00:00:00.000Z", goneAt: 2000 });
});

test("lists songs that left the playlist until they return or 90 days pass", () => {
  const second = snap(snap(undefined, [song("a"), song("b")]), [song("a")], [], 2000);
  assert.deepEqual(pwChanges(second), { gone: [], missing: [uri("b")] });
  assert.equal(second.missing[0].name, "Song b");

  const third = snap(second, [song("a")], [], 3000);
  assert.equal(third.missing.length, 1);
  assert.deepEqual(pwChanges(third).missing, []);
  assert.equal(snap(third, [song("a"), song("b")], [], 4000).missing.length, 0);
  assert.equal(snap(third, [song("a")], [], 2000 + 90 * PW_DAY_MS).missing.length, 0);
});

test("ignores local files and podcast episodes", () => {
  const items = [
    song("a", { uri: "spotify:local:x:y:z:10", isLocal: true, isPlayable: false }),
    song("b", { uri: "spotify:episode:b", type: "episode", isPlayable: false }),
  ];
  assert.deepEqual(snap(undefined, items).tracks, {});
  assert.deepEqual(pwUnexplained(undefined, items), []);
});

test("asks for a reason once per song, and only when it isn't known", () => {
  const prev = snap(undefined, [gone("old"), song("new")], ["old"]);
  assert.deepEqual(pwUnexplained(prev, [gone("old"), gone("new"), gone("new"), song("fine")]), [uri("new")]);
});
