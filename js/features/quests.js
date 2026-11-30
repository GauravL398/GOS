// QUESTS — tasks and goals in four tiers.
import { S, V, save, touch, removeItem, addItem } from '../store.js';
import { CATS, CAT } from '../config.js';
import { $, esc, today, fmtD } from '../util.js';
import { gain, undo, entries } from '../progress.js';
import { questEntry, isDone, questCount } from '../domain.js';
import { modal, closeModal, attrChips, pickChips, pTag, aTags, projOpts, empty } from '../ui.js';
import { app } from '../app.js';

export function toggleQuest(id) {
  const q = S.quests.find(x => x.id === id); if (!q) return;
  const e = questEntry(q);
  if (e) undo(e); else gain(CAT[q.cat][3], q.title, { attrs: q.attrs, t: 'quest', r: q.id });
  app.checkAch(); app.render();
}

export function questRow(q, showCat) {
  const d = isDone(q), c = CAT[q.cat], over = q.due && !d && q.due < today(), n = questCount(q);
  return `<div class="item ${d ? 'done' : ''}"><button class="chk ${d ? 'on' : ''}" data-act="tq" data-id="${q.id}" aria-label="Complete">${d ? '✓' : ''}</button>
  <div class="body"><div class="it" data-act="editQ" data-id="${q.id}">${esc(q.title)}</div>
  <div class="meta">${showCat ? `<span class="tag">${c[1]}</span>` : ''}<span class="xp">+${c[3]} XP</span>${q.repeat && q.cat !== 'goal' ? `<span>repeats each ${c[4]}</span>` : ''}${q.due ? `<span class="${over ? 'over' : ''}">due ${fmtD(q.due)}</span>` : ''}${pTag(q.project)}${aTags(q.attrs)}${n > 1 ? `<span>×${n}</span>` : ''}</div></div>
  <select class="mv" data-ch="moveQ" data-id="${q.id}" aria-label="Move to">${CATS.map(x => `<option value="${x[0]}" ${x[0] === q.cat ? 'selected' : ''}>${x[1]}</option>`).join('')}</select>
  <button class="x" data-act="delQ" data-id="${q.id}" aria-label="Delete">✕</button></div>`;
}

export function questModal(id, preset = {}) {
  const q = id ? S.quests.find(x => x.id === id) : { title: '', cat: V.qcat, project: V.qproj, attrs: [], due: '', repeat: V.qcat === 'daily', notes: '', ...preset };
  modal(`<div class="sys">${id ? 'EDIT QUEST' : 'NEW QUEST'}</div>
  <label class="f">Quest<input id="qm-t" value="${esc(q.title)}" placeholder="e.g. Ship the landing page"></label>
  <div class="fgrid"><label class="f">Tier<select id="qm-c">${CATS.map(c => `<option value="${c[0]}" ${c[0] === q.cat ? 'selected' : ''}>${c[1]} · ${c[2]} · +${c[3]}</option>`).join('')}</select></label>
  <label class="f">Project<select id="qm-p">${projOpts(q.project)}</select></label>
  <label class="f">Due date<input type="date" id="qm-d" value="${q.due || ''}"></label></div>
  <label class="row" style="font-size:.85rem;color:var(--dim)"><input type="checkbox" id="qm-r" ${q.repeat ? 'checked' : ''}> Repeats every period (daily / weekly / monthly tiers)</label>
  <div><div class="hint">Linked attributes (+30% bonus XP; every 50 bonus XP raises a linked stat by 1)</div>${attrChips(q.attrs, 'qm-a')}</div>
  <label class="f">Notes<textarea id="qm-n" rows="3">${esc(q.notes || '')}</textarea></label>
  <div class="ft">${id ? `<button class="btn sm ghost" data-act="focusQ" data-id="${id}">Focus on this</button>` : ''}<span style="flex:1"></span><button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="saveQ" data-id="${id || ''}">${id ? 'Save' : 'Add quest'}</button></div>`);
}
export function newQuest(title, cat, project) {
  return addItem('quests', { title, cat, project: project || '', attrs: [], due: '', repeat: cat === 'daily', notes: '', created: today() });
}

function render() {
  const list = S.quests.filter(q => q.cat === V.qcat && (!V.qproj || q.project === V.qproj));
  const open = list.filter(q => !isDone(q)).sort((a, b) => (a.due || '9') < (b.due || '9') ? -1 : 1), done = list.filter(isDone);
  return `<h1 class="title">Quests</h1><p class="sub">Tasks and goals, ranked by difficulty. Repeating quests reset at the start of each day, week or month.</p>
  <div class="tabs">${CATS.map(c => { const n = S.quests.filter(q => q.cat === c[0] && !isDone(q)).length; return `<button class="${V.qcat === c[0] ? 'on' : ''}" data-act="qcat" data-v="${c[0]}"><b>${c[1]}</b><small>${c[2]} · +${c[3]} XP · ${n} open</small></button>`; }).join('')}</div>
  <section class="panel"><div class="ph">${CAT[V.qcat][1]} quests<span class="sp"></span><select class="mv" style="min-height:2.4rem;font-size:.85rem" data-ch="qproj">${projOpts(V.qproj, 'All projects')}</select><button class="btn pri sm" data-act="newQ">+ New quest</button></div>
  <form class="row" data-form="quick" style="margin-bottom:.8rem"><input id="quickQ" placeholder="Quick add a ${CAT[V.qcat][1].toLowerCase()} quest and press Enter" style="flex:1"><button class="btn">Add</button></form>
  <div class="list">${open.map(q => questRow(q)).join('') || empty('No open quests here. Add one above.')}</div>
  ${done.length ? `<div class="ph" style="margin-top:1.2rem;color:var(--dim)">Completed (${done.length})</div><div class="list">${done.map(q => questRow(q)).join('')}</div>` : ''}</section>`;
}

export default {
  id: 'quests', label: 'Quests', render,
  actions: {
    tq: el => toggleQuest(el.dataset.id),
    newQ: () => questModal(), editQ: el => questModal(el.dataset.id),
    qcat: el => { V.qcat = el.dataset.v; app.render(); },
    delQ: el => { if (confirm('Delete this quest?')) { removeItem('quests', el.dataset.id); app.render(); } },
    saveQ: el => {
      const t = $('#qm-t').value.trim(); if (!t) { $('#qm-t').classList.add('shake'); return; }
      const v = { title: t, cat: $('#qm-c').value, project: $('#qm-p').value, due: $('#qm-d').value, repeat: $('#qm-r').checked, attrs: pickChips('qm-a'), notes: $('#qm-n').value };
      const id = el.dataset.id;
      if (id) touch(Object.assign(S.quests.find(x => x.id === id), v)); else addItem('quests', { ...v, created: today() });
      closeModal(); app.checkAch(); app.render();
    },
    focusQ: el => { closeModal(); app.focusOn('q:' + el.dataset.id); }
  },
  changes: {
    moveQ: el => { const q = S.quests.find(x => x.id === el.dataset.id); q.cat = el.value; if (el.value === 'daily') q.repeat = true; touch(q); app.checkAch(); app.render(); },
    qproj: el => { V.qproj = el.value; app.render(); }
  },
  forms: {
    quick: () => { const i = $('#quickQ'), t = i.value.trim(); if (!t) return; newQuest(t, V.qcat, V.qproj); app.checkAch(); app.render(); $('#quickQ').focus(); }
  }
};
