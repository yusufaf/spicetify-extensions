const test = require("node:test");
const assert = require("node:assert/strict");
const { tpParseTime, tpFormatTime, tpTrimProblem, tpEffectiveTrim, tpFindTrim, tpLocalTrackInfo } = require("../trim-points.js");

test("reads the ways people write a time", () => {
  assert.equal(tpParseTime("1:23"), 83_000);
  assert.equal(tpParseTime(" 83 "), 83_000);
  assert.equal(tpParseTime("0:05"), 5_000);
  assert.equal(tpParseTime("1:23.5"), 83_500);
  assert.equal(tpParseTime("1:23.456"), 83_500);
  assert.equal(tpParseTime("1:02:03"), 3_723_000);
  assert.equal(tpParseTime("90:00"), 5_400_000);
});

test("rejects text that isn't a time", () => {
  for (const text of ["", "abc", "1:", ":30", "1:75", "1:75:00", "-5", "1:2:3:4"]) assert.equal(tpParseTime(text), null, text);
});

test("formats times so they read back the same", () => {
  assert.equal(tpFormatTime(0), "0:00");
  assert.equal(tpFormatTime(83_000), "1:23");
  assert.equal(tpFormatTime(59_960), "1:00");
  assert.equal(tpFormatTime(3_723_000), "1:02:03");
  for (const ms of [5_000, 83_500, 3_723_000]) assert.equal(tpParseTime(tpFormatTime(ms)), ms);
});

test("explains points that can't work", () => {
  assert.equal(tpTrimProblem(0, 60_000, 200_000), null);
  assert.equal(tpTrimProblem(30_000, null, 200_000), null);
  assert.equal(tpTrimProblem(30_000, 60_000, 0), null);
  assert.match(tpTrimProblem(200_000, null, 200_000), /start must be before/);
  assert.match(tpTrimProblem(0, 200_001, 200_000), /end can't be after/);
  assert.match(tpTrimProblem(0, 198_500, 200_000), /last 2 seconds/);
  assert.equal(tpTrimProblem(0, 198_000, 200_000), null);
  assert.match(tpTrimProblem(60_000, 60_500, 200_000), /at least a second/);
});

test("drops an end point in the track's last 2 seconds", () => {
  assert.deepEqual(tpEffectiveTrim({ start: 5_000, end: 198_500 }, 200_000), { start: 5_000, end: null });
  assert.deepEqual(tpEffectiveTrim({ start: 0, end: 198_000 }, 200_000), { start: 0, end: 198_000 });
  assert.equal(tpEffectiveTrim({ start: 0, end: 199_000 }, 200_000), null);
  assert.equal(tpEffectiveTrim(null, 200_000), null);
});

test("finds a trim by the playing track or the row it was relinked from", () => {
  const trims = { "spotify:track:row": { start: 1 } };
  assert.equal(tpFindTrim(trims, { uri: "spotify:track:row" }), trims["spotify:track:row"]);
  assert.equal(tpFindTrim(trims, { uri: "spotify:track:other", metadata: { "save_track.uri": "spotify:track:row" } }), trims["spotify:track:row"]);
  assert.equal(tpFindTrim(trims, { uri: "spotify:track:other" }), null);
  assert.equal(tpFindTrim(trims, null), null);
});

test("reads a local file's details from its URI", () => {
  assert.deepEqual(tpLocalTrackInfo("spotify:local:Some+Artist:Album:It%27s+Here:215"), { name: "It's Here", artists: "Some Artist", duration: 215_000 });
  assert.deepEqual(tpLocalTrackInfo("spotify:local::::0"), { name: "Local file", artists: "", duration: 0 });
});
