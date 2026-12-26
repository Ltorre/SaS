// Board edits as pure functions: they return a new cells array, or the same
// one when nothing changes.
import { DX, DY, fixtures, neighbour } from './engine.js';

export const directional = (t) => t !== 'bridge';

/** How many more of piece t may be placed (Infinity when unlimited). */
export const stock = (level, cells, t) =>
  (level.limit?.[t] ?? Infinity) - cells.filter((c) => c?.t === t).length;

const locked = (level, i) => {
  const f = fixtures(level);
  return f.sources.has(i) || f.sinks.has(i) || f.rocks.has(i);
};
export const buildable = (level, i) => i >= 0 && !locked(level, i);

const put = (cells, i, piece) => {
  const next = cells.slice();
  next[i] = piece;
  return next;
};

/** Direction for a new piece: carry on from whatever already feeds the cell. */
function guessDir(level, cells, i) {
  const { sources } = fixtures(level);
  for (const d of [1, 2, 0, 3]) {
    const from = neighbour(level, i, (d + 2) % 4);
    if (from < 0) continue;
    if ((sources.get(from) || (cells[from]?.t !== 'bridge' && cells[from]))?.d === d) return d;
  }
  return 1;
}

/** Tap with a tool: place it, or turn it if it is already there. */
export function tap(level, cells, i, tool) {
  if (!buildable(level, i)) return cells;
  const c = cells[i];
  if (tool.t === 'erase') return c ? put(cells, i, null) : cells;
  if (c?.t === tool.t && c.m === tool.m) return directional(c.t) ? put(cells, i, { ...c, d: (c.d + 1) % 4 }) : cells;
  if (c?.t !== tool.t && stock(level, cells, tool.t) <= 0) return cells;
  const piece = { t: tool.t };
  if (directional(tool.t)) piece.d = c?.d ?? guessDir(level, cells, i);
  if (tool.m) piece.m = tool.m;
  return put(cells, i, piece);
}

/** Adds cell i to a drag path: fills gaps after a fast move, and going back
 *  one cell shortens the path. */
export function extendPath(level, path, i) {
  const out = path.slice();
  const w = level.w;
  for (let guard = 0; out[out.length - 1] !== i && guard < 64; guard++) {
    const last = out[out.length - 1];
    const dx = (i % w) - (last % w);
    const dy = Math.floor(i / w) - Math.floor(last / w);
    const step = last + (Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : Math.sign(dy) * w);
    if (out[out.length - 2] === step) out.pop();
    else out.push(step);
  }
  return out;
}

const dirBetween = (level, a, b) => {
  const dx = (b % level.w) - (a % level.w);
  const dy = Math.floor(b / level.w) - Math.floor(a / level.w);
  return DX.findIndex((_, d) => DX[d] === dx && DY[d] === dy);
};

/**
 * Lays belts along a dragged path. Machines and splitters on the way are kept,
 * a belt crossed straight becomes a bridge when the level offers bridges, and
 * ending on an existing belt joins it.
 */
export function layPath(level, cells, path) {
  let next = cells;
  for (let k = 0; k < path.length; k++) {
    const i = path[k];
    if (!buildable(level, i)) continue;
    const before = k > 0 ? dirBetween(level, path[k - 1], i) : -1;
    const after = k < path.length - 1 ? dirBetween(level, i, path[k + 1]) : -1;
    const c = next[i];
    if (c && c.t !== 'belt') continue;
    if (c && before >= 0) {
      if (after < 0) continue;
      const crossing = before === after && (c.d ^ before) & 1;
      if (crossing && level.tools.includes('bridge') && stock(level, next, 'bridge') > 0) {
        next = put(next, i, { t: 'bridge' });
        continue;
      }
    }
    next = put(next, i, { t: 'belt', d: after >= 0 ? after : before >= 0 ? before : c?.d ?? guessDir(level, next, i) });
  }
  return next;
}
