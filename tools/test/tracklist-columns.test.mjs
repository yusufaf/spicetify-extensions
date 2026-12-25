import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../../shared/tracklist-columns.js', import.meta.url), 'utf8');

/** Evaluates the block on its own, so a dependency on an extension's code fails here. */
function load() {
  const styles = [];
  const grids = [];
  const document = {
    head: { appendChild: (el) => styles.push(el) },
    createElement: () => ({ textContent: '' }),
    getElementById: (id) => styles.find((el) => el.id === id) || null,
    querySelectorAll: () => grids.filter((g) => g.connected && g.classes.size),
    querySelector: () => grids.find((g) => g.connected && g.classes.size) || null,
  };
  const makeGrid = (template) => {
    const classes = new Set();
    const grid = {
      classes,
      connected: true,
      template,
      style: { getPropertyValue: () => grid.template },
      classList: { remove: (c) => classes.delete(c), toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)) },
    };
    grids.push(grid);
    return grid;
  };
  const api = new Function('window', 'document', `'use strict';\n${source}\nreturn { sharedGridTemplate, sharedSetColumn };`)({}, document);
  return { ...api, makeGrid, css: () => styles[0]?.textContent ?? '' };
}

const NATIVE = '[index] var(--index-column-width, 16px) [first] minmax(var(--first-min-width), var(--first-max-width, 4fr)) [last] minmax(var(--last-min-width), var(--last-max-width, 1fr))';
const A = { line: 'producers', width: 'minmax(160px, 22%)', order: 10 };
const B = { line: 'album-length', width: '96px', order: 20 };

test('inserts columns before the duration in a fixed order', () => {
  const { sharedGridTemplate } = load();
  const both = sharedGridTemplate(NATIVE, [A, B]);
  assert.match(both, /4fr\)\) \[producers\] minmax\(160px, 22%\) \[album-length\] 96px \[last\] minmax/);
  assert.equal(sharedGridTemplate(NATIVE, [B, A]), both);
});

test('has no template without columns or a [last] line', () => {
  const { sharedGridTemplate } = load();
  assert.equal(sharedGridTemplate(NATIVE, []), null);
  assert.equal(sharedGridTemplate('[index] 16px [first] 1fr', [A]), null);
  assert.equal(sharedGridTemplate('', [A]), null);
});

test('removing one column keeps the other', () => {
  const { sharedSetColumn, makeGrid, css } = load();
  const grid = makeGrid(NATIVE);
  sharedSetColumn('a', A, grid, '/playlist/1');
  sharedSetColumn('b', B, grid, '/playlist/1');
  assert.match(css(), /\[producers\].*\[album-length\]/);
  sharedSetColumn('a', null, null, '/playlist/1');
  assert.doesNotMatch(css(), /\[producers\]/);
  assert.match(css(), /\[album-length\]/);
  sharedSetColumn('b', null, null, '/playlist/1');
  assert.equal(css(), '');
  assert.equal(grid.classes.size, 0);
});

test("follows Spotify's current template", () => {
  const { sharedSetColumn, makeGrid, css } = load();
  const grid = makeGrid(NATIVE);
  sharedSetColumn('a', A, grid, '/playlist/1');
  grid.template = '[first] 1fr [var1] 120px [last] 120px';
  sharedSetColumn('a', A, grid, '/playlist/1');
  assert.match(css(), /\[var1\] 120px \[producers\]/);
});

test('ignores a column registered for another grid or page', () => {
  const { sharedSetColumn, makeGrid, css } = load();
  const old = makeGrid(NATIVE);
  const next = makeGrid(NATIVE);
  sharedSetColumn('b', B, old, '/playlist/1');
  sharedSetColumn('a', A, next, '/album/1');
  assert.doesNotMatch(css(), /\[album-length\]/);
  assert.equal(old.classes.size, 0);
  assert.equal(next.classes.size, 1);
  sharedSetColumn('b', B, next, '/album/1');
  sharedSetColumn('a', A, next, '/album/2');
  assert.doesNotMatch(css(), /\[album-length\]/, 'the same grid element reused on another page');
  sharedSetColumn('b', B, next, '/album/2');
  sharedSetColumn('a', null, null, '/album/3');
  assert.equal(css(), '', 'removing a column on a new page drops the other one too');
});

test('clears the template when the styled grid has gone', () => {
  const { sharedSetColumn, makeGrid, css } = load();
  const grid = makeGrid(NATIVE);
  sharedSetColumn('a', A, grid, '/playlist/1');
  grid.connected = false;
  sharedSetColumn('a', null, null, '/');
  assert.equal(css(), '');
});
