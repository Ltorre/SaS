// Place and route by simulated annealing: turns a netlist into a board.
// The engine has the last word, so whatever this returns is a real solution.
import { countPieces, fixtures, neighbour, openSides, simulate } from '../src/engine.js';

export function parseNet(level, text) {
  const [decl, wires] = text.split('|').map((s) => s.trim().split(/\s+/).filter(Boolean));
  const nodes = {};
  level.in.forEach((s, i) => { nodes['ABCDE'[i]] = { t: 'source', at: s.y * level.w + s.x, d: s.d }; });
  level.out.forEach((s, i) => { nodes['XYZWV'[i]] = { t: 'sink', at: s.y * level.w + s.x }; });
  for (const w of decl) {
    const [name, piece] = w.split(':');
    if (nodes[name]) throw new Error(`name clash: ${name}`);
    const [t, m] = piece.split('.');
    nodes[name] = { t, m, free: true };
  }
  const edges = wires.map((w) => {
    const [a, to] = w.split('>');
    const [from, port] = a.split('.');
    if (!nodes[from] || !nodes[to]) throw new Error(`unknown node in ${w}`);
    return { from, to, port };
  });
  return { nodes, edges };
}

/** Best board found within `ms`, or null. */
export function route(level, text, ms, seed = 1) {
  const { nodes, edges } = parseNet(level, text);
  let s = seed;
  const rnd = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const N = level.w * level.h;
  const fix = fixtures(level);
  const next = Array.from({ length: N * 4 }, (_, e) => neighbour(level, e >> 2, e & 3));
  const open = [...Array(N).keys()].filter((i) => !fix.sources.has(i) && !fix.sinks.has(i) && !fix.rocks.has(i));
  const names = Object.keys(nodes).filter((k) => nodes[k].free);
  const canBridge = level.tools.includes('bridge');
  const back = (d) => (d + 2) % 4;

  function build(state) {
    const owner = Array(N).fill(null);
    const cells = Array(N).fill(null);
    const dest = Array(N).fill(null); // node a belt leads to
    const via = Array(N).fill(-1); // direction a straight belt is entered from
    const used = {}; // node -> bitmask of sides in use, inputs and outputs
    const inputs = {};
    for (const k in nodes) {
      const at = nodes[k].at ?? state.pos[k];
      owner[at] = k;
      used[k] = 0;
      inputs[k] = 0;
    }
    for (const r of fix.rocks) owner[r] = '#';
    const dirOf = (k) => nodes[k].d ?? state.dir[k];
    const seen = new Int32Array(N * 4);
    let failed = 0;

    for (const e of state.order) {
      const { from, to, port } = edges[e];
      const start = nodes[from].at ?? state.pos[from];
      const t = nodes[from].t;
      let dirs = [dirOf(from)];
      if (t === 'split') dirs = [0, 1, 2, 3];
      if (port === 'r') dirs = [(dirs[0] + 1) % 4, (dirs[0] + 3) % 4];
      dirs = dirs.filter((d) => !(used[from] >> d & 1));
      seen.fill(-2);
      let queue = [];
      for (const d of dirs) {
        seen[start * 4 + d] = -1;
        queue.push(start * 4 + d);
      }
      let end = -1;
      for (let q = 0; q < queue.length && end < 0; q++) {
        const st = queue[q];
        const d = st & 3;
        const j = next[st];
        if (j < 0) continue;
        const o = owner[j];
        if (o === to) {
          if (used[to] >> back(d) & 1) continue;
          const tt = nodes[to].t;
          if (tt !== 'sink' && tt !== 'split' && d === back(dirOf(to))) continue;
          if (tt === 'sort' && d !== dirOf(to)) continue;
          end = st;
        } else if (o === '+' && cells[j].t === 'belt') {
          if (dest[j] === to && d !== back(cells[j].d)) end = st;
          else if (canBridge && via[j] === cells[j].d && (cells[j].d ^ d) & 1) {
            const v = j * 4 + d;
            if (seen[v] === -2) { seen[v] = st; queue.push(v); }
          }
        } else if (o === null) {
          for (const nd of [d, (d + 1) % 4, (d + 3) % 4]) {
            const v = j * 4 + nd;
            if (seen[v] === -2) { seen[v] = st; queue.push(v); }
          }
        }
      }
      if (end < 0) { failed++; continue; }
      const last = next[end];
      if (owner[last] === to) {
        used[to] |= 1 << back(end & 3);
        inputs[to] |= 1 << back(end & 3);
      } else via[last] = -1; // joined from the side: no longer a plain straight belt
      for (let st = end; ; st = seen[st]) {
        const i = st >> 2;
        const d = st & 3;
        if (seen[st] === -1) { used[from] |= 1 << d; break; }
        if (cells[i]) {
          cells[i] = { t: 'bridge' };
        } else {
          owner[i] = '+';
          cells[i] = { t: 'belt', d };
          dest[i] = to;
          via[i] = seen[st] & 3;
        }
      }
    }

    for (const k of names) {
      const { t, m } = nodes[k];
      let d = dirOf(k);
      if (t === 'split') {
        const side = [0, 1, 2, 3].filter((x) => inputs[k] >> x & 1);
        d = side.length ? back(side[0]) : 1;
      }
      cells[state.pos[k]] = { t, d, ...(m ? { m } : {}) };
    }
    let leaks = 0;
    for (const k of names) {
      const { t } = nodes[k];
      if (t !== 'split' && t !== 'sort') continue;
      const i = state.pos[k];
      const d = cells[i].d;
      const all = t === 'split' ? [d, (d + 1) % 4, (d + 3) % 4] : [(d + 1) % 4, (d + 3) % 4];
      for (const x of openSides(level, cells, fix, i, all)) if (!((used[k] & ~inputs[k]) >> x & 1)) leaks++;
    }
    let cost = countPieces(cells) + failed * 25 + leaks * 8;
    let win = false;
    if (!failed && !leaks) {
      win = simulate(level, cells).win;
      if (!win) cost += 15;
    }
    return { cells, cost, win };
  }

  const free = (state) => {
    const taken = new Set(Object.values(state.pos));
    const list = open.filter((i) => !taken.has(i));
    return list[Math.floor(rnd() * list.length)];
  };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const fresh = () => {
    const state = { pos: {}, dir: {}, order: edges.map((_, i) => i).sort(() => rnd() - 0.5) };
    for (const k of names) { state.pos[k] = free(state); state.dir[k] = 1; }
    return state;
  };

  let best = null;
  const rounds = Math.max(3, Math.round(ms / 4000));
  for (let r = 0; r < rounds; r++) {
    let cur = fresh();
    let res = build(cur);
    const r0 = Date.now();
    const span = ms / rounds;
    let temp = 12;
    for (let k = 0; ; k++) {
      if (k % 50 === 0) {
        const p = (Date.now() - r0) / span;
        if (p >= 1) break;
        temp = 12 * Math.pow(0.03, p);
      }
      const nxt = { pos: { ...cur.pos }, dir: { ...cur.dir }, order: [...cur.order] };
      const roll = rnd();
      if (names.length && roll < 0.35) nxt.pos[pick(names)] = free(cur);
      else if (names.length && roll < 0.6) {
        const k1 = pick(names);
        const j = next[cur.pos[k1] * 4 + Math.floor(rnd() * 4)];
        const other = names.find((x) => cur.pos[x] === j);
        if (other) [nxt.pos[k1], nxt.pos[other]] = [j, cur.pos[k1]];
        else if (open.includes(j)) nxt.pos[k1] = j;
      } else if (names.length && roll < 0.8) nxt.dir[pick(names)] = Math.floor(rnd() * 4);
      else {
        const a = Math.floor(rnd() * edges.length);
        const b = Math.floor(rnd() * edges.length);
        [nxt.order[a], nxt.order[b]] = [nxt.order[b], nxt.order[a]];
      }
      const out = build(nxt);
      if (out.cost <= res.cost || rnd() < Math.exp((res.cost - out.cost) / temp)) { cur = nxt; res = out; }
      if (out.win && (!best || out.cost < best.cost)) best = out;
      if (!names.length && edges.length === 1 && best) return best.cells;
    }
  }
  return best && best.cells;
}
