import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clipAround, clipProblem, predicateError } from '../skills/skills/spicetify-theme-matrix/capture.mjs';

const solid = { background: 'rgb(18, 18, 18)', hasContent: false };
const row = (i, height = 56) => ({ x: 100, y: 200 + i * 56, width: 600, height });
const scene = (over = {}) => ({
  count: 3,
  rows: [row(0), row(1), row(2)],
  container: { x: 80, y: 100, width: 640, height: 700 },
  strays: [],
  overlays: [],
  ...over,
});

test('the clip covers every row plus padding', () => {
  assert.deepEqual(clipAround([row(0), row(2)]), { x: 100, y: 200, width: 600, height: 168 });
  assert.deepEqual(clipAround([row(0)], 8), { x: 92, y: 192, width: 616, height: 72 });
});

test('a clear group of rows is safe, with or without gaps between them', () => {
  assert.equal(clipProblem(scene()), null);
  assert.equal(clipProblem(scene({ rows: [row(0, 40), row(1, 40), row(2, 40)] })), null);
});

test('refuses when a row is missing', () => {
  assert.match(clipProblem(scene({ rows: [row(0), row(1)] })), /only 2 of 3 rows/);
  assert.match(clipProblem(scene({ rows: [] })), /only 0 of 3 rows/);
});

test('refuses rows scrolled partly out of their container', () => {
  assert.match(clipProblem(scene({ container: { x: 80, y: 220, width: 640, height: 700 } })), /do not fit/);
});

test('padding counts: it can leave the container or reach a neighbour', () => {
  const tight = { x: 100, y: 200, width: 600, height: 168 };
  assert.equal(clipProblem(scene({ container: tight })), null);
  assert.match(clipProblem(scene({ container: tight, pad: 8 })), /do not fit/);

  const header = { ...solid, name: 'header', x: 100, y: 160, width: 600, height: 40 };
  assert.equal(clipProblem(scene({ overlays: [header] })), null);
  assert.match(clipProblem(scene({ overlays: [header], pad: 8 })), /overlapped by header/);
});

test('refuses anything drawn over the rows', () => {
  assert.match(clipProblem(scene({ strays: ['div.toast', 'div.toast'] })), /covered by div\.toast$/);
  const bar = { ...solid, name: 'footer', x: 0, y: 350, width: 1440, height: 90 };
  assert.match(clipProblem(scene({ overlays: [bar] })), /overlapped by footer/);
});

test('an empty see-through layer is harmless; solid black or one with content is not', () => {
  const layer = over => clipProblem(scene({ overlays: [{ name: 'layer', x: 0, y: 0, width: 1440, height: 900, hasContent: false, ...over }] }));
  assert.equal(layer({ background: 'rgba(0, 0, 0, 0)' }), null);
  assert.equal(layer({ background: 'color(srgb 0 0 0 / 0)' }), null);
  for (const background of ['rgb(0, 0, 0)', 'rgb(255, 255, 0)', 'rgba(0, 0, 0, 0.5)', 'color(srgb 0 0 0)']) {
    assert.match(layer({ background }), /overlapped by layer/, background);
  }
  assert.match(layer({ background: 'rgba(0, 0, 0, 0)', hasContent: true }), /overlapped/);
});

test('tolerates sub-pixel edges but not a whole visible pixel row', () => {
  const at = y => ({ ...solid, name: 'bar', x: 0, y, width: 1440, height: 90 });
  assert.equal(clipProblem(scene({ overlays: [at(367.5)] })), null);
  assert.match(clipProblem(scene({ overlays: [at(366)] })), /overlapped/);
});

test('accepts one expression and rejects a block of several', () => {
  assert.equal(predicateError("document.querySelectorAll('.x').length >= 8"), null);
  assert.ok(predicateError('a.length > 5   // default mode\nb.length > 5'));
  assert.ok(predicateError('a.length > 5 // a trailing comment swallows the closing bracket'));
});
