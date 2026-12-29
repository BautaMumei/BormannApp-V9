// Planning du personnel. Une personne est reconnue par son nom, comme dans le champ « Personnel » des fiches.
import { ajouterJours, plat } from './activites.js';

const min = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
export const estPour = (e, nom) => (e.personnes || []).some((p) => plat(p) === plat(nom));
export const duree = (e) => { const a = e.montage || e.debut, b = e.demontage || e.fin; if (!a || !b) return 0; const d = min(b) - min(a); return (d > 0 ? d : d + 1440) / 60; };
export const heures = (evts) => Math.round(evts.reduce((t, e) => t + duree(e), 0) * 100) / 100;
// Personne prévue alors qu'elle s'est déclarée absente
export function absences(evts, indispos) {
  const out = [];
  for (const i of indispos) {
    const fin = i.jusquau || i.date;
    for (const e of evts) {
      if (e.date < i.date || e.date > fin || !estPour(e, i.personne)) continue;
      const a = e.montage || e.debut, b = e.demontage || e.fin || a;
      if (i.debut && i.fin && a && (min(b) <= min(i.debut) || min(a) >= min(i.fin))) continue;
      out.push({ e, i });
    }
  }
  return out;
}
export const libres = (personnes, evts, indispos, e) => personnes.filter((p) => !evts.some((x) => x.id !== e.id && x.date === e.date && estPour(x, p.titre) && chevauche(x, e)) && !absences([{ ...e, personnes: [p.titre] }], indispos).length);
function chevauche(x, y) { const f = (e) => { const a = e.montage || e.debut; if (!a) return [0, 1440]; const m = min(a), b = e.demontage || e.fin; return [m, b ? Math.max(min(b), m + 1) : m + 120]; }; const [a, b] = [f(x), f(y)]; return a[0] < b[1] && b[0] < a[1]; }
// Empreinte d'un planning, pour signaler ce qui a changé depuis la dernière lecture
export const trace = (evts) => Object.fromEntries(evts.map((e) => [e.id, [e.date, e.debut, e.fin, e.montage, e.demontage, e.titre].join('|')]));
export function changements(evts, avant) {
  if (!avant) return { neuf: [], modifie: [], retire: 0 };
  const t = trace(evts);
  return { neuf: evts.filter((e) => !(e.id in avant)).map((e) => e.id), modifie: evts.filter((e) => e.id in avant && avant[e.id] !== t[e.id]).map((e) => e.id), retire: Object.entries(avant).filter(([id, v]) => !(id in t) && v.slice(0, 10) >= ajouterJours(new Date().toISOString().slice(0, 10), 0)).length };
}
