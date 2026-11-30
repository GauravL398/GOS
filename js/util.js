// Small helpers shared by every module.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const uid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const pad = n => String(n).padStart(2, '0');

// Dates are stored as local "YYYY-MM-DD" keys.
export const dkey = (d = new Date()) => { const x = new Date(d); return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate()); };
export const today = () => dkey();
export const parseD = k => { const [a, b, c] = k.split('-').map(Number); return new Date(a, b - 1, c); };
export const addDays = (k, n) => { const d = parseD(k); d.setDate(d.getDate() + n); return dkey(d); };
export const wk = k => { const d = parseD(k); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dkey(d); }; // Monday of that week
export const fmtD = (k, o = { month: 'short', day: 'numeric' }) => parseD(k).toLocaleDateString(undefined, o);
export const fmtM = m => { m = Math.round(m); const h = Math.floor(m / 60); return h ? `${h}h ${pad(m % 60)}m` : `${m}m`; };
export const dayDiff = (a, b) => Math.round((parseD(b) - parseD(a)) / 864e5);

// Clock times "HH:MM".
export const nowHM = () => { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
export const hmMins = (a, b) => { const [x, y] = a.split(':').map(Number), [u, v] = b.split(':').map(Number); return Math.max(0, u * 60 + v - x * 60 - y); };
export const addMin = (hm, m) => { const [x, y] = hm.split(':').map(Number); const t = Math.min(23 * 60 + 59, x * 60 + y + m); return pad(Math.floor(t / 60)) + ':' + pad(t % 60); };
export const nextHalf = () => { const d = new Date(); let m = d.getHours() * 60 + d.getMinutes(); m = Math.min(23 * 60, Math.ceil(m / 30) * 30); return pad(Math.floor(m / 60)) + ':' + pad(m % 60); };

// Binary <-> base64, chunked so large files don't overflow the call stack.
export const bytesToB64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
export const b64ToBytes = b => { const s = atob(b); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
export const blobToDataURL = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
export const dataURLToBlob = u => { const [h, d] = u.split(','); const mime = (h.match(/:(.*?);/) || [])[1] || ''; return new Blob([b64ToBytes(d)], { type: mime }); };

// PIN hashing (SHA-256 with a fixed app prefix). Falls back to a simple hash where WebCrypto is unavailable.
export async function hashPin(s) {
  try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('gos-pin:' + s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
  catch (e) { let h = 5381; for (const c of 'gos-pin:' + s) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return 'djb' + h; }
}
export const ago = ms => { if (!ms) return 'never'; const s = Math.round((Date.now() - ms) / 1000); if (s < 45) return 'just now'; if (s < 3600) return Math.round(s / 60) + 'm ago'; if (s < 86400) return Math.round(s / 3600) + 'h ago'; return Math.round(s / 86400) + 'd ago'; };
