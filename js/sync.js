// Private, end-to-end encrypted sync through a PRIVATE GitHub repository.
//   • Your passphrase never leaves the device. It derives an AES-256 key (PBKDF2, 310k rounds).
//   • Files in the data repo:  gos.json (salt + passphrase check), data/state.bin, media/<id>.bin
//     All .bin files are AES-GCM encrypted; GitHub only ever sees ciphertext.
//   • Each device keeps a full offline copy; sync downloads, merges (store.merge), and uploads.
import { DB } from './db.js';
import { S, L, setS, save, flush, merge, normalize, migrate, COLLS } from './store.js';
import { dirty } from './progress.js';
import { mediaIds } from './domain.js';
import { bytesToB64, b64ToBytes } from './util.js';

const API = 'https://api.github.com';
const MAX_MEDIA = 50 * 1024 * 1024; // larger files stay on the device they were added on
const enc = new TextEncoder(), dec = new TextDecoder();
let KEY = null;
export const status = { state: 'off', msg: '' }; // off | idle | busy | ok | err
export const listeners = { change: [], remote: [] };
const notify = () => listeners.change.forEach(f => f());

export async function loadKey() { try { KEY = (await DB.get('kv', 'synckey')) || null; } catch (e) { KEY = null; } status.state = ready() ? 'idle' : 'off'; }
export const ready = () => !!(L && L.sync && L.sync.token && KEY);

// ── crypto ──
async function derive(pass, salt) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 310000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function gz(bytes, mode) {
  if (typeof CompressionStream === 'undefined') return null;
  const s = new Blob([bytes]).stream().pipeThrough(mode === 'c' ? new CompressionStream('gzip') : new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
async function seal(bytes, compress, key = KEY) {
  let flag = 0;
  if (compress) { const z = await gz(bytes, 'c'); if (z) { bytes = z; flag = 1; } }
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes));
  const out = new Uint8Array(16 + ct.length); out.set([71, 79, 83, flag]); out.set(iv, 4); out.set(ct, 16); return out;
}
async function unseal(bytes, key = KEY) {
  if (bytes[0] !== 71 || bytes[1] !== 79 || bytes[2] !== 83) throw new Error('Not a GOS data file');
  let pt;
  try { pt = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(4, 16) }, key, bytes.slice(16))); }
  catch (e) { throw new Error('Could not decrypt: wrong passphrase'); }
  if (bytes[3] === 1) { const z = await gz(pt, 'd'); if (!z) throw new Error('This browser cannot read compressed sync data'); pt = z; }
  return pt;
}

// ── GitHub contents API ──
const headers = cfg => ({ Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' });
async function req(cfg, url, opt = {}) {
  let r;
  try { r = await fetch(url, { cache: 'no-store', ...opt, headers: { ...headers(cfg), ...(opt.headers || {}) } }); }
  catch (e) { throw new Error(navigator.onLine === false ? 'Offline' : 'Could not reach GitHub'); }
  if (r.status === 401) throw new Error('GitHub token was rejected (expired or mistyped)');
  if (r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0') throw new Error('GitHub rate limit reached, try again later');
  return r;
}
const cUrl = (cfg, path) => `${API}/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${path}`;
const errText = async r => { try { const j = await r.json(); return `GitHub ${r.status}: ${j.message || ''}`; } catch (e) { return 'GitHub error ' + r.status; } };
async function getMeta(cfg, path) { const r = await req(cfg, cUrl(cfg, path)); if (r.status === 404) return null; if (!r.ok) throw new Error(await errText(r)); return r.json(); }
async function getFile(cfg, path) {
  const j = await getMeta(cfg, path); if (!j) return null;
  let bytes;
  if (j.content && j.encoding === 'base64' && j.content.trim()) bytes = b64ToBytes(j.content.replace(/\s/g, ''));
  else { const r = await req(cfg, cUrl(cfg, path), { headers: { Accept: 'application/vnd.github.raw+json' } }); if (!r.ok) throw new Error(await errText(r)); bytes = new Uint8Array(await r.arrayBuffer()); }
  return { sha: j.sha, bytes };
}
async function putFile(cfg, path, bytes, sha, message) {
  const r = await req(cfg, cUrl(cfg, path), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message, content: bytesToB64(bytes), ...(sha ? { sha } : {}) }) });
  if (r.status === 409 || r.status === 422) return { conflict: true };
  if (!r.ok) throw new Error(await errText(r));
  return { sha: (await r.json()).content.sha };
}
async function delFile(cfg, path, sha) {
  const r = await req(cfg, cUrl(cfg, path), { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'GOS remove media', sha }) });
  if (!r.ok && r.status !== 404 && r.status !== 409) throw new Error(await errText(r));
}

// ── connect / disconnect ──
// Returns {created:true} if this is the first device (a new passphrase was set up).
export async function connect({ owner, repo, token }, pass, confirmPass) {
  const cfg = { owner: owner.trim(), repo: repo.trim(), token: token.trim() };
  if (!cfg.owner || !cfg.repo || !cfg.token) throw new Error('Fill in owner, repository and token');
  if (!pass || pass.length < 8) throw new Error('Passphrase must be at least 8 characters');
  const r = await req(cfg, `${API}/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`);
  if (r.status === 404) throw new Error('Repository not found, or the token is not allowed to see it');
  if (!r.ok) throw new Error(await errText(r));
  const info = await r.json();
  if (info.private === false) throw new Error('That repository is public. Use a PRIVATE repository for your data.');
  if (info.permissions && info.permissions.push === false) throw new Error('The token can read but not write. Give it "Contents: Read and write".');
  const conf = await getFile(cfg, 'gos.json');
  let key, created = false;
  if (!conf) {
    if (pass !== confirmPass) throw new Error('First device: type the same passphrase in both boxes');
    const salt = crypto.getRandomValues(new Uint8Array(16));
    key = await derive(pass, salt);
    const check = await seal(enc.encode('gos-ok'), false, key);
    const body = JSON.stringify({ app: 'gos', v: 1, note: 'Encrypted GOS data. Keep this repository private.', salt: bytesToB64(salt), check: bytesToB64(check), created: new Date().toISOString() }, null, 2);
    const res = await putFile(cfg, 'gos.json', enc.encode(body), null, 'Set up GOS sync');
    if (res.conflict) throw new Error('Another device just set this up. Try again.');
    created = true;
  } else {
    const c = JSON.parse(dec.decode(conf.bytes));
    key = await derive(pass, b64ToBytes(c.salt));
    if (dec.decode(await unseal(b64ToBytes(c.check), key)) !== 'gos-ok') throw new Error('Wrong passphrase');
  }
  KEY = key;
  try { await DB.put('kv', 'synckey', key); } catch (e) { /* key stays in memory for this session */ }
  L.sync = cfg; L.meta.uploaded = {}; L.meta.purged = {}; L.meta.tooBig = {}; L.meta.lastErr = '';
  status.state = 'idle'; save(true); await flush(); notify();
  return { created };
}
export async function disconnect() {
  KEY = null; L.sync = null; L.meta.lastSync = 0; L.meta.lastErr = '';
  try { await DB.del('kv', 'synckey'); } catch (e) { }
  status.state = 'off'; save(true); notify();
}

// Fetch the remote copy without merging (used when a new device joins).
export async function remoteState() {
  const f = await getFile(L.sync, 'data/state.bin'); if (!f) return null;
  return normalize(migrate(JSON.parse(dec.decode(await unseal(f.bytes)))));
}

// ── sync ──
const canon = s => { const o = {}; for (const k of Object.keys(s).sort()) o[k] = COLLS.includes(k) ? [...s[k]].sort((a, b) => a.id < b.id ? -1 : 1) : s[k]; return JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1)) : v); };
let running = null, again = false;
export function syncNow() {
  if (!ready()) return Promise.resolve();
  if (running) { again = true; return running; }
  status.state = 'busy'; notify();
  running = (async () => {
    try { do { again = false; await once(); } while (again); status.state = 'ok'; status.msg = ''; L.meta.lastErr = ''; }
    catch (e) { status.state = 'err'; status.msg = e.message; L.meta.lastErr = e.message; console.warn('sync', e); }
    finally { running = null; save(true); notify(); }
  })();
  return running;
}
async function once() {
  const cfg = L.sync;
  for (let attempt = 0; attempt < 4; attempt++) {
    const startC = canon(S);
    const remote = await getFile(cfg, 'data/state.bin');
    let merged = S, rc = '';
    if (remote) {
      const rs = normalize(migrate(JSON.parse(dec.decode(await unseal(remote.bytes)))));
      rc = canon(rs); merged = normalize(merge(S, rs));
    }
    const mc = canon(merged), changedHere = canon(S) !== mc;
    if (mc !== rc) {
      const res = await putFile(cfg, 'data/state.bin', await seal(enc.encode(JSON.stringify(merged)), true), remote && remote.sha, 'GOS sync');
      if (res.conflict) continue; // someone else pushed first: download again and re-merge
    }
    // Edits made while we were talking to GitHub are kept: merge them on top, and sync again.
    const editedMeanwhile = canon(S) !== startC;
    if (changedHere || editedMeanwhile) { setS(normalize(merge(S, merged))); dirty(); save(true); if (changedHere) listeners.remote.forEach(f => f()); }
    if (editedMeanwhile) again = true;
    break;
  }
  await syncMedia(cfg);
  L.meta.lastSync = Date.now();
}
async function syncMedia(cfg) {
  const m = L.meta;
  for (const id of new Set(mediaIds())) {
    if (m.uploaded[id] || m.tooBig[id]) continue;
    const rec = await DB.get('media', id); if (!rec) continue;
    if (rec.blob.size > MAX_MEDIA) { m.tooBig[id] = 1; continue; }
    const head = enc.encode(JSON.stringify({ type: rec.type, name: rec.name }));
    const body = new Uint8Array(await rec.blob.arrayBuffer());
    const all = new Uint8Array(4 + head.length + body.length);
    new DataView(all.buffer).setUint32(0, head.length); all.set(head, 4); all.set(body, 4 + head.length);
    await putFile(cfg, `media/${id}.bin`, await seal(all, false), null, 'GOS media'); // "conflict" = already uploaded by another device
    m.uploaded[id] = 1; save(true);
  }
  for (const id of Object.keys(S.gone)) {
    if (!id.startsWith('m_') || m.purged[id]) continue;
    const f = await getMeta(cfg, `media/${id}.bin`);
    if (f) await delFile(cfg, `media/${id}.bin`, f.sha);
    m.purged[id] = 1; delete m.uploaded[id];
  }
}
export async function downloadMedia(id) {
  if (!ready()) return null;
  const f = await getFile(L.sync, `media/${id}.bin`); if (!f) return null;
  const all = await unseal(f.bytes);
  const n = new DataView(all.buffer, all.byteOffset).getUint32(0);
  const h = JSON.parse(dec.decode(all.slice(4, 4 + n)));
  const rec = { blob: new Blob([all.slice(4 + n)], { type: h.type }), type: h.type, name: h.name };
  try { await DB.put('media', id, rec); L.meta.uploaded[id] = 1; save(true); } catch (e) { }
  return rec;
}
