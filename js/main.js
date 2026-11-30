// Entry point: loads data, shows setup / lock screens, renders screens, wires events and sync.
import { $, $$, esc, uid, today, hashPin, ago } from './util.js';
import { AVATARS, rank } from './config.js';
import { DB } from './db.js';
import { S, L, V, setS, load, save, flush, fresh, normalize, onUserSave, addItem } from './store.js';
import { P, dirty } from './progress.js';
import { checkAch } from './achievements.js';
import { toast, closeModal } from './ui.js';
import * as sync from './sync.js';
import { app } from './app.js';
import FEATURES from './features/index.js';
import notesF, { newNote } from './features/notes.js';
import { tick, focusOn } from './features/time.js';
import { applyUI, importFile, syncForm, doConnect } from './features/settings.js';

// ── collect every feature's handlers ──
const VIEWS = Object.fromEntries(FEATURES.map(f => [f.id, f]));
const A = {}, I = {}, C = {}, F = {};
for (const f of FEATURES) { Object.assign(A, f.actions); Object.assign(I, f.inputs); Object.assign(C, f.changes); Object.assign(F, f.forms); }
Object.assign(A, {
  close: closeModal, go: el => go(el.dataset.tab), chip: el => el.classList.toggle('on'),
  syncPill: () => sync.ready() ? syncNow().then(() => toast(sync.status.state === 'err' ? 'Sync failed: ' + sync.status.msg : 'Synced', sync.status.state === 'err' ? 'bad' : 'ok')) : go('settings')
});

// ── rendering ──
let booted = false;
function renderHeader() {
  const top = $('#app .top'); if (!top) return;
  const p = P();
  top.innerHTML = `<div class="wrap bar"><div class="brand">G<span style="margin-left:0">OS</span></div>${pill()}<div class="mini" data-act="go" data-tab="status"><span class="av">${esc(S.profile.avatar)}</span><div><b>${esc(S.profile.name)}</b><small>Lv ${p.level} · ${rank(p.level)}-Rank${L.timer.endAt ? ' · focusing' : ''}</small></div></div></div>
  <div class="topxp"><i style="width:${p.xp / (p.level * 100) * 100}%"></i></div><nav class="wrap nav">${FEATURES.map(f => `<button class="${app.tab === f.id ? 'on' : ''}" data-act="go" data-tab="${f.id}">${f.label.toUpperCase()}</button>`).join('')}</nav>`;
}
function pill() {
  if (!L.sync) return '<button class="syncpill" data-act="syncPill" title="Set up sync">Not synced</button>';
  const s = sync.status.state;
  if (!sync.ready()) return '<button class="syncpill err" data-act="syncPill">Sync needs setup</button>';
  if (s === 'busy') return '<button class="syncpill busy" data-act="syncPill">Syncing…</button>';
  if (s === 'err') return `<button class="syncpill err" data-act="syncPill" title="${esc(sync.status.msg)}">${navigator.onLine === false ? 'Offline' : 'Sync error'}</button>`;
  return `<button class="syncpill ok" data-act="syncPill" title="Tap to sync now">Synced ${ago(L.meta.lastSync)}</button>`;
}
function render() {
  if (!booted) return;
  const y = scrollY, f = VIEWS[app.tab] || VIEWS.status, ae = document.activeElement, aid = ae && ae.dataset && ae.dataset.in;
  renderHeader(); $('#view').innerHTML = f.render(); scrollTo(0, y);
  if (f.after) f.after();
  if (aid === 'nq') { const s = $('[data-in=nq]'); if (s) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); } }
}
function go(t) { if (!VIEWS[t]) t = 'status'; app.tab = t; try { history.replaceState(null, '', '#' + t); } catch (e) { } render(); scrollTo(0, 0); }
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (VIEWS[h] && h !== app.tab) { app.tab = h; render(); } });

// ── sync wiring ──
const syncNow = () => sync.syncNow();
let soon; const syncSoon = () => { clearTimeout(soon); soon = setTimeout(syncNow, 8000); };
onUserSave.push(() => { if (sync.ready()) syncSoon(); });
sync.listeners.change.push(() => { if (booted) { const t = $('#app .top .syncpill'); if (t) t.outerHTML = pill(); if (app.tab === 'settings' && !$('#syO:focus,#syT:focus,#syP:focus,#syP2:focus,#syR:focus')) render(); } });
sync.listeners.remote.push(() => { if (!booted) return; if (app.tab === 'notes' && notesF.isEditing()) { renderHeader(); notesF.refreshList(); } else render(); checkAch(); });
addEventListener('online', () => syncNow());
document.addEventListener('visibilitychange', async () => { if (document.hidden) { await flush(); if (sync.ready()) syncNow(); } else if (sync.ready() && Date.now() - L.meta.lastSync > 60000) syncNow(); });
setInterval(() => { if (!document.hidden && sync.ready()) syncNow(); }, 3 * 60000);
setInterval(() => { if (booted) { const t = $('#app .top .syncpill.ok'); if (t) t.textContent = 'Synced ' + ago(L.meta.lastSync); } }, 30000);

Object.assign(app, { render, renderHeader, go, checkAch, syncSoon, syncNow, focusOn, newNote, closeModal, lock: showLock });

// ── events ──
document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (!el || el.disabled) return; const f = A[el.dataset.act]; if (f) { if (el.tagName === 'BUTTON') e.preventDefault(); f(el, e); } });
document.addEventListener('input', e => { const el = e.target; if (el.dataset && I[el.dataset.in]) I[el.dataset.in](el); });
document.addEventListener('change', e => { const el = e.target; if (!el.dataset) return; const k = el.dataset.ch || el.dataset.in; if (C[k]) C[k](el); });
document.addEventListener('submit', e => { const f = e.target; if (f.dataset && F[f.dataset.form]) { e.preventDefault(); F[f.dataset.form](f); } });
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
addEventListener('gos-error', e => toast(e.detail, 'bad'));
$('#importFile').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const ok = await importFile(f); if (ok && !booted) { $('#ov').classList.remove('on'); S.profile.name ? boot() : showWizard('new'); } });
setInterval(() => { if (booted) tick(); }, 500);
let lastDay = today(); setInterval(() => { if (booted && today() !== lastDay) { lastDay = today(); render(); } }, 60000);

// ── first-run setup ──
function showWizard(step = 'start') {
  const ov = $('#ov'); ov.classList.add('on');
  if (step === 'start') {
    ov.innerHTML = `<div class="mbox"><div class="sys">SYSTEM · PLAYER REGISTRATION</div><h3>Welcome to GOS</h3><p class="hint" style="text-align:center;margin:0">Quests, projects, time, habits and notes become one character sheet. Works offline; your data stays private.</p>
    <button class="btn pri" data-act="wizNew">I'm new here</button><button class="btn" data-act="wizSync">I use GOS on another device: connect sync</button><button class="btn ghost" data-act="wizFile">Restore from a backup file</button></div>`;
    return;
  }
  if (step === 'sync') { ov.innerHTML = `<div class="mbox"><div class="sys">CONNECT THIS DEVICE</div><p class="hint" style="margin:0">Enter the same details you used on your other device.</p>${syncForm(true)}</div>`; return; }
  let av = AVATARS[0];
  ov.innerHTML = `<div class="mbox"><div class="sys">SYSTEM · PLAYER REGISTRATION</div><h3>You have been chosen</h3>
  <label class="f">Your name<input id="wN" maxlength="30" placeholder="Your name"></label>
  <div class="f" style="font-size:.8rem;color:var(--dim)">Emblem<div class="avs" id="wA">${AVATARS.map((a, i) => `<button type="button" class="${i === 0 ? 'on' : ''}" data-v="${a}">${a}</button>`).join('')}</div></div>
  <div class="fgrid"><label class="f">PIN for this device (optional)<input id="wP" type="password" inputmode="numeric" maxlength="4" pattern="[0-9]*" autocomplete="new-password"></label><label class="f">Confirm PIN<input id="wP2" type="password" inputmode="numeric" maxlength="4" pattern="[0-9]*" autocomplete="new-password"></label></div>
  <div class="ft"><button class="btn ghost" data-act="wizBack">Back</button><button class="btn pri" id="wGo">Arise</button></div></div>`;
  $('#wA').onclick = e => { const b = e.target.closest('button'); if (!b) return; $$('#wA button').forEach(x => x.classList.remove('on')); b.classList.add('on'); av = b.dataset.v; };
  $('#wGo').onclick = async () => {
    const n = $('#wN').value.trim(), p = $('#wP').value, p2 = $('#wP2').value;
    if (!n) { $('#wN').classList.add('shake'); setTimeout(() => $('#wN').classList.remove('shake'), 400); return; }
    if (p && (!/^\d{4}$/.test(p) || p !== p2)) { toast('PIN must be 4 digits and match', 'bad'); return; }
    Object.assign(S.profile, { name: n.toUpperCase(), avatar: av, u: Date.now() });
    if (!S.projects.length) addItem('projects', { name: 'Personal', color: '#3aa0ff', desc: 'Everyday life admin', archived: false, created: today() });
    if (p) L.pinHash = await hashPin(p);
    save(); await flush(); ov.classList.remove('on'); boot(); toast('Registration complete. Welcome, ' + S.profile.name, 'gold');
  };
  setTimeout(() => $('#wN').focus(), 50);
}
Object.assign(A, {
  wizNew: () => showWizard('new'), wizSync: () => showWizard('sync'), wizBack: () => showWizard('start'),
  wizFile: () => $('#importFile').click()
});
F.syncConnect = (orig => async f => {
  if (booted) return orig(f);
  const r = await doConnect(); if (!r) return;
  try {
    const remote = r.created ? null : await sync.remoteState();
    if (remote && remote.profile.name) { setS(normalize(remote)); dirty(); save(true); await flush(); $('#ov').classList.remove('on'); boot(); toast('Welcome back, ' + S.profile.name, 'gold'); syncNow(); }
    else { toast('Sync is ready. Now create your profile.', 'ok'); showWizard('new'); }
  } catch (e) { toast('Could not read synced data: ' + e.message, 'bad'); }
})(F.syncConnect);

function showLock() {
  const ov = $('#ov'); ov.classList.add('on'); let tries = 0;
  ov.innerHTML = `<div class="mbox" style="width:min(100%,22rem)"><div class="sys">SYSTEM LOCKED</div><div class="bigav" style="margin:auto">${esc(S.profile.avatar)}</div><h3>${esc(S.profile.name)}</h3><input id="lk" class="pin" type="password" inputmode="numeric" maxlength="4" pattern="[0-9]*" autocomplete="off" aria-label="PIN"><p class="hint" id="lkM" style="text-align:center;margin:0">Enter your 4-digit PIN</p></div>`;
  const i = $('#lk'); i.focus();
  i.oninput = async () => {
    if (i.value.length < 4) return;
    if (await hashPin(i.value) === L.pinHash) { ov.classList.remove('on'); ov.innerHTML = ''; if (!booted) boot(); }
    else { tries++; i.value = ''; i.classList.add('shake'); setTimeout(() => i.classList.remove('shake'), 400); $('#lkM').textContent = `Wrong PIN (${tries} attempt${tries > 1 ? 's' : ''})`; }
  };
}

function boot() {
  booted = true;
  $('#app').innerHTML = '<header class="top"></header><main class="wrap" id="view"></main>';
  const h = location.hash.slice(1); app.tab = VIEWS[h] ? h : 'status';
  render(); checkAch(); if (sync.ready()) syncNow();
}

// ── offline app (service worker) + update prompt ──
function registerSW() {
  if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return;
  navigator.serviceWorker.register('./sw.js').then(reg => {
    const prompt = w => {
      if (!navigator.serviceWorker.controller || $('#upd')) return;
      const b = document.createElement('div'); b.className = 'banner'; b.id = 'upd';
      b.innerHTML = '<span>A new version of GOS is ready.</span><button class="btn sm gold">Update</button>';
      b.querySelector('button').onclick = async () => { await flush(); w.postMessage('skipWaiting'); };
      document.body.appendChild(b);
    };
    if (reg.waiting) prompt(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w.addEventListener('statechange', () => { if (w.state === 'installed') prompt(w); }); });
    setInterval(() => reg.update().catch(() => { }), 60 * 60000);
  }).catch(() => { });
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded) { reloaded = true; location.reload(); } });
}

// ── start ──
(async () => {
  await DB.open();
  const had = await load();
  applyUI();
  await sync.loadKey();
  try { if (had && navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { }
  registerSW();
  if (!S.profile.name) showWizard(); else if (L.pinHash) showLock(); else boot();
  window.__gos = { get S() { return S; }, get L() { return L; }, flush, sync, go };
})();
