// Shared UI pieces: toasts, XP pop, modal dialog, chips and tags.
import { $, $$, esc } from './util.js';
import { ATTRS, AC } from './config.js';
import { S } from './store.js';

export function toast(msg, kind = '') {
  const box = $('#toasts'); if (!box) return;
  const t = document.createElement('div'); t.className = 'toast ' + kind; t.textContent = msg; box.appendChild(t);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => t.remove(), 3200);
}
let pt = { x: innerWidth / 2, y: innerHeight / 2 };
addEventListener('pointerdown', e => { pt = { x: e.clientX, y: e.clientY }; }, true);
export function fx(txt) {
  const f = document.createElement('div'); f.className = 'fx'; f.textContent = txt;
  f.style.left = Math.min(innerWidth - 100, pt.x) + 'px'; f.style.top = (pt.y - 20) + 'px';
  document.body.appendChild(f); setTimeout(() => f.remove(), 1200);
}
export function modal(html, cls = '') {
  const m = $('#modal'); m.innerHTML = `<div class="mbox ${cls}" role="dialog" aria-modal="true">${html}</div>`; m.classList.add('on');
  setTimeout(() => { const i = m.querySelector('input:not([type=hidden]):not([type=checkbox]),textarea'); if (i && !cls) i.focus(); }, 40);
}
export function closeModal() { const m = $('#modal'); m.classList.remove('on'); m.innerHTML = ''; }

export const attrChips = (sel = [], id = '') => `<div class="chips" id="${id}">${ATTRS.map(a => `<button type="button" class="chip ${sel.includes(a[0]) ? 'on' : ''}" style="--c:${a[2]}" data-act="chip" data-v="${a[0]}" title="${a[1]}">${a[0]}</button>`).join('')}</div>`;
export const pickChips = id => $$(`#${id} .chip.on`).map(b => b.dataset.v);
export const proj = id => S.projects.find(p => p.id === id);
export const pTag = id => { const p = proj(id); return p ? `<span class="tag" style="--c:${p.color}">${esc(p.name)}</span>` : ''; };
export const aTags = a => (a || []).map(x => `<span class="tag" style="--c:${AC[x]}">${x}</span>`).join('');
export const projOpts = (sel = '', none = 'No project') => `<option value="">${none}</option>` + S.projects.filter(p => !p.archived || p.id === sel).map(p => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
export const empty = t => `<div class="empty">${t}</div>`;
