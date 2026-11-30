// SETTINGS — profile, security, look, sync across devices, backup and reset.
import { S, L, setS, save, flush, touch, normalize, migrate, fresh } from '../store.js';
import { THEMES, AVATARS } from '../config.js';
import { $, esc, today, fmtD, hashPin, ago, blobToDataURL, dataURLToBlob } from '../util.js';
import { DB } from '../db.js';
import { dirty } from '../progress.js';
import { mediaIds } from '../domain.js';
import { toast } from '../ui.js';
import { getRecord, clearMediaCache } from '../media.js';
import * as sync from '../sync.js';
import { unlock } from '../achievements.js';
import { app } from '../app.js';

export function applyUI() {
  const u = L.ui, t = THEMES[u.theme] || THEMES.abyss, r = document.documentElement.style;
  [['--bg', t[1]], ['--panel', t[2]], ['--panel2', t[3]], ['--line', t[4]], ['--accent', u.accent || t[5]], ['--gold', t[6]], ['--fs', u.fs], ['--w', u.w + 'px']].forEach(([k, v]) => r.setProperty(k, v));
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t[1];
}

export function syncForm(inWizard) {
  return `<form class="col" data-form="syncConnect" style="gap:.6rem">
   <div class="fgrid"><label class="f">GitHub username<input id="syO" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="your-username"></label><label class="f">Private data repository<input id="syR" value="gos-data" autocapitalize="off" spellcheck="false"></label></div>
   <label class="f">Access token (fine-grained, this repo only)<input id="syT" type="password" autocomplete="off" spellcheck="false" placeholder="github_pat_…"></label>
   <div class="fgrid"><label class="f">Sync passphrase<input id="syP" type="password" autocomplete="new-password"></label><label class="f">Confirm passphrase (first device only)<input id="syP2" type="password" autocomplete="new-password"></label></div>
   <p class="hint" style="margin:0">Use the same passphrase on every device. It encrypts your data before upload and can't be recovered if forgotten.</p>
   <div class="row"><button class="btn pri" id="syGo">Connect</button>${inWizard ? '<button type="button" class="btn ghost" data-act="wizBack">Back</button>' : ''}<span id="syMsg" class="hint" style="margin:0"></span></div></form>`;
}
export async function doConnect() {
  const btn = $('#syGo'), msg = $('#syMsg'); btn.disabled = true; msg.className = 'hint'; msg.textContent = 'Connecting… (deriving key)';
  try {
    const r = await sync.connect({ owner: $('#syO').value, repo: $('#syR').value, token: $('#syT').value }, $('#syP').value, $('#syP2').value);
    msg.className = 'okline'; msg.textContent = r.created ? 'Sync set up. This is your first device.' : 'Connected. Pulling your data…';
    unlock('sync'); return r;
  } catch (e) { msg.className = 'badline'; msg.textContent = e.message; btn.disabled = false; return null; }
}

function syncPanel() {
  const st = sync.status, m = L.meta;
  if (L.sync && sync.ready()) return `<section class="panel col" style="gap:.8rem"><h2>Sync across devices</h2>
   <p style="margin:0">Connected to <b class="num">${esc(L.sync.owner)}/${esc(L.sync.repo)}</b> (private, encrypted).</p>
   <p class="hint" style="margin:0">Last synced ${ago(m.lastSync)}. ${st.state === 'busy' ? 'Syncing now…' : ''}${Object.keys(m.tooBig).length ? ` ${Object.keys(m.tooBig).length} video(s) over 50 MB stay on this device only.` : ''}</p>
   ${m.lastErr ? `<p class="badline" style="margin:0">${esc(m.lastErr)}</p>` : ''}
   <div class="row"><button class="btn pri" data-act="syncNow">Sync now</button><button class="btn danger" data-act="syncOff">Disconnect this device</button></div>
   <p class="hint" style="margin:0">Changes sync automatically when you open the app, every few minutes while it's open, and when you switch away from it.</p></section>`;
  return `<section class="panel col" style="gap:.8rem"><h2>Sync across devices</h2>
   <p class="hint" style="margin:0">Keep phone, laptop and office laptop in step through a <b>private</b> GitHub repository. Data is encrypted on this device first, so GitHub only stores scrambled files. See the setup guide (SETUP.md) for the one-time steps.</p>
   ${L.sync && !sync.ready() ? '<p class="badline" style="margin:0">This device lost its sync key. Enter your details again.</p>' : ''}
   ${syncForm(false)}</section>`;
}

function render() {
  const u = L.ui, p = S.profile;
  return `<h1 class="title">Settings</h1><p class="sub">Data is stored in this browser and, if you turn on sync, encrypted in your private GitHub repository.</p>
  <div class="auto">
  ${syncPanel()}
  <section class="panel col" style="gap:.8rem"><h2>Profile</h2><label class="f">Name<input data-ch="pName" value="${esc(p.name)}" maxlength="30"></label><label class="f">Title<input data-ch="pTitle" value="${esc(p.title)}" maxlength="40"></label><div class="f" style="font-size:.8rem;color:var(--dim)">Emblem<div class="avs">${AVATARS.map(a => `<button class="${p.avatar === a ? 'on' : ''}" data-act="pAv" data-v="${a}">${a}</button>`).join('')}</div></div></section>
  <section class="panel col" style="gap:.8rem"><h2>Lock (this device)</h2><p class="hint" style="margin:0">${L.pinHash ? 'A 4-digit PIN locks GOS on this device each time it opens.' : 'No PIN on this device.'} Each device has its own PIN.</p>
   <div class="fgrid"><label class="f">New PIN<input id="pin1" type="password" inputmode="numeric" maxlength="4" pattern="[0-9]*" autocomplete="new-password"></label><label class="f">Confirm PIN<input id="pin2" type="password" inputmode="numeric" maxlength="4" pattern="[0-9]*" autocomplete="new-password"></label></div>
   <div class="row"><button class="btn pri" data-act="setPin">${L.pinHash ? 'Change PIN' : 'Set PIN'}</button>${L.pinHash ? '<button class="btn" data-act="lockNow">Lock now</button><button class="btn danger" data-act="rmPin">Remove PIN</button>' : ''}</div></section>
  <section class="panel col" style="gap:.8rem"><h2>Theme (this device)</h2><div class="sw">${Object.entries(THEMES).map(([k, t]) => `<button class="${u.theme === k ? 'on' : ''}" style="--b0:${t[2]};--a0:${t[5]};--g0:${t[6]}" data-act="theme" data-v="${k}">${t[0]}<i></i></button>`).join('')}</div>
   <div class="row"><label class="f">Accent override<input type="color" data-ch="accent" value="${u.accent || THEMES[u.theme][5]}"></label>${u.accent ? '<button class="btn sm" data-act="accentReset" style="align-self:end">Reset accent</button>' : ''}</div></section>
  <section class="panel col" style="gap:.8rem"><h2>Display (this device)</h2><label class="f">Text size (12–28, scales the whole app)<input type="number" min="12" max="28" value="${u.fs}" data-ch="fs"></label><label class="f">Max page width: <span class="num" id="wv">${u.w}px</span><input type="range" min="900" max="2000" step="20" value="${u.w}" data-ch="width" style="padding:0"></label></section>
  <section class="panel col" style="gap:.8rem"><h2>Backup file</h2><p class="hint" id="stInfo" style="margin:0">Checking storage…</p>
   <div class="row"><button class="btn pri" data-act="export">Export backup</button><button class="btn" data-act="import">Import backup</button><button class="btn" data-act="persist">Protect storage</button></div>
   <p class="hint" style="margin:0">Backups include photos and videos stored on this device. Import also accepts backups from the old Hunter OS file. Last backup: ${L.lastBackup ? fmtD(L.lastBackup, { month: 'short', day: 'numeric', year: 'numeric' }) : 'never'}.</p></section>
  <section class="panel col" style="gap:.8rem;border-color:color-mix(in srgb,var(--bad) 40%,var(--line))"><h2 style="color:var(--bad)">Danger zone</h2><p class="hint" style="margin:0">Export first. These cannot be undone.</p><div class="row"><button class="btn danger" data-act="resetProg">Reset level &amp; stats</button><button class="btn danger" data-act="wipe">Erase this device</button></div></section>
  </div>`;
}
async function after() {
  const el = $('#stInfo'); if (!el) return;
  try { const e = await navigator.storage.estimate(), p = navigator.storage.persisted ? await navigator.storage.persisted() : false; el.innerHTML = `Using <b class="num">${(e.usage / 1048576).toFixed(1)} MB</b> on this device. ${p ? '<span style="color:var(--ok)">Protected from automatic clean-up.</span>' : 'Not yet protected from automatic browser clean-up.'}${DB.db ? '' : '<br><span class="over">IndexedDB is unavailable, so photos and videos cannot be stored.</span>'}`; }
  catch (e) { el.textContent = 'Storage details unavailable in this browser.'; }
}
async function exportData() {
  toast('Preparing backup…'); await flush();
  const media = {};
  for (const id of new Set(mediaIds())) { try { const r = await getRecord(id); if (r) media[id] = { type: r.type, name: r.name, data: await blobToDataURL(r.blob) }; } catch (e) { } }
  L.lastBackup = today(); save(true);
  const out = JSON.stringify({ app: 'gos', v: 3, exported: new Date().toISOString(), state: S, media });
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([out], { type: 'application/json' })); a.download = `gos-backup-${today()}.json`;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  toast('Backup downloaded', 'ok'); if (app.tab === 'settings') app.render();
}
export async function importFile(f) {
  try {
    const o = JSON.parse(await f.text());
    if (!['gos', 'hunter-os'].includes(o.app) || !o.state) throw new Error('This is not a GOS backup');
    if (!confirm('Load this backup from ' + (o.exported || '').slice(0, 10) + '? It replaces the data on this device' + (sync.ready() ? ' and is then merged with your synced data.' : '.'))) return false;
    for (const [id, m] of Object.entries(o.media || {})) { try { await DB.put('media', id, { blob: dataURLToBlob(m.data), type: m.type, name: m.name }); } catch (e) { } }
    clearMediaCache();
    const st = normalize(migrate(o.state, L));
    for (const c of ['projects', 'quests', 'dungeons', 'challenges', 'notes', 'sessions', 'blocks']) st[c].forEach(x => { x.u = Date.now(); });
    st.profile.u = Date.now(); st.prog.u = Date.now();
    setS(st); dirty(); save(); await flush(); applyUI();
    toast('Backup loaded', 'ok'); app.checkAch(); app.render(); app.syncNow();
    return true;
  } catch (err) { toast('Import failed: ' + err.message, 'bad'); return false; }
}

export default {
  id: 'settings', label: 'Settings', render, after,
  actions: {
    pAv: el => { S.profile.avatar = el.dataset.v; touch(S.profile); app.render(); },
    setPin: async () => { const a = $('#pin1').value, b = $('#pin2').value; if (!/^\d{4}$/.test(a)) { toast('PIN must be exactly 4 digits', 'bad'); return; } if (a !== b) { toast('PINs do not match', 'bad'); return; } L.pinHash = await hashPin(a); save(true); await flush(); toast('PIN saved on this device', 'ok'); app.render(); },
    rmPin: () => { if (confirm('Remove the PIN lock on this device?')) { L.pinHash = null; save(true); app.render(); } },
    lockNow: async () => { await flush(); app.lock(); },
    theme: el => { L.ui.theme = el.dataset.v; L.ui.accent = ''; applyUI(); save(true); app.render(); },
    accentReset: () => { L.ui.accent = ''; applyUI(); save(true); app.render(); },
    export: exportData, import: () => $('#importFile').click(),
    persist: async () => { try { const ok = await navigator.storage.persist(); toast(ok ? 'Storage protected' : 'The browser declined. Installing GOS to your home screen or dock usually helps.', ok ? 'ok' : 'bad'); } catch (e) { toast('Not supported in this browser', 'bad'); } after(); },
    syncNow: () => app.syncNow(),
    syncOff: async () => { if (!confirm('Disconnect sync on this device? Your data stays here and in GitHub.')) return; await sync.disconnect(); app.render(); },
    resetProg: () => { if (!confirm('Reset level, XP, attributes and titles on all synced devices? Quests, notes and history are kept.')) return; S.prog = { ...fresh().prog, resetAt: Date.now(), u: Date.now() }; S.ach = {}; dirty(); save(); app.render(); },
    wipe: async () => { if (!confirm('Erase all GOS data on THIS device? Synced data in GitHub is not touched.')) return; if (!confirm('Really erase this device?')) return; await DB.clear(); location.reload(); }
  },
  changes: {
    pName: el => { const v = el.value.trim(); if (v) { S.profile.name = v.toUpperCase(); touch(S.profile); app.renderHeader(); } },
    pTitle: el => { S.profile.title = el.value.trim(); touch(S.profile); },
    accent: el => { L.ui.accent = el.value; applyUI(); save(true); },
    fs: el => { const v = Math.max(12, Math.min(28, parseInt(el.value) || 16)); L.ui.fs = v; el.value = v; applyUI(); save(true); },
    width: el => { L.ui.w = +el.value; applyUI(); save(true); const w = $('#wv'); if (w) w.textContent = el.value + 'px'; }
  },
  forms: {
    syncConnect: async () => { const r = await doConnect(); if (r) { await app.syncNow(); app.render(); } }
  }
};
