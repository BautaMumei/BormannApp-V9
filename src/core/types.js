// Description des rubriques « à fiches ». Ajouter un champ ici suffit : formulaire, liste et impression suivent.
const PAIEMENT = ['À régler', 'Acompte versé', 'Payé', 'Remboursé'];
const STATUT = ['Demande', 'Option', 'Confirmé', 'Annulé'];
const quand = [
  { k: 'date', label: 'Date', t: 'date', requis: true }, { k: 'statut', label: 'Statut', t: 'choix', o: STATUT, defaut: 'Confirmé' },
  { k: 'debut', label: 'Début', t: 'heure' }, { k: 'fin', label: 'Fin', t: 'heure' },
];
const contact = [{ k: 'contact', label: 'Responsable' }, { k: 'coordonnees', label: 'Téléphone ou e-mail' }];
const moyens = [
  { k: 'personnes', label: 'Personnel', t: 'liste', aide: 'Séparez par des virgules' }, { k: 'materiel', label: 'Matériel', t: 'liste', aide: 'Séparez par des virgules' },
];
const argent = [{ k: 'tarif', label: 'Tarif', t: 'euro' }, { k: 'acompte', label: 'Acompte', t: 'euro' }, { k: 'paiement', label: 'Paiement', t: 'choix', o: PAIEMENT, defaut: 'À régler' }];
const remarques = { k: 'remarques', label: 'Remarques', t: 'texte', large: true };

export const TYPES = {
  atelier: {
    titre: 'Ateliers', un: 'un atelier', couleur: '#5cc8e8', calendrier: true, recette: 'Ateliers',
    champs: [{ k: 'titre', label: 'Nom du groupe', requis: true }, { k: 'organisme', label: 'École, association, entreprise' }, ...quand, ...contact,
      { k: 'pax', label: 'Participants', t: 'nombre' }, { k: 'accompagnateurs', label: 'Accompagnateurs', t: 'nombre' }, { k: 'age', label: 'Âge des participants' }, { k: 'genre', label: 'Type d’atelier' }, ...moyens, ...argent, remarques],
  },
  anniversaire: {
    titre: 'Anniversaires', un: 'un anniversaire', couleur: '#f29ac0', calendrier: true, recette: 'Anniversaires',
    champs: [{ k: 'titre', label: 'Prénom de l’enfant', requis: true }, { k: 'age', label: 'Âge fêté', t: 'nombre' }, ...quand, ...contact,
      { k: 'pax', label: 'Enfants', t: 'nombre' }, { k: 'accompagnateurs', label: 'Adultes', t: 'nombre' }, { k: 'formule', label: 'Formule' }, { k: 'prestations', label: 'Prestations incluses', t: 'liste', aide: 'Séparez par des virgules' },
      { k: 'atelier', label: 'Atelier prévu' }, { k: 'gouter', label: 'Gâteau et goûter' }, { k: 'seance', label: 'Séance liée', t: 'seance' }, { k: 'places', label: 'Places de spectacle', t: 'nombre' }, ...moyens, ...argent, remarques],
  },
  evenement: {
    titre: 'Événementiel', un: 'un événement', couleur: '#e9b949', calendrier: true, recette: 'Événements privés', plan: true,
    champs: [{ k: 'titre', label: 'Nom de l’événement', requis: true }, { k: 'client', label: 'Client' }, ...quand, ...contact,
      { k: 'pax', label: 'Participants', t: 'nombre' }, { k: 'genre', label: 'Prestation', t: 'choix', o: ['Privatisation', 'Dîner-spectacle', 'Événement d’entreprise', 'Cocktail', 'Conférence', 'Soirée privée', 'Arbre de Noël', 'Autre'], defaut: 'Privatisation' },
      { k: 'montage', label: 'Montage', t: 'heure' }, { k: 'demontage', label: 'Démontage', t: 'heure' }, ...moyens, { k: 'technique', label: 'Informations techniques', t: 'texte', large: true },
      { k: 'devis', label: 'Numéro de devis' }, ...argent, { k: 'documents', label: 'Lien vers les documents', t: 'lien' }, remarques],
  },
  silvanout: {
    titre: 'Silvanout’s Events', un: 'une prestation', couleur: '#8fd694', calendrier: true, recette: 'Silvanout’s Events',
    champs: [{ k: 'titre', label: 'Nom de la prestation', requis: true }, { k: 'client', label: 'Client' }, ...quand, ...contact, { k: 'adresse', label: 'Adresse', large: true },
      { k: 'pax', label: 'Participants', t: 'nombre' }, { k: 'animations', label: 'Animations', t: 'liste', aide: 'Ateliers, chamboule-tout, château gonflable…' }, ...moyens, { k: 'vehicule', label: 'Véhicule' }, { k: 'transport', label: 'Transport' },
      { k: 'montage', label: 'Montage', t: 'heure' }, { k: 'demontage', label: 'Démontage', t: 'heure' }, ...argent,
      { k: 'emporter', label: 'À emporter', t: 'coches', large: true }, { k: 'installer', label: 'Montage et démontage', t: 'coches', large: true }, { k: 'retour', label: 'Vérifié au retour', t: 'coches', large: true }, remarques],
  },
  rdv: {
    titre: 'Autres rendez-vous', un: 'un rendez-vous', couleur: '#b7a6e8', calendrier: true,
    champs: [{ k: 'titre', label: 'Objet', requis: true }, { k: 'genre', label: 'Catégorie', t: 'choix', o: ['Réunion', 'Répétition', 'Montage', 'Activité interne', 'Livraison', 'Maintenance', 'Vétérinaire', 'Autre'], defaut: 'Réunion' }, { k: 'date', label: 'Date', t: 'date', requis: true }, { k: 'debut', label: 'Début', t: 'heure' }, { k: 'fin', label: 'Fin', t: 'heure' }, ...moyens, remarques],
  },
  article: {
    titre: 'Stocks', un: 'un article',
    champs: [{ k: 'titre', label: 'Nom', requis: true }, { k: 'categorie', label: 'Catégorie', t: 'choix', libre: true, o: ['Boissons', 'Confiseries', 'Popcorn', 'Consommables alimentaires', 'Produits d’entretien', 'Fournitures de bureau', 'Matériel technique', 'Matériel d’atelier', 'Matériel événementiel', 'Animaux'], defaut: 'Boissons' },
      { k: 'genre', label: 'Nature', t: 'choix', o: ['Consommable', 'Équipement réutilisable'], defaut: 'Consommable' }, { k: 'quantite', label: 'Quantité', t: 'nombre', defaut: 0 }, { k: 'unite', label: 'Unité' }, { k: 'seuil', label: 'Seuil minimum', t: 'nombre' },
      { k: 'emplacement', label: 'Emplacement' }, { k: 'fournisseur', label: 'Fournisseur' }, { k: 'prix', label: 'Prix d’achat', t: 'euro' }, { k: 'commande', label: 'Dernière commande', t: 'date' }, { k: 'indisponible', label: 'Indisponible (raison)' }, remarques],
  },
  animal: {
    titre: 'Animaux', un: 'un animal',
    champs: [{ k: 'titre', label: 'Nom', requis: true }, { k: 'espece', label: 'Espèce' }, { k: 'naissance', label: 'Date de naissance', t: 'date' }, { k: 'sexe', label: 'Sexe', t: 'choix', o: ['', 'Femelle', 'Mâle'], defaut: '' }, { k: 'identification', label: 'Identification' }, { k: 'veterinaire', label: 'Vétérinaire et téléphone' },
      { k: 'alimentation', label: 'Alimentation', t: 'texte', large: true }, { k: 'particularites', label: 'Allergies, particularités', t: 'texte', large: true }, { k: 'documents', label: 'Lien vers les documents', t: 'lien' }, remarques],
  },
  soin: {
    titre: 'Soins', un: 'un soin',
    champs: [{ k: 'titre', label: 'Objet', requis: true }, { k: 'genre', label: 'Nature', t: 'choix', o: ['Consultation', 'Vaccination', 'Traitement', 'Intervention', 'Analyse', 'Pesée', 'Ordonnance', 'Contrôle'], defaut: 'Consultation' }, { k: 'date', label: 'Date', t: 'date', requis: true }, { k: 'debut', label: 'Heure', t: 'heure' }, { k: 'rappel', label: 'Rappel le', t: 'date' }, { k: 'poids', label: 'Poids (kg)', t: 'nombre' }, { k: 'cout', label: 'Coût', t: 'euro' }, remarques],
  },
  client: {
    titre: 'Clients', un: 'un client',
    champs: [{ k: 'titre', label: 'Nom ou raison sociale', requis: true }, { k: 'genre', label: 'Type', t: 'choix', o: ['Entreprise', 'Association', 'Collectivité ou école', 'Particulier'], defaut: 'Entreprise' }, { k: 'contact', label: 'Personne à contacter' }, { k: 'email', label: 'E-mail' }, { k: 'tel', label: 'Téléphone' },
      { k: 'adresse', label: 'Adresse', t: 'texte', large: true }, { k: 'livraison', label: 'Adresse de facturation, si différente', t: 'texte', large: true }, { k: 'siren', label: 'SIREN' }, { k: 'tvaIntra', label: 'N° de TVA' }, remarques],
  },
  prestation: {
    titre: 'Catalogue', un: 'une prestation',
    champs: [{ k: 'titre', label: 'Prestation', requis: true }, { k: 'activite', label: 'Activité', t: 'choix', o: ['Spectacles', 'Ateliers', 'Anniversaires', 'Événements privés', 'Silvanout’s Events', 'Autre'], defaut: 'Événements privés' }, { k: 'unite', label: 'Compté', t: 'choix', o: ['Au forfait', 'Par participant', 'À l’unité'], defaut: 'Au forfait' },
      { k: 'prix', label: 'Prix hors taxes', t: 'euro', requis: true }, { k: 'tva', label: 'TVA (%)', t: 'choix', o: ['20', '10', '5.5', '2.1', '0'], defaut: '20' }, remarques],
  },
  entite: {
    titre: 'Sociétés', un: 'une société',
    champs: [{ k: 'titre', label: 'Raison sociale', requis: true }, { k: 'mode', label: 'Factures', t: 'choix', o: ['Essai', 'Réel'], defaut: 'Essai' }, { k: 'prefixe', label: 'Préfixe des numéros', aide: 'F' }, { k: 'forme', label: 'Forme et capital', aide: 'SAS au capital de …' }, { k: 'adresse', label: 'Adresse du siège', t: 'texte', large: true },
      { k: 'siren', label: 'SIREN ou SIRET' }, { k: 'rcs', label: 'RCS', aide: 'RCS Paris 123 456 789' }, { k: 'tvaIntra', label: 'N° de TVA' }, { k: 'contact', label: 'Téléphone, e-mail' }, { k: 'iban', label: 'IBAN' }, { k: 'delai', label: 'Paiement sous (jours)', t: 'nombre', defaut: 30 }, { k: 'acompte', label: 'Acompte habituel (%)', t: 'nombre', defaut: 30 },
      { k: 'penalites', label: 'Taux des pénalités de retard' }, { k: 'escompte', label: 'Escompte', defaut: 'Pas d’escompte pour paiement anticipé.' }, { k: 'mentionTva', label: 'Mention si TVA à 0 %', aide: 'Article du code qui exonère' }, { k: 'conditions', label: 'Conditions en bas des devis', t: 'texte', large: true }],
  },
  reglement: {
    titre: 'Règlements', un: 'un règlement',
    champs: [{ k: 'date', label: 'Date', t: 'date', requis: true }, { k: 'montant', label: 'Montant reçu', t: 'euro', requis: true }, { k: 'mode', label: 'Moyen', t: 'choix', o: ['Virement', 'Carte', 'Chèque', 'Espèces', 'Chorus Pro', 'Autre'], defaut: 'Virement' }, { k: 'titre', label: 'Référence' }],
  },
  depense: {
    titre: 'Dépenses', un: 'une dépense',
    champs: [{ k: 'titre', label: 'Objet', requis: true }, { k: 'date', label: 'Date', t: 'date', requis: true }, { k: 'montant', label: 'Montant TTC', t: 'euro', requis: true }, { k: 'categorie', label: 'Catégorie', t: 'choix', libre: true, o: ['Achats', 'Énergie', 'Personnel', 'Animaux', 'Technique', 'Location', 'Transport', 'Communication', 'Assurances', 'Autre'], defaut: 'Achats' },
      { k: 'fournisseur', label: 'Fournisseur' }, { k: 'paiement', label: 'Paiement', t: 'choix', o: ['Payé', 'À payer'], defaut: 'Payé' }, { k: 'documents', label: 'Lien vers la facture', t: 'lien' }, remarques],
  },
  personne: {
    titre: 'Équipe', un: 'une personne',
    champs: [{ k: 'titre', label: 'Nom', requis: true }, { k: 'fonctions', label: 'Fonctions', t: 'liste', aide: 'Artiste, régie, caisse…' }, { k: 'statut', label: 'Situation', t: 'choix', o: ['Active', 'Partie'], defaut: 'Active' }, { k: 'habitudes', label: 'Disponibilités habituelles', large: true, aide: 'Libre le mercredi et le week-end' }],
  },
  indispo: {
    titre: 'Absences', un: 'une absence',
    champs: [{ k: 'personne', label: 'Personne', t: 'ref', de: 'personne', requis: true }, { k: 'date', label: 'Du', t: 'date', requis: true }, { k: 'jusquau', label: 'Au (compris)', t: 'date' }, { k: 'debut', label: 'De', t: 'heure' }, { k: 'fin', label: 'À', t: 'heure' }],
  },
  equipement: {
    titre: 'Matériel', un: 'un équipement',
    champs: [{ k: 'titre', label: 'Nom', requis: true }, { k: 'categorie', label: 'Catégorie', t: 'choix', libre: true, o: ['Son', 'Lumière', 'Vidéo', 'Électricité', 'Chauffage', 'Machines à fumée', 'Groupe électrogène', 'Réseau', 'Autre'], defaut: 'Son' }, { k: 'etat', label: 'État', t: 'choix', o: ['En service', 'En panne', 'En réparation', 'Sorti du parc'], defaut: 'En service' },
      { k: 'marque', label: 'Marque et modèle' }, { k: 'serie', label: 'Numéro de série' }, { k: 'quantite', label: 'Quantité', t: 'nombre', defaut: 1 }, { k: 'emplacement', label: 'Emplacement' }, { k: 'achat', label: 'Acheté le', t: 'date' }, { k: 'tousLes', label: 'Entretien tous les (mois)', t: 'nombre' }, { k: 'dernier', label: 'Dernier entretien', t: 'date' },
      { k: 'documents', label: 'Lien vers la notice', t: 'lien' }, remarques],
  },
  intervention: {
    titre: 'Interventions', un: 'une intervention',
    champs: [{ k: 'titre', label: 'Problème ou travail', requis: true }, { k: 'genre', label: 'Nature', t: 'choix', o: ['Panne', 'Réparation', 'Entretien', 'Contrôle'], defaut: 'Panne' }, { k: 'statut', label: 'Avancement', t: 'choix', o: ['À faire', 'En cours', 'Terminée'], defaut: 'À faire' }, { k: 'date', label: 'Date', t: 'date', requis: true }, { k: 'par', label: 'Par' }, { k: 'cout', label: 'Coût', t: 'euro' }, remarques],
  },
  modelecheck: {
    titre: 'Listes de contrôle', un: 'une liste',
    champs: [{ k: 'titre', label: 'Nom', requis: true }, { k: 'moment', label: 'Moment', t: 'choix', o: ['Avant le spectacle', 'Après le spectacle'], defaut: 'Avant le spectacle' }, { k: 'points', label: 'Points à vérifier', t: 'texte', large: true, aide: 'Un point par ligne' }],
  },
  vente: {
    titre: 'Ventes annexes', un: 'une vente',
    champs: [{ k: 'date', label: 'Date', t: 'date', requis: true }, { k: 'genre', label: 'Rayon', t: 'choix', o: ['Popcorn', 'Boissons', 'Confiseries', 'Souvenirs', 'Autre'], defaut: 'Popcorn' }, { k: 'tarif', label: 'Montant encaissé', t: 'euro', requis: true }, { k: 'titre', label: 'Précision' }],
  },
  annonce: {
    titre: 'Annonces', un: 'une annonce',
    champs: [{ k: 'titre', label: 'Titre', requis: true }, { k: 'date', label: 'Afficher jusqu’au', t: 'date' }, { k: 'urgent', label: 'Importance', t: 'choix', o: ['Normale', 'Urgente'], defaut: 'Normale' }, { k: 'remarques', label: 'Message', t: 'texte', large: true }],
  },
};
export const ACTIVITES = Object.keys(TYPES).filter((k) => TYPES[k].calendrier);
const FORMAT = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, trailingZeroDisplay: 'stripIfInteger' });
export const euro = (v) => FORMAT.format(Math.round((+v || 0) * 100) / 100);
export const jourTexte = (iso, long) => (iso ? new Date(`${iso}T12:00`).toLocaleDateString('fr-FR', long ? { weekday: 'long', day: 'numeric', month: 'long' } : { day: 'numeric', month: 'short', year: 'numeric' }) : '');
export function valeurTexte(c, v) {
  if (v === undefined || v === null || v === '') return '';
  if (c.t === 'euro') return euro(v);
  if (c.t === 'date') return jourTexte(v);
  if (c.t === 'liste') return v.join(', ');
  if (c.t === 'coches') return v.map((x) => `${x.ok ? '☑' : '☐'} ${x.t}`).join('  ');
  return String(v);
}
