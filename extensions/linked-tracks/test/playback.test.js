const test = require("node:test");
const assert = require("node:assert/strict");

const LIST = "spotify:playlist:list";
const LIKED = "spotify:playlist:liked";
const SHOWN = 80;

/** Loads the extension with a player that keeps its queue the way Spotify does. */
function start(t, order) {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const row = (uri) => ({ contextTrack: { uri, uid: `row-${uri}` }, provider: "context" });
  let copies = 0;
  let list = order.slice(1).map(row);
  const queue = { queueRevision: 0, track: row(order[0]), nextTracks: [], prevTracks: [] };
  const show = () => {
    queue.nextTracks = list.slice(0, SHOWN);
    queue.queueRevision++;
  };
  const without = (songs) => list.filter((item) => !songs.some((song) => song.uid === item.contextTrack.uid));
  const place = (rest, items, where) => {
    const { uid } = where.before ?? where.after;
    const at = rest.findIndex((item) => item.contextTrack.uid === uid);
    list = rest.toSpliced(where.before ? at : at + 1, 0, ...items);
    show();
  };
  const state = { shuffle: true, sessionId: "s1", context: { uri: LIST } };
  const reads = { failures: 0, count: 0 };
  const device = { isLocal: true };
  const changes = [];
  globalThis.Spicetify = {
    LocalStorage: { set: () => {}, get: () => null },
    Platform: {
      UserAPI: { getUser: async () => ({ username: "me" }) },
      ConnectAPI: { getState: () => ({ activeDevice: device }) },
      PlaylistAPI: {
        getMetadata: async (uri) => ({ uri: uri === "spotify:user:me:collection" ? LIKED : uri }),
        getContents: async () => {
          reads.count++;
          if (reads.failures-- > 0) throw new Error("offline");
          return { items: order.map((uri) => ({ uri })) };
        },
      },
      PlayerAPI: {
        _state: state,
        _queue: { _queue: queue },
        removeFromQueue: async (songs) => {
          changes.push("remove");
          list = without(songs);
          show();
        },
        reorderQueue: async (songs, where) => {
          changes.push("move");
          place(without(songs), songs.map((song) => list.find((item) => item.contextTrack.uid === song.uid)), where);
        },
        insertIntoQueue: async (songs, where) => {
          changes.push("add");
          place(list, songs.map(({ uri }) => ({ contextTrack: { uri, uid: `q${copies++}` }, provider: "context" })), where);
        },
      },
    },
  };
  t.mock.method(console, "error", () => {});
  delete require.cache[require.resolve("../linked-tracks.js")];
  const extension = require("../linked-tracks.js");
  show();
  const settle = async (ms = 3000) => {
    for (let passed = 0; passed < ms; passed += 50) {
      extension.ltOnUpdate();
      t.mock.timers.tick(50);
      for (let i = 0; i < 10; i++) await Promise.resolve();
    }
  };
  return {
    state, reads, device, changes, settle,
    findLikedSongs: extension.ltFindLikedSongs,
    link: (...groups) => extension.ltSetGroups(state.context.uri === LIKED ? "spotify:collection:tracks" : LIST, "List", groups.map((uris) => uris.map((uri) => ({ uri, name: uri, artists: "" })))),
    remove: (uri) => {
      list = list.filter((item) => item.contextTrack.uri !== uri);
      show();
    },
    next: () => {
      queue.prevTracks = [...queue.prevTracks, queue.track].slice(-20);
      queue.track = list.shift();
      show();
      extension.ltOnUpdate();
    },
    upcoming: () => list.map((item) => item.contextTrack.uri),
    playing: () => queue.track.contextTrack.uri,
  };
}

const long = Array.from({ length: 130 }, (_, i) => `s${i}`);
const count = (list, uri) => list.filter((other) => other === uri).length;

test("brings songs together while a linked playlist is shuffled", async (t) => {
  const player = start(t, ["p", "x", "b", "y", "a"]);
  player.link(["a", "b"]);
  await player.settle();
  assert.deepEqual(player.upcoming(), ["x", "a", "b", "y"]);
});

test("recognizes Liked Songs by the playlist URI it plays under", async (t) => {
  const player = start(t, ["p", "x", "b", "y", "a"]);
  player.state.context.uri = LIKED;
  player.link(["a", "b"]);
  await player.settle();
  assert.deepEqual(player.changes, []);
  await player.findLikedSongs();
  await player.settle();
  assert.deepEqual(player.upcoming(), ["x", "a", "b", "y"]);
});

test("waits until the upcoming songs stop changing", async (t) => {
  const player = start(t, ["p", "x", "b", "y", "a"]);
  player.link(["a", "b"]);
  await player.settle(1000);
  assert.deepEqual(player.changes, []);
  player.next();
  await player.settle(1000);
  assert.deepEqual(player.changes, []);
  await player.settle(1000);
  assert.deepEqual(player.upcoming(), ["a", "b", "y"]);
});

test("doesn't bring back a song that played before it was linked", async (t) => {
  const player = start(t, long);
  await player.settle();
  for (let i = 0; i < 30; i++) player.next();
  player.link(["s1", "s35"]);
  await player.settle();
  assert.equal(count(player.upcoming(), "s1"), 0);
});

test("doesn't bring back a song after playback was on another device", async (t) => {
  const player = start(t, long);
  player.link(["s1", "s40"]);
  player.device.isLocal = false;
  await player.settle();
  for (let i = 0; i < 30; i++) player.next();
  player.device.isLocal = true;
  await player.settle();
  assert.equal(count(player.upcoming(), "s1"), 0);
});

test("doesn't bring back a song the user removed from the upcoming songs", async (t) => {
  const player = start(t, ["p", "o", "x", "b", "y", "a", "z"]);
  player.next();
  player.link(["a", "b"]);
  await player.settle();
  player.remove("b");
  await player.settle();
  assert.equal(count(player.upcoming(), "b"), 0);
});

test("plays a song once when it is unlinked while its copy is upcoming", async (t) => {
  const player = start(t, long);
  player.link(["s5", "s100"]);
  await player.settle();
  assert.equal(player.upcoming().indexOf("s100"), player.upcoming().indexOf("s5") + 1);
  player.link();
  for (let i = 0; i < 40; i++) player.next();
  await player.settle();
  assert.equal(count(player.upcoming(), "s100"), 0);
});

test("removes the copy of an unlinked song when shuffle is turned off", async (t) => {
  const player = start(t, long);
  player.link(["s5", "s100"], ["s7", "s8"]);
  await player.settle();
  assert.equal(count(player.upcoming(), "s100"), 2);
  player.link(["s7", "s8"]);
  player.state.shuffle = false;
  await player.settle();
  assert.equal(count(player.upcoming(), "s100"), 1);
});

test("reads the playlist again when that failed", async (t) => {
  const player = start(t, ["p", "x", "b", "y", "a"]);
  player.reads.failures = 1;
  player.link(["a", "b"]);
  await player.settle();
  assert.deepEqual(player.changes, []);
  await player.settle(62000);
  assert.deepEqual(player.upcoming(), ["x", "a", "b", "y"]);
  assert.equal(player.reads.count, 2);
});
