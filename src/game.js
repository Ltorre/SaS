// One level: board, tools, live simulation.
import { RECIPES } from './data.js';
import { h, stars } from './dom.js';
import { drawBoard, drawPiece, icon, itemIcon, prepare, readTheme } from './draw.js';
import { buildable, extendPath, layPath, stock, tap } from './edit.js';
import { DEFAULT_CAP, countPieces, decode, simulate, starsFor, total, twoStarLimit } from './engine.js';
import { num, t } from './i18n.js';
import { LEVELS, trackOf } from './levels.js';
import { nextLevel, parOf } from './map.js';
import { SOLUTIONS } from './solutions.js';
import { loadBoard, save, saveBoard, store } from './store.js';

const still = matchMedia('(prefers-reduced-motion: reduce)');

const flowText = (flow) => Object.entries(flow).map(([m, q]) => `${num(q)} ${t(`item.${m}`)}`).join(', ') || t('msg.empty');

/** Items a sorter could meet: whatever shares a belt on this level. */
function sortable(level) {
  const list = new Set();
  for (const s of level.in) if (Object.keys(s.items).length > 1) Object.keys(s.items).forEach((m) => list.add(m));
  for (const k of level.tools) if (RECIPES[k] && Object.keys(RECIPES[k].out).length > 1) Object.keys(RECIPES[k].out).forEach((m) => list.add(m));
  return [...list];
}

export function gameView(id) {
  const level = LEVELS[id];
  const par = parOf(id);
  const reference = decode(SOLUTIONS[id]);
  // Hints show machines first, belts last: that is where the thinking is.
  const hintOrder = reference.map((c, i) => [c, i]).filter(([c]) => c).sort((a, b) => (a[0].t === 'belt') - (b[0].t === 'belt')).map(([, i]) => i);

  let cells = loadBoard(id);
  let past = [];
  let future = [];
  let result;
  let prep;
  let theme = readTheme();
  let size = 40;
  let cursor = -1;
  let winTimer = 0;
  let frame = 0;
  let clock = 0;
  let lastTick = 0;
  let wasWin = false;
  let tool = { t: 'belt' };
  const sorts = sortable(level);
  let sortItem = sorts[0];

  const canvas = h('canvas', { tabindex: '0', role: 'application', 'aria-label': t('ui.board', { w: level.w, h: level.h }) });
  const g = canvas.getContext('2d');
  const box = h('div', { class: 'stagebox' }, canvas);
  const status = h('p', { class: 'status', role: 'status' });
  const facts = h('p', { class: 'facts num' });
  const toolbar = h('div', { class: `tools${level.tools.length > 8 ? ' many' : ''}`, role: 'group', 'aria-label': t('ui.tools') });
  const chips = h('div', { class: 'chips' });
  const help = h('p', { class: 'help' });
  const undo = h('button', { onclick: () => travel(past, future) }, t('ui.undo'));
  const redo = h('button', { onclick: () => travel(future, past) }, t('ui.redo'));
  const clear = h('button', { onclick: () => commit(cells.map(() => null)) }, t('ui.clear'));
  const hint = h('button', { onclick: showHint }, t('ui.hint'));
  const dialog = h('dialog', {});

  const view = h('main', { class: 'game' },
    h('div', { class: 'top' },
      h('div', { class: 'row' }, h('button', { onclick: () => { location.hash = ''; } }, `‹ ${t('ui.back')}`), h('h1', {}, t(`level.${id}`))),
      h('p', { class: 'brief' }, t(`brief.${id}`)), facts),
    box,
    h('div', { class: 'panel' }, status, toolbar, chips, help, h('div', { class: 'actions' }, undo, redo, clear, hint)),
    dialog);

  function say(text, kind = '') {
    status.textContent = text;
    status.className = `status ${kind}`;
  }

  function report() {
    if (result.win) return say(t('msg.ok'), 'ok');
    if (!countPieces(cells)) return say(t('msg.start'));
    const worst = [...result.spills].sort((a, b) => b[1].rate - a[1].rate)[0];
    if (!worst) return say(t('msg.short'));
    const [i, { rate, why }] = worst;
    say(t(`msg.${why}`, { q: num(rate), piece: cells[i] ? t(`piece.${cells[i].t}`) : '' }), 'bad');
  }

  /** Re-runs the factory. During a drag nothing is saved and nothing is won. */
  function refresh(final = true) {
    result = simulate(level, cells);
    prep = prepare(level, cells, result);
    report();
    const n = countPieces(cells);
    facts.textContent = [t('ui.pieces', { n }), t('ui.par', { par }), t('ui.cap', { cap: level.cap ?? DEFAULT_CAP })].join('  ·  ');
    for (const b of toolbar.children) {
      const left = stock(level, cells, b.dataset.t);
      if (b.dataset.limited) b.querySelector('.left').textContent = left;
    }
    undo.disabled = !past.length;
    redo.disabled = !future.length;
    clear.disabled = !n;
    clearTimeout(winTimer);
    if (!final) return;
    saveBoard(id, cells);
    if (result.win) {
      if (!store.best[id] || n < store.best[id]) { store.best[id] = n; save(); }
      if (!wasWin) winTimer = setTimeout(celebrate, 900);
    }
    wasWin = result.win;
  }

  function commit(next, from = cells) {
    if (next === from) { cells = from; refresh(); return; }
    past.push(from);
    if (past.length > 200) past.shift();
    future = [];
    cells = next;
    refresh();
  }

  function travel(a, b) {
    if (!a.length) return;
    b.push(cells);
    cells = a.pop();
    refresh();
  }

  function showHint() {
    store.hints[id] = Math.min(hintOrder.length, (store.hints[id] || 0) + 1);
    save();
    say(t(store.hints[id] === hintOrder.length ? 'msg.hintAll' : 'msg.hint'));
  }

  function celebrate() {
    const n = countPieces(cells);
    const got = starsFor(n, par);
    const next = nextLevel(id);
    // Between tracks the player picks the way, so lead back to the map.
    const onward = next && trackOf(next) === trackOf(id);
    const go = (hash) => () => { dialog.close(); location.hash = hash; };
    dialog.replaceChildren(...[
      stars(got),
      h('h2', {}, t(`win.${got}`)),
      h('p', {}, t('win.text', { n })),
      got < 3 && h('p', {}, t(got === 1 ? 'win.better2' : 'win.better3', { par, two: twoStarLimit(par) })),
      n < par && h('p', {}, t('win.beat', { n: par - n })),
      id === 'z1' && h('p', {}, t('win.end')),
      h('div', { class: 'choices' },
        onward && h('button', { class: 'primary', onclick: go(next) }, t('ui.next')),
        next && !onward && h('button', { class: 'primary', onclick: go('') }, t('ui.choose')),
        h('button', { onclick: () => dialog.close() }, t('ui.stay')),
        (onward || !next) && h('button', { onclick: go('') }, t('ui.map'))),
    ].filter(Boolean));
    if (!dialog.open) dialog.showModal();
  }

  // Tools -------------------------------------------------------------------

  function choose(next) {
    tool = next;
    for (const b of toolbar.children) b.setAttribute('aria-pressed', b.dataset.t === tool.t);
    chips.hidden = tool.t !== 'sort' || sorts.length < 2;
    chips.style.display = chips.hidden ? 'none' : '';
    for (const b of chips.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.m === sortItem);
    const r = RECIPES[tool.t];
    help.replaceChildren(h('b', {}, t(`piece.${tool.t}`)));
    if (!r) { help.append(` ${t(`help.${tool.t}`)}`); return; }
    const side = (o) => Object.entries(o).flatMap(([m, q], k) => [k ? '+' : '', String(q), itemIcon(m)]);
    help.append(h('span', { class: 'recipe', role: 'img', 'aria-label': `${flowText(r.in)} → ${flowText(r.out)}` }, side(r.in), '→', side(r.out)));
    const [m, q] = Object.entries(r.in)[0];
    help.append(h('br'), t('help.machine', { rate: r.max * q, item: t(`item.${m}`) }));
  }
  const pickTool = (k) => choose(k === 'sort' ? { t: k, m: sortItem } : { t: k });

  function drawToolIcon(k) {
    return icon(42, (c, s) => {
      if (k === 'erase') {
        c.strokeStyle = theme.bad;
        c.lineWidth = 4;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(12, 12); c.lineTo(s - 12, s - 12); c.moveTo(s - 12, 12); c.lineTo(12, s - 12);
        c.stroke();
        return;
      }
      if (k === 'belt') drawPiece(c, theme, { t: 'belt', d: 3 }, s / 2, s / 2, s);
      drawPiece(c, theme, { t: k, d: 1, m: k === 'sort' ? sortItem : undefined }, s / 2, s / 2, s);
      if (k === 'belt') {
        c.strokeStyle = theme.belt; c.lineWidth = 3; c.lineCap = 'round';
        c.beginPath(); c.moveTo(s * 0.42, s * 0.36); c.lineTo(s * 0.58, s * 0.5); c.lineTo(s * 0.42, s * 0.64); c.stroke();
      }
    });
  }

  function buildTools() {
    toolbar.replaceChildren(...['belt', ...level.tools, 'erase'].map((k) => {
      const limited = level.limit?.[k] !== undefined;
      return h('button', { class: 'tool', 'data-t': k, 'data-limited': limited, 'aria-label': t(`piece.${k}`), title: t(`piece.${k}`), onclick: () => pickTool(k) },
        drawToolIcon(k), limited && h('span', { class: 'left num' }, String(stock(level, cells, k))));
    }));
    chips.replaceChildren(h('span', {}, t('ui.sortFor')), ...sorts.map((m) =>
      h('button', { class: 'chip', 'data-m': m, 'aria-label': t(`item.${m}`), title: t(`item.${m}`), onclick: () => { sortItem = m; buildTools(); pickTool('sort'); } }, itemIcon(m, 26))));
    choose(tool);
  }

  // Pointer: a tap uses the tool, a drag draws belts (or erases) ------------

  let drag = null;
  const cellAt = (e) => {
    const r = canvas.getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left) / size);
    const y = Math.floor((e.clientY - r.top) / size);
    return x < 0 || y < 0 || x >= level.w || y >= level.h ? -1 : y * level.w + x;
  };

  function describe(i) {
    const sink = prep.fix.sinks.get(i);
    if (sink) return say(t('msg.wants', { q: num(sink.q), item: t(`item.${sink.m}`), flow: flowText(result.got.get(i)) }));
    const source = prep.fix.sources.get(i);
    if (source) say(flowText(source.items));
  }

  function useTool(i, erase = false) {
    if (!buildable(level, i)) return describe(i);
    const using = erase ? { t: 'erase' } : tool;
    const next = tap(level, cells, i, using);
    const refused = next === cells && using.t !== 'erase' && cells[i]?.t !== using.t;
    if (next !== cells) commit(next);
    if (refused) say(t('msg.stock'), 'bad');
    else if (cells[i] && total(prep.flows[i]) && !result.win && !result.spills.size) say(t('msg.cell', { piece: t(`piece.${cells[i].t}`), flow: flowText(prep.flows[i]) }));
  }

  canvas.addEventListener('pointerdown', (e) => {
    const i = cellAt(e);
    if (i < 0 || drag) return;
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    cursor = -1;
    drag = { id: e.pointerId, path: [i], base: cells, erase: e.button === 2 || tool.t === 'erase', moved: false };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const i = cellAt(e);
    if (i < 0 || i === drag.path[drag.path.length - 1]) return;
    drag.moved = true;
    drag.path = extendPath(level, drag.path, i);
    if (drag.erase) {
      cells = drag.path.reduce((c, k) => tap(level, c, k, { t: 'erase' }), cells);
    } else {
      // A drag always draws belts; with another tool it must start on something.
      const start = drag.path[0];
      if (tool.t !== 'belt' && !drag.base[start] && buildable(level, start)) return;
      cells = drag.path.length > 1 ? layPath(level, drag.base, drag.path) : drag.base;
    }
    refresh(false);
  });
  const finish = (e, keep) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { base, moved, path, erase } = drag;
    drag = null;
    if (!keep) { cells = base; refresh(false); return; }
    if (!moved || (cells === base && path.length === 1)) { cells = base; useTool(path[0], erase); return; }
    const next = cells;
    cells = base;
    commit(next);
  };
  canvas.addEventListener('pointerup', (e) => finish(e, true));
  canvas.addEventListener('pointercancel', (e) => finish(e, false));
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  function onKey(e) {
    if (dialog.open) return;
    const key = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && (key === 'z' || key === 'y')) {
      e.preventDefault();
      if (key === 'y' || e.shiftKey) travel(future, past);
      else travel(past, future);
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^[1-9]$/.test(key)) { toolbar.children[key - 1]?.click(); return; }
    if (document.activeElement !== canvas) return;
    const move = { arrowup: -level.w, arrowdown: level.w, arrowleft: -1, arrowright: 1 }[key];
    if (move) {
      e.preventDefault();
      if (cursor < 0) { cursor = Math.floor(level.h / 2) * level.w + 1; return; }
      const next = cursor + move;
      const sameRow = Math.floor(next / level.w) === Math.floor(cursor / level.w);
      if (next >= 0 && next < cells.length && (Math.abs(move) > 1 || sameRow)) cursor = next;
      describe(cursor);
    } else if (cursor >= 0 && (key === 'enter' || key === ' ')) {
      e.preventDefault();
      useTool(cursor);
    } else if (cursor >= 0 && (key === 'delete' || key === 'backspace')) {
      e.preventDefault();
      useTool(cursor, true);
    }
  }

  // Drawing -----------------------------------------------------------------

  function resize() {
    size = Math.max(24, Math.floor(Math.min(box.clientWidth / level.w, box.clientHeight / level.h, 88)));
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(size * level.w * dpr);
    canvas.height = Math.round(size * level.h * dpr);
    canvas.style.width = `${size * level.w}px`;
    canvas.style.height = `${size * level.h}px`;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    paint();
  }

  function paint() {
    const shown = new Set(hintOrder.slice(0, store.hints[id] || 0));
    drawBoard(g, theme, {
      level, cells, result, prep, s: size, time: clock, cursor: document.activeElement === canvas ? cursor : -1,
      ghosts: shown.size ? reference.map((c, i) => (shown.has(i) ? c : null)) : null,
    });
  }

  function loop(now) {
    if (!still.matches) clock += Math.min(0.1, (now - lastTick) / 1000);
    lastTick = now;
    paint();
    frame = requestAnimationFrame(loop);
  }

  const watch = new ResizeObserver(resize);
  const recolor = () => { theme = readTheme(); buildTools(); };
  const dark = matchMedia('(prefers-color-scheme: dark)');

  store.last = id;
  wasWin = simulate(level, cells).win;
  buildTools();
  refresh();

  return {
    view,
    shown() {
      watch.observe(box);
      addEventListener('keydown', onKey);
      dark.addEventListener('change', recolor);
      lastTick = performance.now();
      frame = requestAnimationFrame(loop);
    },
    leave() {
      clearTimeout(winTimer);
      cancelAnimationFrame(frame);
      watch.disconnect();
      removeEventListener('keydown', onKey);
      dark.removeEventListener('change', recolor);
    },
  };
}
