// App state.
//   S = synced data (same on every device). L = this device only (theme, timer, PIN, sync login).
// Sync-safe rules, so devices can merge without losing work:
//   • every record in a collection has an id and "u" (last-updated ms); the newer copy wins
//   • deleting a record writes a tombstone into S.gone[id]
//   • completions, habit days, XP and stat points are entries in S.log; level/XP/stats are derived from it
import { DB } from './db.js';
import { uid, today, parseD } from './util.js';

export const COLLS = ['projects', 'quests', 'dungeons', 'challenges', 'notes', 'sessions', 'blocks', 'log'];
const BASE = { STR: 10, AGI: 10, INT: 10, VIT: 10, END: 10, SEN: 10 };

export const fresh = () => ({
  v: 3, created: today(),
  profile: { name: '', title: 'Awakened', avatar: '⚔', u: 0 },
  prog: { attrBase: { ...BASE }, pointsAdj: 0, xpAdj: 0, resetAt: 0, u: 0 },
  projects: [], quests: [], dungeons: [], challenges: [], notes: [], sessions: [], blocks: [], log: [],
  gone: {}, ach: {}
});
export const freshLocal = () => ({
  ui: { theme: 'abyss', fs: 16, w: 1440, accent: '' },
  timer: { mode: 'focus', mins: { focus: 25, short: 5, long: 15 }, endAt: null, left: 1500, link: '', label: '', count: 0, every: 4, extra: 0, autoBreak: false },
  pinHash: null, lastBackup: null,
  sync: null, // {owner, repo, token}
  meta: { lastSync: 0, lastErr: '', uploaded: {}, purged: {}, tooBig: {} }
});

export let S = null, L = null;
export const setS = s => { S = s; };
export const setL = l => { L = l; };

// View state (not saved).
export const V = { qcat: 'daily', qproj: '', proj: null, note: null, nq: '', nproj: '', nday: '', calM: today().slice(0, 7), plan: today() };

const fill = (obj, def) => { for (const k in def) { if (obj[k] == null) obj[k] = def[k]; else if (def[k] && typeof def[k] === 'object' && !Array.isArray(def[k])) fill(obj[k], def[k]); } return obj; };
export const normalize = s => fill(s, fresh());
export const normalizeLocal = l => fill(l, freshLocal());

// ── saving ──────────────────────────────────────────────
export const onUserSave = []; // listeners (sync scheduling) for changes the user made
let timer, userChange = false;
export function save(quiet = false) { if (!quiet) userChange = true; clearTimeout(timer); timer = setTimeout(flush, 300); }
export async function flush() {
  clearTimeout(timer); if (!S) return;
  try {
    await DB.put('kv', 'state', JSON.parse(JSON.stringify(S)));
    await DB.put('kv', 'local', JSON.parse(JSON.stringify(L)));
    if (userChange) { userChange = false; onUserSave.forEach(f => f()); }
  } catch (e) { dispatchEvent(new CustomEvent('gos-error', { detail: 'Could not save: ' + e.message })); }
}
export const touch = x => { x.u = Date.now(); save(); return x; };
export function removeItem(coll, id) { S[coll] = S[coll].filter(x => x.id !== id); S.gone[id] = Date.now(); save(); }
export function addItem(coll, x) { x.id = x.id || uid(coll[0] + '_'); x.u = Date.now(); S[coll].push(x); save(); return x; }

// ── merge two copies of S (used by sync) ────────────────
const ut = x => (x && (x.u || x.ts)) || 0;
export function merge(a, b) {
  const gone = { ...a.gone };
  for (const [k, v] of Object.entries(b.gone || {})) gone[k] = Math.max(gone[k] || 0, v);
  const cutoff = Date.now() - 400 * 864e5;
  for (const k in gone) if (gone[k] < cutoff) delete gone[k];
  const out = { ...a, gone };
  for (const c of COLLS) {
    const m = new Map();
    for (const x of a[c] || []) m.set(x.id, x);
    for (const x of b[c] || []) { const y = m.get(x.id); if (!y || ut(x) > ut(y)) m.set(x.id, x); }
    out[c] = [...m.values()].filter(x => !(gone[x.id] >= ut(x)));
  }
  out.log.sort((x, y) => x.ts - y.ts);
  for (const k of ['profile', 'prog']) out[k] = ut(b[k]) > ut(a[k]) ? b[k] : a[k];
  out.ach = { ...b.ach, ...a.ach };
  for (const k in b.ach) if (a.ach[k] && b.ach[k] < a.ach[k]) out.ach[k] = b.ach[k];
  out.created = [a.created, b.created].filter(Boolean).sort()[0] || today();
  return out;
}

// ── migrate older saves (Hunter OS v2 / single-file version) ──
export function migrate(o, local) {
  if (!o || o.v >= 3) return o;
  const now = Date.now(), n = fresh(), ts = d => parseD(d).getTime() + 12 * 36e5;
  n.created = o.created || today();
  n.profile = { name: o.profile?.name || '', title: (o.profile?.title || 'Awakened').replace(/Hunter/g, '').trim() || 'Awakened', avatar: o.profile?.avatar || '⚔', u: now };
  n.projects = (o.projects || []).map(p => ({ id: p.id, name: p.name, color: p.color, desc: p.desc || '', archived: !!p.archived, created: p.created || today(), u: now }));
  n.quests = (o.quests || []).map(q => ({ id: q.id, title: q.title, cat: q.cat, project: q.project || '', attrs: q.attrs || [], due: q.due || '', repeat: !!q.repeat, notes: q.notes || '', created: q.created || today(), u: now }));
  n.dungeons = (o.dungeons || []).map(d => ({ id: d.id, name: d.name, days: d.days, start: d.start, attrs: d.attrs || [], project: d.project || '', history: d.history || [], u: now }));
  n.challenges = (o.challenges || []).map(c => ({ id: c.id, title: c.title, attrs: c.attrs || [], u: now }));
  n.notes = (o.notes || []).map(x => ({ id: x.id, date: x.date, title: x.title || '', mood: x.mood ?? null, tags: x.tags || [], ftags: x.ftags || '', sections: x.sections || [], created: x.created || now, u: x.updated || now }));
  n.sessions = (o.sessions || []).map(s => ({ ...s, u: now }));
  for (const [date, arr] of Object.entries(o.blocks || {})) for (const b of arr) n.blocks.push({ ...b, date, u: now });
  const L2 = [], push = e => L2.push({ id: uid('l_'), k: '', b: 0, a: [], ...e });
  for (const e of o.log || []) {
    if (e.t === 'quest' || e.t === 'note' || e.t === 'focus') push({ t: e.t, r: e.r, d: e.d, x: e.x || 0, l: e.l || '', ts: ts(e.d) });
    else if (e.t === 'allclear') push({ t: 'allclear', r: 'day', k: e.r, d: e.d, x: e.x || 0, l: e.l || '', ts: ts(e.d) });
    else if (e.t === 'challenge') { const c = (o.challenges || []).find(c => e.r.startsWith(c.id)); push({ t: 'challenge', r: c ? c.id : e.r, k: c ? e.r.slice(c.id.length) : e.d, d: e.d, x: e.x || 0, l: e.l || '', ts: ts(e.d) }); }
    else if (e.t === 'clear') { const d = (o.dungeons || []).find(d => e.r.startsWith(d.id)); push({ t: 'clear', r: d ? d.id : e.r, k: d ? e.r.slice(d.id.length) : '', d: e.d, x: e.x || 0, l: e.l || '', ts: ts(e.d) }); }
  }
  for (const d of o.dungeons || []) for (const [k, x] of Object.entries(d.log || {})) push({ t: 'habit', r: d.id, k, d: k, x: x || 0, l: d.name, ts: ts(k) });
  for (const q of o.quests || []) if (q.doneAt && !L2.some(e => e.t === 'quest' && e.r === q.id && e.d === q.doneAt)) push({ t: 'quest', r: q.id, d: q.doneAt, x: 0, l: q.title, ts: ts(q.doneAt) });
  L2.sort((a, b) => a.ts - b.ts); n.log = L2;
  const sum = L2.reduce((a, e) => a + e.x, 0), total = o.totalXP || 0;
  let lvl = 1, rest = total; while (rest >= lvl * 100) { rest -= lvl * 100; lvl++; }
  n.prog = { attrBase: { ...BASE, ...(o.attrs || {}) }, pointsAdj: (o.points || 0) - 5 * (lvl - 1), xpAdj: total - sum, resetAt: 0, u: now };
  n.ach = { ...(o.ach || {}) };
  if (local) { if (o.ui) Object.assign(local.ui, o.ui); if (o.profile?.pinHash) local.pinHash = o.profile.pinHash; if (o.lastBackup) local.lastBackup = o.lastBackup; }
  return n;
}

export async function load() {
  let st = null, lo = null;
  try { st = await DB.get('kv', 'state'); lo = await DB.get('kv', 'local'); } catch (e) { }
  L = normalizeLocal(lo || {});
  S = st ? normalize(migrate(st, L)) : fresh();
  return !!st;
}
