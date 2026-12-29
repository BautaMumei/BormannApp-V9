// Les noms « v8 » sont voulus : la V9 reprend la connexion et la copie locale de la V8 (mêmes données, nouvel habillage).
// Copie sur l'appareil (IndexedDB) : permet d'ouvrir l'application et de travailler sans réseau.
const ouvrir = () => new Promise((ok, non) => {
  const r = indexedDB.open('bormann-v8', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('etat');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => non(r.error);
});
let base = null;
const faire = async (mode, f) => {
  base ||= ouvrir();
  const db = await base;
  return new Promise((ok, non) => { const t = db.transaction('etat', mode); const r = f(t.objectStore('etat')); t.oncomplete = () => ok(r.result); t.onerror = () => non(t.error); t.onabort = () => non(t.error); });
};
export const lire = (k) => faire('readonly', (s) => s.get(k)).catch(() => undefined);
export const ecrire = (k, v) => faire('readwrite', (s) => s.put(v, k)).then(() => true, () => false);
export const prefs = {
  get: (k) => { try { return JSON.parse(localStorage.getItem(`bormann-v8-${k}`)); } catch { return null; } },
  set: (k, v) => { try { if (v === null) localStorage.removeItem(`bormann-v8-${k}`); else localStorage.setItem(`bormann-v8-${k}`, JSON.stringify(v)); } catch { /* navigation privée */ } },
};
