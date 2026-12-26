import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decode, encode, simulate, starsFor, total } from '../src/engine.js';

const R = 1;
const lv = (w, h, items, out, extra = {}) => ({ w, h, in: [{ x: 0, y: Math.floor(h / 2), d: R, items }], out, tools: [], ...extra });
const board = (level, pieces) => {
  const cells = Array(level.w * level.h).fill(null);
  for (const [x, y, t, d, m] of pieces) cells[y * level.w + x] = { t, ...(d === undefined ? {} : { d }), ...(m ? { m } : {}) };
  return cells;
};

test('a belt delivers and a gap spills', () => {
  const l = lv(4, 1, { iron: 60 }, [{ x: 3, y: 0, m: 'iron', q: 60 }]);
  assert.equal(simulate(l, board(l, [[1, 0, 'belt', R], [2, 0, 'belt', R]])).win, true);
  const r = simulate(l, board(l, [[1, 0, 'belt', R]]));
  assert.equal(r.win, false);
  assert.ok(Math.abs(r.lost - 60) < 1e-6);
  assert.equal(r.spills.get(1).why, 'end');
});

test('a splitter shares only between connected sides', () => {
  const l = lv(3, 3, { iron: 60 }, [{ x: 1, y: 0, m: 'iron', q: 30 }, { x: 1, y: 2, m: 'iron', q: 30 }]);
  assert.equal(simulate(l, board(l, [[1, 1, 'split', R]])).win, true);
});

test('a belt over its limit jams', () => {
  const l = lv(3, 1, { iron: 90 }, [{ x: 2, y: 0, m: 'iron', q: 60 }], { cap: 60 });
  const r = simulate(l, board(l, [[1, 0, 'belt', R]]));
  assert.equal(r.spills.get(1).why, 'jam');
  assert.equal(r.win, false);
});

test('a closed loop settles instead of growing forever', () => {
  const l = lv(4, 3, { iron: 60 }, [{ x: 3, y: 0, m: 'iron', q: 60 }]);
  const r = simulate(l, board(l, [[1, 1, 'belt', R], [2, 1, 'belt', 2], [2, 2, 'belt', 3], [1, 2, 'belt', 0]]));
  assert.ok(Number.isFinite(r.lost) && r.lost > 59);
});

test('a machine is bound by its rate and its scarcest input', () => {
  const l = lv(3, 1, { iron: 60 }, [{ x: 2, y: 0, m: 'ironIngot', q: 30 }]);
  const r = simulate(l, board(l, [[1, 0, 'smeltIron', R]]));
  assert.ok(Math.abs(total(r.got.get(2)) - 30) < 1e-6);
  assert.deepEqual([Math.round(r.spills.get(1).rate), r.spills.get(1).why], [30, 'surplus']);
  assert.equal(r.win, false);
});

test('a sorter sends its item on and the rest aside', () => {
  const l = lv(3, 3, { iron: 30, copper: 30 }, [{ x: 2, y: 1, m: 'iron', q: 30 }, { x: 1, y: 0, m: 'copper', q: 30 }]);
  assert.equal(simulate(l, board(l, [[1, 1, 'sort', R, 'iron']])).win, true);
  assert.equal(simulate(l, board(l, [[1, 1, 'sort', R, 'copper']])).win, false);
});

test('bridge lanes do not mix', () => {
  const l = { w: 3, h: 3, tools: [], in: [{ x: 0, y: 1, d: 1, items: { iron: 60 } }, { x: 1, y: 0, d: 2, items: { copper: 60 } }], out: [{ x: 2, y: 1, m: 'iron', q: 60 }, { x: 1, y: 2, m: 'copper', q: 60 }] };
  assert.equal(simulate(l, board(l, [[1, 1, 'bridge']])).win, true);
});

test('boards survive encoding, and stars follow par', () => {
  const cells = [null, { t: 'belt', d: 0 }, { t: 'sort', d: 3, m: 'iron' }, { t: 'bridge' }];
  assert.deepEqual(decode(encode(cells)), cells);
  assert.deepEqual([9, 10, 13, 14].map((n) => starsFor(n, 10)), [3, 3, 2, 1]);
});
