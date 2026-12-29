// Une même page pour ateliers, anniversaires, événementiel, Silvanout's Events et rendez-vous
import { useState } from 'react';
import { TYPES, euro, jourTexte } from '../core/types.js';
import { plat } from '../core/activites.js';
import { addReservations, plural, today } from '../core/seance.js';
import { comparer } from '../core/moteur.js';
import { getVenue } from '../core/venue.js';
import { capacite, lireLieu, planVide } from '../core/amenagement.js';
import FicheVue from '../ui/FicheVue.jsx';
import Amenagement from './Amenagement.jsx';

export default function Activites({ app, type }) {
  const def = TYPES[type];
  const [q, setQ] = useState('');
  const [passe, setPasse] = useState(false);
  const [sheet, setSheet] = useState(app.cible ? { id: app.cible } : null);
  const [plan, setPlan] = useState(null);
  const toutes = app.liste(type).filter((f) => !q.trim() || plat([f.titre, f.organisme, f.client, f.contact].join(' ')).includes(plat(q)));
  const l = toutes.filter((f) => (passe ? f.date < today() : f.date >= today())).sort((a, b) => (passe ? -1 : 1) * (a.date + (a.debut || '')).localeCompare(b.date + (b.debut || '')));
  if (plan && app.fiche(plan)) return <Amenagement app={app} id={plan} onClose={() => setPlan(null)} />;
  return (
    <div className="scroll"><div className="wide">
      <div className="h-row"><h1>{def.titre}</h1><div className="row"><button className="btn gold" onClick={() => setSheet({})}>Ajouter {def.un}</button>
        <button className="btn" onClick={() => app.imprimer(def.titre, <table><thead><tr><th>Date</th><th>Horaire</th><th>Nom</th><th>Pers.</th><th>Responsable</th><th>Personnel</th><th>Statut</th><th>Paiement</th></tr></thead><tbody>{l.map((f) => <tr key={f.id}><td>{jourTexte(f.date)}</td><td>{f.debut}{f.fin && ` à ${f.fin}`}</td><td>{f.titre}</td><td>{f.pax}</td><td>{[f.contact, f.coordonnees].filter(Boolean).join(', ')}</td><td>{(f.personnes || []).join(', ')}</td><td>{f.statut}</td><td>{f.paiement}</td></tr>)}</tbody></table>)}>Imprimer</button></div></div>
      <div className="h-row outils"><input type="search" placeholder="Chercher" aria-label="Chercher" value={q} onChange={(e) => setQ(e.target.value)} /><div className="seg"><button className={passe ? '' : 'on'} onClick={() => setPasse(false)}>À venir</button><button className={passe ? 'on' : ''} onClick={() => setPasse(true)}>Passés</button></div></div>
      {!l.length && <p className="hint">{passe ? 'Rien dans le passé.' : 'Rien de prévu pour l’instant.'}</p>}
      <ul className="rlist">{l.map((f) => {
        const coches = ['emporter', 'installer', 'retour'].flatMap((k) => f[k] || []);
        return (
          <li key={f.id} className="res">
            <button className="res-main" onClick={() => setSheet({ id: f.id })}>
              <span className="who"><b><i className="point" style={{ background: def.couleur }} />{f.titre}</b><small>{jourTexte(f.date, true)}{f.debut && `, ${f.debut.replace(':', ' h ')}`}{f.fin && ` à ${f.fin.replace(':', ' h ')}`}</small><small>{[f.organisme || f.client, f.formule || f.genre, (f.personnes || []).join(', ')].filter(Boolean).join(', ')}</small></span>
              {f.pax ? <span className="tot">{f.pax}</span> : null}
            </button>
            <div className="res-info">
              {f.statut && <span className={`pay ${f.statut === 'Confirmé' ? 'avance' : f.statut === 'Annulé' ? 'absent' : 'non'}`}>{f.statut}</span>}
              {f.tarif ? <span className={`pay ${f.paiement === 'Payé' ? 'avance' : 'non'}`}>{euro(f.tarif)}, {(f.paiement || 'À régler').toLowerCase()}</span> : null}
              {coches.length > 0 && <span className="hint">{coches.filter((c) => c.ok).length} sur {coches.length} cochés</span>}
            </div>
            {def.plan && <div className="card-act"><button className="btn sm" onClick={() => setPlan(f.id)}>{f.plan ? `Plan de salle (${plural(capacite(app.venue, { ...planVide(), ...f.plan }, lireLieu(app.fiche('lieu'))).total, 'place')})` : 'Créer le plan de salle'}</button>{f.planClient && <span className="pay avance">Plan reçu du client</span>}</div>}
          </li>
        );
      })}</ul>
      {sheet && <FicheVue type={type} id={sheet.id} app={app} onClose={() => { setSheet(null); app.oublier(); }}>{sheet.id && def.recette && <button className="btn wide-btn" onClick={() => app.devisPour(type, sheet.id)}>Devis et factures de cette activité</button>}{type === 'anniversaire' && sheet.id && <PlacerAnniv app={app} f={app.fiche(sheet.id)} />}{def.plan && sheet.id && <button className="btn wide-btn" onClick={() => { setPlan(sheet.id); setSheet(null); }}>Ouvrir le plan de salle</button>}</FicheVue>}
    </div></div>
  );
}

// Inscrit l'anniversaire dans la séance choisie, comme un groupe en balcon
function PlacerAnniv({ app, f }) {
  const d = f && app.docs.find((x) => x.id === f.seance), n = +f?.places || 0, nom = `Anniversaire ${f?.titre}`;
  if (!d || !n) return null;
  if (d.groups.some((g) => g.name === nom)) return <p className="hint">Déjà placé dans la séance.</p>;
  return <button className="btn wide-btn" onClick={() => { const r = addReservations(d, getVenue(d.opts.miroir), [{ name: nom, source: 'groupe', n: { balcon: n } }]); app.agir(comparer(d, r.doc), r.lost ? `${r.lost} sans place : plus assez de balcons.` : `${n} places en balcon réservées.`); }}>Placer les {n} personnes en balcon</button>;
}
