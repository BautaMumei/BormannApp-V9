// Registre des rubriques. Ajouter une rubrique = créer sa page puis l'inscrire ici.
import TableauBord from './TableauBord.jsx';
import Seances from './Seances.jsx';
import Accueil from './Accueil.jsx';
import Placement from './Placement.jsx';
import Calendrier from './Calendrier.jsx';
import Activites from './Activites.jsx';
import Recettes from './Recettes.jsx';
import Frequentation from './Frequentation.jsx';
import Stocks from './Stocks.jsx';
import Animaux from './Animaux.jsx';
import Commerce from './Commerce.jsx';
import Equipe from './Equipe.jsx';
import Technique from './Technique.jsx';
import Messages from './Messages.jsx';
import Reglages from './Reglages.jsx';

export const GROUPES = [
  ['Spectacles', [
    { id: 'tableau', label: 'Tableau de bord', court: 'Bord', Page: TableauBord },
    { id: 'seances', label: 'Séances', Page: Seances },
    { id: 'accueil', label: 'Accueil', Page: Accueil, seance: true },
    { id: 'placement', label: 'Placement', Page: Placement, seance: true },
  ]],
  ['Activités', [
    { id: 'calendrier', label: 'Calendrier', Page: Calendrier },
    { id: 'ateliers', label: 'Ateliers', Page: Activites, type: 'atelier' },
    { id: 'anniversaires', label: 'Anniversaires', Page: Activites, type: 'anniversaire' },
    { id: 'evenementiel', label: 'Événementiel', Page: Activites, type: 'evenement' },
    { id: 'silvanout', label: 'Silvanout’s Events', court: 'Silvanout', Page: Activites, type: 'silvanout' },
    { id: 'rendezvous', label: 'Autres rendez-vous', Page: Activites, type: 'rdv', cache: true },
  ]],
  ['Gestion', [
    { id: 'commerce', label: 'Devis et factures', court: 'Devis', Page: Commerce },
    { id: 'recettes', label: 'Finances', Page: Recettes },
    { id: 'frequentation', label: 'Fréquentation', Page: Frequentation },
    { id: 'stocks', label: 'Stocks', Page: Stocks },
    { id: 'animaux', label: 'Animaux', Page: Animaux },
  ]],
  ['Équipe', [
    { id: 'personnel', label: 'Personnel', Page: Equipe },
    { id: 'technique', label: 'Technique', Page: Technique },
    { id: 'messages', label: 'Messages', Page: Messages },
    { id: 'reglages', label: 'Réglages', Page: Reglages },
  ]],
];
export const MODULES = GROUPES.flatMap(([, l]) => l);
// Raccourcis du bas de l'écran sur téléphone, selon le poste
const RACCOURCIS = {
  Bureau: ['tableau', 'accueil', 'calendrier'], Direction: ['tableau', 'recettes', 'calendrier'], Technique: ['technique', 'calendrier', 'evenementiel'], Ateliers: ['tableau', 'ateliers', 'calendrier'],
  Événementiel: ['evenementiel', 'silvanout', 'calendrier'], Animaux: ['tableau', 'animaux', 'calendrier'],
};
export const raccourcis = (poste) => (RACCOURCIS[poste] || ['tableau', 'accueil', 'placement']).map((id) => MODULES.find((m) => m.id === id));
