// Moteur de données. L'application travaille sur une copie locale et décrit chaque changement
// par une liste d'opérations ; ce sont elles qui partent vers la base partagée.
//   poser    { id, type, patch, retablir? }   crée une fiche ou modifie seulement les champs donnés
//   effacer  { id, type }                     corbeille
//   purger   { id, type }                     effacement définitif
//   placer   { seance, place, valeur, avant } valeur = « réservation:ligne »
//   liberer  { seance, place, avant }

import { completer, reglagesSpectacle } from './programme.js';

export const vide = () => ({ seq: 0, fiches: {}, plans: {} });
const pareil = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);

export function appliquer(base, ops) {
  const fiches = { ...base.fiches }, plans = { ...base.plans };
  for (const o of [...ops].sort((a, b) => (a.op !== 'liberer') - (b.op !== 'liberer'))) {
    if (o.op === 'poser') {
      const f = fiches[o.id];
      fiches[o.id] = { id: o.id, type: f?.type || o.type, data: { ...f?.data, ...o.patch }, supprimee: false };
    } else if (o.op === 'effacer') { if (fiches[o.id]) fiches[o.id] = { ...fiches[o.id], supprimee: true }; } else if (o.op === 'purger') delete fiches[o.id];
    else {
      const p = (plans[o.seance] = { ...plans[o.seance] });
      if (o.op === 'placer') p[o.place] = o.valeur; else delete p[o.place];
    }
  }
  return { ...base, fiches, plans };
}
// Fusionne la réponse de la base
// Fiches réservées à la gestion : la base ne les envoie qu'aux appareils qui ont le code gestion
export const RESERVES = ['client', 'prestation', 'entite', 'devis', 'facture', 'reglement', 'depense'];
export const sansReserve = (base) => (Object.values(base.fiches).some((f) => RESERVES.includes(f.type)) ? { ...base, fiches: Object.fromEntries(Object.entries(base.fiches).filter(([, f]) => !RESERVES.includes(f.type))) } : base);
export function recevoir(base0, r) {
  let base = base0;
  if (r.gestion !== undefined) {
    if (!r.gestion) base = sansReserve(base);
    if (base.gestion !== r.gestion || base.gestionPrete !== r.gestion_prete) base = { ...base, gestion: r.gestion, gestionPrete: r.gestion_prete };
  }
  if (!r.fiches.length && !Object.keys(r.plans).length) return base;
  const fiches = { ...base.fiches };
  for (const f of r.fiches) { if (f.type === 'purge') delete fiches[f.id]; else fiches[f.id] = f; }
  return { ...base, seq: Math.max(base.seq, r.seq), fiches, plans: { ...base.plans, ...r.plans } };
}

/* ---------- séances : passage entre fiches et objet « séance » des règles de placement ---------- */
const HORS = new Set(['id', 'groups', 'seats', 'updated', 'virtuel', 'prevision']);
export function composer(etat, id, reservations = null) {
  const s = etat.fiches[id];
  if (!s || s.supprimee || s.type !== 'seance') return null;
  const groups = (reservations || Object.values(etat.fiches).filter((f) => f.type === 'reservation' && f.data.seance === id && !f.supprimee)).map(({ id: gid, data }) => ({ ...data, id: gid }));
  const ids = new Set(groups.map((g) => g.id));
  const seats = Object.fromEntries(Object.entries(etat.plans[id] || {}).filter(([, v]) => ids.has(v.split(':')[0])).sort(([a], [b]) => (a < b ? -1 : 1)));
  const data = s.data.programme ? completer(id, s.data, seats, reglagesSpectacle(etat)) : s.data;
  return { ...data, id, groups: groups.sort((a, b) => a.num - b.num || (a.id < b.id ? -1 : 1)), seats };
}
// programme : séances prévues par le calendrier. Elles n'entrent dans la base qu'à la première modification.
export function composerTout(etat, programme = []) {
  const par = {};
  for (const f of Object.values(etat.fiches)) if (f.type === 'reservation' && !f.supprimee) (par[f.data.seance] ||= []).push(f);
  return Object.values(etat.fiches).filter((f) => f.type === 'seance' && !f.supprimee && !f.data.annulee).map((f) => composer(etat, f.id, par[f.id] || [])).concat(programme.filter((p) => !etat.fiches[p.id]));
}
const difference = (avant, apres) => {
  const patch = {};
  for (const k of new Set([...Object.keys(avant || {}), ...Object.keys(apres)])) if (!HORS.has(k) && !pareil(avant?.[k], apres[k])) patch[k] = apres[k] ?? null;
  return patch;
};
// Opérations qui mènent d'une séance à une autre
export function comparer(avant, apres) {
  const ops = [];
  const p = difference(avant, apres);
  if (!avant || Object.keys(p).length) ops.push({ op: 'poser', id: apres.id, type: 'seance', patch: p });
  const vieux = new Map((avant?.groups || []).map((g) => [g.id, g]));
  for (const g of apres.groups) {
    const v = vieux.get(g.id);
    vieux.delete(g.id);
    if (v === g) continue;
    const q = difference(v, g);
    if (!v) ops.push({ op: 'poser', id: g.id, type: 'reservation', patch: { ...q, seance: apres.id }, retablir: true });
    else if (Object.keys(q).length) ops.push({ op: 'poser', id: g.id, type: 'reservation', patch: q });
  }
  for (const id of vieux.keys()) ops.push({ op: 'effacer', id, type: 'reservation' });
  const a = avant?.seats || {}, b = apres.seats;
  for (const k in a) if (!b[k]) ops.push({ op: 'liberer', seance: apres.id, place: k, avant: a[k] });
  for (const k in b) if (a[k] !== b[k]) ops.push({ op: 'placer', seance: apres.id, place: k, valeur: b[k], avant: a[k] || null });
  return ops;
}

/* ---------- file d'envoi ---------- */
// distant : { ecrire(ops), lire(depuis) }. Sans distant, tout reste sur l'appareil.
export class Magasin {
  constructor({ base = vide(), file = [], distant = null, surChangement = () => {}, surConflit = () => {} } = {}) {
    Object.assign(this, { base, file, distant, surChangement, surConflit, statut: distant ? 'attente' : 'local', occupe: null, derniere: null });
    this.calculer();
  }
  calculer() { this.vue = this.file.reduce((e, l) => appliquer(e, l), this.base); }
  publier() { this.calculer(); this.surChangement(this); }
  agir(ops) {
    if (!ops.length) return;
    if (this.distant) this.file = [...this.file, ops]; else this.base = appliquer(this.base, ops);
    this.publier();
    if (this.distant) this.synchroniser();
  }
  // Après l'ouverture de la gestion, on relit tout ; après la fermeture, rien de réservé ne reste ici
  async gestion(ouverte) {
    if (this.occupe) await this.occupe;
    this.base = ouverte ? { ...this.base, seq: 0 } : { ...sansReserve(this.base), gestion: false };
    this.publier();
    return this.synchroniser();
  }
  synchroniser() {
    if (!this.distant) return Promise.resolve();
    if (this.occupe) { this.encore = true; return this.occupe; }
    this.occupe = this.tour().finally(() => { this.occupe = null; if (this.encore) { this.encore = false; this.synchroniser(); } });
    return this.occupe;
  }
  async tour() {
    const avant = [this.base, this.file, this.statut];
    try {
      let envoye = false;
      while (this.file.length) {
        const lot = this.file[0];
        const r = await this.distant.ecrire(lot);
        if (r.ok) { this.base = appliquer(this.base, lot); envoye = true; }
        this.file = this.file.slice(1);
        if (!r.ok) { this.surConflit(r.conflit || r.erreur, lot); this.publier(); }
      }
      this.base = recevoir(this.base, await this.distant.lire(this.base.seq));
      this.statut = 'en_ligne';
      this.derniere = Date.now();
      if (envoye) this.distant.signaler?.();
    } catch (e) {
      this.statut = e?.session ? 'session' : 'hors_ligne';
    }
    // Rien de neuf : on évite de redessiner l'écran à chaque vérification
    if (avant[0] !== this.base || avant[1] !== this.file || avant[2] !== this.statut) this.publier();
  }
}
