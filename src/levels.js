// Level definitions and the progression map. Texts live in i18n.js.
//
// Every level has a reference board in solutions.js, found by tools/solve.mjs
// and checked by the tests. After changing a level, run `npm run solve -- <id>`.

const src = (x, y, d, items) => ({ x, y, d, items });
const out = (x, y, m, q) => ({ x, y, m, q });
const RIGHT = 1;
const LEFT = 3;

/** `tools` lists the pieces on offer besides the belt. `limit` caps how many
 *  of a piece may be placed. `cap` is the most one belt carries per minute. */
const level = (w, h, input, output, tools = [], extra = {}) => ({ w, h, in: input, out: output, tools, ...extra });

export const LEVELS = {
  // Start-up: one idea per level.
  i1: level(5, 5, [src(0, 2, RIGHT, { iron: 60 })], [out(4, 0, 'iron', 60)]),
  i2: level(5, 5, [src(0, 2, RIGHT, { iron: 60 })], [out(4, 0, 'iron', 30), out(4, 4, 'iron', 30)], ['split']),
  i3: level(5, 5, [src(0, 2, RIGHT, { iron: 60 })], [out(4, 0, 'iron', 20), out(4, 2, 'iron', 20), out(4, 4, 'iron', 20)], ['split']),
  i4: level(5, 5, [src(0, 2, RIGHT, { iron: 60 })], [out(4, 0, 'iron', 15), out(4, 4, 'iron', 45)], ['split']),
  i5: level(6, 6, [src(0, 2, RIGHT, { iron: 60 })], [out(5, 0, 'iron', 10), out(5, 4, 'iron', 50)], ['split']),
  i6: level(6, 5, [src(0, 2, RIGHT, { iron: 60 })], [out(5, 2, 'ironIngot', 60)], ['split', 'smeltIron']),

  // Ratio yard: splitters only, then feedback loops.
  r1: level(6, 6, [src(0, 2, RIGHT, { copper: 90 })], [out(5, 1, 'copper', 40), out(5, 5, 'copper', 50)], ['split'], { limit: { split: 2 } }),
  r2: level(6, 6, [src(0, 2, RIGHT, { iron: 60 }), src(5, 3, LEFT, { iron: 30 })], [out(3, 0, 'iron', 45), out(2, 5, 'iron', 45)], ['split'], { cap: 60 }),
  r3: level(6, 6, [src(0, 2, RIGHT, { iron: 60 })], [out(5, 1, 'iron', 24), out(5, 4, 'iron', 36)], ['split'], { limit: { split: 2 } }),
  r4: level(7, 7, [src(0, 3, RIGHT, { copper: 70 })], [out(6, 1, 'copper', 10), out(6, 5, 'copper', 60)], ['split'], { limit: { split: 3 } }),

  // Foundry row: longer and longer chains.
  f1: level(7, 6, [src(0, 2, RIGHT, { iron: 60 })], [out(6, 2, 'plate', 40)], ['split', 'smeltIron', 'plate']),
  f2: level(6, 6, [src(0, 2, RIGHT, { iron: 30 })], [out(5, 1, 'ironIngot', 15), out(5, 4, 'rod', 15)], ['split', 'smeltIron', 'rod']),
  f3: level(7, 7, [src(0, 3, RIGHT, { iron: 30 })], [out(6, 1, 'ironIngot', 10), out(6, 3, 'rod', 10), out(6, 5, 'screw', 40)], ['split', 'smeltIron', 'rod', 'screw']),
  f4: level(7, 7, [src(0, 3, RIGHT, { iron: 20 })], [out(6, 3, 'reinforced', 5)], ['split', 'smeltIron', 'plate', 'rod', 'screw', 'reinforced']),

  // Tight quarters: easy orders, no room.
  t1: level(5, 5, [src(0, 1, RIGHT, { iron: 60 }), src(0, 3, RIGHT, { copper: 60 })], [out(4, 1, 'copper', 60), out(4, 3, 'iron', 60)], ['bridge']),
  t2: level(5, 5, [src(0, 0, RIGHT, { iron: 60 }), src(0, 2, RIGHT, { copper: 60 }), src(0, 4, RIGHT, { coal: 60 })], [out(4, 0, 'coal', 60), out(4, 2, 'iron', 60), out(4, 4, 'copper', 60)], ['bridge']),
  t3: level(6, 6, [src(0, 1, RIGHT, { iron: 60 }), src(0, 4, RIGHT, { copper: 60 })], [out(5, 0, 'iron', 30), out(5, 2, 'copper', 30), out(5, 3, 'iron', 30), out(5, 5, 'copper', 30)], ['split', 'bridge'], { rocks: [[1, 0], [1, 5]] }),
  t4: level(7, 6, [src(0, 0, RIGHT, { iron: 30 }), src(0, 2, RIGHT, { copper: 30 }), src(0, 3, RIGHT, { stone: 30 }), src(0, 5, RIGHT, { coal: 30 })], [out(6, 0, 'copper', 30), out(6, 2, 'coal', 30), out(6, 3, 'iron', 30), out(6, 5, 'stone', 30)], ['bridge'], { rocks: [[3, 2], [3, 3]] }),

  g1: level(7, 7, [src(0, 1, RIGHT, { iron: 60 }), src(0, 5, RIGHT, { copper: 30 })], [out(6, 0, 'ironIngot', 15), out(6, 3, 'ironIngot', 45), out(6, 6, 'copperIngot', 30)], ['split', 'smeltIron', 'smeltCopper']),

  // Mixed freight: several items on one belt.
  m1: level(5, 5, [src(0, 2, RIGHT, { iron: 30, copper: 30 })], [out(4, 0, 'iron', 30), out(4, 4, 'copper', 30)], ['sort']),
  m2: level(6, 6, [src(0, 2, RIGHT, { iron: 20, copper: 20, coal: 20 })], [out(5, 0, 'coal', 20), out(5, 2, 'copper', 20), out(5, 5, 'iron', 20)], ['sort'], { limit: { sort: 2 } }),
  m3: level(7, 7, [src(0, 3, RIGHT, { iron: 30, copper: 30 })], [out(6, 1, 'wire', 60), out(6, 5, 'ironIngot', 30)], ['sort', 'smeltIron', 'smeltCopper', 'wire']),
  m4: level(7, 6, [src(0, 2, RIGHT, { iron: 20, coal: 10, copper: 30 })], [out(6, 1, 'steel', 20), out(6, 4, 'copperIngot', 30)], ['sort', 'smeltCopper', 'steel'], { limit: { sort: 1 } }),

  // Parallel lines: machine rates and belt limits.
  p1: level(7, 7, [src(0, 3, RIGHT, { iron: 120 })], [out(6, 3, 'ironIngot', 120)], ['split', 'smeltIron']),
  p2: level(7, 8, [src(0, 3, RIGHT, { copper: 90 })], [out(6, 1, 'wire', 60), out(6, 5, 'wire', 120)], ['split', 'smeltCopper', 'wire']),
  p3: level(7, 7, [src(0, 3, RIGHT, { iron: 60 })], [out(6, 1, 'plate', 20), out(6, 5, 'rod', 30)], ['split', 'smeltIron', 'plate', 'rod'], { cap: 60 }),
  p4: level(7, 7, [src(0, 1, RIGHT, { iron: 60 }), src(0, 5, RIGHT, { coal: 30 })], [out(6, 3, 'steel', 60)], ['split', 'bridge', 'steel'], { cap: 60 }),

  // Refinery: machines with two products.
  o1: level(6, 6, [src(0, 2, RIGHT, { oil: 60 })], [out(5, 1, 'plastic', 40), out(5, 4, 'resin', 20)], ['sort', 'refine']),
  o2: level(6, 6, [src(0, 2, RIGHT, { oil: 60 })], [out(5, 1, 'plastic', 40), out(5, 4, 'fuel', 10)], ['sort', 'refine', 'fuel'], { rocks: [[3, 0], [3, 5]] }),
  o3: level(7, 7, [src(0, 3, RIGHT, { oil: 90 })], [out(6, 0, 'plastic', 30), out(6, 3, 'plastic', 30), out(6, 6, 'fuel', 15)], ['split', 'sort', 'refine', 'fuel']),
  o4: level(8, 8, [src(0, 2, RIGHT, { oil: 45 }), src(0, 6, RIGHT, { copper: 15 })], [out(7, 1, 'resin', 15), out(7, 3, 'plastic', 15), out(7, 6, 'circuit', 15)], ['split', 'sort', 'refine', 'smeltCopper', 'wire', 'circuit']),

  g2: level(8, 8, [src(0, 1, RIGHT, { iron: 30 }), src(0, 6, RIGHT, { copper: 30 })], [out(7, 2, 'motor', 15), out(7, 6, 'copperIngot', 15)], ['split', 'smeltIron', 'smeltCopper', 'rod', 'wire', 'cable', 'motor']),

  // Heavy industry: many inputs, deep chains, large floor.
  h1: level(7, 7, [src(0, 1, RIGHT, { iron: 30 }), src(0, 3, RIGHT, { coal: 15 }), src(0, 5, RIGHT, { stone: 45 })], [out(6, 3, 'frame', 15)], ['steel', 'concrete', 'frame']),
  h2: level(8, 8, [src(0, 3, RIGHT, { iron: 40 })], [out(7, 4, 'reinforced', 10)], ['split', 'smeltIron', 'plate', 'rod', 'screw', 'reinforced']),
  h3: level(8, 8, [src(0, 1, RIGHT, { iron: 60 }), src(0, 4, RIGHT, { coal: 15 }), src(0, 6, RIGHT, { stone: 45 })], [out(7, 1, 'rod', 15), out(7, 3, 'ironIngot', 15), out(7, 6, 'frame', 15)], ['split', 'smeltIron', 'rod', 'steel', 'concrete', 'frame']),
  h4: level(8, 9, [src(0, 2, RIGHT, { oil: 45 }), src(0, 6, RIGHT, { copper: 30 })], [out(7, 1, 'resin', 15), out(7, 5, 'circuit', 30)], ['split', 'sort', 'bridge', 'refine', 'smeltCopper', 'wire', 'circuit']),

  // Micro-factories: the same ideas on a postage stamp.
  u1: level(5, 4, [src(0, 1, RIGHT, { iron: 60 })], [out(4, 0, 'iron', 24), out(4, 3, 'iron', 36)], ['split'], { limit: { split: 2 } }),
  u2: level(5, 5, [src(0, 1, RIGHT, { iron: 30, copper: 30 })], [out(4, 1, 'ironIngot', 30), out(4, 4, 'copperIngot', 30)], ['sort', 'smeltIron', 'smeltCopper'], { rocks: [[2, 2]] }),
  u3: level(5, 5, [src(0, 1, RIGHT, { iron: 60 }), src(0, 3, RIGHT, { copper: 30 })], [out(4, 0, 'copperIngot', 30), out(4, 2, 'iron', 45), out(4, 4, 'iron', 15)], ['split', 'bridge', 'smeltCopper'], { limit: { split: 2 } }),
  u4: level(6, 6, [src(0, 1, RIGHT, { iron: 30 }), src(0, 4, RIGHT, { wire: 30 })], [out(5, 2, 'motor', 15)], ['split', 'smeltIron', 'rod', 'cable', 'motor']),

  z1: level(9, 11, [src(0, 1, RIGHT, { copper: 20 }), src(0, 3, RIGHT, { oil: 15 }), src(0, 5, RIGHT, { iron: 40 }), src(0, 7, RIGHT, { coal: 10 }), src(0, 9, RIGHT, { stone: 30 })], [out(8, 2, 'resin', 5), out(8, 6, 'module', 10)], ['split', 'sort', 'bridge', 'smeltIron', 'smeltCopper', 'wire', 'cable', 'rod', 'refine', 'circuit', 'motor', 'steel', 'concrete', 'frame', 'module']),
};

/** The map. Tracks in the same stage are alternatives: `need` levels solved
 *  anywhere in a stage open the next one, whichever tracks they come from. */
export const STAGES = [
  { need: 6, tracks: [{ id: 'start', levels: ['i1', 'i2', 'i3', 'i4', 'i5', 'i6'] }] },
  { need: 4, tracks: [
    { id: 'ratio', levels: ['r1', 'r2', 'r3', 'r4'] },
    { id: 'foundry', levels: ['f1', 'f2', 'f3', 'f4'] },
    { id: 'tight', levels: ['t1', 't2', 't3', 't4'] },
  ] },
  { need: 1, tracks: [{ id: 'gate1', levels: ['g1'] }] },
  { need: 4, tracks: [
    { id: 'mixed', levels: ['m1', 'm2', 'm3', 'm4'] },
    { id: 'parallel', levels: ['p1', 'p2', 'p3', 'p4'] },
    { id: 'refinery', levels: ['o1', 'o2', 'o3', 'o4'] },
  ] },
  { need: 1, tracks: [{ id: 'gate2', levels: ['g2'] }] },
  { need: 4, tracks: [
    { id: 'heavy', levels: ['h1', 'h2', 'h3', 'h4'] },
    { id: 'micro', levels: ['u1', 'u2', 'u3', 'u4'] },
  ] },
  { need: 1, tracks: [{ id: 'final', levels: ['z1'] }] },
];

export const ORDER = STAGES.flatMap((s) => s.tracks.flatMap((t) => t.levels));

export const trackOf = (id) => STAGES.flatMap((s) => s.tracks).find((t) => t.levels.includes(id));

const solvedIn = (levels, solved) => levels.filter((id) => solved(id)).length;
export const stageCount = (stage, solved) => solvedIn(stage.tracks.flatMap((t) => t.levels), solved);
export const stageOpen = (index, solved) =>
  STAGES.slice(0, index).every((s) => stageCount(s, solved) >= s.need);

/** Within a track one level may be left unsolved, so nobody hits a wall. */
export function levelOpen(id, solved) {
  const index = STAGES.findIndex((s) => s.tracks.some((t) => t.levels.includes(id)));
  const track = STAGES[index].tracks.find((t) => t.levels.includes(id));
  const before = track.levels.slice(0, track.levels.indexOf(id));
  return solved(id) || (stageOpen(index, solved) && solvedIn(before, solved) >= before.length - 1);
}
