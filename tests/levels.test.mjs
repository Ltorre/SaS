import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ITEMS, RECIPES } from '../src/data.js';
import { stock } from '../src/edit.js';
import { decode, fixtures, simulate } from '../src/engine.js';
import { EN, FR } from '../src/i18n.js';
import { LEVELS, ORDER, STAGES, levelOpen, stageOpen } from '../src/levels.js';
import { SOLUTIONS } from '../src/solutions.js';

test('the map lists every level once', () => {
  assert.deepEqual([...ORDER].sort(), Object.keys(LEVELS).sort());
  assert.equal(new Set(ORDER).size, ORDER.length);
});

for (const id of ORDER) {
  test(`${id} is solvable with the pieces it offers`, () => {
    const level = LEVELS[id];
    assert.ok(SOLUTIONS[id], 'no reference board');
    const cells = decode(SOLUTIONS[id]);
    assert.equal(cells.length, level.w * level.h);
    const fix = fixtures(level);
    assert.equal(fix.sources.size + fix.sinks.size + fix.rocks.size, level.in.length + level.out.length + (level.rocks?.length ?? 0), 'overlapping fixtures');
    cells.forEach((c, i) => {
      if (!c) return;
      assert.ok(c.t === 'belt' || level.tools.includes(c.t), `${c.t} is not offered`);
      assert.ok(!fix.sources.has(i) && !fix.sinks.has(i) && !fix.rocks.has(i));
      assert.ok(stock(level, cells, c.t) >= 0, `too many ${c.t}`);
    });
    assert.equal(simulate(level, cells).win, true);
    assert.equal(simulate(level, cells.map(() => null)).win, false);
  });
}

test('any single track opens the next stage, and so does a mix', () => {
  const having = (...ids) => (id) => ids.includes(id);
  const start = STAGES[0].tracks[0].levels;
  assert.equal(stageOpen(1, having(...start.slice(1))), false);
  STAGES.forEach((s, k) => {
    if (s.tracks.length < 2) return;
    const before = STAGES.slice(0, k).flatMap((p) => p.tracks[0].levels);
    for (const t of s.tracks) assert.ok(stageOpen(k + 1, having(...before, ...t.levels)), t.id);
    assert.ok(stageOpen(k + 1, having(...before, ...s.tracks.flatMap((t) => t.levels.slice(0, 2)))));
  });
});

test('one unsolved level does not block a track', () => {
  const solved = (...ids) => (id) => ids.includes(id);
  assert.equal(levelOpen('i1', solved()), true);
  assert.equal(levelOpen('i2', solved()), true);
  assert.equal(levelOpen('i3', solved()), false);
  assert.equal(levelOpen('i3', solved('i2')), true);
  assert.equal(levelOpen('r1', solved('i1')), false);
});

test('both languages cover the same texts', () => {
  assert.deepEqual(Object.keys(FR).sort(), Object.keys(EN).sort());
  const need = [
    ...Object.keys(ITEMS).map((k) => `item.${k}`), ...Object.keys(RECIPES).map((k) => `piece.${k}`),
    ...ORDER.flatMap((k) => [`level.${k}`, `brief.${k}`]), ...STAGES.flatMap((s) => s.tracks.map((t) => `track.${t.id}`)),
    ...STAGES.flatMap((s) => s.tracks.map((t) => `about.${t.id}`)),
  ];
  assert.deepEqual(need.filter((k) => !EN[k]), []);
});
