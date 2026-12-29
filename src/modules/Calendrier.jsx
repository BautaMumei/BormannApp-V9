import { useState } from 'react';
import { ACTIVITES, TYPES, jourTexte } from '../core/types.js';
import { COULEURS, NOMS, agenda, ajouterJours, conflits, grilleMois, lundi } from '../core/activites.js';
import { today } from '../core/seance.js';
import FicheVue from '../ui/FicheVue.jsx';
import Sheet from '../ui/Sheet.jsx';
import { Lignes } from './TableauBord.jsx';

const VUES = { jour: 'Jour', semaine: 'Semaine', mois: 'Mois', liste: 'Liste' };
export default function Calendrier({ app }) {
  const [vue, setVue] = useState(() => (innerWidth < 700 ? 'semaine' : 'mois'));
  const [jour, setJour] = useState(today());
  const [caches, setCaches] = useState([]);
  const [ajout, setAjout] = useState(null);
  const tous = agenda(app.liste, app.docs);
  const evts = tous.filter((e) => !caches.includes(e.type));
  const heurts = conflits(tous.filter((e) => e.date >= today()));
  const jours = vue === 'mois' ? grilleMois(jour) : vue === 'semaine' ? Array.from({ length: 7 }, (_, i) => ajouterJours(lundi(jour), i)) : [jour];
  const bouger = (s) => {
    if (vue === 'mois') { const d = new Date(`${jour.slice(0, 7)}-15T12:00`); d.setMonth(d.getMonth() + s); setJour(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`); } else setJour(ajouterJours(jour, s * (vue === 'semaine' ? 7 : 1)));
  };
  const titre = vue === 'mois' ? new Date(`${jour}T12:00`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }) : vue === 'semaine' ? `${jourTexte(jours[0])} au ${jourTexte(jours[6])}` : vue === 'jour' ? jourTexte(jour, true) : 'À venir';
  const listeJour = (d) => evts.filter((e) => e.date === d);
  const aVenir = evts.filter((e) => e.date >= today()).slice(0, 100);
  const imprimer = () => {
    const l = vue === 'liste' ? aVenir : evts.filter((e) => e.date >= jours[0] && e.date <= jours.at(-1) && (vue !== 'mois' || e.date.startsWith(jour.slice(0, 7))));
    app.imprimer(`Planning, ${titre}`, <table><thead><tr><th>Date</th><th>Horaire</th><th>Activité</th><th>Type</th><th>Pers.</th><th>Personnel</th></tr></thead><tbody>{l.map((e) => <tr key={e.id}><td>{jourTexte(e.date)}</td><td>{e.debut}{e.fin && ` à ${e.fin}`}</td><td>{e.titre}</td><td>{NOMS[e.type]}</td><td>{e.pax}</td><td>{e.personnes.join(', ')}</td></tr>)}</tbody></table>);
  };
  return (
    <div className="scroll"><div className="wide">
      <div className="h-row"><h1 className="cap">{titre}</h1><div className="row"><button className="btn gold" onClick={() => setAjout({ choix: true, date: vue === 'liste' ? today() : jour })}>Ajouter</button><button className="btn" onClick={imprimer}>Imprimer</button></div></div>
      <div className="h-row outils">
        <div className="seg">{Object.entries(VUES).map(([k, t]) => <button key={k} className={vue === k ? 'on' : ''} onClick={() => setVue(k)}>{t}</button>)}</div>
        {vue !== 'liste' && <div className="row"><button className="btn" aria-label="Précédent" onClick={() => bouger(-1)}>‹</button><button className="btn" onClick={() => setJour(today())}>Aujourd’hui</button><button className="btn" aria-label="Suivant" onClick={() => bouger(1)}>›</button></div>}
      </div>
      <div className="puces">{Object.entries(NOMS).map(([k, t]) => <button key={k} aria-pressed={!caches.includes(k)} className={caches.includes(k) ? 'off' : ''} onClick={() => setCaches(caches.includes(k) ? caches.filter((x) => x !== k) : [...caches, k])}><i style={{ background: COULEURS[k] }} />{t}</button>)}</div>
      {heurts.length > 0 && <details className="block urgent" open={heurts.length < 4}><summary><b>{heurts.length} conflit{heurts.length > 1 ? 's' : ''} à venir</b></summary>{heurts.map((c, i) => <p key={i}>{jourTexte(c.date)} : <b>{c.quoi}</b> est prévu pour « {c.a.titre} » et « {c.b.titre} ».</p>)}</details>}
      {vue === 'mois' && (
        <div className="mois">
          {['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'].map((d) => <b key={d}>{d}</b>)}
          {jours.map((d) => {
            const l = listeJour(d);
            return (
              <div key={d} className={`case ${d === today() ? 'auj' : ''} ${d.slice(0, 7) !== jour.slice(0, 7) ? 'hors' : ''}`}>
                <button className="n" onClick={() => { setJour(d); setVue('jour'); }} aria-label={jourTexte(d, true)}>{+d.slice(8)}</button>
                {l.slice(0, 3).map((e) => <button key={e.id} className="evt" style={{ '--c': COULEURS[e.type] }} onClick={() => app.voir(e)}>{e.debut && <small>{e.debut}</small>} {e.titre}</button>)}
                {l.length > 3 && <button className="plus" onClick={() => { setJour(d); setVue('jour'); }}>+ {l.length - 3}</button>}
              </div>
            );
          })}
        </div>
      )}
      {vue === 'semaine' && jours.map((d) => <section key={d} className={`jour ${d === today() ? 'auj' : ''}`}><h3 className="cap">{jourTexte(d, true)}</h3><Lignes evts={listeJour(d)} app={app} vide="Libre" /></section>)}
      {vue === 'jour' && <Lignes evts={listeJour(jour)} app={app} vide="Rien de prévu ce jour-là." />}
      {vue === 'liste' && <Lignes evts={aVenir} app={app} dates vide="Rien de prévu." />}
      {ajout?.choix && <Sheet title="Ajouter au calendrier" onClose={() => setAjout(null)}><div className="grid4 go">{ACTIVITES.map((k) => <button key={k} style={{ '--c': COULEURS[k] }} onClick={() => setAjout({ type: k, date: ajout.date })}><b>{TYPES[k].un.replace(/^une? /, '')}</b></button>)}<button style={{ '--c': COULEURS.seance }} onClick={() => app.go('seances')}><b>séance</b></button></div></Sheet>}
      {ajout?.type && <FicheVue type={ajout.type} extra={{ date: ajout.date }} app={app} onClose={() => setAjout(null)} />}
    </div></div>
  );
}
