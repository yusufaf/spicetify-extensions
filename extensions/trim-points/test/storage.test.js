const test = require("node:test");
const assert = require("node:assert/strict");
const { tpParseData, tpParseConfig } = require("../trim-points.js");

const EMPTY = { version: 1, trims: {} };
const TRIM = { start: 30_000, end: null, name: "Song", artists: "Artist", duration: 200_000, updatedAt: 1 };

test("starts empty when nothing is stored", () => {
  assert.deepEqual(tpParseData(null), { data: EMPTY, corrupt: false, dropped: 0 });
});

test("flags unreadable data as corrupt", () => {
  for (const raw of ["{nope", "null", '{"trims":[]}', "[]"]) {
    assert.deepEqual(tpParseData(raw), { data: EMPTY, corrupt: true, dropped: 0 }, raw);
  }
});

test("keeps valid trims and drops malformed ones", () => {
  const trims = { good: TRIM, backwards: { ...TRIM, end: 10 }, noName: { start: 0, end: 5 }, text: "x" };
  assert.deepEqual(tpParseData(JSON.stringify({ version: 1, trims })), {
    data: { version: 1, trims: { good: TRIM } },
    corrupt: false,
    dropped: 3,
  });
});

test("merges stored config over defaults and ignores garbage", () => {
  const defaults = { enabled: true, showMarkers: true };
  assert.deepEqual(tpParseConfig('{"enabled":false,"extra":1}'), { ...defaults, enabled: false });
  for (const raw of [null, "x", "[1]", '{"enabled":"no"}']) assert.deepEqual(tpParseConfig(raw), defaults);
});
