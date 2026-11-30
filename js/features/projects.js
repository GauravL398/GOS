// PROJECTS — group quests, notes, focus time and dungeons.
import { S, V, touch, removeItem, addItem } from '../store.js';
import { CATS, PCOLORS } from '../config.js';
import { $, esc, fmtD, fmtM, today } from '../util.js';
import { isDone, loggedIn } from '../domain.js';
import { modal, closeModal, proj, empty } from '../ui.js';
import { questRow, newQuest } from './quests.js';
import { snip } from './notes.js';
import { app } from '../app.js';

function stats(p) {
  const qs = S.quests.filter(q => q.project === p.id), done = qs.filter(isDone).length;
  return { qs, done, open: qs.length - done, mins: S.sessions.filter(s => s.project === p.id).reduce((a, s) => a + s.mins, 0), notes: S.notes.filter(n => n.tags.includes(p.id)), dgs: S.dungeons.filter(d => d.project === p.id) };
}
function projModal(id) {
  const p = id ? proj(id) : { name: '', color: PCOLORS[S.projects.length % PCOLORS.length], desc: '' };
  modal(`<div class="sys">${id ? 'EDIT PROJECT' : 'NEW PROJECT'}</div><label class="f">Name<input id="pm-n" value="${esc(p.name)}" placeholder="e.g. Website relaunch"></label>
  <label class="f">Description<textarea id="pm-d" rows="2">${esc(p.desc)}</textarea></label>
  <div class="row"><label class="f">Colour<input type="color" id="pm-c" value="${p.color}"></label>${PCOLORS.map(c => `<button type="button" class="dot" style="--c:${c};width:1.6rem;height:1.6rem;border:0;cursor:pointer" data-act="pcol" data-v="${c}" aria-label="${c}"></button>`).join('')}</div>
  <div class="ft">${id ? `<button class="btn danger sm" data-act="delP" data-id="${id}">Delete</button><button class="btn sm" data-act="archP" data-id="${id}">${p.archived ? 'Unarchive' : 'Archive'}</button><span style="flex:1"></span>` : ''}<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="saveP" data-id="${id || ''}">Save</button></div>`);
}
function render() {
  const ps = S.projects.filter(p => !p.archived), arch = S.projects.filter(p => p.archived);
  if (V.proj && !proj(V.proj)) V.proj = null; if (!V.proj && ps[0]) V.proj = ps[0].id;
  const card = p => { const s = stats(p), pct = s.qs.length ? Math.round(s.done / s.qs.length * 100) : 0; return `<section class="panel pcard ${V.proj === p.id ? 'sel' : ''}" style="--c:${p.color}" data-act="selP" data-id="${p.id}"><div class="row"><span class="dot" style="--c:${p.color}"></span><b style="flex:1;overflow-wrap:anywhere">${esc(p.name)}</b><button class="btn sm ghost" data-act="editP" data-id="${p.id}">Edit</button></div>${p.desc ? `<div class="hint">${esc(p.desc)}</div>` : ''}<div class="pbar"><i style="width:${pct}%"></i></div><div class="meta"><span>${s.done}/${s.qs.length} tasks</span><span>· ${fmtM(s.mins)} focus</span><span>· ${s.notes.length} notes</span></div></section>`; };
  const p = proj(V.proj); let det = '';
  if (p) {
    const s = stats(p), ss = S.sessions.filter(x => x.project === p.id).slice(-6).reverse();
    det = `<section class="panel" style="border-top:3px solid ${p.color}"><div class="ph" style="color:${p.color}">${esc(p.name)}<span class="sp"></span><button class="btn sm" data-act="focusP" data-id="${p.id}">Start focus</button><button class="btn sm" data-act="noteP" data-id="${p.id}">New note</button></div>
    <div class="stats" style="margin-bottom:1rem"><div class="stat"><b>${s.open}</b><small>open tasks</small></div><div class="stat"><b>${s.done}</b><small>done</small></div><div class="stat"><b>${fmtM(s.mins)}</b><small>focus time</small></div><div class="stat"><b>${s.notes.length}</b><small>notes</small></div></div>
    <form class="row" data-form="ptask" style="margin-bottom:.7rem"><input id="ptT" placeholder="Add a task to ${esc(p.name)}" style="flex:2 1 12rem"><select id="ptC" class="mv" style="min-height:2.6rem;font-size:.85rem">${CATS.map(c => `<option value="${c[0]}" ${c[0] === 'weekly' ? 'selected' : ''}>${c[1]}</option>`).join('')}</select><button class="btn pri">Add</button></form>
    <div class="list">${s.qs.filter(q => !isDone(q)).map(q => questRow(q, 1)).join('') || empty('No open tasks.')}</div>
    ${s.done ? `<details style="margin-top:.7rem"><summary class="hint" style="cursor:pointer">Completed (${s.done})</summary><div class="list" style="margin-top:.5rem">${s.qs.filter(isDone).map(q => questRow(q, 1)).join('')}</div></details>` : ''}
    <div class="ph" style="margin-top:1.3rem">Tagged notes</div><div class="list">${s.notes.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8).map(n => `<div class="nitem" data-act="openNote" data-id="${n.id}"><b>${esc(n.title || 'Untitled')}</b><p>${fmtD(n.date, { weekday: 'short', month: 'short', day: 'numeric' })} · ${esc(snip(n))}</p></div>`).join('') || empty('Tag a note with this project to see it here.')}</div>
    ${ss.length ? `<div class="ph" style="margin-top:1.3rem">Recent focus</div><div class="list">${ss.map(x => `<div class="meta" style="font-size:.85rem"><span class="num">${fmtD(x.date)}</span><span>· ${fmtM(x.mins)}</span><span>· ${esc(x.label || 'Focus')}</span></div>`).join('')}</div>` : ''}
    ${s.dgs.length ? `<div class="ph" style="margin-top:1.3rem">Linked dungeons</div><div class="meta">${s.dgs.map(d => `<span class="tag" style="--c:var(--ok)">${esc(d.name)} · ${loggedIn(d)}/${d.days}</span>`).join('')}</div>` : ''}</section>`;
  }
  return `<h1 class="title">Projects</h1><p class="sub">Group quests, notes, focus time and dungeons by the work they belong to.</p>
  <div class="cols"><div class="col">${ps.map(card).join('')}<button class="btn" data-act="newP">+ New project</button>${arch.length ? `<details><summary class="hint" style="cursor:pointer">Archived (${arch.length})</summary><div class="col" style="margin-top:.6rem">${arch.map(card).join('')}</div></details>` : ''}</div>
  <div class="col">${det || empty('Create a project to get started.')}</div></div>`;
}

export default {
  id: 'projects', label: 'Projects', render,
  actions: {
    newP: () => projModal(), editP: (el, e) => { e.stopPropagation(); projModal(el.dataset.id); },
    selP: el => { V.proj = el.dataset.id; app.render(); },
    pcol: el => { $('#pm-c').value = el.dataset.v; },
    saveP: el => {
      const n = $('#pm-n').value.trim(); if (!n) { $('#pm-n').classList.add('shake'); return; }
      const v = { name: n, desc: $('#pm-d').value.trim(), color: $('#pm-c').value }, id = el.dataset.id;
      if (id) touch(Object.assign(proj(id), v)); else V.proj = addItem('projects', { ...v, archived: false, created: today() }).id;
      closeModal(); app.checkAch(); app.render();
    },
    archP: el => { const p = proj(el.dataset.id); p.archived = !p.archived; touch(p); if (p.archived && V.proj === p.id) V.proj = null; closeModal(); app.render(); },
    delP: el => {
      const id = el.dataset.id; if (!confirm('Delete this project? Its quests and notes are kept but unlinked.')) return;
      removeItem('projects', id);
      S.quests.forEach(q => { if (q.project === id) { q.project = ''; touch(q); } });
      S.notes.forEach(n => { if (n.tags.includes(id)) { n.tags = n.tags.filter(t => t !== id); touch(n); } });
      S.dungeons.forEach(d => { if (d.project === id) { d.project = ''; touch(d); } });
      V.proj = null; closeModal(); app.render();
    },
    focusP: el => app.focusOn('p:' + el.dataset.id),
    noteP: el => app.newNote(today(), el.dataset.id)
  },
  forms: {
    ptask: () => { const t = $('#ptT').value.trim(); if (!t) return; newQuest(t, $('#ptC').value, V.proj); app.checkAch(); app.render(); $('#ptT').focus(); }
  }
};
