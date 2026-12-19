const test = require("node:test");
const assert = require("node:assert/strict");
const { LT_NEAR, LT_MAX_SONGS, ltGatherAt, ltNextMove, ltLeftovers, ltIsDone, ltSnapshot } = require("../linked-tracks.js");

const song = (uri, extra = {}) => ({ uri, uid: `row-${uri}`, queued: false, copy: false, ...extra });
const queued = (uri) => song(uri, { uid: `mine-${uri}`, queued: true });
const songs = (text) => [...text].map((uri) => song(uri));

/** Upcoming songs that change the way Spotify's own queue functions do. */
class Player {
  constructor(order, { shown = 80, queue = [] } = {}) {
    this.rest = order.map((uri) => song(uri));
    this.upcoming = [...queue];
    this.shown = shown;
    this.copies = 0;
    this.next();
  }

  next() {
    this.playing = this.upcoming.shift() ?? this.rest.shift();
    this.fill();
    return this.playing;
  }

  fill() {
    this.rest.unshift(...this.upcoming.splice(this.shown));
    while (this.upcoming.length < this.shown && this.rest.length) this.upcoming.push(this.rest.shift());
  }

  apply({ type, songs: changed, where }) {
    if (type === "remove") {
      this.upcoming = this.upcoming.filter((s) => !changed.some((c) => c.uid === s.uid));
      this.fill();
      return;
    }
    const anchor = where.before ?? where.after;
    const moved = type === "move"
      ? changed.map((c) => this.upcoming.find((s) => s.uid === c.uid))
      : changed.map(({ uri }) => song(uri, { uid: `q${this.copies++}`, copy: true }));
    assert.ok(moved.every(Boolean) && !moved.some((s) => s.uid === anchor.uid));
    const left = this.upcoming.filter((s) => !moved.includes(s));
    const at = left.findIndex((s) => s.uid === anchor.uid);
    assert.ok(at >= 0, "the anchor is an upcoming song");
    left.splice(where.before ? at : at + 1, 0, ...moved);
    this.upcoming = left;
    this.fill();
  }
}

/** Plays everything, bringing linked songs together before each song. Returns the URIs played. */
function playAll(player, groups) {
  const gone = new Set();
  const copied = new Set();
  const heard = [];
  for (; player.playing; player.next()) {
    heard.push(player.playing.uri);
    if (!player.playing.queued) gone.add(player.playing.uri);
    if (player.playing.copy) copied.add(player.playing.uri);
    for (let moves = 0; ; moves++) {
      const move = ltNextMove({ playing: player.playing, upcoming: player.upcoming, groups, gone, copied });
      if (!move) break;
      assert.ok(moves < 20, `still changing: ${JSON.stringify(move)}`);
      player.apply(move);
      assert.ok(ltIsDone(move, player.upcoming), `not done: ${JSON.stringify(move)}`);
    }
    if (!player.upcoming.length) break;
  }
  return heard;
}

test("gathers around an upcoming song of the group", () => {
  const at = ltGatherAt(songs("xybza"), ["a", "b"], false);
  assert.ok([2, 4].includes(at), `index of a linked song, not ${at}`);
});

test("gathers right after the playing song, behind songs the user queued", () => {
  assert.equal(ltGatherAt(songs("xyb"), ["b"], true), 0);
  assert.equal(ltGatherAt([queued("m"), queued("n"), ...songs("xyb")], ["b"], true), 2);
});

test("never gathers around a song the user queued", () => {
  assert.equal(ltGatherAt([queued("a"), ...songs("xa")], ["a", "b"], false), 2);
  assert.equal(ltGatherAt([queued("a")], ["b"], true), -1);
});

test("plays a group together and in order, wherever its songs are", () => {
  assert.equal(playAll(new Player([..."xbyazc"]), [["a", "b", "c"]]).join("").replace(/[xyz]/g, ""), "abc");
  assert.match(playAll(new Player([..."xbyazc"]), [["a", "b", "c"]]).join(""), /abc/);
  assert.match(playAll(new Player([..."xayzb"]), [["a", "b"]]).join(""), /ab/);
});

test("plays the rest of the group when a song from its middle plays first", () => {
  assert.equal(playAll(new Player([..."bxcya"]), [["a", "b", "c"]]).join(""), "bcxya");
});

test("keeps the user's queue first", () => {
  const player = new Player([..."axyb"]);
  player.upcoming.unshift(queued("m"));
  assert.equal(playAll(player, [["a", "b"]]).join(""), "ambxy");
});

test("plays every song once in long shuffled playlists, with groups in one piece", () => {
  let seed = 7;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let round = 0; round < 60; round++) {
    const order = Array.from({ length: 60 + round * 5 }, (_, i) => `s${i}`);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const groups = [["s1", "s2"], ["s3", "s4", "s5"], ["s10", "s6", "s9", "s7", "s8"]];
    const heard = playAll(new Player(order), groups);
    assert.deepEqual([...heard].sort(), [...order].sort());
    for (const group of groups) {
      if (group.includes(order[0])) continue;
      const start = heard.indexOf(group[0]);
      assert.deepEqual(heard.slice(start, start + group.length), group, `round ${round}`);
    }
  }
});

test("plays the largest possible group in one piece", () => {
  const order = Array.from({ length: 200 }, (_, i) => `s${i}`);
  const group = order.slice(30, 30 + LT_MAX_SONGS).reverse();
  const heard = playAll(new Player(order), [group]);
  assert.deepEqual([...heard].sort(), [...order].sort());
  const start = heard.indexOf(group[0]);
  assert.deepEqual(heard.slice(start, start + group.length), group);
});

test("leaves groups alone that are far away or down to one song", () => {
  const far = [...Array.from({ length: LT_NEAR }, (_, i) => song(`x${i}`)), song("b"), song("y"), song("a")];
  const state = { playing: song("p"), groups: [["a", "b"]], gone: new Set(), copied: new Set() };
  assert.equal(ltNextMove({ ...state, upcoming: far }), null);
  assert.equal(ltNextMove({ ...state, upcoming: songs("xa"), gone: new Set(["b"]) }), null);
  assert.equal(ltNextMove({ ...state, upcoming: songs("xa"), isPartial: true }), null);
});

test("removes a song's own place in the playlist while a copy is upcoming or has played", () => {
  const copy = song("b", { uid: "q1", copy: true });
  const state = { playing: song("a"), upcoming: [copy, ...songs("xbcy")], groups: [["a", "b", "c"]], gone: new Set(["a", "c"]), copied: new Set(["c"]) };
  assert.deepEqual(ltNextMove(state), { type: "remove", songs: songs("bc") });
});

test("leaves no copies behind when shuffle is turned off", () => {
  const copies = ["b", "z"].map((uri) => song(uri, { uid: `q-${uri}`, copy: true }));
  assert.deepEqual(ltLeftovers([...copies, ...songs("bx")], new Set(["a", "b", "x"])), { type: "remove", songs: [copies[0]] });
  assert.equal(ltLeftovers(songs("ab"), new Set(["a", "b"])), null);
});

test("takes the playing song from the queue, since the player's state lags behind it during a skip", () => {
  const track = (uri, uid, provider = "context") => ({ contextTrack: { uri, uid }, provider });
  const PlayerAPI = {
    _state: { item: { uri: "old", uid: "old" } },
    _queue: { _queue: { track: track("a", "row-a"), nextTracks: [track("m", "q1", "queue"), track("b", "q2"), track("x", null)], prevTracks: [track("p", "row-p"), {}] } },
  };
  globalThis.Spicetify = { Platform: { PlayerAPI } };
  assert.deepEqual(ltSnapshot(), {
    playing: song("a"),
    upcoming: [song("m", { uid: "q1", queued: true }), song("b", { uid: "q2", copy: true }), song("x", { uid: "" })],
    previous: [song("p")],
  });
  PlayerAPI._queue._queue = null;
  assert.deepEqual(ltSnapshot(), { playing: null, upcoming: [], previous: [] });
});
