// Entry point: preferences and routing (#<level id>, or the map).
import { gameView } from './game.js';
import { setLang, t } from './i18n.js';
import { LEVELS, levelOpen } from './levels.js';
import { isSolved, mapView } from './map.js';
import { resetProgress, save, store } from './store.js';

const app = document.getElementById('app');
let current = null;

function applyPreferences() {
  const lang = store.lang ?? (navigator.language.startsWith('fr') ? 'fr' : 'en');
  setLang(lang);
  document.documentElement.lang = lang;
  if (store.theme) document.documentElement.dataset.theme = store.theme;
  else delete document.documentElement.dataset.theme;
}

const actions = {
  lang() {
    store.lang = document.documentElement.lang === 'fr' ? 'en' : 'fr';
    save();
    applyPreferences();
    show();
  },
  theme() {
    const dark = store.theme ? store.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    store.theme = dark ? 'light' : 'dark';
    save();
    applyPreferences();
  },
  reset() {
    if (confirm(t('ui.resetAsk'))) { resetProgress(); show(); scrollTo(0, 0); }
  },
};

function show() {
  current?.leave?.();
  const id = location.hash.slice(1);
  const playable = Object.hasOwn(LEVELS, id) && levelOpen(id, isSolved);
  current = playable ? gameView(id) : mapView(actions);
  app.replaceChildren(current.view);
  scrollTo(0, 0);
  current.shown?.();
}

applyPreferences();
addEventListener('hashchange', show);
show();

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
