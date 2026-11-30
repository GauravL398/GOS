// CHALLENGES — today's check-ins: active dungeons plus custom daily challenges.
import { S, removeItem, addItem } from '../store.js';
import { XP } from '../config.js';
import { $, esc, today, dayDiff } from '../util.js';
import { gain, undo, entries } from '../progress.js';
import { todayItems, chEntry, dayEntry, streak, allClearToday } from '../domain.js';
import { toast, attrChips, pickChips, aTags, empty } from '../ui.js';
import { app } from '../app.js';

export function allClearCheck() {
  const x = todayItems();
  if (x.total && x.done === x.total && !allClearToday()) setTimeout(() => { if (allClearToday()) return; gain(XP.allclear, 'All daily challenges cleared', { t: 'allclear', r: 'day', k: today() }); toast('All challenges cleared for today', 'gold'); app.checkAch(); app.render(); }, 400);
}
function toggle(id) {
  const c = S.challenges.find(x => x.id === id); if (!c) return;
  const e = chEntry(c);
  if (e) undo(e); else gain(XP.challenge, c.title, { attrs: c.attrs, t: 'challenge', r: c.id, k: today() });
  allClearCheck(); app.checkAch(); app.render();
}
function render() {
  const t = today(), x = todayItems(), pct = x.total ? Math.round(x.done / x.total * 100) : 0;
  return `<h1 class="title">Daily challenges</h1><p class="sub">Today's check-ins. Dungeon habits appear here automatically and stay in sync. Clear everything for a +${XP.allclear} XP bonus.</p>
  <section class="panel" style="margin-bottom:1rem"><div class="row"><b class="num" style="font-size:1.5rem">${x.done}/${x.total}</b><span class="hint" style="flex:1">${allClearToday() ? 'All clear today' : 'completed today'}</span></div><div class="pbar" style="--c:var(--gold)"><i style="width:${pct}%"></i></div></section>
  <div class="cols"><section class="panel"><h2>From your dungeons</h2><div class="list">${x.ds.map(d => { const on = !!dayEntry(d, t); return `<div class="item ${on ? 'done' : ''}"><button class="chk ${on ? 'on' : ''}" data-act="dDay" data-id="${d.id}" data-k="${t}">${on ? '✓' : ''}</button><div class="body"><div class="it">${esc(d.name)}</div><div class="meta"><span class="xp">+${XP.habit} XP</span><span>day ${dayDiff(d.start, t) + 1} of ${d.days}</span><span>· streak ${streak(d)}</span>${aTags(d.attrs)}</div></div></div>`; }).join('') || empty('No active dungeons.')}</div></section>
  <section class="panel"><h2>Custom challenges</h2>
  <form data-form="ch" class="col" style="gap:.5rem;margin-bottom:.9rem"><div class="row"><input id="chT" placeholder="e.g. No phone for the first hour" style="flex:1"><button class="btn pri">Add</button></div>${attrChips([], 'ch-a')}</form>
  <div class="list">${S.challenges.map(c => { const d = !!chEntry(c, t); return `<div class="item ${d ? 'done' : ''}"><button class="chk ${d ? 'on' : ''}" data-act="tc" data-id="${c.id}">${d ? '✓' : ''}</button><div class="body"><div class="it">${esc(c.title)}</div><div class="meta"><span class="xp">+${XP.challenge} XP</span>${aTags(c.attrs)}<span>done ${entries('challenge', c.id).length}×</span></div></div><button class="x" data-act="delC" data-id="${c.id}" aria-label="Delete">✕</button></div>`; }).join('') || empty('Add a challenge that resets every day.')}</div></section></div>`;
}

export default {
  id: 'challenges', label: 'Challenges', render,
  actions: {
    tc: el => toggle(el.dataset.id),
    delC: el => { if (confirm('Delete this challenge?')) { removeItem('challenges', el.dataset.id); app.render(); } }
  },
  forms: { ch: () => { const t = $('#chT').value.trim(); if (!t) return; addItem('challenges', { title: t, attrs: pickChips('ch-a') }); app.render(); } }
};
