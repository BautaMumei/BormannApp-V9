// Matériel du cirque : pannes, entretiens et listes de contrôle
import { today } from './seance.js';

export const ajouterMois = (iso, n) => { const [a, m, j] = iso.split('-').map(Number), d = new Date(a, m - 1 + n, 1), fin = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(Math.min(j, fin)).padStart(2, '0')}`; };
// Prochain entretien : calculé depuis le dernier entretien terminé, sinon depuis la date de la fiche
export function prochain(e, interventions) {
  if (!+e.tousLes) return e.prochain || '';
  const faits = interventions.filter((i) => i.equipement === e.id && ['Entretien', 'Contrôle'].includes(i.genre) && i.statut === 'Terminée').map((i) => i.date).sort();
  const dernier = [faits.at(-1), e.dernier].filter(Boolean).sort().at(-1);
  return dernier ? ajouterMois(dernier, +e.tousLes) : e.prochain || today();
}
export const pannes = (interventions) => interventions.filter((i) => i.genre === 'Panne' && i.statut !== 'Terminée');
export const entretiens = (liste) => { const l = liste('intervention'); return liste('equipement').filter((e) => e.etat !== 'Sorti du parc').map((e) => ({ e, date: prochain(e, l) })).filter((x) => x.date).sort((a, b) => a.date.localeCompare(b.date)); };
