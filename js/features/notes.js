// NOTES — a daily journal made of sections. Each section can hold text, photos, videos and links.
import { S, V, save, touch, removeItem, addItem } from '../store.js';
import { MOODS, XP } from '../config.js';
import { $, $$, esc, pad, uid, today, fmtD, fmtM } from '../util.js';
import { gain, entries } from '../progress.js';
import { toast, modal, proj, projOpts, empty } from '../ui.js';
import { storeFile, getMedia, dropMedia } from '../media.js';
import { app } from '../app.js';

export const snip = n => { const t = n.sections.map(s => s.t).join(' ').trim(); return t.slice(0, 140) || (n.sections.some(s => s.media.length) ? 'Media attached' : 'Empty note'); };
const blankSection = () => ({ id: uid('s_'), h: '', t: '', media: [], links: [] });
export function newNote(date, tag) {
  const n = addItem('notes', { date: date || today(), title: '', mood: null, tags: tag ? [tag] : [], ftags: '', sections: [blankSection()], created: Date.now() });
  V.note = n.id; app.go('notes');
}
const cur = () => S.notes.find(n => n.id === V.note);
function touched(n) {
  touch(n);
  if (!entries('note', n.id).length && (n.title.trim() || n.sections.some(s => s.t.trim() || s.media.length))) {
    gain(XP.note, 'Note: ' + (n.title || fmtD(n.date)), { t: 'note', r: n.id }); app.checkAch(); app.renderHeader();
  }
}
function dayActivity(k) {
  const l = S.log.filter(x => x.d === k);
  return { quests: l.filter(x => x.t === 'quest'), habits: l.filter(x => x.t === 'habit'), ch: l.filter(x => x.t === 'challenge'), focus: S.sessions.filter(s => s.date === k).reduce((a, s) => a + s.mins, 0), xp: l.reduce((a, x) => a + (x.x || 0), 0) };
}
function cal() {
  const [y, m] = V.calM.split('-').map(Number), first = new Date(y, m - 1, 1), off = (first.getDay() + 6) % 7, dim = new Date(y, m, 0).getDate(), t = today();
  const nd = new Set(S.notes.map(n => n.date)), ad = new Set(S.log.filter(l => ['quest', 'habit', 'challenge', 'focus'].includes(l.t)).map(l => l.d));
  let cells = ''; for (let i = 0; i < off; i++) cells += '<button class="out" tabindex="-1" aria-hidden="true"></button>';
  for (let d = 1; d <= dim; d++) { const k = `${y}-${pad(m)}-${pad(d)}`, n = nd.has(k), a = ad.has(k); cells += `<button class="${n && a ? 'na' : n ? 'n' : a ? 'a' : ''} ${k === t ? 'td' : ''} ${V.nday === k ? 'sel' : ''}" data-act="nDay" data-k="${k}">${d}</button>`; }
  return `<div class="ph" style="margin-bottom:.5rem"><button class="btn sm" data-act="calM" data-v="-1" aria-label="Previous month">‹</button><span style="flex:1;text-align:center;color:var(--ink)">${first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</span><button class="btn sm" data-act="calM" data-v="1" aria-label="Next month">›</button></div>
  <div class="ncal">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(x => `<div class="wd">${x}</div>`).join('')}${cells}</div>
  <div class="legend"><span><i class="dot" style="--c:color-mix(in srgb,var(--accent) 60%,transparent)"></i> notes</span><span><i class="dot" style="--c:color-mix(in srgb,var(--ok) 60%,transparent)"></i> activity</span><span><i class="dot" style="--c:var(--gold)"></i> both</span></div>`;
}
function list() {
  const q = V.nq.toLowerCase();
  const ns = S.notes.filter(n => (!V.nproj || n.tags.includes(V.nproj)) && (!V.nday || n.date === V.nday) && (!q || (n.title + ' ' + n.ftags + ' ' + n.sections.map(s => s.h + ' ' + s.t + ' ' + s.links.map(l => l.label + ' ' + l.url).join(' ')).join(' ')).toLowerCase().includes(q)))
    .sort((a, b) => b.date.localeCompare(a.date) || b.u - a.u);
  return ns.map(n => { const mc = n.sections.reduce((a, s) => a + s.media.length, 0), lc = n.sections.reduce((a, s) => a + s.links.length, 0); return `<div class="nitem ${n.id === V.note ? 'on' : ''}" data-act="openNote" data-id="${n.id}"><div class="row" style="gap:.4rem"><span class="num hint" style="margin:0;font-size:.72rem">${fmtD(n.date, { weekday: 'short', month: 'short', day: 'numeric' })}</span>${n.mood != null ? `<span class="hint" style="margin:0;font-size:.72rem">· ${MOODS[n.mood]}</span>` : ''}<span class="sp"></span>${n.tags.map(id => { const p = proj(id); return p ? `<i class="dot" style="--c:${p.color}" title="${esc(p.name)}"></i>` : ''; }).join('')}</div><b>${esc(n.title || 'Untitled')}</b><p>${esc(snip(n))}</p>${mc || lc ? `<div class="meta">${mc ? `<span>${mc} media</span>` : ''}${lc ? `<span>${lc} link${lc > 1 ? 's' : ''}</span>` : ''}</div>` : ''}</div>`; }).join('') || empty('No notes match.');
}
const secHTML = (n, s, i) => `<div class="sec"><div class="row" style="flex-wrap:nowrap"><input class="sh" data-in="sH" data-sec="${s.id}" value="${esc(s.h)}" placeholder="Section heading (e.g. Morning, Project log, Ideas)" style="flex:1"><button class="x" data-act="secMove" data-v="-1" data-sec="${s.id}" ${i === 0 ? 'disabled' : ''} aria-label="Move up">↑</button><button class="x" data-act="secMove" data-v="1" data-sec="${s.id}" ${i === n.sections.length - 1 ? 'disabled' : ''} aria-label="Move down">↓</button><button class="x" data-act="secDel" data-sec="${s.id}" aria-label="Delete section">✕</button></div>
  <textarea data-in="sT" data-sec="${s.id}" placeholder="Write freely…">${esc(s.t)}</textarea>
  ${s.media.length ? `<div class="media">${s.media.map(m => `<div class="mt" data-mid="${m}"><div class="ld">Loading…</div><button class="x" data-act="mDel" data-sec="${s.id}" data-mid="${m}" aria-label="Remove">✕</button></div>`).join('')}</div>` : ''}
  ${s.links.length ? `<div class="links">${s.links.map((l, j) => `<div class="lk"><span class="tag">link</span><a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.label || l.url)}</a><button class="x" data-act="lDel" data-sec="${s.id}" data-v="${j}" aria-label="Remove link">✕</button></div>`).join('')}</div>` : ''}
  <div class="row"><label class="btn sm" style="cursor:pointer">+ Photo / video<input type="file" accept="image/*,video/*" multiple hidden data-ch="attach" data-sec="${s.id}"></label><button class="btn sm" data-act="lForm" data-sec="${s.id}">+ Link</button></div>
  <form class="row" data-form="link" data-sec="${s.id}" hidden><input id="lu-${s.id}" placeholder="https://…" style="flex:2 1 12rem" inputmode="url"><input id="ll-${s.id}" placeholder="Label (optional)" style="flex:1 1 8rem"><button class="btn sm pri">Add link</button></form></div>`;
function editor() {
  const n = cur();
  if (!n) return `<section class="panel"><div class="empty" style="padding:2.5rem 1rem">Pick a note on the left or start today's entry.<br><br><button class="btn pri" data-act="newNote">Write today's note</button></div></section>`;
  return `<section class="panel col" id="editor" style="gap:.9rem"><div class="row"><input type="date" value="${n.date}" data-in="nDate" style="width:auto"><span class="hint" style="flex:1;margin:0">Saved automatically</span><button class="btn sm danger" data-act="delNote">Delete note</button></div>
  <input class="ntitle" data-in="nTitle" value="${esc(n.title)}" placeholder="Title for the day">
  <div class="row"><span class="hint" style="margin:0;width:4rem">Mood</span><div class="mood">${MOODS.map((m, i) => `<button class="chip ${n.mood === i ? 'on' : ''}" data-act="nMood" data-v="${i}">${m}</button>`).join('')}</div></div>
  <div class="row" style="align-items:flex-start"><span class="hint" style="margin:.3rem 0 0;width:4rem">Projects</span><div class="chips" style="flex:1">${S.projects.filter(p => !p.archived || n.tags.includes(p.id)).map(p => `<button class="chip ${n.tags.includes(p.id) ? 'on' : ''}" style="--c:${p.color}" data-act="nTag" data-id="${p.id}">${esc(p.name)}</button>`).join('') || '<span class="hint" style="margin:0">Create a project to tag notes.</span>'}</div></div>
  <label class="row" style="flex-wrap:nowrap"><span class="hint" style="margin:0;width:4rem;flex:none">Tags</span><input data-in="nF" value="${esc(n.ftags)}" placeholder="gratitude, idea, meeting"></label>
  ${n.sections.map((s, i) => secHTML(n, s, i)).join('')}
  <button class="btn" data-act="secAdd">+ Add section</button></section>`;
}
function render() {
  let sum = '';
  if (V.nday) { const a = dayActivity(V.nday); sum = `<div class="daysum"><b>${fmtD(V.nday, { weekday: 'long', month: 'long', day: 'numeric' }).toUpperCase()}</b><span>${a.quests.length} quests · ${a.habits.length} habits · ${a.ch.length} challenges · ${fmtM(a.focus)} focus · <span class="xp">+${a.xp} XP</span></span>${a.quests.length ? `<span class="hint" style="margin:0">${a.quests.map(x => esc(x.l)).join(', ')}</span>` : ''}<div class="row"><button class="btn sm" data-act="newNoteDay">New note this day</button><button class="btn sm ghost" data-act="nDayClear">Show all</button></div></div>`; }
  return `<h1 class="title">Notes</h1><p class="sub">A daily journal with sections. Tag a note with projects and attach photos, videos and links to any section.</p>
  <div class="cols"><div class="col"><button class="btn pri" data-act="newNote">+ New note</button>
  <section class="panel">${cal()}</section>
  <section class="panel col" style="gap:.6rem"><input type="search" data-in="nq" value="${esc(V.nq)}" placeholder="Search notes"><select data-ch="nproj">${projOpts(V.nproj, 'All projects')}</select>${sum}<div class="list" id="nlist" style="max-height:32rem;overflow:auto">${list()}</div></section></div>
  <div class="col" id="edCol">${editor()}</div></div>`;
}
const grow = t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; };
async function hydrate() {
  for (const el of $$('.mt[data-mid]:not([data-h])')) {
    el.dataset.h = 1; const ld = el.querySelector('.ld');
    let u; try { u = await getMedia(el.dataset.mid); } catch (e) { ld.textContent = 'Could not load'; continue; }
    if (!u) { ld.textContent = 'Not on this device yet'; continue; }
    const node = u.type.startsWith('video') ? Object.assign(document.createElement('video'), { src: u.url, controls: true, playsInline: true, preload: 'metadata' }) : Object.assign(document.createElement('img'), { src: u.url, alt: u.name || 'Attachment', loading: 'lazy' });
    if (node.tagName === 'IMG') node.dataset.act = 'zoom';
    ld.replaceWith(node);
  }
}
function after() { $$('.sec textarea').forEach(grow); hydrate(); }
function refreshEditor() { const c = $('#edCol'); if (c) { c.innerHTML = editor(); after(); } refreshList(); }
function refreshList() { const l = $('#nlist'); if (l) l.innerHTML = list(); }
const sec = id => cur().sections.find(s => s.id === id);

export default {
  id: 'notes', label: 'Notes', render, after,
  isEditing: () => !!document.activeElement?.closest?.('#editor'),
  refreshList,
  actions: {
    newNote: () => newNote(), newNoteDay: () => newNote(V.nday),
    openNote: el => { V.note = el.dataset.id; if (app.tab !== 'notes') app.go('notes'); else { refreshEditor(); if (innerWidth < 960) $('#edCol').scrollIntoView({ behavior: 'smooth' }); } },
    nDay: el => { V.nday = V.nday === el.dataset.k ? '' : el.dataset.k; app.render(); }, nDayClear: () => { V.nday = ''; app.render(); },
    calM: el => { const [y, m] = V.calM.split('-').map(Number), d = new Date(y, m - 1 + (+el.dataset.v), 1); V.calM = d.getFullYear() + '-' + pad(d.getMonth() + 1); app.render(); },
    nMood: el => { const n = cur(), v = +el.dataset.v; n.mood = n.mood === v ? null : v; touched(n); refreshEditor(); },
    nTag: el => { const n = cur(), id = el.dataset.id; n.tags = n.tags.includes(id) ? n.tags.filter(t => t !== id) : [...n.tags, id]; touched(n); refreshEditor(); },
    secAdd: () => { const n = cur(); n.sections.push(blankSection()); touched(n); refreshEditor(); const l = $$('.sec .sh'); l[l.length - 1]?.focus(); },
    secMove: el => { const n = cur(), i = n.sections.findIndex(s => s.id === el.dataset.sec), j = i + (+el.dataset.v); if (j < 0 || j >= n.sections.length) return; [n.sections[i], n.sections[j]] = [n.sections[j], n.sections[i]]; touched(n); refreshEditor(); },
    secDel: async el => { const n = cur(), s = sec(el.dataset.sec); if ((s.t || s.media.length || s.links.length) && !confirm('Delete this section and its attachments?')) return; for (const m of s.media) await dropMedia(m); n.sections = n.sections.filter(x => x !== s); if (!n.sections.length) n.sections.push(blankSection()); touched(n); refreshEditor(); },
    mDel: async (el, e) => { e.stopPropagation(); if (!confirm('Remove this attachment?')) return; const n = cur(), s = sec(el.dataset.sec); s.media = s.media.filter(m => m !== el.dataset.mid); await dropMedia(el.dataset.mid); touched(n); refreshEditor(); },
    lForm: el => { const f = $(`form[data-form=link][data-sec="${el.dataset.sec}"]`); f.hidden = !f.hidden; if (!f.hidden) f.querySelector('input').focus(); },
    lDel: el => { const n = cur(); sec(el.dataset.sec).links.splice(+el.dataset.v, 1); touched(n); refreshEditor(); },
    delNote: async () => { const n = cur(); if (!confirm('Delete this note and all its attachments?')) return; for (const s of n.sections) for (const m of s.media) await dropMedia(m); removeItem('notes', n.id); V.note = null; app.render(); },
    zoom: el => modal(`<img src="${el.src}" alt="">`, 'big')
  },
  inputs: {
    nq: el => { V.nq = el.value; refreshList(); },
    nTitle: el => { const n = cur(); n.title = el.value; touched(n); },
    nF: el => { const n = cur(); n.ftags = el.value; touched(n); },
    nDate: el => { const n = cur(); if (el.value) { n.date = el.value; touched(n); refreshList(); } },
    sH: el => { const n = cur(); sec(el.dataset.sec).h = el.value; touched(n); },
    sT: el => { const n = cur(); sec(el.dataset.sec).t = el.value; grow(el); touched(n); }
  },
  changes: {
    nproj: el => { V.nproj = el.value; refreshList(); },
    nTitle: refreshList, sT: refreshList, sH: refreshList,
    attach: async el => {
      const n = cur(), s = n && sec(el.dataset.sec); if (!s) return; const files = [...el.files]; let ok = 0;
      for (const f of files) {
        if (f.size > 500 * 1024 * 1024) { toast(f.name + ' is over 500 MB, skipped', 'bad'); continue; }
        try { s.media.push(await storeFile(f)); ok++; } catch (e) { toast('Could not store ' + f.name + ': ' + e.message, 'bad'); }
      }
      touched(n); app.checkAch(); refreshEditor(); if (ok) toast(ok + ' file' + (ok > 1 ? 's' : '') + ' attached', 'ok');
    }
  },
  forms: {
    link: f => {
      const id = f.dataset.sec; let u = $('#lu-' + id).value.trim(); if (!u) return;
      if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = 'https://' + u;
      if (!/^(https?|mailto|tel):/i.test(u)) { toast('Only web, mail or phone links are allowed', 'bad'); return; }
      const n = cur(); sec(id).links.push({ url: u, label: $('#ll-' + id).value.trim() }); touched(n); refreshEditor();
    }
  }
};
