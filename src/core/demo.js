// Données entièrement fictives, pour essayer l'application sans aucun vrai nom.
import { comparer } from './moteur.js';
import { ajouterJours } from './activites.js';
import { addReservations, newSeance, setHere, setPay, setSeated, sum, today, uid } from './seance.js';
import { CONDAMNEES } from './programme.js';
import { MODELES } from './amenagement.js';

const NOMS = ['Exemple Martin', 'Exemple Bernard', 'Exemple Petit', 'Exemple Robert', 'Exemple Durand', 'Exemple Moreau', 'Exemple Simon', 'Exemple Laurent', 'Exemple Garcia', 'Exemple Roux', 'Exemple Fournier', 'Exemple Girard'];
export function demo(venue) {
  const j = today(), ops = [];
  const seance = (date, time, k, etat) => {
    let d = newSeance({ date, time, title: 'Démo', blocked: CONDAMNEES });
    d = addReservations(d, venue, [{ name: 'École fictive A', source: 'groupe', n: { cote: 48 } }, { name: 'Centre de loisirs fictif', source: 'groupe', n: { FCD: 30 } }]).doc;
    d = addReservations(d, venue, NOMS.map((name, i) => ({ name, source: ['fnac', 'site', 'ticketac', 'site', 'billetreduc'][(i + k) % 5], ref: `DEMO${k}${100 + i}`, n: { [['face', 'cote', 'loge', 'balcon'][(i + k) % 4]]: 2 + ((i * 3 + k) % 4) } }))).doc;
    if (etat === 'terminee') {
      d.groups.forEach((g, i) => { if ((i + k) % 5) { d = setHere(d, g, sum(g.n)); d = setSeated(d, d.groups.find((x) => x.id === g.id), true); if (g.pay === 'non') d = setPay(d, g, 'place'); } });
      d = { ...d, etat };
    }
    ops.push(...comparer(null, d));
    return d.id;
  };
  const jour = seance(j, '15:00', 1);
  seance(ajouterJours(j, 2), '15:00', 2);
  [-1, -3, -4, -7].forEach((x, i) => seance(ajouterJours(j, x), i % 2 ? '18:00' : '15:00', i + 3, 'terminee'));
  const poser = (type, patch) => { const id = uid(); ops.push({ op: 'poser', id, type, patch: { ...patch, demo: true } }); return id; };
  poser('atelier', { titre: 'Classe fictive de CE1', organisme: 'École fictive B', date: j, debut: '10:00', fin: '12:00', statut: 'Confirmé', pax: 24, accompagnateurs: 3, genre: 'Jonglage', personnes: ['Intervenant A'], materiel: ['Balles de jonglage'], tarif: 240, paiement: 'À régler' });
  poser('anniversaire', { titre: 'Enfant fictif', age: 7, date: ajouterJours(j, 1), debut: '14:00', fin: '17:00', statut: 'Confirmé', pax: 10, accompagnateurs: 2, formule: 'Atelier et spectacle', seance: jour, personnes: ['Intervenant A'], tarif: 280, acompte: 80, paiement: 'Acompte versé' });
  poser('evenement', { titre: 'Dîner-spectacle fictif', client: 'Entreprise fictive', date: ajouterJours(j, 5), montage: '14:00', debut: '19:00', fin: '23:30', statut: 'Confirmé', pax: 220, genre: 'Dîner-spectacle', personnes: ['Régisseur A'], materiel: ['Sono'], tarif: 9000, acompte: 3000, paiement: 'Acompte versé', plan: MODELES['Dîner-spectacle'](venue) });
  poser('silvanout', { titre: 'Fête de quartier fictive', client: 'Mairie fictive', adresse: '1 rue de l’Exemple', date: ajouterJours(j, 5), debut: '15:00', fin: '20:00', statut: 'Confirmé', pax: 150, animations: ['Chamboule-tout', 'Château gonflable'], personnes: ['Régisseur A'], materiel: ['Château gonflable'], tarif: 900, paiement: 'À régler', emporter: [{ t: 'Rallonges', ok: true }, { t: 'Soufflerie', ok: false }] });
  poser('rdv', { titre: 'Réunion d’équipe', genre: 'Réunion', date: j, debut: '13:30', fin: '14:00' });
  [['Eau 50 cl', 'Boissons', 18, 'bouteilles', 24], ['Maïs à popcorn', 'Popcorn', 12, 'kg', 5], ['Gobelets', 'Consommables alimentaires', 40, 'pièces', 100]].forEach(([titre, categorie, quantite, unite, seuil]) => poser('article', { titre, categorie, genre: 'Consommable', quantite, unite, seuil }));
  poser('article', { titre: 'Château gonflable', categorie: 'Matériel événementiel', genre: 'Équipement réutilisable', quantite: 1, unite: 'pièce' });
  const a = poser('animal', { titre: 'Animal fictif', espece: 'Cheval', sexe: 'Femelle' });
  poser('soin', { titre: 'Vaccin annuel', genre: 'Vaccination', animal: a, date: ajouterJours(j, -340), rappel: ajouterJours(j, 6) });
  poser('vente', { date: j, genre: 'Popcorn', tarif: 86, titre: 'Démo' });
  poser('annonce', { titre: 'Données de démonstration', urgent: 'Normale', remarques: 'Tous les noms affichés sont inventés. Effacez-les depuis Réglages quand vous avez fini vos essais.' });
  return ops;
}
