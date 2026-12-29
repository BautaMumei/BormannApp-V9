import { useState } from 'react';
import { CircleCheck, Plus, ShoppingBag } from 'lucide-react';
import { getVenue } from '../core/venue.js';
import { ETATS, dateLabel, nameOf, plural, stats as compter, today } from '../core/seance.js';
import { NOMS, COULEURS, agenda, ajouterJours, aCommander, conflits } from '../core/activites.js';
import { lireTarifs, mouvements, totaliser } from '../core/finances.js';
import { euro, jourTexte } from '../core/types.js';
import { demo } from '../core/demo.js';
import { SeanceForm } from '../ui/forms.jsx';
import { Fig } from '../ui/Fig.jsx';
import FicheVue from '../ui/FicheVue.jsx';
import Salle, { LEGENDE, couleur } from '../ui/Salle.jsx';
import { pannes } from '../core/technique.js';
import Sheet from '../ui/Sheet.jsx';

const heure = (h) => (h ? h.replace(':', ' h ') : 'heure à préciser');
export default function TableauBord({ app }) {
  const [ajout, setAjout] = useState(false);
  const [vente, setVente] = useState(false);
  const jour = today(), bientot = ajouterJours(jour, 14);
  const evts = agenda(app.liste, app.docs);
  const suivantes = app.docs.filter((d) => d.date >= jour).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  // En scène : la séance du jour en cours, sinon la prochaine qui n'est pas terminée
  const vedette = suivantes.find((d) => d.date === jour && d.etat === 'en_cours') || suivantes.find((d) => d.etat !== 'terminee');
  const autres = suivantes.filter((d) => d.date === jour && d !== vedette);
  const activites = evts.filter((e) => e.date === jour && e.type !== 'seance');
  const suite = evts.filter((e) => e.date > jour && e.date <= bientot && e.id !== vedette?.id).slice(0, 8);
  const annonces = app.liste('annonce').filter((a) => !a.date || a.date >= jour).sort((a, b) => (b.urgent === 'Urgente') - (a.urgent === 'Urgente'));
  const manque = aCommander(app.liste('article'));
  const soins = evts.filter((e) => e.type === 'soin' && e.date >= jour && e.date <= bientot);
  const heurts = conflits(evts.filter((e) => e.date >= jour && e.date <= bientot));
  const argent = totaliser(mouvements(app.docs, app.liste, lireTarifs(app.etat.fiches)).filter((m) => m.date === jour));
  const casse = pannes(app.liste('intervention'));
  const vide = !Object.keys(app.etat.fiches).length;
  return (
    <div className="scroll"><div className="wide">
      {vedette ? <Scene d={vedette} app={app} jour={jour} /> : <h1>{dateLabel({ date: jour, time: '' })}</h1>}
      <div className="bar-add"><button className="btn" onClick={() => setAjout(true)}><Plus className="ic" size={19} aria-hidden="true" />Nouvelle séance</button><button className="btn" onClick={() => setVente(true)}><ShoppingBag className="ic" size={18} aria-hidden="true" />Ajouter une vente</button></div>
      {vide && (
        <section className="block invite"><h2>Découvrir l’application</h2>
          <p>Les séances ARBRE sont déjà au calendrier. Chargez des données inventées pour essayer toutes les rubriques : elles s’effacent d’un bouton dans Réglages.</p>
          <button className="btn" onClick={() => { app.agir(demo(getVenue()), 'Données fictives chargées.'); }}>Charger des données fictives</button>
        </section>
      )}
      {annonces.map((a) => <section key={a.id} className={`block annonce ${a.urgent === 'Urgente' ? 'urgent' : ''}`}><b>{a.titre}</b>{a.remarques && <p>{a.remarques}</p>}</section>)}
      <div className="deux">
        <div>
          {(autres.length > 0 || activites.length > 0) && <><h2>Aussi aujourd’hui</h2><Lignes evts={[...evts.filter((e) => autres.some((d) => d.id === e.id)), ...activites]} app={app} /></>}
          <h2>Les deux prochaines semaines</h2>
          <Lignes evts={suite} app={app} dates vide="Rien de prévu." />
        </div>
        <div>
          <h2>À surveiller</h2>
          {heurts.length > 0 && <section className="block urgent"><h2>Conflits de planning</h2>{heurts.map((c, i) => <p key={i}>{jourTexte(c.date)} : <b>{c.quoi}</b> est prévu pour « {c.a.titre} » et « {c.b.titre} ».</p>)}</section>}
          {casse.length > 0 && <section className="block urgent"><h2>Pannes</h2><ul className="simple">{casse.map((i) => <li key={i.id}><span>{app.fiche(i.equipement)?.titre || 'Matériel'} : {i.titre}</span></li>)}</ul><button className="btn" onClick={() => app.go('technique')}>Voir la technique</button></section>}
          {manque.length > 0 && <section className="block"><h2>À réapprovisionner</h2><ul className="simple">{manque.map((a) => <li key={a.id}><span>{a.titre}</span><b>{a.quantite || 0} {a.unite}</b></li>)}</ul><button className="btn" onClick={() => app.go('stocks')}>Voir les stocks</button></section>}
          {soins.length > 0 && <section className="block"><h2>Soins des animaux</h2><ul className="simple">{soins.map((s) => <li key={s.id}><span>{s.titre}</span><b>{jourTexte(s.date)}</b></li>)}</ul><button className="btn" onClick={() => app.go('animaux')}>Voir les animaux</button></section>}
          {!heurts.length && !casse.length && !manque.length && !soins.length && <section className="block calme"><CircleCheck className="ic" size={24} aria-hidden="true" /><span>Rien à signaler sur le planning, le matériel, les stocks et les animaux.</span></section>}
          {app.gestion && <section className="block"><h2>Recettes du jour</h2><div className="figs"><Fig n={euro(argent.encaisse)} t="encaissé" tone="ok" /><Fig n={euro(argent.reste)} t="à percevoir" tone={argent.reste ? 'due' : ''} /></div><button className="btn" onClick={() => app.go('recettes')}>Voir les finances</button></section>}
        </div>
      </div>
      {vente && <FicheVue type="vente" app={app} onClose={() => setVente(false)} />}
      {ajout && <Sheet title="Nouvelle séance" onClose={() => setAjout(false)}><SeanceForm label="Créer la séance" onSubmit={(x) => app.create(x, 'accueil')} /></Sheet>}
    </div></div>
  );
}
function Scene({ d, app, jour }) {
  const venue = getVenue(d.opts.miroir), s = compter(d, venue);
  const alertes = [s.missing && `${plural(s.missing, 'personne')} sans place attribuée`, s.non && `${plural(s.non, 'place')} à régler`].filter(Boolean);
  const quand = d.date === jour ? 'Aujourd’hui' : d.date === ajouterJours(jour, 1) ? 'Demain' : jourTexte(d.date, true).replace(/^./, (c) => c.toUpperCase());
  const n = { arrive: s.here, reserve: s.expected, libre: s.free };
  return (
    <section className="scene nuit">
      <div>
        <p>{d.date === jour ? ETATS[d.etat] : 'Prochaine séance'}</p>
        <h1>{quand}, {heure(d.time)}</h1>
        <p>{d.title || 'Séance'}</p>
        <ul className="legende">{LEGENDE.map(([k, t]) => <li key={k}><i style={{ background: couleur(k) }} /><span><b>{n[k]}</b> {t}</span></li>)}</ul>
        {alertes.length > 0 && <p className="alert">{alertes.join(', ')}.</p>}
        <div className="row"><button className="btn gold" onClick={() => app.open(d.id, 'accueil')}>Accueil</button><button className="btn" onClick={() => app.open(d.id, 'placement')}>Placement</button></div>
      </div>
      <Salle doc={d} venue={venue} grand={s.reserved} petit={`sur ${s.cap}`} />
    </section>
  );
}
export function Lignes({ evts, app, dates, vide }) {
  if (!evts.length) return <p className="hint">{vide}</p>;
  return (
    <ul className="lignes">{evts.map((e) => (
      <li key={e.id}><button onClick={() => app.voir(e)}><i style={{ background: COULEURS[e.type] }} /><span><b>{e.titre}</b><small>{dates && `${jourTexte(e.date)}, `}{e.debut ? e.debut.replace(':', ' h ') : 'journée'}{e.fin && ` à ${e.fin.replace(':', ' h ')}`}, {e.prevision && 'prévu, '}{e.type === 'rdv' ? e.genre : NOMS[e.type]}{e.pax ? `, ${plural(e.pax, 'personne')}` : ''}</small></span></button></li>
    ))}</ul>
  );
}
export { nameOf };
