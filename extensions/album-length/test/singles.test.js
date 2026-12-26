const test = require('node:test');
const assert = require('node:assert/strict');
const { lengthToShow } = require('../album-length.js');

test('shows albums whatever the singles setting', () => {
  assert.equal(lengthToShow(2520000, true), 2520000);
  assert.equal(lengthToShow(2520000, false), 2520000);
});

test('hides a one-track single only while the setting is on', () => {
  const single = { ms: 180000, single: true };
  assert.equal(lengthToShow(single, true), null);
  assert.equal(lengthToShow(single, false), 180000);
});

test('refetches a single cached without its length only when it has to be shown', () => {
  assert.equal(lengthToShow(null, true), null);
  assert.equal(lengthToShow(null, false), undefined);
});

test('fetches an album that is not cached', () => {
  assert.equal(lengthToShow(undefined, true), undefined);
  assert.equal(lengthToShow(undefined, false), undefined);
});
