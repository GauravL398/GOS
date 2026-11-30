// IndexedDB wrapper. Two stores: "kv" (state, local settings, sync key) and "media" (photo/video blobs).
// Falls back to localStorage for "kv" if IndexedDB is unavailable (media then can't be stored).
export const DB = {
  db: null,
  async open() {
    try {
      this.db = await new Promise((res, rej) => {
        const r = indexedDB.open('gos', 1);
        r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv'); if (!d.objectStoreNames.contains('media')) d.createObjectStore('media'); };
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
        setTimeout(() => rej(new Error('timeout')), 5000);
      });
    } catch (e) { this.db = null; }
  },
  req(store, mode, fn) {
    return new Promise((res, rej) => {
      const t = this.db.transaction(store, mode); const r = fn(t.objectStore(store));
      t.oncomplete = () => res(r ? r.result : undefined); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
    });
  },
  async get(store, k) {
    if (!this.db) { if (store !== 'kv') return; try { const v = localStorage.getItem('gos_' + k); return v ? JSON.parse(v) : undefined; } catch (e) { return; } }
    return this.req(store, 'readonly', s => s.get(k));
  },
  async put(store, k, v) {
    if (!this.db) { if (store !== 'kv') throw new Error('Media storage is unavailable in this browser mode'); if (k === 'synckey') return; localStorage.setItem('gos_' + k, JSON.stringify(v)); return; }
    return this.req(store, 'readwrite', s => s.put(v, k));
  },
  async del(store, k) {
    if (!this.db) { if (store === 'kv') try { localStorage.removeItem('gos_' + k); } catch (e) { } return; }
    return this.req(store, 'readwrite', s => s.delete(k));
  },
  async has(store, k) { if (!this.db) return false; return (await this.req(store, 'readonly', s => s.count(k))) > 0; },
  async clear() {
    if (!this.db) { try { ['state', 'local'].forEach(k => localStorage.removeItem('gos_' + k)); } catch (e) { } return; }
    await this.req('kv', 'readwrite', s => s.clear()); await this.req('media', 'readwrite', s => s.clear());
  }
};
