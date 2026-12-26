// Steady-state flow simulation. No DOM: also runs in tests and in the solver.
//
// A board is an array of w*h cells, each null or a piece:
//   { t: 'belt' | 'split' | <recipe id>, d }   d: 0 up, 1 right, 2 down, 3 left
//   { t: 'sort', d, m }                        m: the item that goes straight on
//   { t: 'bridge' }                            two lanes crossing, no direction
import { RECIPES } from './data.js';

export const DX = [0, 1, 0, -1];
export const DY = [-1, 0, 1, 0];
export const DEFAULT_CAP = 120;
const TOLERANCE = 0.01;

export const neighbour = (level, i, d) => {
  const x = (i % level.w) + DX[d];
  const y = Math.floor(i / level.w) + DY[d];
  return x < 0 || y < 0 || x >= level.w || y >= level.h ? -1 : y * level.w + x;
};

/** Fixed things on the board by cell index: { sources, sinks, rocks }. */
export function fixtures(level) {
  const at = (p) => p.y * level.w + p.x;
  return {
    sources: new Map(level.in.map((s) => [at(s), s])),
    sinks: new Map(level.out.map((s) => [at(s), s])),
    rocks: new Set((level.rocks || []).map(([x, y]) => y * level.w + x)),
  };
}

/** Can cell j take something that arrives while moving in direction d? */
export function accepts(cells, fix, j, d) {
  if (j < 0 || fix.sources.has(j)) return false;
  if (fix.sinks.has(j)) return true;
  const c = cells[j];
  return !!c && (c.t === 'bridge' || d !== (c.d + 2) % 4);
}

/** Directions a splitter or sorter may send items to, given its neighbours. */
export function openSides(level, cells, fix, i, dirs) {
  return dirs.filter((d) => accepts(cells, fix, neighbour(level, i, d), d));
}

/**
 * Runs the board to its steady state.
 * Returns:
 *  edges  flow leaving cell i in direction d, as { item: rate }, at [i * 4 + d]
 *  got    Map sink index -> { item: rate } received
 *  spills Map cell index -> { rate, why } with why: 'end' | 'jam' | 'surplus' | 'blocked'
 *  lost   total rate lost, and win.
 */
export function simulate(level, cells) {
  const n = level.w * level.h;
  const cap = level.cap || DEFAULT_CAP;
  const fix = fixtures(level);
  const items = [...new Set([
    ...level.in.flatMap((s) => Object.keys(s.items)),
    ...level.out.map((s) => s.m),
    ...cells.flatMap((c) => (c && RECIPES[c.t] ? [...Object.keys(RECIPES[c.t].in), ...Object.keys(RECIPES[c.t].out)] : [])),
  ])];
  const K = items.length;
  const id = Object.fromEntries(items.map((m, k) => [m, k]));

  // Wiring never changes during a run, so resolve it once.
  const nodes = [];
  for (const [i, s] of fix.sources) {
    nodes.push({ i, kind: 'source', to: openSides(level, cells, fix, i, [s.d]), d: s.d, s });
  }
  for (let i = 0; i < n; i++) {
    const c = cells[i];
    if (!c || fix.sources.has(i) || fix.sinks.has(i)) continue;
    if (c.t === 'bridge') {
      for (let d = 0; d < 4; d++) nodes.push({ i, kind: 'lane', to: openSides(level, cells, fix, i, [d]), d });
      continue;
    }
    const sides = [(c.d + 1) % 4, (c.d + 3) % 4];
    const node = { i, kind: 'belt', to: openSides(level, cells, fix, i, [c.d]), d: c.d };
    if (c.t === 'split') Object.assign(node, { kind: 'split', to: openSides(level, cells, fix, i, [c.d, ...sides]) });
    if (c.t === 'sort') Object.assign(node, { kind: 'sort', side: openSides(level, cells, fix, i, sides), k: id[c.m] ?? -1 });
    if (RECIPES[c.t]) {
      const r = RECIPES[c.t];
      Object.assign(node, {
        kind: 'machine',
        max: r.max,
        need: Object.entries(r.in).map(([m, q]) => [id[m], q]),
        make: Object.entries(r.out).map(([m, q]) => [id[m], q]),
      });
    }
    nodes.push(node);
  }

  let edge = new Float64Array(n * 4 * K);
  let next = new Float64Array(n * 4 * K);
  const flow = new Float64Array(K);
  const spills = new Map();
  const spill = (i, rate, why) => {
    if (rate < TOLERANCE / 10) return;
    const s = spills.get(i);
    if (s) s.rate += rate;
    else spills.set(i, { rate, why });
  };
  const send = (i, to, k, q) => {
    if (!to.length) return q;
    for (const d of to) next[(i * 4 + d) * K + k] += q / to.length;
    return 0;
  };

  const step = () => {
    next.fill(0);
    spills.clear();
    for (const node of nodes) {
      const { i, kind, to } = node;
      flow.fill(0);
      let total = 0;
      if (kind === 'source') {
        for (const m in node.s.items) total += flow[id[m]] = node.s.items[m];
      } else {
        for (let d = 0; d < 4; d++) {
          if (kind === 'lane' && d !== node.d) continue;
          const from = neighbour(level, i, (d + 2) % 4);
          if (from < 0) continue;
          for (let k = 0; k < K; k++) {
            const q = edge[(from * 4 + d) * K + k];
            flow[k] += q;
            total += q;
          }
        }
      }
      if (!total) continue;
      if (kind === 'machine') {
        let crafts = node.max;
        for (const [k, q] of node.need) crafts = Math.min(crafts, flow[k] / q);
        for (const [k, q] of node.need) flow[k] -= crafts * q;
        let rest = 0;
        for (let k = 0; k < K; k++) rest += flow[k];
        spill(i, rest, 'surplus');
        let stuck = 0;
        for (const [k, q] of node.make) stuck += send(i, to, k, crafts * q);
        spill(i, stuck, 'end');
        continue;
      }
      if (total > cap && kind !== 'source') {
        spill(i, total - cap, 'jam');
        for (let k = 0; k < K; k++) flow[k] *= cap / total;
      }
      let stuck = 0;
      for (let k = 0; k < K; k++) {
        if (flow[k]) stuck += send(i, kind === 'sort' && k !== node.k ? node.side : to, k, flow[k]);
      }
      spill(i, stuck, kind === 'sort' ? 'blocked' : 'end');
    }
    let change = 0;
    for (let e = 0; e < edge.length; e++) change = Math.max(change, Math.abs(next[e] - edge[e]));
    [edge, next] = [next, edge];
    return change;
  };
  for (let k = 0; k < 5000 && step() > 1e-7; k++);

  const edges = Array.from({ length: n * 4 }, (_, e) => {
    const o = {};
    for (let k = 0; k < K; k++) if (edge[e * K + k] > TOLERANCE / 10) o[items[k]] = edge[e * K + k];
    return o;
  });
  const got = new Map([...fix.sinks.keys()].map((i) => [i, inflow(level, edges, i)]));
  let lost = 0;
  for (const s of spills.values()) lost += s.rate;
  const win = lost < TOLERANCE && [...fix.sinks].every(([i, s]) => satisfied(got.get(i), s));
  return { edges, got, spills, lost, win };
}

/** Everything arriving at cell i. */
export function inflow(level, edges, i) {
  const o = {};
  for (let d = 0; d < 4; d++) {
    const from = neighbour(level, i, (d + 2) % 4);
    if (from >= 0) for (const [m, q] of Object.entries(edges[from * 4 + d])) o[m] = (o[m] || 0) + q;
  }
  return o;
}

export const total = (flow) => Object.values(flow).reduce((a, b) => a + b, 0);

export const satisfied = (flow, sink) =>
  Math.abs((flow[sink.m] || 0) - sink.q) < TOLERANCE && Math.abs(total(flow) - sink.q) < TOLERANCE;

export const countPieces = (cells) => cells.filter(Boolean).length;

/** 0 to 3 stars for a winning board of `pieces` pieces. */
export const starsFor = (pieces, par) => (pieces <= par ? 3 : pieces <= twoStarLimit(par) ? 2 : 1);
export const twoStarLimit = (par) => par + 1 + Math.ceil(par * 0.2);

/** Compact text form of a board: one token per cell. */
export const encode = (cells) => cells.map((c) => (c ? [c.t, c.d ?? '', c.m ?? ''].join('.').replace(/\.+$/, '') : '')).join(',');
export const decode = (text) => text.split(',').map((s) => {
  if (!s) return null;
  const [t, d, m] = s.split('.');
  return { t, ...(d ? { d: +d } : {}), ...(m ? { m } : {}) };
});
