// Progress and preferences. Everything stays in this browser's localStorage.
import { decode, encode } from './engine.js';
import { LEVELS } from './levels.js';

const KEY = 'split-and-smelt.v1';
const blank = () => ({ best: {}, boards: {}, hints: {}, lang: null, theme: null });

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    const ok = saved && ['best', 'boards', 'hints'].every((k) => typeof saved[k] === 'object' && saved[k]);
    return ok ? { ...blank(), ...saved } : blank();
  } catch {
    return blank();
  }
}

export const store = load();

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    // Storage is full or blocked: the game still works, only without memory.
  }
}

export function resetProgress() {
  Object.assign(store, blank(), { lang: store.lang, theme: store.theme });
  save();
}

/** Saved board of a level, or an empty one if it is missing or out of date. */
export function loadBoard(id) {
  const level = LEVELS[id];
  const size = level.w * level.h;
  const text = store.boards[id];
  if (typeof text === 'string') {
    const cells = decode(text);
    const known = (c) => !c || ((c.t === 'belt' || level.tools.includes(c.t)) && (c.t === 'bridge' || (c.d >= 0 && c.d < 4)));
    if (cells.length === size && cells.every(known)) return cells;
  }
  return Array(size).fill(null);
}

export function saveBoard(id, cells) {
  store.boards[id] = encode(cells);
  save();
}
