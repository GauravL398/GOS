// TITLES — achievements you can wear as your title.
import { S, touch } from '../store.js';
import { esc, fmtD } from '../util.js';
import { ACH } from '../achievements.js';
import { toast } from '../ui.js';
import { app } from '../app.js';

function render() {
  const n = Object.keys(S.ach).length;
  return `<h1 class="title">Titles</h1><p class="sub">${n} of ${ACH.length} unlocked. Tap an unlocked title to wear it.</p>
  <div class="auto">${ACH.map(a => { const on = S.ach[a[0]]; return `<div class="ach ${on ? 'on' : ''}" ${on ? `data-act="wear" data-v="${esc(a[2])}" style="cursor:pointer"` : ''}><div class="seal2">${a[1]}</div><div><b>${a[2]}</b><small>${a[3]}${on ? ' · ' + fmtD(on, { month: 'short', day: 'numeric', year: 'numeric' }) : ''}</small></div></div>`; }).join('')}</div>`;
}
export default {
  id: 'titles', label: 'Titles', render,
  actions: { wear: el => { S.profile.title = el.dataset.v; touch(S.profile); app.render(); toast('Now wearing: ' + el.dataset.v, 'gold'); } }
};
