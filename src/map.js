// Level map: stages whose tracks fork and merge like belts.
import { h, stars } from './dom.js';
import { countPieces, decode, starsFor } from './engine.js';
import { t } from './i18n.js';
import { ORDER, STAGES, levelOpen, stageCount } from './levels.js';
import { SOLUTIONS } from './solutions.js';
import { store } from './store.js';

export const parOf = (id) => countPieces(decode(SOLUTIONS[id]));
export const isSolved = (id) => store.best[id] > 0;
export const starsOf = (id) => (isSolved(id) ? starsFor(store.best[id], parOf(id)) : 0);

/** First open level after `id` in map order that is still unsolved. */
export function nextLevel(id) {
  const from = ORDER.indexOf(id) + 1;
  return [...ORDER.slice(from), ...ORDER.slice(0, from)].find((k) => k !== id && !isSolved(k) && levelOpen(k, isSolved));
}

function node(id, here) {
  const open = levelOpen(id, isSolved);
  return h('button', {
    class: `node${isSolved(id) ? ' done' : ''}${id === here ? ' here' : ''}`,
    disabled: !open,
    'aria-label': `${t(`level.${id}`)}, ${open ? `${starsOf(id)}/3` : t('ui.locked')}`,
    onclick: () => { location.hash = id; },
  }, t(`level.${id}`), open && stars(starsOf(id)));
}

function stageView(stage, index, here) {
  const n = stageCount(stage, isSolved);
  const many = stage.tracks.length > 1;
  const count = stage.tracks.reduce((a, k) => a + k.levels.length, 0);
  const done = n >= stage.need;
  const parts = [];
  if (many) {
    parts.push(h('div', { class: 'fork' }, h('b')));
  } else if (index) parts.push(h('div', { class: 'trunk' }));
  parts.push(h('div', { class: `tracks${many ? ' multi' : ''}` }, stage.tracks.map((track) =>
    h('div', { class: 'track' },
      h('div', { class: 'head' }, h('h2', {}, t(`track.${track.id}`)), h('p', {}, t(`about.${track.id}`))),
      track.levels.map((id) => node(id, here))))));
  if (many) parts.push(h('div', { class: 'merge' }));
  if (index < STAGES.length - 1) {
    const text = done ? t('ui.gateOpen') : t(many ? 'ui.gateAny' : 'ui.gate', { n, need: stage.need, total: count });
    parts.push(h('p', { class: `gate${done ? ' open' : ''}` }, text));
  }
  const el = h('section', { class: 'stage' }, parts);
  el.style.setProperty('--n', stage.tracks.length);
  return el;
}

export function mapView(actions) {
  const here = nextLevel(store.last ?? '') ?? null;
  const solved = ORDER.filter(isSolved);
  const view = h('main', { class: 'map' },
    h('header', {},
      h('h1', {}, 'Split and Smelt'),
      h('p', {}, t('ui.tagline')),
      solved.length > 0 && h('p', { class: 'num' }, t('ui.progress', { n: solved.length, total: ORDER.length, stars: ORDER.reduce((a, id) => a + starsOf(id), 0) }))),
    STAGES.map((s, i) => stageView(s, i, here)),
    h('div', { class: 'options' },
      h('button', { onclick: actions.lang }, t('ui.lang')),
      h('button', { onclick: actions.theme }, t('ui.theme')),
      h('button', { onclick: actions.reset }, t('ui.reset'))),
    h('p', { class: 'credit' }, t('ui.credit')));
  return { view, shown: () => solved.length && view.querySelector('.here')?.scrollIntoView({ block: 'center' }) };
}
