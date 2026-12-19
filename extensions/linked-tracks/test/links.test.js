const test = require("node:test");
const assert = require("node:assert/strict");
const { ltLink, ltReorder, ltPlaylistKey, ltParseData } = require("../linked-tracks.js");

const songs = (text) => [...text].map((uri) => ({ uri, name: uri.toUpperCase(), artists: "x" }));
const text = (groups) => groups.map((group) => group.map((song) => song.uri).join(""));

test("links songs, taking them out of their old groups", () => {
  assert.deepEqual(text(ltLink([], songs("ab"))), ["ab"]);
  assert.deepEqual(text(ltLink([songs("abc"), songs("de")], songs("cdf"))), ["ab", "cdf"]);
});

test("moves a song up or down", () => {
  assert.deepEqual(text([ltReorder(songs("abc"), 2, -1), ltReorder(songs("abc"), 0, 1)]), ["acb", "bac"]);
});

test("uses one key for every address of a playlist", () => {
  assert.equal(ltPlaylistKey("spotify:playlist:x1"), "spotify:playlist:x1");
  assert.equal(ltPlaylistKey("spotify:user:me:playlist:x1"), "spotify:playlist:x1");
  for (const uri of ["spotify:collection:tracks", "spotify:collection", "spotify:user:me:collection"]) {
    assert.equal(ltPlaylistKey(uri), "spotify:collection:tracks");
  }
  for (const uri of ["spotify:album:x", "spotify:collection:your-episodes", "", null, undefined]) assert.equal(ltPlaylistKey(uri), null);
});

test("reads stored links back, and reports damaged ones", () => {
  const playlists = { "spotify:playlist:x": { name: "Mix", groups: [songs("ab")] } };
  const raw = JSON.stringify({ version: 1, playlists });
  assert.deepEqual(ltParseData(raw), { data: { version: 1, playlists }, damaged: false });
  assert.deepEqual(ltParseData(null), { data: { version: 1, playlists: {} }, damaged: false });
  for (const bad of ["{", "null", "[]", '{"playlists":[]}']) assert.equal(ltParseData(bad).damaged, true, bad);
  const partly = ltParseData(JSON.stringify({ playlists: { p: { name: "Mix", groups: [songs("ab"), songs("c"), [1, 2]] } } }));
  assert.deepEqual(text(partly.data.playlists.p.groups), ["ab"]);
  assert.equal(partly.damaged, true);
});
