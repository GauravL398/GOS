// Questions about quests, dungeons and challenges that several screens need.
import { S } from './store.js';
import { entries } from './progress.js';
import { today, wk, addDays } from './util.js';

// Quests: done-ness comes from the log, per period for repeating quests.
export function questEntry(q) {
  const es = entries('quest', q.id); if (!es.length) return null;
  if (!q.repeat || q.cat === 'goal') return es[es.length - 1];
  const t = today();
  for (let i = es.length - 1; i >= 0; i--) {
    const d = es[i].d;
    if (q.cat === 'daily' ? d === t : q.cat === 'weekly' ? wk(d) === wk(t) : d.slice(0, 7) === t.slice(0, 7)) return es[i];
  }
  return null;
}
export const isDone = q => !!questEntry(q);
export const questCount = q => entries('quest', q.id).length;

// Dungeons (habits over a cycle of N days).
export const dEnd = d => addDays(d.start, d.days - 1);
export const isActive = d => { const t = today(); return d.start <= t && t <= dEnd(d); };
export const daySet = d => new Set(entries('habit', d.id).map(e => e.k));
export const dayEntry = (d, k) => { const es = entries('habit', d.id); for (let i = es.length - 1; i >= 0; i--) if (es[i].k === k) return es[i]; return null; };
export const loggedIn = (d, set = daySet(d)) => { const e = dEnd(d); let n = 0; set.forEach(k => { if (k >= d.start && k <= e) n++; }); return n; };
export function streak(d, set = daySet(d)) { let k = today(), n = 0; if (!set.has(k)) k = addDays(k, -1); while (set.has(k)) { n++; k = addDays(k, -1); } return n; }
export function bestStreak(d, set = daySet(d)) { const ks = [...set].sort(); let b = 0, c = 0, p = null; ks.forEach(k => { c = p && addDays(p, 1) === k ? c + 1 : 1; b = Math.max(b, c); p = k; }); return b; }
export const isCleared = d => entries('clear', d.id).some(e => e.k === d.start);

// Daily challenges.
export const chEntry = (c, k = today()) => { const es = entries('challenge', c.id); for (let i = es.length - 1; i >= 0; i--) if (es[i].k === k) return es[i]; return null; };
export function todayItems() {
  const t = today(), ds = S.dungeons.filter(isActive), cs = S.challenges;
  return { ds, cs, total: ds.length + cs.length, done: ds.filter(d => dayEntry(d, t)).length + cs.filter(c => chEntry(c, t)).length };
}
export const allClearToday = () => entries('allclear', 'day').some(e => e.k === today());

export const focusTotal = () => S.sessions.reduce((a, s) => a + s.mins, 0);
export const mediaIds = () => { const out = []; for (const n of S.notes) for (const s of n.sections) out.push(...s.media); return out; };

// Quest steps (sub-tasks). A step stores the period it was ticked in, so steps on
// repeating quests reset each day / week / month together with the quest.
export function periodKey(q) {
  if (!q.repeat || q.cat === 'goal') return 'x';
  const t = today();
  return q.cat === 'daily' ? t : q.cat === 'weekly' ? wk(t) : t.slice(0, 7);
}
export const subDone = (q, s) => s.done === periodKey(q);
export const subProgress = q => { const ss = q.subs || []; return { n: ss.length, done: ss.filter(s => subDone(q, s)).length }; };
