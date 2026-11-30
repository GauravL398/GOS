// STATUS — the character sheet and today's overview.
import { S, L } from '../store.js';
import { ATTRS, need, rank } from '../config.js';
import { esc, pad, today, addDays, fmtD, fmtM, dayDiff, nowHM } from '../util.js';
import { P, allocate, todayXP } from '../progress.js';
import { isDone, isActive, dayEntry, streak, todayItems } from '../domain.js';
import { pTag, empty } from '../ui.js';
import { questRow } from './quests.js';
import { snip } from './notes.js';
import { tLeft, blocksFor } from './time.js';
import { app } from '../app.js';

function radar(p) {
  const vals = ATTRS.map(a => p.attrs[a[0]]), mx = Math.max(20, ...vals) * 1.1, cx = 160, cy = 150, R = 105;
  const pt = (i, r) => { const a = -Math.PI / 2 + i * Math.PI / 3; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
  const ring = f => ATTRS.map((_, i) => pt(i, R * f).join(',')).join(' ');
  return `<svg viewBox="0 0 320 300" role="img" aria-label="Attribute radar">${[.25, .5, .75, 1].map(f => `<polygon points="${ring(f)}" fill="none" stroke="var(--line)"/>`).join('')}
  ${ATTRS.map((_, i) => { const [x, y] = pt(i, R); return `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="var(--line)"/>`; }).join('')}
  <polygon points="${vals.map((v, i) => pt(i, R * v / mx).join(',')).join(' ')}" fill="color-mix(in srgb,var(--accent) 30%,transparent)" stroke="var(--accent)" stroke-width="2" style="filter:drop-shadow(0 0 6px var(--accent))"/>
  ${ATTRS.map((a, i) => { const [x, y] = pt(i, R + 24); return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" fill="${a[2]}" font-family="JetBrains Mono,monospace" font-size="12" font-weight="700">${a[0]} ${p.attrs[a[0]]}</text>`; }).join('')}</svg>`;
}
function attrRows(p) {
  const mx = Math.max(20, ...Object.values(p.attrs));
  return ATTRS.map(a => `<div class="attr" style="--c:${a[2]}" title="${a[1]}"><span class="k">${a[0]}</span><div class="tr"><i style="width:${p.attrs[a[0]] / mx * 100}%"></i></div><span class="v">${p.attrs[a[0]]}</span>${p.points ? `<button class="plus" data-act="pt" data-v="${a[0]}" aria-label="Add point to ${a[1]}">+</button>` : '<span></span>'}</div>`).join('');
}
function card(p) {
  return `<section class="panel hero"><div class="hc"><div class="bigav">${esc(S.profile.avatar)}</div><div><div class="hname">${esc(S.profile.name)}</div><div class="htitle">${esc(S.profile.title)}</div></div><div class="seal" title="Rank">${rank(p.level)}</div></div>
  <div class="lvl"><span class="hint" style="margin:0">LEVEL</span><b>${p.level}</b></div><div class="xpb"><i style="width:${p.xp / need(p.level) * 100}%"></i></div>
  <div class="meta" style="margin-top:.4rem;position:relative"><span class="num">${p.xp} / ${need(p.level)} XP</span><span style="flex:1"></span><span class="num">${p.tot.toLocaleString()} total</span></div>
  ${p.points ? `<div class="hint" style="position:relative;color:var(--gold)">${p.points} stat points to spend: tap + next to an attribute.</div>` : ''}</section>`;
}
function render() {
  const p = P(), t = today(), fm = S.sessions.filter(s => s.date === t).reduce((a, s) => a + s.mins, 0);
  const qs = S.quests.filter(q => q.cat === 'daily' || (q.due && q.due <= addDays(t, 1))).sort((a, b) => isDone(a) - isDone(b));
  const bl = blocksFor(t), nm = nowHM(), ds = S.dungeons.filter(isActive), x = todayItems();
  const best = Math.max(0, ...S.dungeons.map(d => streak(d)));
  const notes = S.notes.slice().sort((a, b) => b.date.localeCompare(a.date) || b.u - a.u).slice(0, 3);
  const hr = new Date().getHours(), greet = hr < 5 ? 'Still awake' : hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  return `<div class="cols"><div class="col">${card(p)}<section class="panel"><h2>Attributes</h2>${attrRows(p)}</section><section class="panel radar"><h2>Stat shape</h2>${radar(p)}</section></div>
  <div class="col"><section class="panel"><div class="ph">${greet}, ${esc(S.profile.name)}<span class="sp"></span><span class="hint" style="margin:0;letter-spacing:0;text-transform:none;font-family:var(--b)">${fmtD(t, { weekday: 'long', month: 'long', day: 'numeric' })}</span></div>
  <div class="stats"><div class="stat"><b class="xp" style="font-size:1.45rem">+${todayXP()}</b><small>XP today</small></div><div class="stat"><b>${fmtM(fm)}</b><small>focused today</small></div><div class="stat"><b>${x.done}/${x.total}</b><small>challenges</small></div><div class="stat"><b>${best}</b><small>best live streak</small></div></div></section>
  <div class="auto">
  <section class="panel"><div class="ph">Today's quests<span class="sp"></span><button class="btn sm" data-act="newQ">+ Add</button></div><div class="list">${qs.map(q => questRow(q, 1)).join('') || empty('No daily or due quests.')}</div></section>
  <section class="panel"><div class="ph">Schedule<span class="sp"></span><button class="btn sm" data-act="go" data-tab="time">Plan</button></div>${bl.map(b => { const now = b.s <= nm && nm < b.e; return `<div class="blk ${now ? 'now' : ''} ${b.done ? 'done' : ''}"><div class="tm">${b.s}<small>${b.e}</small></div><div class="bl" style="overflow-wrap:anywhere">${esc(b.l)} ${pTag(b.p)}</div><button class="chk ${b.done ? 'on' : ''}" data-act="blkDone" data-id="${b.id}" aria-label="Done">${b.done ? '✓' : ''}</button></div>`; }).join('') || empty('No time blocks today.')}
   <div class="row" style="margin-top:.8rem"><button class="btn sm pri" data-act="go" data-tab="time">${L.timer.endAt ? 'Focus running · ' + pad(Math.floor(tLeft() / 60)) + 'm left' : 'Start a focus session'}</button></div></section>
  <section class="panel"><div class="ph">Dungeons today<span class="sp"></span><button class="btn sm" data-act="go" data-tab="dungeons">All</button></div><div class="list">${ds.map(d => { const on = !!dayEntry(d, t); return `<div class="item ${on ? 'done' : ''}"><button class="chk ${on ? 'on' : ''}" data-act="dDay" data-id="${d.id}" data-k="${t}">${on ? '✓' : ''}</button><div class="body"><div class="it">${esc(d.name)}</div><div class="meta"><span>day ${dayDiff(d.start, t) + 1}/${d.days}</span><span>· streak ${streak(d)}</span></div></div></div>`; }).join('') || empty('No active dungeons.')}</div></section>
  <section class="panel"><div class="ph">Journal<span class="sp"></span><button class="btn sm pri" data-act="newNote">Write</button></div><div class="list">${notes.map(n => `<div class="nitem" data-act="openNote" data-id="${n.id}"><b>${esc(n.title || 'Untitled')}</b><p>${fmtD(n.date)} · ${esc(snip(n))}</p></div>`).join('') || empty('No notes yet.')}</div></section>
  </div></div></div>`;
}

export default {
  id: 'status', label: 'Status', render,
  actions: {
    pt: el => { allocate(el.dataset.v); app.render(); },
    spendPts: () => { app.closeModal(); app.go('status'); }
  }
};
