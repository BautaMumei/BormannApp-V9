// Lecture des listes de réservation, sans intelligence artificielle ni envoi du fichier à un serveur.
// extraire() ouvre le PDF ; le reste travaille sur des morceaux de texte { t, x, y, w } et se teste sans PDF.
import { SOURCES, addReservations, describeN, editReservation, seatsOf, sum } from './seance.js';
import { parseList } from './parse.js';

export async function extraire(fichier) {
  const pdf = await import('pdfjs-dist');
  pdf.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href;
  const doc = await pdf.getDocument({ data: new Uint8Array(await fichier.arrayBuffer()), isEvalSupported: false }).promise;
  const lignes = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const { items } = await page.getTextContent();
    lignes.push(...enLignes(items.filter((i) => i.str?.trim()).map((i) => ({ t: i.str.trim(), x: i.transform[4], y: i.transform[5], w: i.width }))));
  }
  return lignes;
}
export function enLignes(morceaux) {
  const lignes = [];
  for (const m of [...morceaux].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const l = lignes.find((q) => Math.abs(q.y - m.y) < 3);
    if (l) l.m.push(m); else lignes.push({ y: m.y, m: [m] });
  }
  return lignes.map((l) => l.m.sort((a, b) => a.x - b.x));
}

const plat = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const texte = (l) => l.map((m) => m.t).join(' ');
const REVENDEURS = [['fnac', /fnac|france ?billet/], ['ticketmaster', /ticket ?master/], ['ticketac', /ticketac/], ['billetreduc', /billet ?-?reduc/], ['site', /cirquebormann|site officiel/]];
const MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
const COLONNES = {
  prenom: /^prenom/, nom: /^(nom|client|spectateur|titulaire|acheteur|beneficiaire|porteur)/, ref: /^(n[°ºo]\s*(de\s*)?(commande|resa|reservation|dossier|billet)?$|commande|reservation|ref|dossier|numero|n°|code)/,
  qte: /^(qte|quantite|nb|nbre|nombre|places|billets)/, adultes: /^adulte/, enfants: /^enfant/, cat: /^(categorie|cat\b|zone|tarif|type|placement|emplacement)/, montant: /^(montant|prix|total|ttc)/, statut: /^(statut|etat)/,
};
const categorie = (s) => {
  const p = plat(s);
  if (/\bloges?\b/.test(p)) return 'loge';
  if (/balcon/.test(p)) return 'balcon';
  if (/face/.test(p)) return 'face';
  if (/cote|lateral/.test(p)) return 'cote';
  const prix = p.match(/(\d+)(?:[.,]00)?\s*(?:€|eur)/);
  return prix ? { 45: 'loge', 35: 'face', 25: 'cote', 15: 'balcon' }[prix[1]] || null : null;
};
const montant = (s) => { const m = s.replace(/\s/g, '').match(/(\d+)(?:[.,](\d{1,2}))?/); return m ? +`${m[1]}.${m[2] || 0}` : null; };

export function reconnaitre(lignes) {
  const tout = plat(lignes.map(texte).join('\n'));
  const source = REVENDEURS.find(([, re]) => re.test(tout))?.[0] || null;
  let date = null;
  const a = tout.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](20\d\d)\b/), b = tout.match(new RegExp(`\\b(\\d{1,2})(?:er)? (${MOIS.join('|')}) (20\\d\\d)`));
  if (b) date = [b[3], MOIS.indexOf(b[2]) + 1, b[1]]; else if (a) date = [a[3], a[2], a[1]];
  const h = tout.match(/\b([01]?\d|2[0-3])\s?[h:]\s?([0-5]\d)?\b(?!\d)/);
  return { source, date: date ? date.map((x) => String(x).padStart(2, '0')).join('-') : null, heure: h ? `${h[1].padStart(2, '0')}:${h[2] || '00'}` : null };
}
export function interpreter(lignes) {
  const info = reconnaitre(lignes);
  const rows = [], ignorees = [];
  let cols = null;
  for (const l of lignes) {
    const tetes = l.map((m) => [Object.keys(COLONNES).find((k) => COLONNES[k].test(plat(m.t))), m]).filter(([k]) => k);
    if (new Set(tetes.map(([k]) => k)).size >= 2 && tetes.length >= l.length * 0.6 && tetes.some(([k]) => k === 'nom' || k === 'ref')) { cols = tetes.map(([k, m]) => ({ k, x: m.x, c: m.x + m.w / 2, f: m.x + m.w })); continue; }
    const brut = texte(l), p = plat(brut);
    if (!cols) { if (/\d/.test(p)) { const r = ligneLibre(brut); if (r) rows.push(r); else ignorees.push(brut); } continue; }
    const v = {};
    for (const m of l) {
      // Colonne la plus proche, que le texte soit aligné à gauche, au centre ou à droite
      const c = cols.reduce((x, y) => (ecart(m, y) < ecart(m, x) ? y : x));
      v[c.k] = v[c.k] ? `${v[c.k]} ${m.t}` : m.t;
    }
    const nom = [v.prenom, v.nom].filter(Boolean).join(' ').trim();
    if (/^(total|sous-total|page\b|nombre de)/.test(p) || (!v.ref && !v.qte && !v.adultes) || !nom) { if (p.length > 3) ignorees.push(brut); continue; }
    const n = (k) => (v[k] && /\d+/.test(v[k]) ? +v[k].match(/\d+/)[0] : 0);
    const detail = n('adultes') + n('enfants');
    rows.push({ nom, ref: (v.ref || '').replace(/^n[°ºo]\s*/i, ''), n: n('qte') || detail || 1, sansNombre: !n('qte') && !detail, cat: categorie(v.cat || '') || categorie(brut), montant: v.montant ? montant(v.montant) : null,
      note: detail ? `${n('adultes')} adultes, ${n('enfants')} enfants` : '', annule: /annul|rembours/.test(p) });
  }
  return { ...info, rows: fusionner(rows), ignorees };
}
const ecart = (m, c) => Math.min(Math.abs(m.x - c.x), Math.abs(m.x + m.w / 2 - c.c), Math.abs(m.x + m.w - c.f));
function ligneLibre(brut) {
  const { groups } = parseList(brut);
  if (groups.length === 1 && groups[0].name) { const [[cat, n]] = Object.entries(groups[0].n); return { nom: groups[0].name, ref: '', n, cat, montant: null, note: '', annule: /annul/.test(plat(brut)) }; }
  return null;
}
// Beaucoup de listes ont une ligne par billet : même numéro, même nom, même catégorie = une réservation
function fusionner(rows) {
  const m = new Map();
  for (const r of rows) {
    const k = `${r.ref}|${plat(r.nom)}|${r.cat}|${r.annule}`;
    const v = r.ref && m.get(k);
    if (v) { v.n += r.n; if (r.montant !== null) v.montant = (v.montant || 0) + r.montant; } else m.set(r.ref ? k : Symbol(k), { ...r });
  }
  return [...m.values()];
}

// Compare la liste lue avec les réservations déjà dans la séance. Ne supprime jamais rien.
export function rapprocher(doc, rows, source) {
  const libres = new Set(doc.groups.filter((g) => g.source === source).map((g) => g.id));
  const lignes = rows.map((r) => {
    const memes = doc.groups.filter((g) => libres.has(g.id));
    const g = (r.ref && memes.find((x) => x.ref === r.ref && (!r.cat || x.n[r.cat]))) || (r.ref && memes.find((x) => x.ref === r.ref)) || memes.find((x) => (!r.ref || !x.ref) && plat(x.name) === plat(r.nom));
    if (g) libres.delete(g.id);
    if (r.annule) return { r, g, etat: g ? 'annule' : 'annule_inconnu' };
    if (!g) return { r, etat: 'nouveau' };
    const change = sum(g.n) !== r.n || (r.cat && !Object.keys(g.n).some((c) => g.n[c] && (c === r.cat)) && Object.keys(g.n).length === 1);
    return { r, g, etat: change ? 'modifie' : 'identique', avant: describeN(g.n) };
  });
  return { lignes, disparues: doc.groups.filter((g) => libres.has(g.id) && g.importe) };
}
export function importer(doc, venue, lignes, source, placer = true) {
  let d = doc;
  for (const { r, g, etat } of lignes) if (etat === 'modifie' && r.cat) d = editReservation(d, venue, d.groups.find((x) => x.id === g.id), { n: { [r.cat]: r.n }, ...(r.montant !== null ? { montant: r.montant } : {}) });
  const neufs = lignes.filter((l) => l.etat === 'nouveau' && l.r.cat && l.r.n > 0).map(({ r }) => ({ name: r.nom, ref: r.ref, note: r.note, montant: r.montant, importe: true, source, pay: SOURCES[source].pay, n: { [r.cat]: r.n } }));
  if (neufs.length) d = addReservations(d, venue, neufs, { place: placer }).doc;
  return { doc: d, ajoutees: neufs.length, modifiees: lignes.filter((l) => l.etat === 'modifie' && l.r.cat).length, places: seatsOf };
}
