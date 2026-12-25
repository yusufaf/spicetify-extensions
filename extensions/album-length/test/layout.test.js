const test = require('node:test');
const assert = require('node:assert/strict');
const { minGridWidth, resolveLayout, withoutOwnColumn } = require('../album-length.js');

// Resolved templates from Spotify 1.3.6.
const LIKED = '[index] 16px [first] minmax(180px, 4fr) [var1] minmax(120px, 2fr) [var2] minmax(120px, 2fr) [last] minmax(120px, 1fr)';
const PLAYLIST = '[index] 16px [first] minmax(180px, 21.428571428571427fr) [var1] minmax(120px, 14.285714285714286fr) [var2] minmax(120px, 14.285714285714286fr) [var3] minmax(70px, 8.333333333333334fr) [var4] minmax(70px, 8.333333333333334fr) [var5] minmax(120px, 19.047619047619047fr) [last] minmax(120px, 1fr)';
const PLAYLIST_WITH_PRODUCERS = PLAYLIST.replace('[last]', '[producers] minmax(160px, 22%) [last]');

test('adds up track minimums, gaps and padding', () => {
  assert.equal(minGridWidth(LIKED, 16, 32), 556 + 4 * 16 + 32);
  assert.equal(minGridWidth(PLAYLIST_WITH_PRODUCERS, 16, 32), 1136);
  assert.equal(minGridWidth('[a] 10.5px [b] 20px', 0, 0), 30.5);
});

test("never fits a template with a minimum it can't read", () => {
  assert.equal(minGridWidth('[index] 16px [first] calc(10px + 1em) [last] 120px', 16, 32), Infinity);
  assert.equal(minGridWidth('[index] 16px [first] minmax(10%, 1fr) [last] 120px', 16, 32), Infinity);
  assert.equal(minGridWidth('[index] 16px [first] minmax(var(--x), 1fr) [last] 120px', 16, 32), Infinity);
  assert.equal(minGridWidth('', 16, 32), Infinity);
});

const base = { ownColumn: true, hasHeader: true, linkSeen: true, legacyProducers: false, template: LIKED, columnPx: 100, gridWidth: 1108, gap: 16, padding: 32 };

test('uses a column where it fits', () => {
  assert.equal(resolveLayout(base), 'column');
  assert.equal(resolveLayout({ ...base, template: PLAYLIST }), 'column');
});

test('falls back to subtext without room, exactly at the margin', () => {
  assert.equal(resolveLayout({ ...base, template: PLAYLIST_WITH_PRODUCERS }), 'subtext');
  const needed = 652 + 100 + 16 + 8;
  assert.equal(resolveLayout({ ...base, gridWidth: needed }), 'column');
  assert.equal(resolveLayout({ ...base, gridWidth: needed - 1 }), 'subtext');
});

test('needs the setting, a header, album links, a measured width, a [last] line and an up-to-date Producers', () => {
  for (const change of [{ ownColumn: false }, { hasHeader: false }, { linkSeen: false }, { columnPx: 0 }, { legacyProducers: true }, { template: '[first] 100px' }]) {
    assert.equal(resolveLayout({ ...base, ...change }), 'subtext', JSON.stringify(change));
  }
});

test('drops only our own column from a template', () => {
  assert.equal(withoutOwnColumn(LIKED.replace('[last]', '[album-length] 96px [last]')), LIKED);
  assert.equal(withoutOwnColumn(PLAYLIST_WITH_PRODUCERS), PLAYLIST_WITH_PRODUCERS);
});
