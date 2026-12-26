/** Tiny element builder: h('button', { class: 'x', onclick }, 'text', child). */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, '');
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  el.append(...children.flat().filter((c) => c != null && c !== false));
  return el;
}

export const stars = (n) => h('span', { class: 'stars', role: 'img', 'aria-label': `${n}/3` }, '★'.repeat(n), h('i', {}, '★'.repeat(3 - n)));
