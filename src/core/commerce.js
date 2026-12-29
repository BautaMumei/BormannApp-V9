// Devis, factures, avoirs et règlements. Tous les prix sont hors taxes ; la TVA se calcule par taux.
import { ajouterJours } from './activites.js';
import { today } from './seance.js';

export const TAUX = [20, 10, 5.5, 2.1, 0];
export const r2 = (x) => Math.round((x + Number.EPSILON * Math.sign(x)) * 100) / 100;
const nb = (v) => +String(v ?? 0).replace(',', '.') || 0;
export const ligneHT = (l) => r2(nb(l.q) * nb(l.pu) * (1 - nb(l.r) / 100));

// Totaux par taux, remise générale comprise
export function calcul(d) {
  const par = {};
  for (const l of d.lignes || []) par[nb(l.tva)] = (par[nb(l.tva)] || 0) + ligneHT(l);
  const k = 1 - nb(d.remise) / 100;
  const taux = Object.entries(par).map(([t, b]) => { const ht = r2(b * k); return { taux: +t, ht, tva: r2((ht * +t) / 100) }; }).sort((a, b) => b.taux - a.taux);
  const brut = r2(Object.values(par).reduce((x, y) => x + y, 0)), ht = r2(taux.reduce((s, t) => s + t.ht, 0)), tva = r2(taux.reduce((s, t) => s + t.tva, 0));
  return { taux, brut, remise: r2(brut - ht), ht, tva, ttc: r2(ht + tva) };
}
const lignesParTaux = (d, k, titre) => calcul(d).taux.filter((t) => t.ht).map((t) => ({ t: `${titre} (TVA ${String(t.taux).replace('.', ',')} %)`, q: 1, pu: r2(t.ht * k), tva: t.taux, r: 0 }));
const socle = (d) => ({ client: d.client, entite: d.entite, source: d.source || null, activite: d.activite || '', titre: d.titre, datePrestation: d.datePrestation || '', remise: 0 });

export const numeroDevis = (id, date) => `D${date.replace(/-/g, '').slice(2)}-${id.slice(0, 4).toUpperCase()}`;
export const factureAcompte = (devis, pct) => ({ ...socle(devis), genre: 'acompte', devis: devis.id, lignes: lignesParTaux(devis, pct / 100, `Acompte de ${pct} % sur le devis ${devis.numero}`) });
// Facture finale : tout le devis, moins les acomptes déjà facturés. Rien n'est compté deux fois.
export function factureFinale(devis, acomptes = []) {
  const lignes = devis.lignes.map((l) => ({ ...l }));
  if (nb(devis.remise)) for (const t of calcul({ ...devis, remise: 0 }).taux) lignes.push({ t: `Remise de ${devis.remise} % (TVA ${String(t.taux).replace('.', ',')} %)`, q: 1, pu: -r2((t.ht * nb(devis.remise)) / 100), tva: t.taux, r: 0 });
  for (const a of acomptes) lignes.push(...lignesParTaux(a, -1, `Acompte déjà facturé, ${a.numero}`));
  return { ...socle(devis), genre: 'facture', devis: devis.id, lignes };
}
export const avoirDe = (f) => ({ ...socle(f), genre: 'avoir', origine: f.id, devis: f.devis || null, titre: `Avoir sur la facture ${f.numero}`, lignes: [...f.lignes.map((l) => ({ ...l, pu: -nb(l.pu) }))], remise: f.remise || 0 });

export const statutDevis = (d) => (d.statut === 'Envoyé' && d.validite && d.validite < today() ? 'Expiré' : d.statut || 'Brouillon');
export const STATUTS_DEVIS = ['Brouillon', 'Envoyé', 'Accepté', 'Refusé', 'Expiré'];
export const STATUTS_FACTURE = ['Brouillon', 'À payer', 'En partie', 'En retard', 'Payée', 'Annulée', 'Avoir'];
export const GENRES = { facture: 'Facture', acompte: 'Facture d’acompte', avoir: 'Avoir' };

export function soldeDe(f, factures, reglements) {
  const ttc = calcul(f).ttc;
  const regle = r2(reglements.filter((r) => r.facture === f.id).reduce((t, r) => t + nb(r.montant), 0));
  const avoirs = r2(factures.filter((a) => a.genre === 'avoir' && a.origine === f.id && a.numero).reduce((t, a) => t - calcul(a).ttc, 0));
  const reste = f.genre === 'avoir' ? 0 : r2(ttc - avoirs - regle);
  const statut = !f.numero ? 'Brouillon' : f.genre === 'avoir' ? 'Avoir' : reste <= 0.004 ? (avoirs >= ttc - 0.004 && ttc > 0 ? 'Annulée' : 'Payée') : f.echeance && f.echeance < today() ? 'En retard' : regle || avoirs ? 'En partie' : 'À payer';
  return { ttc, regle, avoirs, reste, statut };
}
// Dès qu'une société est en mode réel, les documents d'essai sortent des totaux
export function reels(liste) {
  const ent = liste('entite'), vrai = ent.some((e) => e.mode === 'Réel');
  const garde = (x) => !vrai || (x.numero && x.genre ? !x.numero.startsWith('ESSAI-') : ent.find((e) => e.id === x.entite)?.mode === 'Réel');
  const factures = liste('facture').filter(garde), ids = new Set(factures.map((f) => f.id));
  return { factures, devis: liste('devis').filter(garde), reglements: liste('reglement').filter((r) => ids.has(r.facture)) };
}
export function synthese(liste, garde) {
  const { factures, devis, reglements } = reels(liste);
  const emises = factures.filter((f) => f.numero), soldes = emises.map((f) => ({ f, ...soldeDe(f, factures, reglements) }));
  const somme = (l, k) => r2(l.reduce((t, x) => t + k(x), 0)), dans = soldes.filter((x) => garde(x.f.emise));
  const ouverts = devis.filter((d) => statutDevis(d) === 'Accepté').map((d) => ({ d, reste: r2(calcul(d).ttc - somme(emises.filter((f) => f.devis === d.id && f.genre !== 'avoir'), (f) => calcul(f).ttc)) }));
  return {
    factureHT: somme(dans, (x) => calcul(x.f).ht), factureTTC: somme(dans, (x) => x.ttc), encaisse: somme(reglements.filter((r) => garde(r.date)), (r) => nb(r.montant)),
    acomptes: somme(dans.filter((x) => x.f.genre === 'acompte'), (x) => x.ttc), avoirs: -somme(dans.filter((x) => x.f.genre === 'avoir'), (x) => x.ttc),
    impayes: soldes.filter((x) => x.reste > 0.004).sort((a, b) => (a.f.echeance || '').localeCompare(b.f.echeance || '')), reste: somme(soldes, (x) => Math.max(0, x.reste)),
    retard: somme(soldes.filter((x) => x.statut === 'En retard'), (x) => x.reste), prevision: somme(ouverts, (x) => Math.max(0, x.reste)), devisEnvoyes: somme(devis.filter((d) => statutDevis(d) === 'Envoyé'), (d) => calcul(d).ttc),
  };
}
// Activités suivies par devis ou facture : leur montant vient d'ici, plus de la fiche de l'activité
export function parActivite(liste) {
  const { factures, devis, reglements } = reels(liste);
  const m = {};
  const case_ = (x) => { const id = x.source?.id || `seule-${x.devis || x.id}`; return (m[id] ||= { id, source: x.source, activite: x.activite, total: 0, facture: 0, encaisse: 0, date: x.datePrestation || x.emise || x.date }); };
  for (const d of devis) if (statutDevis(d) === 'Accepté') { const c = case_({ ...d, devis: d.id }); c.total += calcul(d).ttc; c.accord = true; }
  for (const f of factures) if (f.numero) { const c = case_(f), t = calcul(f).ttc; c.facture += t; if (f.genre === 'avoir') c.avoir = (c.avoir || 0) - t; c.encaisse += reglements.filter((r) => r.facture === f.id).reduce((s, r) => s + nb(r.montant), 0); }
  return Object.values(m).map((c) => ({ ...c, total: r2(c.accord ? Math.max(c.total - (c.avoir || 0), c.facture) : c.facture) }));
}
// Ce qu'il manque pour émettre
export function manques(f, client, entite) {
  const out = [];
  if (!client) out.push('un client'); else if (!client.adresse) out.push('l’adresse du client');
  if (!entite) out.push('votre société'); else { if (!entite.adresse) out.push('l’adresse de votre société'); if (!entite.siren) out.push('le SIREN de votre société'); }
  if (client && client.genre !== 'Particulier' && !client.siren) out.push('le SIREN du client');
  if (!f.lignes?.length) out.push('au moins une ligne');
  if (!f.datePrestation) out.push('la date de la prestation');
  if (f.genre !== 'avoir' && !f.echeance) out.push('la date de paiement');
  return out;
}
// Lignes proposées à partir de la fiche d'une activité et du catalogue
export function lignesDepuis(type, f, catalogue, recette) {
  const n = +f.pax || 1, l = catalogue.filter((p) => p.activite === recette).map((p) => ({ t: p.titre, q: p.unite === 'Par participant' ? n : 1, pu: +p.prix || 0, tva: nb(p.tva), r: 0 }));
  return l.length ? l : [{ t: [f.formule || f.genre || recette, f.titre].filter(Boolean).join(', '), q: 1, pu: +f.tarif || 0, tva: 20, r: 0 }];
}
export const echeanceDe = (e) => ajouterJours(today(), nb(e?.delai ?? 30));
