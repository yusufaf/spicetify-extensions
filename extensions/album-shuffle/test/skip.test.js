const test = require("node:test");
const assert = require("node:assert/strict");
const { asPlayerItems, asRegisterSkipButton } = require("../album-shuffle.js");

const LIST = "spotify:internal:album-shuffle:test";

/** A player showing up to 50 upcoming songs. `onSkip` can return a state to use instead. */
function setUp(items, { queued = [], onSkip = () => null } = {}) {
  const stateAt = (index) => ({
    context: { uri: LIST },
    item: items[index],
    previousItems: items.slice(Math.max(0, index - 1), index),
    nextItems: [...queued, ...items.slice(index + 1)].slice(0, 50),
  });
  const messages = [];
  const jumps = [];
  const attributes = {};
  let click;
  const player = {
    _state: stateAt(0),
    getEvents: () => ({ addListener() {} }),
    async skipTo({ uid }) {
      jumps.push(uid);
      const next = stateAt(items.findIndex((item) => item.uid === uid));
      player._state = onSkip(next, player) ?? next;
    },
  };
  globalThis.Spicetify = {
    Platform: { PlayerAPI: player },
    showNotification: (text) => messages.push(text),
    Playbar: {
      Button: class {
        constructor(label, icon, onClick) {
          click = onClick;
          this.element = {
            style: {},
            classList: { add() {} },
            setAttribute: (name, value) => { attributes[name] = value; },
            removeAttribute: (name) => { delete attributes[name]; },
          };
        }
      },
    },
  };
  asRegisterSkipButton();
  return { player, messages, jumps, attributes, click };
}

const long = () => asPlayerItems([Array.from({ length: 120 }, (_, i) => `a${i}`), ["b"]]);

test("leaves a long album in several jumps, even when no upcoming songs show for a moment", async () => {
  const { player, messages, jumps, attributes, click } = setUp(long(), {
    onSkip(next, p) {
      setTimeout(() => { p._state = next; }, 150);
      return { ...next, nextItems: [] };
    },
  });
  await click();
  assert.deepEqual(jumps, ["as0of2-50", "as0of2-100", "as1of2-0"]);
  assert.equal(player._state.item.uri, "b");
  assert.deepEqual(messages, []);
  assert.ok(!("aria-disabled" in attributes));
});

test("stops without a message when something else starts playing during a skip", async () => {
  const other = { context: { uri: "spotify:playlist:x" }, item: { uid: "x" }, previousItems: [], nextItems: [] };
  const { messages, jumps, click } = setUp(long(), { onSkip: () => other });
  await click();
  assert.equal(jumps.length, 1);
  assert.deepEqual(messages, []);
});

test("ignores a second click during a skip", async () => {
  const { jumps, click } = setUp(asPlayerItems([["a"], ["b"], ["c"]]));
  await Promise.all([click(), click()]);
  assert.deepEqual(jumps, ["as1of3-0"]);
});

test("says why it can't skip", async () => {
  const last = setUp(asPlayerItems([["a", "b"]]));
  await last.click();
  assert.deepEqual(last.messages, ["This is the last album"]);
  const queued = Array.from({ length: 60 }, (_, i) => ({ uri: `q${i}`, uid: `q${i}`, provider: "queue" }));
  const behind = setUp(asPlayerItems([["a"], ["b"]]), { queued });
  await behind.click();
  assert.deepEqual(behind.messages, ["Your queue is too long to skip the album"]);
  // With Spotify's own shuffle on, any album can come last.
  const end = setUp(asPlayerItems([["a"], ["b"]]));
  end.player._state.nextItems = [];
  await end.click();
  assert.deepEqual(end.messages, ["No other album is coming up"]);
});
