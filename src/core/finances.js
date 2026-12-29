// Recettes et fréquentation, calculées à partir des fiches existantes. Rien n'est saisi deux fois.
import { CATS, LINES } from './venue.js';
import { SOURCES, linesOf, sum } from './seance.js';
import { parActivite } from './commerce.js';
import { ACTIVITES, TYPES } from './types.js';

export const tarifsDefaut = () => ({ prix: Object.fromEntries(Object.entries(CATS).map(([k, c]) => [k, c.price])), commissions: {} });
export const lireTarifs = (fiches) => { const d = fiches.tarifs?.data || {}, t = tarifsDefaut(); return { prix: { ...t.prix, ...d.prix }, commissions: { ...d.commissions } }; };
const nb = (v) => (v === '' || v === null || v === undefined ? null : +v);

export function montantDe(g, tarifs) {
  return nb(g.montant) ?? linesOf(g).reduce((t, c) => t + g.n[c] * tarifs.prix[LINES[c].cat], 0);
}
// Une ligne par réservation, activité ou vente : brut, commission, encaissé, à percevoir
export function mouvements(docs, liste, tarifs) {
  const out = [];
  for (const d of docs) {
    for (const g of d.groups) {
      const n = sum(g.n);
      if (!n) continue;
      const total = montantDe(g, tarifs), rembourse = nb(g.rembourse) || 0, paye = g.pay !== 'non';
      // Non réglé et absent : ce n'est plus une somme attendue
      const brut = paye ? total : (total * (d.etat === 'terminee' ? g.here : n - g.absent)) / n;
      const commission = paye ? ((total - rembourse) * (+tarifs.commissions[g.source] || 0)) / 100 : 0;
      const cats = linesOf(g).map((c) => LINES[c].cat);
      out.push({ date: d.date, seance: d.id, activite: 'Spectacles', source: SOURCES[g.source].label, categorie: new Set(cats).size > 1 ? 'Plusieurs' : CATS[cats[0]].label,
        brut, rembourse, commission, encaisse: paye ? total - rembourse - commission : 0, reste: paye ? 0 : brut });
    }
  }
  // Activité suivie par devis ou facture : on prend ces montants et pas ceux de la fiche, pour ne rien compter deux fois
  const suivies = new Set();
  for (const c of parActivite(liste)) {
    const f = c.source && liste(c.source.type).find((x) => x.id === c.source.id);
    if (c.source) suivies.add(c.source.id);
    const activite = (c.source && TYPES[c.source.type]?.recette) || c.activite || 'Autres factures';
    out.push({ date: f?.date || c.date, activite, source: activite, categorie: '', brut: c.total, rembourse: 0, commission: 0, encaisse: c.encaisse, reste: Math.max(0, c.total - c.encaisse) });
  }
  for (const type of ACTIVITES) {
    if (!TYPES[type].recette) continue;
    for (const f of liste(type)) {
      const t = nb(f.tarif) || 0;
      if (!t || f.statut !== 'Confirmé' || suivies.has(f.id)) continue;
      const acompte = Math.min(t, nb(f.acompte) || 0);
      const recu = f.paiement === 'Payé' || f.paiement === 'Remboursé' ? t : f.paiement === 'Acompte versé' ? acompte : 0;
      const rembourse = f.paiement === 'Remboursé' ? t : 0;
      out.push({ date: f.date, activite: TYPES[type].recette, source: 'Direct', categorie: '', brut: t, rembourse, commission: 0, encaisse: recu - rembourse, reste: t - recu });
    }
  }
  for (const v of liste('vente')) out.push({ date: v.date, activite: 'Ventes annexes', source: v.genre, categorie: '', brut: nb(v.tarif) || 0, rembourse: 0, commission: 0, encaisse: nb(v.tarif) || 0, reste: 0 });
  return out;
}
const SOMMES = ['brut', 'rembourse', 'commission', 'encaisse', 'reste'];
export const totaliser = (l) => Object.fromEntries(SOMMES.map((k) => [k, l.reduce((t, x) => t + x[k], 0)]));
export function regrouper(l, cle) {
  const m = new Map();
  for (const x of l) { const k = cle(x); if (k) (m.get(k) || m.set(k, []).get(k)).push(x); }
  return [...m].map(([nom, x]) => ({ nom, ...totaliser(x) }));
}
export const semaineDe = (iso) => { const d = new Date(`${iso}T12:00Z`); d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7)); const a = d.getUTCFullYear(); return `${a}, semaine ${String(Math.ceil(((d - Date.UTC(a, 0, 1)) / 864e5 + 1) / 7)).padStart(2, '0')}`; };

export function frequentation(docs, capacite) {
  const finies = docs.filter((d) => d.etat === 'terminee' && d.groups.length);
  const mesure = (gs) => { const reserve = gs.reduce((t, g) => t + sum(g.n), 0), venus = gs.reduce((t, g) => t + g.here, 0); return { reserve, venus, presence: reserve ? venus / reserve : null }; };
  const tous = finies.flatMap((d) => d.groups.map((g) => ({ ...g, d })));
  const par = (cle) => { const m = {}; for (const g of tous) (m[cle(g)] ||= []).push(g); return Object.entries(m).map(([nom, gs]) => ({ nom, ...mesure(gs), seances: new Set(gs.map((g) => g.d.id)).size })); };
  return {
    seances: finies.map((d) => ({ d, ...mesure(d.groups), remplissage: d.groups.reduce((t, g) => t + g.here, 0) / capacite })).sort((a, b) => (a.d.date + a.d.time).localeCompare(b.d.date + b.d.time)),
    total: mesure(tous), sources: par((g) => SOURCES[g.source].label),
    jours: par((g) => new Date(`${g.d.date}T12:00`).toLocaleDateString('fr-FR', { weekday: 'long' })), heures: par((g) => (g.d.time ? g.d.time.replace(':', ' h ') : 'Sans heure')),
    categories: par((g) => CATS[LINES[linesOf(g)[0]]?.cat]?.label || 'Sans catégorie'),
  };
}
// Purement informatif. Rien n'est calculé sans au moins 3 séances terminées pour cette origine.
export function estimer(doc, docs) {
  const f = frequentation(docs.filter((d) => d.id !== doc.id), 1);
  let total = 0, sur = 0;
  for (const g of doc.groups) {
    const n = sum(g.n), s = f.sources.find((x) => x.nom === SOURCES[g.source].label);
    if (s?.seances >= 3) { total += n * s.presence; sur += n; } else total += n;
  }
  return sur ? { venus: Math.round(total), base: sur } : null;
}
