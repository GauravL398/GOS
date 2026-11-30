// XP engine. Everything that earns XP is an entry in S.log:
//   {id, t:type, r:ref id, k:key (e.g. date for habits), d:date done, x:total XP, b:bonus, a:attrs, l:label, ts}
// Level, XP bar, stat points and attribute values are all computed from the log,
// which is what lets several devices merge safely.
import { S, save } from './store.js';
import { ATTRS, ATTR_BONUS, ATTR_STEP, POINTS_PER_LEVEL, need, rank } from './config.js';
import { uid, today } from './util.js';
import { toast, fx, modal } from './ui.js';
import { app } from './app.js';

let IDX = null;
export const dirty = () => { IDX = null; };

export function P() {
  if (IDX) return IDX;
  const by = new Map(), types = {}, grow = {}, alloc = {}, reset = S.prog.resetAt || 0;
  let tot = 0;
  for (const e of S.log) {
    const key = e.t + '|' + e.r; let arr = by.get(key); if (!arr) by.set(key, arr = []); arr.push(e);
    types[e.t] = (types[e.t] || 0) + 1;
    if (e.ts < reset) continue;
    tot += e.x || 0;
    if (e.t === 'alloc') alloc[e.r] = (alloc[e.r] || 0) + 1;
    if (e.b && e.a && e.a.length) e.a.forEach(a => { grow[a] = (grow[a] || 0) + e.b / e.a.length; });
  }
  tot = Math.max(0, tot + (S.prog.xpAdj || 0));
  let level = 1, xp = tot; while (xp >= need(level)) { xp -= need(level); level++; }
  const spent = Object.values(alloc).reduce((a, b) => a + b, 0);
  const points = Math.max(0, POINTS_PER_LEVEL * (level - 1) + (S.prog.pointsAdj || 0) - spent);
  const attrs = {}; ATTRS.forEach(([a]) => { attrs[a] = (S.prog.attrBase[a] ?? 10) + (alloc[a] || 0) + Math.floor((grow[a] || 0) / ATTR_STEP); });
  return IDX = { by, types, tot, level, xp, points, attrs };
}
export const entries = (t, r) => P().by.get(t + '|' + r) || [];
export const count = t => P().types[t] || 0;
export const todayXP = () => { const d = today(); return S.log.filter(e => e.d === d).reduce((a, e) => a + (e.x || 0), 0); };

// Award XP. Returns the log entry (keep its id to undo later).
export function gain(n, label, { attrs = [], t = 'quest', r = '', k = '' } = {}) {
  const before = P(), b = attrs.length ? Math.round(n * ATTR_BONUS) : 0;
  const e = { id: uid('l_'), t, r, k, d: today(), x: n + b, b, a: attrs, l: label, ts: Date.now() };
  S.log.push(e); dirty();
  const after = P();
  if (e.x) fx('+' + e.x + ' XP');
  ATTRS.forEach(([a]) => { if (after.attrs[a] > before.attrs[a] && t !== 'alloc') toast(`${a} increased to ${after.attrs[a]}`, 'ok'); });
  if (after.level > before.level) setTimeout(() => levelUp(after.level - before.level, rank(before.level)), 350);
  save(); return e;
}
export function undo(e) {
  if (!e) return;
  S.log = S.log.filter(x => x.id !== e.id); S.gone[e.id] = Date.now(); dirty(); save();
}
export function allocate(a) { if (P().points < 1) return; gain(0, 'Stat point → ' + a, { t: 'alloc', r: a }); }

function levelUp(n, r0) {
  const p = P(), r = rank(p.level);
  modal(`<div class="sys">SYSTEM MESSAGE</div><h3>LEVEL UP</h3><p style="text-align:center;margin:0">You have reached <b class="num" style="color:var(--gold)">Level ${p.level}</b>.<br>${n * POINTS_PER_LEVEL} stat points have been granted.${r !== r0 ? `<br><br>Rank advanced: <b style="color:var(--gold)">${r0} → ${r}</b>` : ''}</p><div class="ft"><button class="btn gold" data-act="spendPts">Spend points</button><button class="btn" data-act="close">Close</button></div>`);
  app.checkAch();
}
