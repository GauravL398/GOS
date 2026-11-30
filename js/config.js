// Game rules and look. Change numbers here to rebalance the app.
export const APP_NAME = 'GOS';
export const ATTRS = [['STR', 'Strength', '#ff6b6b'], ['AGI', 'Agility', '#ffd166'], ['INT', 'Intelligence', '#4cc9f0'], ['VIT', 'Vitality', '#3ddc97'], ['END', 'Endurance', '#ff9f43'], ['SEN', 'Sense', '#b388ff']];
export const AC = Object.fromEntries(ATTRS.map(a => [a[0], a[2]]));
// [id, label, difficulty, XP, period word]
export const CATS = [['daily', 'Daily', 'Easy', 20, 'day'], ['weekly', 'Weekly', 'Medium', 50, 'week'], ['monthly', 'Monthly', 'Hard', 120, 'month'], ['goal', 'Goals', 'Boss', 300, '']];
export const CAT = Object.fromEntries(CATS.map(c => [c[0], c]));
export const XP = { habit: 15, challenge: 20, note: 10, clear: 100, allclear: 30, focusCap: 120 };
export const ATTR_BONUS = 0.3;      // linked attributes add 30% XP
export const ATTR_STEP = 50;        // every 50 bonus XP raises a linked stat by 1
export const POINTS_PER_LEVEL = 5;
export const need = l => l * 100;   // XP needed to finish level l
export const RANKS = [[100, 'SS'], [80, 'S'], [55, 'A'], [35, 'B'], [20, 'C'], [10, 'D'], [1, 'E']];
export const rank = l => RANKS.find(r => l >= r[0])[1];
// name, bg, panel, panel2, line, accent, gold
export const THEMES = {
  abyss: ['Abyss', '#060a14', '#0a1222', '#0e1930', '#1c2c4d', '#3aa0ff', '#f2c14e'],
  crimson: ['Crimson', '#0d0507', '#170a0e', '#211015', '#3d1822', '#ff3b55', '#ffb84d'],
  emerald: ['Emerald', '#04100b', '#081a13', '#0c2419', '#17402e', '#2ee6a0', '#e8d36a'],
  phantom: ['Phantom', '#0a0614', '#130b24', '#1a1031', '#2e1f52', '#a46bff', '#f0c2ff'],
  gold: ['Gold', '#0f0b04', '#18120a', '#21190d', '#3d2e14', '#f5b942', '#ffe08a'],
  arctic: ['Arctic', '#070d12', '#0d1820', '#12212c', '#22394d', '#8fd3ff', '#e6f4ff']
};
export const AVATARS = ['⚔', '♛', '✦', '☾', '⚡', '❖', '☯', '♞', '✧', '◆', '☀', '✪', '⚜', '♜', '✹', '☄'];
export const MOODS = ['Low', 'Meh', 'Okay', 'Good', 'Great'];
export const PCOLORS = ['#3aa0ff', '#3ddc97', '#ffd166', '#ff6b6b', '#b388ff', '#ff9f43', '#4cc9f0', '#f78fb3'];
