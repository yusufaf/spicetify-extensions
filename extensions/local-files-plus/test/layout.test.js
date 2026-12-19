const test = require("node:test");
const assert = require("node:assert/strict");
const { columnLine, withExtraColumns, templateLines, visibleRowRange, customListKey } = require("../local-files-plus.js");

// Copied from the Local Files grid on Spotify 1.3.6.
const NATIVE =
  "[index] var(--index-column-width, 16px) [first] minmax(var(--first-min-width), var(--first-max-width, 4fr)) " +
  "[var1] minmax(var(--var1-min-width), var(--var1-max-width, 2fr)) [last] minmax(var(--last-min-width), var(--last-max-width, 1fr))";
const COLS = [
  { id: "quality", width: "100px" },
  { id: "year", width: "60px" },
];

test("puts the extra columns right before Spotify's last one, keeping its own widths", () => {
  const out = withExtraColumns(NATIVE, COLS);
  assert.deepEqual(templateLines(out), ["index", "first", "var1", "lfp-quality", "lfp-year", "last"]);
  assert.ok(out.startsWith(NATIVE.slice(0, NATIVE.indexOf("[last]"))));
  assert.ok(out.includes("[lfp-quality] 100px [lfp-year] 60px [last]"));
});

test("follows Spotify's template when Album is hidden", () => {
  const noAlbum = NATIVE.replace(/\[var1\].*?(?=\[last\])/, "");
  assert.deepEqual(templateLines(withExtraColumns(noAlbum, COLS)), ["index", "first", "lfp-quality", "lfp-year", "last"]);
});

test("returns null when there is no column to anchor on, and the template itself with nothing to add", () => {
  assert.equal(withExtraColumns("", COLS), null);
  assert.equal(withExtraColumns("[index] 16px [first] 1fr", COLS), null);
  assert.equal(withExtraColumns(NATIVE, []), NATIVE);
});

test("gives a multi-word column id a valid line name", () => {
  assert.equal(columnLine("albumArtist"), "lfp-albumArtist");
});

test("renders only the rows around the viewport", () => {
  assert.deepEqual(visibleRowRange({ scrolled: 0, viewHeight: 560, total: 277, rowHeight: 56, buffer: 8 }), [0, 18]);
  assert.deepEqual(visibleRowRange({ scrolled: 5600, viewHeight: 560, total: 277, rowHeight: 56, buffer: 8 }), [92, 118]);
});

test("clamps the rows when the list sits below the viewport's top or is shorter than the scroll", () => {
  assert.deepEqual(visibleRowRange({ scrolled: -300, viewHeight: 560, total: 3, rowHeight: 56, buffer: 8 }), [0, 3]);
  assert.deepEqual(visibleRowRange({ scrolled: 9000, viewHeight: 560, total: 3, rowHeight: 56, buffer: 8 }), [3, 3]);
});

test("the custom list's key changes with anything that changes its rows, and with nothing else", () => {
  const base = { filterText: "flac", sortColId: "year", sortDir: "asc", lines: ["index", "last"], first: 0, last: 10, dataVersion: 1 };
  assert.equal(customListKey(base), customListKey({ ...base, lines: ["index", "last"] }));
  for (const change of [{ filterText: "mp3" }, { sortColId: null }, { sortDir: "desc" }, { lines: ["index"] }, { first: 1 }, { last: 11 }, { dataVersion: 2 }]) {
    assert.notEqual(customListKey({ ...base, ...change }), customListKey(base), JSON.stringify(change));
  }
});
