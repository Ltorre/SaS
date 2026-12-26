import assert from 'node:assert/strict';
import { test } from 'node:test';
import { extendPath, layPath, stock, tap } from '../src/edit.js';
import { simulate } from '../src/engine.js';
import { LEVELS } from '../src/levels.js';

const blank = (l) => Array(l.w * l.h).fill(null);
const drag = (l, cells, ...points) => layPath(l, cells, points.slice(1).reduce((p, i) => extendPath(l, p, i), [points[0]]));

test('dragging from source to sink solves the first level', () => {
  const l = LEVELS.i1;
  assert.equal(simulate(l, drag(l, blank(l), 10, 12, 2, 4)).win, true);
});

test('going back shortens the path', () => {
  assert.deepEqual(extendPath(LEVELS.i1, [10, 11, 12], 11), [10, 11]);
});

test('crossing a belt makes a bridge only where bridges exist', () => {
  const l = LEVELS.t1;
  const across = drag(l, blank(l), 5, 8);
  assert.equal(drag(l, across, 2, 12)[7].t, 'bridge');
  const plain = { ...l, tools: [] };
  assert.deepEqual(drag(plain, across, 2, 12)[7], { t: 'belt', d: 2 });
});

test('ending on a belt joins it and pieces on the way are kept', () => {
  const l = LEVELS.i4;
  const cells = drag(l, blank(l), 5, 8);
  assert.deepEqual(drag(l, cells, 17, 7)[7], { t: 'belt', d: 1 });
  const split = tap(l, blank(l), 11, { t: 'split' });
  assert.equal(drag(l, split, 10, 13)[11].t, 'split');
});

test('tap places, turns, erases, and respects fixtures and stock', () => {
  const l = LEVELS.r1;
  let c = tap(l, blank(l), 13, { t: 'split' });
  assert.equal(c[13].d, 1);
  c = tap(l, c, 13, { t: 'split' });
  assert.equal(c[13].d, 2);
  c = tap(l, c, 14, { t: 'split' });
  assert.equal(stock(l, c, 'split'), 0);
  assert.equal(tap(l, c, 20, { t: 'split' }), c);
  assert.equal(tap(l, c, 12, { t: 'split' }), c);
  assert.equal(tap(l, c, 13, { t: 'erase' })[13], null);
});
