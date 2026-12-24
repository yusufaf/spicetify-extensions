const test = require("node:test");
const assert = require("node:assert/strict");
const { sqEnds, sqDue, sqCandidates, sqPick, sqApplySong, sqParseState, sqParseConfig, sqRecent, sqTexts } = require("../side-quests.js");

const DAY = 86400000;
const now = new Date(2026, 11, 23, 12).getTime(); // A Wednesday.
const ago = (days) => new Date(now - days * DAY).toISOString();
const album = (id, extra) => ({ type: "album", albumType: "album", uri: `spotify:album:${id}`, name: id, artists: [{ uri: "spotify:artist:x", name: "X" }], images: [], addedAt: ago(900), lastPlayedAt: null, ...extra });
const artist = (id, extra) => ({ type: "artist", uri: `spotify:artist:${id}`, name: id, images: [], addedAt: ago(900), lastPlayedAt: null, ...extra });
const playlist = (id, extra) => ({ type: "playlist", uri: `spotify:playlist:${id}`, name: id, images: [], addedAt: ago(900), lastPlayedAt: ago(400), madeForName: null, ...extra });
const names = (items, kind, days = 180, offered = {}) => sqCandidates(items, kind, days, now, offered).map(({ name }) => name);

test("daily quests end at the next midnight, also across a year", () => {
  assert.equal(sqEnds("daily", now, false), "2026-12-24");
  assert.equal(sqEnds("daily", new Date(2026, 11, 31, 23, 59).getTime(), false), "2027-01-01");
});

test("weekly quests end on the next Monday", () => {
  assert.equal(sqEnds("return", now, false), "2026-12-28");
  assert.equal(sqEnds("return", new Date(2026, 11, 28, 0, 1).getTime(), false), "2027-01-04");
  assert.equal(sqEnds("return", new Date(2026, 11, 27, 23).getTime(), false), "2026-12-28");
});

test("a first run late in the week gets the following week too", () => {
  assert.equal(sqEnds("return", new Date(2026, 11, 24, 12).getTime(), true), "2026-12-28");
  for (const day of [25, 26, 27]) assert.equal(sqEnds("return", new Date(2026, 11, day, 12).getTime(), true), "2027-01-04");
  assert.equal(sqEnds("daily", new Date(2026, 11, 27, 12).getTime(), true), "2026-12-28");
});

test("slots are due when missing, over, or too far ahead", () => {
  const slot = (ends) => ({ ends, quest: null });
  assert.deepEqual(sqDue(undefined, now), ["daily", "return", "unheard"]);
  assert.deepEqual(sqDue({ slots: { daily: slot("2026-12-24"), return: slot("2026-12-28"), unheard: slot("2027-01-04") } }, now), []);
  assert.deepEqual(sqDue({ slots: { daily: slot("2026-12-23"), return: slot("2026-12-28"), unheard: slot("2030-01-01") } }, now), ["daily", "unheard"]);
});

test("albums to return to were last played long ago", () => {
  const items = [album("old", { lastPlayedAt: ago(200) }), album("recent", { lastPlayedAt: ago(20) }), album("none"), album("single", { albumType: "single", lastPlayedAt: ago(200) })];
  assert.deepEqual(names(items, "return"), ["old"]);
  assert.deepEqual(names(items, "return", 15), ["old", "recent"]);
});

test("albums without a play on record were saved long ago", () => {
  const items = [album("old"), album("new", { addedAt: ago(5) }), album("played", { lastPlayedAt: ago(200) }), album("compilation", { albumType: "compilation" })];
  assert.deepEqual(names(items, "unheard"), ["old"]);
});

test("playlists need an old play date and can't be made for the user", () => {
  const items = [playlist("old"), playlist("recent", { lastPlayedAt: ago(3) }), playlist("none", { lastPlayedAt: null }), playlist("mix", { madeForName: "Me" }), playlist("empty", { isEmpty: true })];
  assert.deepEqual(names(items, "playlist"), ["old"]);
});

test("artists are left out when they or their saved albums were played lately", () => {
  const items = [
    artist("quiet"),
    artist("played", { lastPlayedAt: ago(10) }),
    artist("new", { addedAt: ago(10) }),
    artist("viaAlbum"),
    artist("oldAlbum"),
    album("a", { artists: [{ uri: "spotify:artist:viaAlbum" }], lastPlayedAt: ago(10) }),
    album("b", { artists: [{ uri: "spotify:artist:oldAlbum" }], lastPlayedAt: ago(300) }),
  ];
  assert.deepEqual(names(items, "artist"), ["quiet", "oldAlbum"]);
});

test("items offered in the last 30 days are left out", () => {
  const items = [album("a"), album("b")];
  assert.deepEqual(names(items, "unheard", 180, { "spotify:album:a": now - 29 * DAY }), ["b"]);
  assert.deepEqual(names(items, "unheard", 180, sqRecent({ "spotify:album:a": now - 31 * DAY }, now)), ["a", "b"]);
});

test("a pick is always one of the candidates", () => {
  const candidates = sqCandidates([album("a"), album("b"), album("c", { addedAt: ago(200) })], "unheard", 180, now, {});
  for (const random of [0, 0.3, 0.5, 0.9, 0.999999]) assert.ok(candidates.includes(sqPick(candidates, now, () => random)));
  assert.equal(sqPick(candidates.slice(0, 1), now, () => 0.999999), candidates[0]);
});

test("every candidate can be picked", () => {
  const candidates = sqCandidates([album("a"), album("b"), album("c", { addedAt: ago(200) })], "unheard", 180, now, {});
  const picked = new Set();
  for (let i = 0; i < 1000; i++) picked.add(sqPick(candidates, now, () => i / 1000).name);
  assert.equal(picked.size, 3);
});

test("something neglected 4 times as long is picked twice as often", () => {
  const candidates = [{ since: now - 800 * DAY }, { since: now - 200 * DAY }];
  let older = 0;
  for (let i = 0; i < 3000; i++) if (sqPick(candidates, now, () => i / 3000) === candidates[0]) older++;
  assert.ok(Math.abs(older - 2000) <= 1, `${older} of 3000`);
});

const quest = (kind, uri, goal) => ({ kind, uri, name: "Q", by: "", image: "", since: 0, goal, heard: [], doneAt: null });
const song = (id, extra) => ({ uri: `spotify:track:${id}`, album: "spotify:album:a", artists: ["spotify:artist:a"], context: "spotify:playlist:p", provider: "context", ...extra });

test("songs count once, and the last one finishes the quest", () => {
  const start = quest("artist", "spotify:artist:a", 2);
  const one = sqApplySong(start, song(1), now);
  assert.deepEqual(one.heard, ["spotify:track:1"]);
  assert.equal(start.heard.length, 0);
  assert.equal(sqApplySong(one, song(1), now), one);
  const done = sqApplySong(one, song(2), now);
  assert.equal(done.doneAt, now);
  assert.equal(sqApplySong(done, song(3), now), done);
});

test("artist quests count any song crediting the artist, also queued ones", () => {
  const q = quest("artist", "spotify:artist:a", 3);
  assert.notEqual(sqApplySong(q, song(1, { artists: ["spotify:artist:b", "spotify:artist:a"], provider: "queue" }), now), q);
  assert.equal(sqApplySong(q, song(1, { artists: ["spotify:artist:b"] }), now), q);
});

test("playlist quests only count songs played from the playlist", () => {
  const q = quest("playlist", "spotify:playlist:p", 5);
  assert.notEqual(sqApplySong(q, song(1), now), q);
  assert.equal(sqApplySong(q, song(1, { context: "spotify:playlist:other" }), now), q);
  assert.equal(sqApplySong(q, song(1, { provider: "queue" }), now), q);
  assert.equal(sqApplySong(q, song(1, { provider: "autoplay" }), now), q);
});

test("album quests count songs of the album from anywhere, and another release played as the album", () => {
  const q = quest("return", "spotify:album:a", 5);
  assert.notEqual(sqApplySong(q, song(1, { provider: "queue" }), now), q);
  assert.notEqual(sqApplySong(q, song(1, { album: "spotify:album:b", context: "spotify:album:a" }), now), q);
  assert.equal(sqApplySong(q, song(1, { album: "spotify:album:b", context: "spotify:album:a", provider: "queue" }), now), q);
  assert.equal(sqApplySong(q, song(1, { album: "spotify:album:b" }), now), q);
});

test("state is read back, and bad slots are dropped", () => {
  const good = { ends: "2026-12-24", quest: quest("artist", "spotify:artist:a", 3) };
  const raw = JSON.stringify({ version: 1, users: { me: { slots: { daily: good, return: { ends: 5 }, unheard: { ends: "2026-12-28", quest: { kind: "return" } } }, finished: 4, offered: { a: 1, b: "x" } } } });
  const { state, damaged, newer } = sqParseState(raw);
  assert.deepEqual(state.users.me, { slots: { daily: good }, finished: 4, offered: { a: 1 } });
  assert.equal(damaged, true);
  assert.equal(newer, false);
});

test("missing, unreadable and newer state", () => {
  assert.deepEqual(sqParseState(null), { state: { version: 1, users: {} }, damaged: false, newer: false });
  assert.equal(sqParseState("{nope").damaged, true);
  assert.equal(sqParseState("[]").damaged, true);
  assert.equal(sqParseState('{"version":2}').newer, true);
});

test("settings fall back to on", () => {
  assert.deepEqual(sqParseConfig(null), { button: true, notify: true });
  assert.deepEqual(sqParseConfig('{"button":false,"notify":"x"}'), { button: false, notify: true });
});

test("texts never say that something wasn't played", () => {
  const since = new Date(2023, 4, 2).getTime();
  const unheard = sqTexts({ ...quest("unheard", "spotify:album:a", 5), name: "Album", by: "Artist", since });
  assert.deepEqual(unheard, { title: "Play “Album” by Artist", reason: "Saved in 2023, no play on record" });
  assert.equal(sqTexts({ ...quest("artist", "spotify:artist:a", 3), name: "Artist", since }).title, "Play 3 songs by Artist");
  assert.match(sqTexts({ ...quest("return", "spotify:album:a", 5), since }).reason, /^Last played .*2023$/);
});
