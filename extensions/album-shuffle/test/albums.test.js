const test = require("node:test");
const assert = require("node:assert/strict");
const { asShuffled, asGroupByAlbum, asPlayerItems, asPlace, asSkipTarget, asIsLikedSongs, asParseConfig } = require("../album-shuffle.js");

const song = (id, album, trackNumber, extra = {}) => ({
  type: "track",
  uri: `spotify:track:${id}`,
  album: { uri: `spotify:album:${album}`, name: album },
  discNumber: 1,
  trackNumber,
  isPlayable: true,
  ...extra,
});
const ids = (albums) => albums.map((songs) => songs.map((uri) => uri.split(":").pop()).join(""));

test("shuffling keeps every item and leaves the input alone", () => {
  const input = [1, 2, 3, 4, 5];
  assert.deepEqual(asShuffled(input).sort(), input);
  assert.deepEqual(input, [1, 2, 3, 4, 5]);
  assert.deepEqual(asShuffled([]), []);
});

test("every order is equally likely", () => {
  const counts = new Map();
  // Walks through each pair of random choices that three items need, evenly.
  for (let a = 0; a < 3; a++) {
    for (let b = 0; b < 2; b++) {
      const random = [(a + 0.5) / 3, (b + 0.5) / 2];
      const order = asShuffled(["x", "y", "z"], () => random.shift()).join("");
      counts.set(order, (counts.get(order) ?? 0) + 1);
    }
  }
  assert.equal(counts.size, 6);
  assert.ok([...counts.values()].every((n) => n === 1));
});

test("groups scattered songs by album, in track order", () => {
  const albums = asGroupByAlbum([song("c", "one", 3), song("x", "two", 1), song("a", "one", 1), song("b", "one", 2)]);
  assert.deepEqual(ids(albums), ["abc", "x"]);
});

test("orders discs before tracks", () => {
  const albums = asGroupByAlbum([song("c", "one", 1, { discNumber: 2 }), song("b", "one", 12), song("a", "one", 2)]);
  assert.deepEqual(ids(albums), ["abc"]);
});

test("skips unplayable songs, episodes and repeats", () => {
  const albums = asGroupByAlbum([
    song("a", "one", 1),
    song("b", "one", 2, { isPlayable: false }),
    song("e", "show", 1, { type: "episode" }),
    song("a", "one", 1),
  ]);
  assert.deepEqual(ids(albums), ["a"]);
});

test("keeps playlist order for songs without track numbers, and songs without an album apart", () => {
  const bare = { discNumber: undefined, trackNumber: undefined };
  assert.deepEqual(ids(asGroupByAlbum([song("b", "one", 0, bare), song("a", "one", 0, bare)])), ["ba"]);
  assert.deepEqual(ids(asGroupByAlbum([song("a", "", 1, { album: null }), song("b", "", 1, { album: null })])), ["a", "b"]);
});

test("keeps local files without an album tag apart", () => {
  const untagged = { album: { uri: "spotify:local:Artist:", name: "" } };
  assert.deepEqual(ids(asGroupByAlbum([song("a", "", 0, untagged), song("b", "", 0, untagged)])), ["a", "b"]);
});

test("marks each song's album and the last album in its uid", () => {
  const items = asPlayerItems([["u:a", "u:b"], ["u:c"]]);
  const first = { album: 0, isLast: false };
  assert.deepEqual(items.map((i) => [i.uri, asPlace(i)]), [["u:a", first], ["u:b", first], ["u:c", { album: 1, isLast: true }]]);
  assert.equal(new Set(items.map((i) => i.uid)).size, 3);
  for (const other of [{ uid: "q70f409fc03fb8e44" }, { uid: null }, {}, null, undefined]) assert.equal(asPlace(other), null);
});

// Spotify usually shows 50 upcoming songs, and fewer for a moment after a jump.
const at = (index, items, queued = [], shown = 50) => ({
  item: items[index],
  previousItems: items.slice(0, index),
  nextItems: [...queued, ...items.slice(index + 1)].slice(0, shown),
});
const QUEUED = { uri: "u:mine", uid: "q70f409fc03fb8e44" };

test("skips to the first song of the next album, past queued songs", () => {
  const items = asPlayerItems([["a", "b", "c"], ["d", "e"]]);
  assert.deepEqual(asSkipTarget(at(0, items)), { song: items[3], arrived: true });
  assert.deepEqual(asSkipTarget(at(1, items, [QUEUED])), { song: items[3], arrived: true });
});

test("a queued song playing mid-album belongs to the album before it", () => {
  const items = asPlayerItems([["a", "b"], ["c", "d"], ["e"]]);
  const state = (played) => ({ item: QUEUED, previousItems: items.slice(0, played), nextItems: items.slice(played) });
  assert.equal(asSkipTarget(state(1)).song, items[2]);
  assert.equal(asSkipTarget(state(2)).song, items[2]);
});

test("has nowhere to go after the last album", () => {
  const items = asPlayerItems([["a"], ["b", "c"]]);
  assert.equal(asSkipTarget(at(1, items)).song, null);
  assert.equal(asSkipTarget(at(2, items)).song, null);
  const autoplay = [{ uri: "r", uid: "x0" }, { uri: "s", uid: "x1" }];
  assert.equal(asSkipTarget({ ...at(1, items), nextItems: [items[2], ...autoplay] }).song, null);
});

test("jumps in steps through an album longer than Spotify shows", () => {
  const items = asPlayerItems([Array.from({ length: 120 }, (_, i) => `a${i}`), ["b"]]);
  assert.deepEqual(asSkipTarget(at(0, items)), { song: items[50], arrived: false });
  assert.deepEqual(asSkipTarget(at(50, items, [], 30)), { song: items[80], arrived: false });
  assert.deepEqual(asSkipTarget(at(80, items)), { song: items[120], arrived: true });
});

test("doesn't take a long queue for the last album", () => {
  const items = asPlayerItems([["a", "b"], ["c"]]);
  const queued = Array.from({ length: 50 }, (_, i) => ({ uri: `q${i}`, uid: `q${i}` }));
  assert.equal(asSkipTarget(at(0, items, queued)), null);
});

test("keeps jumping in a long last album when the list repeats", () => {
  const items = asPlayerItems([["a"], Array.from({ length: 80 }, (_, i) => `b${i}`)]);
  assert.deepEqual(asSkipTarget({ ...at(1, items), repeat: 1 }), { song: items[51], arrived: false });
  const single = asPlayerItems([["a", "b"]]);
  assert.equal(asSkipTarget({ ...at(0, single), nextItems: [single[1], single[0]], repeat: 1 }).song, null);
});

test("tells Liked Songs from the other collections", () => {
  for (const uri of ["spotify:collection:tracks", "spotify:collection", "spotify:user:me:collection"]) assert.ok(asIsLikedSongs(uri), uri);
  for (const uri of ["spotify:collection:your-episodes", "spotify:collection:local-files", "spotify:user:me:playlist:x", "spotify:album:x"]) {
    assert.ok(!asIsLikedSongs(uri), uri);
  }
});

test("goes back to the first album when the list repeats", () => {
  const items = asPlayerItems([["a"], ["b", "c"]]);
  assert.deepEqual(asSkipTarget({ ...at(1, items), nextItems: [items[2], items[0]] }), { song: items[0], arrived: true });
});

test("merges stored config over defaults and ignores garbage", () => {
  assert.deepEqual(asParseConfig('{"singles":false,"extra":1}'), { singles: false });
  for (const raw of [null, "x", "null", "[1]", '{"singles":"no"}']) assert.deepEqual(asParseConfig(raw), { singles: true });
});
