// TIME — focus timer, day planner and time stats.
// The running timer is per device (stored in L), focus sessions sync (stored in S).
import { S, L, V, save, touch, removeItem, addItem } from '../store.js';
import { XP } from '../config.js';
import { $, $$, esc, pad, today, addDays, wk, parseD, fmtD, fmtM, nowHM, hmMins, addMin, nextHalf } from '../util.js';
import { gain, undo, entries } from '../progress.js';
import { isDone } from '../domain.js';
import { toast, proj, pTag, projOpts, empty } from '../ui.js';
import { app } from '../app.js';

const T = () => L.timer;
export const tLeft = () => { const t = T(); return t.endAt ? Math.max(0, Math.round((t.endAt - Date.now()) / 1000)) : t.left; };
const tTotal = () => T().mins[T().mode] * 60 + (T().extra || 0);
function tStart() { const t = T(); if (t.endAt) return; if (t.left <= 0) t.left = tTotal(); t.endAt = Date.now() + t.left * 1000; save(true); app.render(); }
function tPause() { const t = T(); if (!t.endAt) return; t.left = tLeft(); t.endAt = null; save(true); app.render(); }
function tReset() { const t = T(); t.endAt = null; t.extra = 0; t.left = tTotal(); save(true); app.render(); }
function tMode(m) { const t = T(); t.mode = m; t.endAt = null; t.extra = 0; t.left = tTotal(); save(true); app.render(); }
function tFinish() {
  const t = T(), doneS = tTotal() - tLeft(), wasFocus = t.mode === 'focus';
  if (wasFocus && doneS >= 60) logSession(Math.round(doneS / 60), t.link, t.label);
  beep();
  if (wasFocus) { t.count = (t.count || 0) + 1; t.mode = t.count % (t.every || 4) === 0 ? 'long' : 'short'; toast(doneS >= 60 ? 'Focus complete. Take a break.' : 'Session too short to log.', 'ok'); }
  else { t.mode = 'focus'; toast('Break over. Back to the gate.'); }
  t.endAt = null; t.extra = 0; t.left = tTotal();
  if (t.autoBreak) t.endAt = Date.now() + t.left * 1000;
  save(true); app.render();
}
function addFive() { const t = T(); t.extra = (t.extra || 0) + 300; if (t.endAt) t.endAt += 300000; else t.left += 300; save(true); app.render(); }
function setMins(m, v) { const t = T(); v = Math.max(1, Math.min(240, Math.round(v) || 1)); t.mins[m] = v; if (!t.endAt && t.mode === m) { t.extra = 0; t.left = tTotal(); } save(true); }
const PRESETS = [[25, 5, 15], [50, 10, 20], [90, 20, 30]];
export function logSession(mins, link, label, date) {
  let project = '', quest = '';
  if (link && link.startsWith('q:')) { quest = link.slice(2); const q = S.quests.find(x => x.id === quest); if (q) { project = q.project; label = label || q.title; } }
  else if (link && link.startsWith('p:')) project = link.slice(2);
  const q = S.quests.find(x => x.id === quest);
  const s = addItem('sessions', { date: date || today(), mins, project, quest, label: label || '' });
  gain(Math.min(mins, XP.focusCap), 'Focus · ' + (label || 'session') + ' · ' + fmtM(mins), { attrs: q ? q.attrs : ['INT'], t: 'focus', r: s.id });
  app.checkAch();
}
function beep() {
  try {
    const c = new (window.AudioContext || window.webkitAudioContext)();
    [0, .25, .5].forEach((d, i) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = i === 2 ? 988 : 784; o.connect(g); g.connect(c.destination); g.gain.setValueAtTime(.0001, c.currentTime + d); g.gain.exponentialRampToValueAtTime(.25, c.currentTime + d + .02); g.gain.exponentialRampToValueAtTime(.0001, c.currentTime + d + .22); o.start(c.currentTime + d); o.stop(c.currentTime + d + .25); });
  } catch (e) { }
}
// Called twice a second by main.js.
export function tick() {
  const t = T(); if (t.endAt && tLeft() <= 0) { tFinish(); return; }
  const l = tLeft(), txt = pad(Math.floor(l / 60)) + ':' + pad(l % 60);
  if (t.endAt) document.title = txt + ' · ' + (t.mode === 'focus' ? 'Focus' : 'Break'); else if (document.title !== 'GOS') document.title = 'GOS';
  const c = $('#tClock'); if (!c) return; c.textContent = txt;
  const r = $('#tArc'); if (r) r.style.strokeDashoffset = (565.5 * (l / tTotal())).toFixed(1);
}
export function focusOn(link, label = '') { const t = T(); t.link = link; if (label) t.label = label; if (t.mode !== 'focus') { t.mode = 'focus'; t.endAt = null; t.left = tTotal(); } save(true); app.go('time'); }

export const linkOpts = sel => `<option value="">Nothing linked</option><optgroup label="Projects">${S.projects.filter(p => !p.archived).map(p => `<option value="p:${p.id}" ${sel === 'p:' + p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</optgroup><optgroup label="Open quests">${S.quests.filter(q => !isDone(q)).map(q => `<option value="q:${q.id}" ${sel === 'q:' + q.id ? 'selected' : ''}>${esc(q.title)}</option>`).join('')}</optgroup>`;
export const blocksFor = d => S.blocks.filter(b => b.date === d).sort((a, b) => a.s.localeCompare(b.s));

function render() {
  const t = T(), l = tLeft(), tot = tTotal(), run = !!t.endAt, td = today(), nm = nowHM();
  const blocks = blocksFor(V.plan);
  const days = [...Array(7)].map((_, i) => addDays(td, i - 6)), dm = days.map(d => S.sessions.filter(s => s.date === d).reduce((a, s) => a + s.mins, 0)), mx = Math.max(60, ...dm);
  const byP = {}; S.sessions.filter(s => wk(s.date) === wk(td)).forEach(s => { byP[s.project || ''] = (byP[s.project || ''] || 0) + s.mins; }); const pm = Math.max(1, ...Object.values(byP));
  const todayS = S.sessions.filter(s => s.date === td), col = t.mode === 'focus' ? 'var(--accent)' : 'var(--ok)';
  return `<h1 class="title">Time</h1><p class="sub">Focus timer, day planner and where your hours went. Every focused minute earns 1 XP.</p>
  <div class="cols wide"><div class="col">
  <section class="panel"><h2>Focus gate</h2><div class="timer">
   <div class="ring"><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="90" fill="none" stroke="var(--line)" stroke-width="8"/><circle id="tArc" cx="100" cy="100" r="90" fill="none" stroke="${col}" stroke-width="8" stroke-linecap="round" stroke-dasharray="565.5" style="stroke-dashoffset:${(565.5 * (l / tot)).toFixed(1)};filter:drop-shadow(0 0 6px ${col});transition:stroke-dashoffset .5s linear"/></svg>
   <div class="clk"><b id="tClock">${pad(Math.floor(l / 60))}:${pad(l % 60)}</b><small>${t.mode === 'focus' ? 'FOCUS' : t.mode === 'short' ? 'SHORT BREAK' : 'LONG BREAK'} · #${(t.count || 0) + 1}</small></div></div>
   <div class="col" style="gap:.7rem">
    <div class="chips">${[['focus', 'Focus'], ['short', 'Short break'], ['long', 'Long break']].map(m => `<button class="chip ${t.mode === m[0] ? 'on' : ''}" data-act="tMode" data-v="${m[0]}">${m[1]} · ${t.mins[m[0]]}m</button>`).join('')}</div>
    <label class="f">Working on<select data-ch="tLink">${linkOpts(t.link)}</select></label>
    <label class="f">Label<input data-in="tLabel" value="${esc(t.label)}" placeholder="What are you focusing on?"></label>
    <div class="row">${run ? `<button class="btn pri" data-act="tPause">Pause</button>` : `<button class="btn pri" data-act="tStart">${l < tot ? 'Resume' : 'Start'}</button>`}<button class="btn" data-act="tReset">Reset</button>${l < tot ? `<button class="btn" data-act="tFinish">Finish now</button>` : ''}<button class="btn" data-act="tPlus5" title="Add 5 minutes to this timer">+5 min</button></div>

   </div></div></section>
  <section class="panel"><h2>Focus &amp; break lengths</h2>
   <div class="lens">${[['focus', 'Focus', 5], ['short', 'Short break', 1], ['long', 'Long break', 5]].map(([m, lab, st]) => `<div class="len"><span class="hint" style="margin:0">${lab}</span><div class="stepper"><button class="btn sm" data-act="tStep" data-v="${m}" data-d="-${st}" aria-label="Shorter ${lab}">−</button><input type="number" min="1" max="240" value="${t.mins[m]}" data-ch="tMins" data-v="${m}" aria-label="${lab} minutes"><button class="btn sm" data-act="tStep" data-v="${m}" data-d="${st}" aria-label="Longer ${lab}">+</button></div><span class="hint" style="margin:0">min</span></div>`).join('')}</div>
   <div class="row" style="margin-top:.8rem"><span class="hint" style="margin:0">Presets</span>${PRESETS.map(p => { const on = p[0] === t.mins.focus && p[1] === t.mins.short && p[2] === t.mins.long; return `<button class="chip ${on ? 'on' : ''}" data-act="tPreset" data-v="${p.join(',')}">${p[0]} / ${p[1]}</button>`; }).join('')}</div>
   <div class="fgrid" style="margin-top:.8rem;align-items:center"><label class="f">Long break after every<span class="row" style="flex-wrap:nowrap"><input type="number" min="2" max="10" value="${t.every || 4}" data-ch="tEvery" style="width:5rem"><span>focus sessions</span></span></label>
   <label class="row" style="font-size:.9rem;color:var(--dim)"><input type="checkbox" data-ch="tAuto" ${t.autoBreak ? 'checked' : ''}> Start the next timer automatically</label></div>
   <p class="hint" style="margin:.6rem 0 0">Changes apply to the next timer. Use +5 min to stretch the one that's running.</p></section>
  <section class="panel"><div class="ph">Day planner<span class="sp"></span><button class="btn sm" data-act="planD" data-v="-1" aria-label="Previous day">‹</button><input type="date" value="${V.plan}" data-ch="planDate" style="width:auto;min-height:2rem;padding:.2rem .4rem;font-size:.85rem"><button class="btn sm" data-act="planD" data-v="1" aria-label="Next day">›</button>${V.plan !== td ? `<button class="btn sm" data-act="planToday">Today</button>` : ''}</div>
   <div>${blocks.map(b => { const now = V.plan === td && b.s <= nm && nm < b.e; return `<div class="blk ${now ? 'now' : ''} ${b.done ? 'done' : ''}"><div class="tm">${b.s}<small>${b.e} · ${fmtM(hmMins(b.s, b.e))}</small></div><div><div class="bl" style="font-weight:600;overflow-wrap:anywhere">${esc(b.l)}</div><div class="meta">${pTag(b.p)}${now ? '<span class="tag" style="--c:var(--gold)">now</span>' : ''}</div></div><div class="row" style="gap:.2rem;flex-wrap:nowrap"><button class="chk ${b.done ? 'on' : ''}" data-act="blkDone" data-id="${b.id}" aria-label="Done">${b.done ? '✓' : ''}</button><button class="x" data-act="blkFocus" data-id="${b.id}" title="Focus on this block" aria-label="Focus">▶</button><button class="x" data-act="blkDel" data-id="${b.id}" aria-label="Delete">✕</button></div></div>`; }).join('') || empty('Nothing planned. Block out your day below.')}</div>
   <form class="fgrid" data-form="blk" style="margin-top:.9rem;align-items:end"><label class="f">Start<input type="time" id="bS" value="${nextHalf()}" required></label><label class="f">End<input type="time" id="bE" value="${addMin(nextHalf(), 60)}" required></label><label class="f" style="grid-column:span 2">What<input id="bL" placeholder="Deep work: proposal draft" required></label><label class="f">Project<select id="bP">${projOpts('')}</select></label><button class="btn pri">Add block</button></form></section>
  </div><div class="col">
  <section class="panel"><h2>Today</h2><div class="stats" style="grid-template-columns:repeat(2,minmax(0,1fr))"><div class="stat"><b>${fmtM(todayS.reduce((a, s) => a + s.mins, 0))}</b><small>focused today</small></div><div class="stat"><b>${todayS.length}</b><small>sessions</small></div></div>
   <div class="list" style="margin-top:.8rem">${todayS.slice().reverse().map(s => `<div class="item"><div class="body"><div style="font-weight:600">${esc(s.label || 'Focus session')}</div><div class="meta"><span class="num">${fmtM(s.mins)}</span>${pTag(s.project)}</div></div><button class="x" data-act="delS" data-id="${s.id}" aria-label="Delete">✕</button></div>`).join('')}</div>
   <details style="margin-top:.8rem"><summary class="hint" style="cursor:pointer">Log time manually</summary><form class="fgrid" data-form="manual" style="margin-top:.5rem;align-items:end"><label class="f">Date<input type="date" id="mD" value="${td}"></label><label class="f">Minutes<input type="number" id="mM" min="1" max="720" value="30"></label><label class="f" style="grid-column:1/-1">Linked to<select id="mL">${linkOpts('')}</select></label><label class="f" style="grid-column:1/-1">Label<input id="mT" placeholder="Meeting, reading…"></label><button class="btn">Log time</button></form></details></section>
  <section class="panel"><h2>Last 7 days</h2><div class="bars">${days.map((d, i) => `<div class="br"><span>${fmtD(d, { weekday: 'short' })} ${parseD(d).getDate()}</span><div class="tr"><i style="width:${dm[i] / mx * 100}%"></i></div><span class="n">${fmtM(dm[i])}</span></div>`).join('')}</div></section>
  <section class="panel"><h2>This week by project</h2><div class="bars">${Object.entries(byP).sort((a, b) => b[1] - a[1]).map(([k, m]) => { const p = proj(k); return `<div class="br" style="--c:${p ? p.color : 'var(--dim)'}"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p ? p.name : 'Unlinked')}</span><div class="tr"><i style="width:${m / pm * 100}%"></i></div><span class="n">${fmtM(m)}</span></div>`; }).join('') || empty('No focus logged this week yet.')}</div></section>
  </div></div>`;
}

const blk = id => S.blocks.find(x => x.id === id);
export default {
  id: 'time', label: 'Time', render,
  actions: {
    tStart, tPause, tReset, tMode: el => tMode(el.dataset.v), tPlus5: addFive,
    tStep: el => { const m = el.dataset.v; setMins(m, T().mins[m] + (+el.dataset.d)); app.render(); },
    tPreset: el => { const [f, sh, lo] = el.dataset.v.split(',').map(Number); setMins('focus', f); setMins('short', sh); setMins('long', lo); toast(`Timer set to ${f} min focus, ${sh} min break`, 'ok'); app.render(); },
    tFinish: () => { if (confirm('Finish this session now and log the time so far?')) tFinish(); },
    planD: el => { V.plan = addDays(V.plan, +el.dataset.v); app.render(); }, planToday: () => { V.plan = today(); app.render(); },
    blkDone: el => { const b = blk(el.dataset.id); if (b) { b.done = !b.done; touch(b); app.render(); } },
    blkDel: el => { removeItem('blocks', el.dataset.id); app.render(); },
    blkFocus: el => { const b = blk(el.dataset.id); if (!b) return; const t = T(); t.label = b.l; t.link = b.p ? 'p:' + b.p : ''; t.mode = 'focus'; t.mins.focus = Math.max(5, Math.min(240, hmMins(b.s, b.e) || 25)); t.extra = 0; t.left = tTotal(); t.endAt = null; tStart(); toast('Focus started for ' + b.l, 'ok'); },
    delS: el => { const s = S.sessions.find(x => x.id === el.dataset.id); if (!s || !confirm('Delete this session?')) return; undo(entries('focus', s.id)[0]); removeItem('sessions', s.id); app.render(); }
  },
  inputs: { tLabel: el => { T().label = el.value; save(true); } },
  changes: {
    tLink: el => { T().link = el.value; save(true); },
    tMins: el => { setMins(el.dataset.v, parseInt(el.value)); app.render(); },
    tEvery: el => { T().every = Math.max(2, Math.min(10, parseInt(el.value) || 4)); save(true); app.render(); },
    tAuto: el => { T().autoBreak = el.checked; save(true); },
    planDate: el => { if (el.value) { V.plan = el.value; app.render(); } }
  },
  forms: {
    blk: () => { const s = $('#bS').value, e = $('#bE').value, l = $('#bL').value.trim(); if (!s || !e || !l) return; if (e <= s) { toast('End must be after start', 'bad'); return; } addItem('blocks', { date: V.plan, s, e, l, p: $('#bP').value, done: false }); app.render(); },
    manual: () => { const m = parseInt($('#mM').value); if (!m || m < 1) return; logSession(m, $('#mL').value, $('#mT').value.trim(), $('#mD').value || today()); app.render(); toast('Logged ' + fmtM(m), 'ok'); }
  }
};
