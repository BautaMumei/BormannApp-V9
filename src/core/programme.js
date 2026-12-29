// Le spectacle en cours : ses dates, son horaire et ses zones condamnées par défaut.
import { getVenue } from './venue.js';
import { newSeance } from './seance.js';

export const SPECTACLE = { titre: 'ARBRE', heure: '15:00', duree: 120, entracte: 20, fin: '2028-07-31' };

// Dates relevées sur cirquebormann.fr/reserver le 27 décembre 2026 (séance unique à 15 h).
export const SITE_JUSQUAU = '2027-08-15';
const SITE = {
  '2026-12': '26 27 29 30 31', '2027-01': '1 2 3 6 9 10 13 16 17 23 24 27 30 31', '2027-02': '3 6 7 9 10 11 12 13 14 16 17 18 19 20 21 24 27 28', '2027-03': '3 6 7 10 13 14 17 20 24 27 28 31',
  '2027-04': '3 4 6 7 8 9 10 11 13 14 15 16 17 18 21 24 25 28', '2027-05': '1 2 5 6 8 9 12 15 16 19 22 23 26 29 30', '2027-06': '2 5 6 9 12 13 16 19 20 23 26 27 30', '2027-07': '3 4 7 10 11 14 17 18 21 24 25 28 31', '2027-08': '1 4 7 8 11 14 15',
};
// Au-delà, la règle : mercredi, samedi, dimanche, jours fériés, et tous les jours des petites vacances
// de la zone C (Paris). Jamais le lundi, comme sur le site. L'été suit les jours habituels, comme en 2027.
const REPRISE = '2027-09-01';
const VACANCES = [['2027-10-23', '2027-11-07'], ['2027-12-18', '2028-01-02'], ['2028-02-12', '2028-02-27'], ['2028-04-15', '2028-05-01']];
const FERIES = ['2027-11-01', '2027-11-11', '2027-12-25', '2028-01-01', '2028-04-17', '2028-05-01', '2028-05-08', '2028-05-25', '2028-06-05', '2028-07-14', '2028-08-15'];

export function prevu(iso) {
  const j = new Date(`${iso}T12:00`).getDay();
  if (j === 1) return false;
  return j === 0 || j === 3 || j === 6 || FERIES.includes(iso) || VACANCES.some(([a, b]) => iso >= a && iso <= b);
}
export function dates(fin = SPECTACLE.fin) {
  const out = Object.entries(SITE).flatMap(([m, l]) => l.split(' ').map((d) => ({ date: `${m}-${d.padStart(2, '0')}`, site: true })));
  for (const d = new Date(`${REPRISE}T12:00Z`); ; d.setUTCDate(d.getUTCDate() + 1)) {
    const iso = d.toISOString().slice(0, 10);
    if (iso > fin) break;
    if (prevu(iso)) out.push({ date: iso, site: false });
  }
  return out.filter((x) => x.date <= fin);
}

// Zones condamnées pour ARBRE : balcons 1G, 13G et 14 à 16, loges 0G et 0D, devant de la loge 5, gradins arrière.
const ZONES = ['balcon-1G', 'balcon-13G', 'balcon-14G', 'balcon-15G', 'balcon-16G', 'balcon-14D', 'balcon-15D', 'balcon-16D', 'loge-0g', 'loge-0d', 'arriere_gauche', 'arriere_droit'];
export const CONDAMNEES = getVenue().seats.filter((s) => ZONES.includes(s.sector.id) || (s.sector.id === 'loge-5' && s.row === 1)).map((s) => s.id);

// Réglages modifiables, gardés dans la fiche « spectacle » de la base
const remplis = (o) => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v !== null && v !== undefined && v !== ''));
export const reglagesSpectacle = (etat) => ({ ...SPECTACLE, blocked: CONDAMNEES, ...remplis(etat.fiches.spectacle?.data) });
export const idSeance = (date) => `arbre-${date}`;
export const estProgramme = (id) => /^arbre-\d{4}-\d\d-\d\d$/.test(id);
const defaut = (date, site, r) => ({ ...newSeance({ id: idSeance(date), title: r.titre, date, time: r.heure, blocked: r.blocked }), prevision: !site });
export const programme = (r) => dates(r.fin).map(({ date, site }) => ({ ...defaut(date, site, r), virtuel: true }));
// Une séance du programme ne garde dans la base que ce qui a été changé : deux appareils peuvent la
// modifier en même temps, et elle suit les réglages du spectacle pour le reste.
export function completer(id, data, seats, r) {
  const date = id.slice(6), d = { ...defaut(date, date <= SITE_JUSQUAU, r), ...remplis(data) };
  return data.blocked ? d : { ...d, blocked: d.blocked.filter((x) => !seats[x]) };
}
// Ajoute la fiche des séances du programme touchées pour la première fois
export function materialiser(etat, ops) {
  const ids = new Set(ops.map((o) => o.seance || (o.type === 'seance' ? o.id : o.type === 'reservation' ? o.patch?.seance || etat.fiches[o.id]?.data.seance : null)));
  return [...[...ids].filter((id) => id && estProgramme(id) && !etat.fiches[id]).map((id) => ({ op: 'poser', id, type: 'seance', patch: { programme: true } })), ...ops];
}
