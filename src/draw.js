// Canvas drawing: items, pieces and the whole board.
import { ITEMS, RECIPES } from './data.js';
import { DX, DY, fixtures, inflow, neighbour, openSides, satisfied, total } from './engine.js';
import { num } from './i18n.js';

const TAU = Math.PI * 2;
const NUM_FONT = 'Bahnschrift, "DIN Alternate", "Roboto Condensed", "Arial Narrow", system-ui, sans-serif';

export function readTheme() {
  const css = getComputedStyle(document.documentElement);
  return Object.fromEntries(['bg', 'floor', 'tile', 'ink', 'soft', 'line', 'grid', 'belt', 'track', 'machine', 'machine-ink', 'ok', 'bad'].map((k) => [k, css.getPropertyValue(`--${k}`).trim()]));
}

function poly(g, r, points) {
  g.beginPath();
  points.forEach(([x, y], k) => g[k ? 'lineTo' : 'moveTo'](x * r, y * r));
  g.closePath();
}
const alternate = (n, inner, turn = 0) => Array.from({ length: n * 2 }, (_, k) => {
  const r = k % 2 ? inner : 1;
  return [Math.cos(turn + (k * Math.PI) / n) * r, Math.sin(turn + (k * Math.PI) / n) * r];
});

const SHAPES = {
  ore: (g, r) => poly(g, r, [[-0.9, 0.2], [-0.5, -0.7], [0.2, -0.9], [0.9, -0.2], [0.7, 0.7], [-0.4, 0.85]]),
  drop: (g, r) => { g.beginPath(); g.moveTo(0, -r); g.bezierCurveTo(r * 1.2, r * 0.3, r * 0.7, r, 0, r); g.bezierCurveTo(-r * 0.7, r, -r * 1.2, r * 0.3, 0, -r); g.closePath(); },
  ingot: (g, r) => poly(g, r, [[-0.6, -0.55], [0.6, -0.55], [1, 0.6], [-1, 0.6]]),
  plate: (g, r) => poly(g, r, [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]]),
  rod: (g, r) => poly(g, r, [[-0.95, 0.5], [0.5, -0.95], [0.95, -0.5], [-0.5, 0.95]]),
  screw: (g, r) => poly(g, r, [[-0.8, -0.9], [0.8, -0.9], [0.8, -0.35], [0.3, -0.35], [0.3, 0.5], [0, 1], [-0.3, 0.5], [-0.3, -0.35], [-0.8, -0.35]]),
  ring: (g, r) => { g.beginPath(); g.arc(0, 0, r * 0.9, 0, TAU); g.moveTo(r * 0.4, 0); g.arc(0, 0, r * 0.4, 0, TAU, true); },
  coil: (g, r) => { g.beginPath(); for (const y of [-0.62, 0, 0.62]) g.rect(-r * 0.95, (y - 0.22) * r, r * 1.9, r * 0.44); },
  can: (g, r) => poly(g, r, [[-0.7, -0.5], [-0.1, -0.5], [0.1, -1], [0.7, -1], [0.7, 0.9], [-0.7, 0.9]]),
  chip: (g, r) => { g.beginPath(); g.rect(-r * 0.6, -r * 0.6, r * 1.2, r * 1.2); for (const k of [-0.4, 0.15]) { g.rect(k * r, -r, r * 0.25, r * 0.4); g.rect(k * r, r * 0.6, r * 0.25, r * 0.4); } },
  cross: (g, r) => poly(g, r, [[-0.35, -1], [0.35, -1], [0.35, -0.35], [1, -0.35], [1, 0.35], [0.35, 0.35], [0.35, 1], [-0.35, 1], [-0.35, 0.35], [-1, 0.35], [-1, -0.35], [-0.35, -0.35]]),
  gear: (g, r) => { poly(g, r, alternate(8, 0.72)); g.moveTo(r * 0.3, 0); g.arc(0, 0, r * 0.3, 0, TAU, true); },
  frame: (g, r) => { g.beginPath(); g.rect(-r * 0.9, -r * 0.9, r * 1.8, r * 1.8); g.moveTo(-r * 0.45, -r * 0.45); g.lineTo(-r * 0.45, r * 0.45); g.lineTo(r * 0.45, r * 0.45); g.lineTo(r * 0.45, -r * 0.45); g.closePath(); },
  star: (g, r) => poly(g, r, alternate(5, 0.48, -Math.PI / 2)),
};

export function drawItem(g, item, x, y, r) {
  const { color, shape } = ITEMS[item];
  g.save();
  g.translate(x, y);
  SHAPES[shape](g, r);
  g.fillStyle = color;
  g.fill();
  g.lineWidth = Math.max(1, r * 0.16);
  g.lineJoin = 'round';
  g.strokeStyle = '#14202a';
  g.stroke();
  g.restore();
}

/** Runs draw() in a cell-sized space centred on 0,0 and turned to face d. */
function turned(g, x, y, d, draw) {
  g.save();
  g.translate(x, y);
  g.rotate(((d - 1) * Math.PI) / 2);
  draw();
  g.restore();
}

const chevron = (g, x, s) => {
  g.beginPath();
  g.moveTo(x - s * 0.5, -s);
  g.lineTo(x + s * 0.5, 0);
  g.lineTo(x - s * 0.5, s);
};

/** Half a belt, from the centre of the cell towards d. */
function halfBelt(g, th, x, y, d, s) {
  turned(g, x, y, d, () => {
    const w = s * 0.31;
    g.fillStyle = th.belt;
    g.fillRect(-w, -w, s / 2 + w, w * 2);
    g.fillStyle = th.track;
    g.fillRect(-w + s * 0.05, -w + s * 0.05, s / 2 + w - s * 0.05, w * 2 - s * 0.1);
  });
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

function arrowOut(g, x, y, d, s, color) {
  turned(g, x, y, d, () => {
    g.fillStyle = color;
    poly(g, s, [[0.31, -0.13], [0.46, 0], [0.31, 0.13]]);
    g.fill();
  });
}

/** Everything of a piece except moving items. `exits` are the live outputs. */
export function drawPiece(g, th, c, x, y, s, exits) {
  if (c.t === 'belt') {
    halfBelt(g, th, x, y, c.d, s);
    return;
  }
  if (c.t === 'bridge') {
    for (const d of [1, 3, 0, 2]) halfBelt(g, th, x, y, d, s);
    return;
  }
  const h = s * 0.42;
  if (c.t === 'split' || c.t === 'sort') {
    roundRect(g, x - h, y - h, h * 2, h * 2, s * 0.1);
    g.fillStyle = th.belt;
    g.fill();
    for (const d of exits ?? [c.d, (c.d + 1) % 4, (c.d + 3) % 4]) arrowOut(g, x, y, d, s * 0.88, '#1d2b36');
    if (c.t === 'sort') {
      g.fillStyle = th.tile;
      g.beginPath();
      g.arc(x, y, s * 0.25, 0, TAU);
      g.fill();
      if (c.m) drawItem(g, c.m, x, y, s * 0.15);
    } else {
      turned(g, x, y, c.d, () => {
        g.strokeStyle = '#1d2b36';
        g.lineWidth = s * 0.07;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(-s * 0.24, 0);
        g.lineTo(s * 0.16, 0);
        g.moveTo(0, -s * 0.18);
        g.lineTo(0, s * 0.18);
        g.stroke();
      });
    }
    return;
  }
  roundRect(g, x - h, y - h, h * 2, h * 2, s * 0.12);
  g.fillStyle = th.machine;
  g.fill();
  arrowOut(g, x, y, c.d, s * 1.02, th.belt);
  const outs = Object.keys(RECIPES[c.t].out);
  outs.forEach((m, k) => drawItem(g, m, x + (k - (outs.length - 1) / 2) * s * 0.32, y, s * (outs.length > 1 ? 0.14 : 0.2)));
}

function label(g, th, text, x, y, s, color = th.ink, back = th.tile) {
  const size = Math.max(10, s * 0.22);
  g.font = `600 ${size}px ${NUM_FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const w = g.measureText(text).width + size * 0.6;
  roundRect(g, x - w / 2, y - size * 0.65, w, size * 1.3, size * 0.35);
  g.fillStyle = back;
  g.fill();
  g.fillStyle = color;
  g.fillText(text, x, y + size * 0.06);
}

/** Distance of each fed cell from its source, so that items keep their
 *  identity while they travel from cell to cell. */
function distances(level, edges, sources) {
  const dist = new Map([...sources.keys()].map((i) => [i, 0]));
  const queue = [...dist.keys()];
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q];
    for (let d = 0; d < 4; d++) {
      const j = neighbour(level, i, d);
      if (j < 0 || dist.has(j) || !total(edges[i * 4 + d])) continue;
      dist.set(j, dist.get(i) + 1);
      queue.push(j);
    }
  }
  return dist;
}

/** Work that only changes when the board does. */
export function prepare(level, cells, result) {
  const fix = fixtures(level);
  const exits = cells.map((c, i) => {
    if (c?.t !== 'split' && c?.t !== 'sort') return null;
    const all = [c.d, (c.d + 1) % 4, (c.d + 3) % 4];
    return openSides(level, cells, fix, i, all);
  });
  const totals = result.edges.map(total);
  const enters = cells.map((_, i) => [0, 1, 2, 3].filter((d) => {
    const from = neighbour(level, i, (d + 2) % 4);
    if (from < 0) return false;
    const c = cells[from];
    if (c?.t === 'bridge') return totals[from * 4 + d] > 0;
    if (fix.sources.has(from)) return fix.sources.get(from).d === d;
    return exits[from] ? exits[from].includes(d) : c?.d === d;
  }));
  return { fix, exits, enters, totals, dist: distances(level, result.edges, fix.sources), flows: cells.map((_, i) => inflow(level, result.edges, i)) };
}

const SPEED = 0.9; // cells per second

/** Items on the half of a cell between its centre and side d. `pad` also
 *  draws those just outside, for belts painted over their neighbours. */
function drawItems(g, flow, rate, x, y, d, s, start, dist, time, pad = 0) {
  if (rate < 0.01) return;
  const per = rate <= 30 ? 1 : rate <= 60 ? 2 : 3;
  const run = time * SPEED * per;
  const kinds = Object.entries(flow);
  // Item number n sits at (run - n) / per cells from the source.
  const first = Math.ceil(run - (dist + start + 0.5 + pad) * per);
  for (let n = first; ; n++) {
    const p = (run - n) / per - dist;
    if (p < start - pad) break;
    if (p >= start + 0.5 + pad) continue;
    let pick = (((n * 0.61803399) % 1) + 1) % 1 * rate;
    let item = kinds[0][0];
    for (const [m, q] of kinds) { item = m; pick -= q; if (pick < 0) break; }
    const off = (p - 0.5) * s;
    drawItem(g, item, x + DX[d] * off, y + DY[d] * off, s * 0.13);
  }
}

export function drawBoard(g, th, view) {
  const { level, cells, result, prep, s, time, ghosts, cursor } = view;
  const { fix, exits, enters, totals, dist, flows } = prep;
  const W = level.w * s;
  const H = level.h * s;
  const at = (i) => [((i % level.w) + 0.5) * s, (Math.floor(i / level.w) + 0.5) * s];
  g.fillStyle = th.floor;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = th.grid;
  g.lineWidth = 1;
  g.beginPath();
  for (let x = 0; x <= level.w; x++) { g.moveTo(x * s, 0); g.lineTo(x * s, H); }
  for (let y = 0; y <= level.h; y++) { g.moveTo(0, y * s); g.lineTo(W, y * s); }
  g.stroke();

  for (const i of fix.rocks) {
    const [x, y] = at(i);
    g.save();
    roundRect(g, x - s * 0.44, y - s * 0.44, s * 0.88, s * 0.88, s * 0.08);
    g.fillStyle = th.grid;
    g.fill();
    g.clip();
    g.strokeStyle = th.line;
    g.lineWidth = s * 0.07;
    g.beginPath();
    for (let k = -2; k <= 2; k++) { g.moveTo(x + k * s * 0.3 - s / 2, y + s / 2); g.lineTo(x + k * s * 0.3 + s / 2, y - s / 2); }
    g.stroke();
    g.restore();
  }

  ghosts?.forEach((c, i) => {
    if (!c || JSON.stringify(c) === JSON.stringify(cells[i])) return;
    const [x, y] = at(i);
    if (!cells[i]) {
      g.save();
      g.globalAlpha = 0.4;
      drawPiece(g, th, c, x, y, s);
      if (c.t === 'belt') arrowOut(g, x, y, c.d, s, th.belt);
      g.restore();
    }
    g.save();
    g.setLineDash([s * 0.1, s * 0.08]);
    g.lineWidth = 2;
    g.strokeStyle = th.ink;
    g.strokeRect(x - s * 0.46, y - s * 0.46, s * 0.92, s * 0.92);
    g.restore();
  });

  const edgeIn = (i, d) => neighbour(level, i, (d + 2) % 4) * 4 + d;
  const carry = (i, x, y, dirs, outs, pad) => {
    const D = dist.get(i) ?? 0;
    for (const d of dirs) drawItems(g, result.edges[edgeIn(i, d)], totals[edgeIn(i, d)], x, y, d, s, 0, D, time, pad);
    for (const d of outs) drawItems(g, result.edges[i * 4 + d], totals[i * 4 + d], x, y, d, s, 0.5, D, time, pad);
  };

  // Painted in layers: belts, items, bridge decks, then machines on top.
  cells.forEach((c, i) => {
    if (!c) return;
    const [x, y] = at(i);
    if (c.t === 'bridge') {
      for (const d of [1, 3]) halfBelt(g, th, x, y, d, s);
      return;
    }
    for (const d of enters[i]) halfBelt(g, th, x, y, (d + 2) % 4, s);
    if (c.t === 'belt') {
      halfBelt(g, th, x, y, c.d, s);
      // Repaint the entries' tracks so that corners and merges have no seams.
      g.fillStyle = th.track;
      const w = s * 0.26;
      for (const d of enters[i]) turned(g, x, y, (d + 2) % 4, () => g.fillRect(-w, -w, s / 2 + w, w * 2));
      if (!enters[i].length) turned(g, x, y, c.d, () => g.fillRect(-w, -w, w, w * 2));
      if (!total(flows[i])) {
        turned(g, x, y, c.d, () => { g.strokeStyle = th.belt; g.lineWidth = s * 0.06; g.lineCap = 'round'; chevron(g, s * 0.05, s * 0.13); g.stroke(); });
      }
    } else for (const d of exits[i] ?? [c.d]) halfBelt(g, th, x, y, d, s);
  });
  for (const [i, src] of fix.sources) halfBelt(g, th, ...at(i), src.d, s);
  for (const i of fix.sinks.keys()) for (const d of enters[i]) halfBelt(g, th, ...at(i), (d + 2) % 4, s);

  const isBridge = (c) => c?.t === 'bridge';
  const isLower = (d) => d % 2 === 1;
  cells.forEach((c, i) => {
    if (isBridge(c)) carry(i, ...at(i), enters[i].filter(isLower), [1, 3]);
    else if (c) carry(i, ...at(i), enters[i], exits[i] ?? [c.d]);
  });
  for (const [i, src] of fix.sources) carry(i, ...at(i), [], [src.d]);
  for (const i of fix.sinks.keys()) carry(i, ...at(i), enters[i], []);

  cells.forEach((c, i) => {
    if (!isBridge(c)) return;
    const [x, y] = at(i);
    for (const d of [0, 2]) halfBelt(g, th, x, y, d, s);
    g.fillStyle = th.ink;
    g.fillRect(x - s * 0.36, y - s * 0.4, s * 0.06, s * 0.8);
    g.fillRect(x + s * 0.3, y - s * 0.4, s * 0.06, s * 0.8);
  });
  cells.forEach((c, i) => {
    if (isBridge(c)) carry(i, ...at(i), enters[i].filter((d) => !isLower(d)), [0, 2], 0.14);
  });

  for (const [i, src] of fix.sources) {
    const [x, y] = at(i);
    roundRect(g, x - s * 0.45, y - s * 0.45, s * 0.9, s * 0.9, s * 0.1);
    g.fillStyle = th.tile;
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = th.ink;
    g.stroke();
    const kinds = Object.entries(src.items);
    kinds.forEach(([m], k) => drawItem(g, m, x + (k - (kinds.length - 1) / 2) * s * 0.27, y - s * 0.14, s * (kinds.length > 1 ? 0.115 : 0.17)));
    label(g, th, kinds.map(([, q]) => num(q)).join('+'), x, y + s * 0.24, s * (kinds.length > 2 ? 0.85 : 1), th.ink, 'transparent');
    arrowOut(g, x, y, src.d, s * 1.05, th.belt);
  }

  for (const [i, sink] of fix.sinks) {
    const [x, y] = at(i);
    const got = result.got.get(i);
    const ok = satisfied(got, sink);
    const wrong = total(got) - (got[sink.m] || 0) > 0.01;
    roundRect(g, x - s * 0.45, y - s * 0.45, s * 0.9, s * 0.9, s * 0.45);
    g.fillStyle = th.tile;
    g.fill();
    g.lineWidth = Math.max(3, s * 0.07);
    g.strokeStyle = th.line;
    g.stroke();
    if (total(got)) {
      g.strokeStyle = ok ? th.ok : wrong || total(got) > sink.q ? th.bad : th.belt;
      g.beginPath();
      g.arc(x, y, s * 0.45, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, total(got) / sink.q));
      g.stroke();
    }
    drawItem(g, sink.m, x, y - s * 0.17, s * 0.14);
    label(g, th, ok ? `✓${num(sink.q)}` : `${num(total(got))}/${num(sink.q)}`, x, y + s * 0.17, s * 0.95, ok ? th.ok : total(got) ? th.bad : th.ink, 'transparent');
  }

  cells.forEach((c, i) => {
    if (c && c.t !== 'belt' && c.t !== 'bridge') drawPiece(g, th, c, ...at(i), s, exits[i]);
  });

  // Rates only where they change: after a splitter, a machine or a merge.
  cells.forEach((c, i) => {
    if (c?.t !== 'belt' || !total(flows[i])) return;
    const from = neighbour(level, i, (enters[i][0] + 2) % 4);
    if (enters[i].length === 1 && (cells[from]?.t === 'belt' || cells[from]?.t === 'bridge' || fix.sources.has(from))) return;
    const [x, y] = at(i);
    label(g, th, num(total(flows[i])), x, y, s);
  });

  for (const [i, spill] of result.spills) {
    if (fix.sinks.has(i)) continue;
    const [x, y] = at(i);
    label(g, th, `−${num(spill.rate)}`, x, y + s * 0.34, s, '#fff', '#b83a2e');
  }

  if (cursor >= 0) {
    const [x, y] = at(cursor);
    g.lineWidth = 3;
    g.strokeStyle = th.ok;
    g.strokeRect(x - s / 2 + 2, y - s / 2 + 2, s - 4, s - 4);
  }
}

/** Small standalone canvas for buttons and texts. */
export function icon(size, draw) {
  const el = document.createElement('canvas');
  const dpr = Math.max(2, window.devicePixelRatio || 1);
  el.width = el.height = size * dpr;
  el.style.width = el.style.height = `${size}px`;
  el.setAttribute('aria-hidden', 'true');
  const g = el.getContext('2d');
  g.scale(dpr, dpr);
  draw(g, size);
  return el;
}
export const itemIcon = (m, size = 18) => icon(size, (g, s) => drawItem(g, m, s / 2, s / 2, s * 0.42));
