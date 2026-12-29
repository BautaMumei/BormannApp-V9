// Formats d'échange : reprise des anciennes versions, sauvegarde complète, lien de partage.
import LZ from 'lz-string';
import { LINES, getVenue } from './venue.js';
import { comparer } from './moteur.js';
import { ETATS, PAY, SOURCES, newSeance, sum, uid } from './seance.js';

const V3_CATS = ['loge', 'face', 'cote', 'balcon'];
export const PALETTE = ['#4cc9f0', '#ffd21f', '#7ae582', '#ff8c42', '#c79bff', '#ff6b81', '#2ec4b6', '#f7a8d8', '#9db4ff', '#d4e157', '#e0a96d', '#5fa8ff'];

const int = (v) => Math.max(0, Math.floor(+v) || 0);
const isDate = (s) => /^\d{4}-\d\d-\d\d$/.test(s || '');
const isoOf = (ms) => { const d = new Date(ms || Date.now()); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

function cleanGroup(g, i) {
  const n = {};
  for (const [c, k] of Object.entries(g.n || {})) if (Object.hasOwn(LINES, c) && int(k)) n[c] = int(k);
  const total = sum(n);
  const source = Object.hasOwn(SOURCES, g.source) ? g.source : g.type === 'client' ? 'caisse' : 'groupe';
  const here = Math.min(total, g.here === undefined ? (g.arrived ? total : 0) : int(g.here));
  return {
    id: String(g.id || uid()), num: int(g.num) || i + 1, name: String(g.name || `Réservation ${i + 1}`), type: g.type === 'client' ? 'client' : 'groupe', n, source,
    pay: Object.hasOwn(PAY, g.pay) ? g.pay : SOURCES[source].pay, ref: String(g.ref || ''), note: String(g.note || ''),
    here, seated: !!g.seated && here > 0, absent: Math.min(total - here, int(g.absent)), locked: !!g.locked,
    montant: g.montant ?? null, rembourse: g.rembourse ?? null, importe: !!g.importe,
  };
}
// Remet une séance d'une version précédente, d'un lien ou d'une sauvegarde au format actuel
export function cleanSeance(d) {
  if (!d || !Array.isArray(d.groups)) throw new Error('séance illisible');
  const opts = { avoidRows: [0, 1, 2].includes(d.opts?.avoidRows) ? d.opts.avoidRows : 1, miroir: d.opts?.miroir !== false };
  const { byId } = getVenue(opts.miroir);
  const groups = d.groups.map(cleanGroup);
  const ids = new Set(groups.map((g) => g.id));
  const seats = Object.fromEntries(Object.entries(d.seats || {}).filter(([s, v]) => { const [g, l] = String(v).split(':'); return byId[s] && ids.has(g) && Object.hasOwn(LINES, l); }));
  // Avant la V7, les loges 0G et 0D n'existaient pas comme places : elles restent condamnées
  const blocked = new Set((d.blocked || []).filter((s) => byId[s] && !seats[s]));
  if (!d.v7) for (const s in byId) if (/^loge-0/.test(s) && !seats[s]) blocked.add(s);
  return newSeance({
    id: String(d.id || uid()), title: String(d.title || ''), date: isDate(d.date) ? d.date : isoOf(d.updated), time: /^\d\d:\d\d$/.test(d.time || '') ? d.time : '',
    etat: Object.hasOwn(ETATS, d.etat) ? d.etat : 'preparation', groups, seats, blocked: [...blocked], opts,
  });
}

// Séances laissées sur cet appareil par la V5 (ou la V4). Lues seulement si la personne le demande.
export function anciennesSeances() {
  for (const k of ['bormann-v5', 'plan-de-salle-v4', 'plan-de-salle-v3']) {
    try {
      const s = JSON.parse(localStorage.getItem(k));
      const docs = (s?.docs || []).flatMap((d) => { try { return [cleanSeance(d)]; } catch { return []; } }).filter((d) => d.groups.length);
      if (docs.length) return docs;
    } catch { /* illisible */ }
  }
  return [];
}

/* ---------- sauvegarde complète ---------- */
export const backup = (etat) => JSON.stringify({ app: 'BormannApp', version: 8, date: new Date().toISOString(), fiches: Object.values(etat.fiches).filter((f) => !f.supprimee), plans: etat.plans });
// Restaure ce qui manque. Une fiche déjà présente n'est pas touchée : rien de récent n'est écrasé.
export function restaurer(etat, texte) {
  const b = JSON.parse(texte);
  if (b?.app !== 'BormannApp') throw new Error('fichier inconnu');
  if (Array.isArray(b.docs)) return b.docs.map(cleanSeance).filter((d) => !etat.fiches[d.id]).flatMap((d) => comparer(null, d));
  if (!Array.isArray(b.fiches)) throw new Error('fichier inconnu');
  const ops = [], neuves = new Set();
  for (const f of b.fiches) {
    if (typeof f?.id !== 'string' || typeof f.type !== 'string' || typeof f.data !== 'object') continue;
    if (etat.fiches[f.id] && !etat.fiches[f.id].supprimee) continue;
    neuves.add(f.id);
    ops.push({ op: 'poser', id: f.id, type: f.type, patch: f.data, retablir: true });
  }
  for (const [seance, places] of Object.entries(b.plans || {})) for (const [place, valeur] of Object.entries(places)) if (neuves.has(String(valeur).split(':')[0]) && !etat.plans[seance]?.[place]) ops.push({ op: 'placer', seance, place, valeur, avant: null });
  return ops;
}

/* ---------- lien de partage ---------- */
const ranges = (idx) => {
  const out = [];
  idx.sort((a, b) => a - b).forEach((i) => {
    const l = out[out.length - 1];
    if (l && l[0] + l[1] === i) l[1]++; else out.push([i, 1]);
  });
  return out.map(([a, b]) => (b === 1 ? a.toString(36) : `${a.toString(36)}-${b.toString(36)}`)).join('.');
};
const unrange = (s) => (s ? s.split('.') : []).flatMap((p) => {
  const [a, b] = p.split('-');
  return Array.from({ length: b ? parseInt(b, 36) : 1 }, (_, k) => parseInt(a, 36) + k);
});
export function encodeDoc(doc) {
  const { byId } = getVenue(doc.opts.miroir);
  const by = {};
  for (const [s, v] of Object.entries(doc.seats)) (by[v] ||= []).push(byId[s].idx);
  return LZ.compressToEncodedURIComponent(JSON.stringify([
    7, doc.title, doc.opts.avoidRows, doc.opts.miroir ? 1 : 0, ranges(doc.blocked.map((s) => byId[s].idx)),
    doc.groups.map((g) => [g.name, g.type === 'client' ? 1 : 0, Object.keys(g.n).filter((c) => g.n[c] > 0).map((c) => [c, g.n[c], ranges(by[`${g.id}:${c}`] || [])]), g.here, g.locked ? 1 : 0, g.num,
      [g.source, g.pay, g.seated ? 1 : 0, g.absent, g.ref, g.note]]),
    [doc.date, doc.time, doc.etat],
  ]));
}
export function decodeDoc(str) {
  try {
    const [v, title, avoidRows, miroir, blocked, groups, meta = []] = JSON.parse(LZ.decompressFromEncodedURIComponent(str));
    if (![3, 4, 5, 7].includes(v)) return null;
    const { byIdx } = getVenue(!!miroir);
    const id = (i) => { if (!byIdx[i]) throw new Error('place inconnue'); return byIdx[i].id; };
    const d = { title, opts: { avoidRows, miroir: !!miroir }, blocked: unrange(blocked).map(id), seats: {}, date: meta[0], time: meta[1], etat: meta[2], v7: v === 7 };
    d.groups = groups.map(([name, client, n, here, locked, num, x = []]) => {
      const g = { id: uid(), num, name, type: client ? 'client' : 'groupe', n: {}, locked };
      if (v >= 5) Object.assign(g, { here, source: x[0], pay: x[1], seated: x[2], absent: x[3], ref: x[4], note: x[5] }); else g.arrived = here;
      for (const [c, k, where] of v === 3 ? V3_CATS.map((c, i) => [c, n[i], x[i]]) : n) {
        g.n[c] = k;
        unrange(where).forEach((i) => { d.seats[id(i)] = `${g.id}:${c}`; });
      }
      return g;
    });
    return cleanSeance(d);
  } catch { return null; }
}
