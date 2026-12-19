const test = require("node:test");
const assert = require("node:assert/strict");
const { tpNextAction } = require("../trim-points.js");

const TRIM = { start: 30_000, end: 180_000 };
// A normal step: 250 ms of playback in 250 ms of real time, in the middle of the track.
const step = (overrides) => tpNextAction({ prev: 60_000, pos: 60_250, elapsed: 250, trim: TRIM, repeatOne: false, ...overrides });

test("does nothing in the middle of the trim", () => {
  assert.equal(step({}), "none");
});

test("a new playback before the start point jumps to it", () => {
  assert.equal(step({ prev: null, pos: 0 }), "seek");
  assert.equal(step({ prev: null, pos: 900 }), "seek");
});

test("a new playback at or past the start point is left alone", () => {
  assert.equal(step({ prev: null, pos: 30_000 }), "none");
  assert.equal(step({ prev: null, pos: 45_000 }), "none");
  assert.equal(step({ prev: null, pos: 200_000 }), "none");
});

test("playing up to the end point goes to the next track", () => {
  assert.equal(step({ prev: 179_900, pos: 180_150 }), "next");
  assert.equal(step({ prev: 179_750, pos: 180_000 }), "next");
});

test("on repeat-one, the end point goes back to the start point", () => {
  assert.equal(step({ prev: 179_900, pos: 180_150, repeatOne: true }), "seek");
});

test("dragging the progress bar past the end point keeps playing", () => {
  assert.equal(step({ prev: 100_000, pos: 190_000 }), "none");
  assert.equal(step({ prev: 190_000, pos: 190_250 }), "none");
});

test("dragging back before the start point keeps playing", () => {
  assert.equal(step({ prev: 60_000, pos: 5_000 }), "none");
  assert.equal(step({ prev: 5_000, pos: 5_250 }), "none");
});

test("a slow timer still counts as playback", () => {
  assert.equal(step({ prev: 170_000, pos: 185_000, elapsed: 15_000 }), "next");
});

test("the Previous button restarts at the start point", () => {
  assert.equal(step({ prev: 60_000, pos: 0 }), "seek");
  assert.equal(step({ prev: 60_000, pos: 600 }), "seek");
  assert.equal(step({ prev: 60_000, pos: 600, trim: { start: 0, end: 180_000 } }), "none");
});

test("a stall or a pause just before the end point doesn't hide it", () => {
  assert.equal(step({ prev: 179_900, pos: 180_150, elapsed: 60_000 }), "next");
  assert.equal(step({ prev: 179_900, pos: 180_150, elapsed: 0 }), "next");
});

test("dragging past the end point while paused keeps playing", () => {
  assert.equal(step({ prev: 100_000, pos: 190_000, elapsed: 0 }), "none");
});

test("works with only one of the two points", () => {
  assert.equal(step({ prev: null, pos: 0, trim: { start: 30_000, end: null } }), "seek");
  assert.equal(step({ prev: 239_900, pos: 240_150, trim: { start: 30_000, end: null } }), "none");
  assert.equal(step({ prev: null, pos: 0, trim: { start: 0, end: 180_000 } }), "none");
});
