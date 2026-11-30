// Titles. Add a new one by adding a row: [id, seal text, name, description, test()].
import { S, save } from './store.js';
import { P, count, entries } from './progress.js';
import { CATS } from './config.js';
import { bestStreak, focusTotal } from './domain.js';
import { toast } from './ui.js';
import { today } from './util.js';

export const ACH = [
  ['first', 'I', 'First Blood', 'Complete your first quest', () => count('quest') >= 1],
  ['q25', 'II', 'Quest Seeker', 'Complete 25 quests', () => count('quest') >= 25],
  ['q100', 'III', 'Relentless', 'Complete 100 quests', () => count('quest') >= 100],
  ['boss', 'B', 'Boss Slayer', 'Complete a Goal quest', () => S.quests.some(q => q.cat === 'goal' && entries('quest', q.id).length)],
  ['syn', '∞', 'Synergy', 'Link an attribute to a quest', () => S.quests.some(q => q.attrs.length)],
  ['fronts', '4', 'All Fronts', 'Have quests in all four tiers', () => CATS.every(c => S.quests.some(q => q.cat === c[0]))],
  ['arch', 'P', 'Architect', 'Create three projects', () => S.projects.length >= 3],
  ['gate', 'G', 'Gate Opened', 'Log your first dungeon day', () => count('habit') >= 1],
  ['s7', '7', 'Seven Days', 'Reach a 7-day dungeon streak', () => S.dungeons.some(d => bestStreak(d) >= 7)],
  ['s30', '30', 'Iron Will', 'Reach a 30-day dungeon streak', () => S.dungeons.some(d => bestStreak(d) >= 30)],
  ['clr', 'C', 'Dungeon Cleared', 'Log every day of a dungeon cycle', () => count('clear') >= 1],
  ['allc', 'A', 'Daily Clear', 'Finish every challenge in one day', () => count('allclear') >= 1],
  ['note1', 'N', 'Scribe', 'Write your first note', () => count('note') >= 1],
  ['note30', 'XXX', 'Chronicler', 'Write 30 notes', () => count('note') >= 30],
  ['media', 'M', 'Archivist', 'Attach a photo or video to a note', () => S.notes.some(n => n.sections.some(s => s.media.length))],
  ['f1', 'F', 'Deep Focus', 'Finish a focus session', () => S.sessions.length >= 1],
  ['f10', '10h', 'Time Lord', 'Log 10 hours of focus time', () => focusTotal() >= 600],
  ['f100', '100h', 'Monarch of Time', 'Log 100 hours of focus time', () => focusTotal() >= 6000],
  ['sync', '⇄', 'Everywhere', 'Connect sync across devices', () => false],
  ['rD', 'D', 'D-Rank', 'Reach level 10', () => P().level >= 10], ['rC', 'C', 'C-Rank', 'Reach level 20', () => P().level >= 20],
  ['rB', 'B', 'B-Rank', 'Reach level 35', () => P().level >= 35], ['rA', 'A', 'A-Rank', 'Reach level 55', () => P().level >= 55],
  ['rS', 'S', 'S-Rank', 'Reach level 80', () => P().level >= 80], ['rSS', 'SS', 'Monarch', 'Reach level 100', () => P().level >= 100]
];
export function checkAch() {
  let any = false;
  ACH.forEach(a => { if (!S.ach[a[0]] && a[4]()) { S.ach[a[0]] = today(); any = true; toast(`Title unlocked: ${a[2]}`, 'gold'); } });
  if (any) save();
}
export function unlock(id) { if (!S.ach[id]) { const a = ACH.find(x => x[0] === id); S.ach[id] = today(); save(); if (a) toast(`Title unlocked: ${a[2]}`, 'gold'); } }
