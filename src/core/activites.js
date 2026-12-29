// Calendrier : rassemble séances, activités et soins déjà enregistrés, et repère les conflits.
import { ACTIVITES, TYPES } from './types.js';
import { entretiens } from './technique.js';
import { nameOf, sum } from './seance.js';

export const plat = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export const COULEURS = { seance: '#e2414f', soin: '#f2a35c', entretien: '#4aa3c7', ...Object.fromEntries(ACTIVITES.map((k) => [k, TYPES[k].couleur])) };
export const NOMS = { seance: 'Séances', soin: 'Soins des animaux', entretien: 'Entretien du matériel', ...Object.fromEntries(ACTIVITES.map((k) => [k, TYPES[k].titre])) };

// Le spectacle dure environ 2 h, entracte compris
const finDe = (h) => `${String((+h.slice(0, 2) + 2) % 24).padStart(2, '0')}${h.slice(2)}`;
export function agenda(liste, docs) {
  const out = docs.map((d) => ({ id: d.id, type: 'seance', date: d.date, debut: d.time, fin: d.time ? finDe(d.time) : '', titre: d.title || 'Spectacle', prevision: !!(d.prevision && d.virtuel), pax: d.groups.reduce((t, g) => t + sum(g.n), 0), nom: nameOf(d), personnes: d.personnes || [], materiel: [] }));
  for (const type of ACTIVITES) for (const f of liste(type)) if (f.date && f.statut !== 'Annulé') out.push({ ...f, type, personnes: f.personnes || [], materiel: f.materiel || [] });
  const animaux = Object.fromEntries(liste('animal').map((a) => [a.id, a.titre]));
  for (const s of liste('soin')) {
    const qui = animaux[s.animal];
    if (!qui) continue;
    if (s.date) out.push({ ...s, type: 'soin', titre: `${qui} : ${s.titre}`, personnes: [], materiel: [] });
    if (s.rappel) out.push({ id: `${s.id}-rappel`, animal: s.animal, type: 'soin', date: s.rappel, debut: '', titre: `Rappel, ${qui} : ${s.titre}`, rappelDe: true, personnes: [], materiel: [] });
  }
  for (const { e, date } of entretiens(liste)) out.push({ id: `${e.id}-entretien`, equipement: e.id, type: 'entretien', date, debut: '', titre: `Entretien : ${e.titre}`, personnes: [], materiel: [] });
  return out.sort((a, b) => (a.date + (a.debut || '')).localeCompare(b.date + (b.debut || '')));
}

const minutes = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
const plage = (e) => { const d = e.montage || e.debut; if (!d) return [0, 1440]; const a = minutes(d); const f = e.demontage || e.fin; const b = f ? minutes(f) : a + 120; return [a, b > a ? b : b + 1440]; };
// Même personne ou même matériel à deux endroits au même moment
export function conflits(evts) {
  const out = [];
  const jours = {};
  for (const e of evts) if (e.personnes.length || e.materiel.length) (jours[e.date] ||= []).push(e);
  for (const l of Object.values(jours)) {
    for (let i = 0; i < l.length; i++) {
      for (let j = i + 1; j < l.length; j++) {
        const [a, b] = [plage(l[i]), plage(l[j])];
        if (a[0] >= b[1] || b[0] >= a[1]) continue;
        for (const k of ['personnes', 'materiel']) for (const x of l[i][k]) if (l[j][k].some((y) => plat(y) === plat(x))) out.push({ quoi: x, genre: k, date: l[i].date, a: l[i], b: l[j] });
      }
    }
  }
  return out;
}
export const ajouterJours = (iso, n) => { const d = new Date(`${iso}T12:00`); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const lundi = (iso) => ajouterJours(iso, -((new Date(`${iso}T12:00`).getDay() + 6) % 7));
export function grilleMois(iso) {
  const debut = lundi(`${iso.slice(0, 7)}-01`);
  const jours = Array.from({ length: 42 }, (_, i) => ajouterJours(debut, i));
  return jours[35].slice(0, 7) === iso.slice(0, 7) ? jours : jours.slice(0, 35);
}
export const aCommander = (articles) => articles.filter((a) => a.genre !== 'Équipement réutilisable' && a.seuil !== undefined && a.seuil !== null && a.seuil !== '' && (+a.quantite || 0) <= +a.seuil);
