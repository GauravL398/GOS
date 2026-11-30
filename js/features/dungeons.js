// DUNGEONS — habits tracked over a cycle of any length, with a tap-to-log calendar.
import { S, touch, removeItem, addItem } from '../store.js';
import { XP } from '../config.js';
import { $, esc, today, addDays, fmtD } from '../util.js';
import { gain, undo } from '../progress.js';
import { dEnd, daySet, dayEntry, loggedIn, streak, bestStreak, isCleared } from '../domain.js';
import { modal, closeModal, attrChips, pickChips, pTag, aTags, projOpts, empty } from '../ui.js';
import { allClearCheck } from './challenges.js';
import { app } from '../app.js';

export function toggleDay(id, k) {
  const d = S.dungeons.find(x => x.id === id); if (!d || k > today() || k < d.start) return;
  const e = dayEntry(d, k);
  if (e) undo(e);
  else {
    gain(XP.habit, d.name, { attrs: d.attrs, t: 'habit', r: d.id, k });
    if (loggedIn(d) >= d.days && !isCleared(d)) {
      gain(XP.clear, 'Dungeon cleared: ' + d.name, { attrs: d.attrs, t: 'clear', r: d.id, k: d.start });
      setTimeout(() => modal(`<div class="sys">SYSTEM MESSAGE</div><h3>DUNGEON CLEARED</h3><p style="text-align:center;margin:0">You logged all <b>${d.days}</b> days of <b>${esc(d.name)}</b>.<br><span class="xp">+${XP.clear} XP bonus</span></p><div class="ft"><button class="btn pri" data-act="close">Continue</button></div>`), 500);
    }
  }
  allClearCheck(); app.checkAch(); app.render();
}
function dungeonModal(id) {
  const d = id ? S.dungeons.find(x => x.id === id) : { name: '', days: 30, start: today(), attrs: [], project: '' };
  modal(`<div class="sys">${id ? 'EDIT DUNGEON' : 'OPEN A DUNGEON'}</div><label class="f">Habit<input id="dm-n" value="${esc(d.name)}" placeholder="e.g. Run 3 km"></label>
  <div class="fgrid"><label class="f">Cycle length (days)<input type="number" id="dm-d" min="1" max="1000" value="${d.days}"></label><label class="f">Start date<input type="date" id="dm-s" value="${d.start}"></label><label class="f">Project<select id="dm-p">${projOpts(d.project)}</select></label></div>
  <div class="chips">${[7, 10, 21, 30, 66, 100].map(n => `<button type="button" class="chip" data-act="dPreset" data-v="${n}">${n} days</button>`).join('')}</div>
  <div><div class="hint">Linked attributes</div>${attrChips(d.attrs, 'dm-a')}</div>
  <div class="ft">${id ? `<button class="btn danger sm" data-act="delD" data-id="${id}">Delete</button><span style="flex:1"></span>` : ''}<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="saveD" data-id="${id || ''}">${id ? 'Save' : 'Open dungeon'}</button></div>`);
}
function card(d) {
  const t = today(), set = daySet(d), n = loggedIn(d, set), pct = Math.round(n / d.days * 100), end = dEnd(d), ended = t > end, upcoming = t < d.start, clr = isCleared(d);
  const cells = [...Array(d.days)].map((_, i) => { const k = addDays(d.start, i), on = set.has(k), fut = k > t; return `<button class="${on ? 'on' : ''} ${k === t ? 'td' : ''} ${!on && !fut && k < t ? 'miss' : ''}" ${fut ? 'disabled' : ''} data-act="dDay" data-id="${d.id}" data-k="${k}" title="Day ${i + 1} · ${fmtD(k, { weekday: 'short', month: 'short', day: 'numeric' })}" aria-label="Day ${i + 1}${on ? ' logged' : ''}">${i + 1}</button>`; }).join('');
  return `<section class="panel dg"><div class="row"><h3 style="flex:1;overflow-wrap:anywhere">${esc(d.name)}</h3><button class="btn sm ghost" data-act="editD" data-id="${d.id}">Edit</button></div>
  <div class="meta" style="margin-top:.3rem"><span class="num">${fmtD(d.start)} → ${fmtD(end)}</span>${pTag(d.project)}${aTags(d.attrs)}${ended ? '<span class="tag" style="--c:var(--dim)">ended</span>' : upcoming ? '<span class="tag" style="--c:var(--gold)">upcoming</span>' : ''}${clr ? '<span class="tag" style="--c:var(--gold)">cleared</span>' : ''}</div>
  <div class="cal">${cells}</div>
  <div class="pbar" style="--c:var(--ok)"><i style="width:${pct}%"></i></div>
  <div class="meta"><span class="num">${n}/${d.days} days · ${pct}%</span><span>· streak ${streak(d, set)}</span><span>· best ${bestStreak(d, set)}</span><span class="sp"></span>${ended ? `<button class="btn sm" data-act="restartD" data-id="${d.id}">Start new cycle</button>` : `<button class="btn sm ${set.has(t) ? '' : 'pri'}" data-act="dDay" data-id="${d.id}" data-k="${t}" ${upcoming ? 'disabled' : ''}>${set.has(t) ? 'Un-log today' : 'Log today'}</button>`}</div>
  ${(d.history || []).length ? `<div class="hint">Past cycles: ${d.history.map(h => `${h.logged}/${h.days}`).join(' · ')}</div>` : ''}</section>`;
}
const render = () => `<h1 class="title">Dungeons</h1><p class="sub">Habits run as dungeons of any length. Tap a day to log or un-log it. Each day gives +${XP.habit} XP; clearing every day gives +${XP.clear}.</p>
  <div class="row" style="margin-bottom:1rem"><button class="btn pri" data-act="newD">+ Open a dungeon</button></div>
  <div class="auto">${S.dungeons.map(card).join('') || empty('No dungeons yet. Open one to start building a habit.')}</div>`;

export default {
  id: 'dungeons', label: 'Dungeons', render,
  actions: {
    newD: () => dungeonModal(), editD: el => dungeonModal(el.dataset.id), dPreset: el => { $('#dm-d').value = el.dataset.v; },
    saveD: el => {
      const n = $('#dm-n').value.trim(), days = Math.max(1, Math.min(1000, parseInt($('#dm-d').value) || 0));
      if (!n || !days) { $('#dm-n').classList.add('shake'); return; }
      const v = { name: n, days, start: $('#dm-s').value || today(), project: $('#dm-p').value, attrs: pickChips('dm-a') }, id = el.dataset.id;
      if (id) touch(Object.assign(S.dungeons.find(x => x.id === id), v)); else addItem('dungeons', { ...v, history: [] });
      closeModal(); app.render();
    },
    delD: el => { if (!confirm('Delete this dungeon?')) return; removeItem('dungeons', el.dataset.id); closeModal(); app.render(); },
    dDay: el => toggleDay(el.dataset.id, el.dataset.k),
    restartD: el => { const d = S.dungeons.find(x => x.id === el.dataset.id); (d.history = d.history || []).push({ start: d.start, days: d.days, logged: loggedIn(d) }); d.start = today(); touch(d); app.render(); }
  }
};
