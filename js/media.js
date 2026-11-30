// Photos and videos live in IndexedDB ("media" store), keyed by an id that starts with "m_".
// Notes only hold the ids. Sync uploads/downloads them encrypted.
import { DB } from './db.js';
import { S } from './store.js';
import { uid } from './util.js';
import { ready, downloadMedia } from './sync.js';

const cache = new Map();
export async function storeFile(f) {
  const id = uid('m_');
  await DB.put('media', id, { blob: f, type: f.type || 'application/octet-stream', name: f.name, size: f.size });
  return id;
}
export async function getMedia(id) { // {url, type, name} or null
  if (cache.has(id)) return cache.get(id);
  let r = await DB.get('media', id);
  if (!r && ready()) r = await downloadMedia(id);
  if (!r) return null;
  const u = { url: URL.createObjectURL(r.blob), type: r.type || '', name: r.name || '' };
  cache.set(id, u); return u;
}
export async function getRecord(id) { return DB.get('media', id); }
export async function dropMedia(id) {
  try { await DB.del('media', id); } catch (e) { }
  const u = cache.get(id); if (u) { URL.revokeObjectURL(u.url); cache.delete(id); }
  S.gone[id] = Date.now();
}
export const clearMediaCache = () => { cache.forEach(u => URL.revokeObjectURL(u.url)); cache.clear(); };
