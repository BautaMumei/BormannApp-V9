import { confirmer } from '../ui/dialogue.jsx';
import { useState } from 'react';
import { ETATS, dateLabel, newSeance, plural, sum, today } from '../core/seance.js';
import { estProgramme, reglagesSpectacle } from '../core/programme.js';
import { SeanceForm } from '../ui/forms.jsx';
import Sheet from '../ui/Sheet.jsx';

export default function Seances({ app }) {
  const [sheet, setSheet] = useState(null);
  const spectacle = reglagesSpectacle(app.etat);
  const jour = today(), cle = (d) => d.date + d.time;
  const [combien, setCombien] = useState(20);
  const suite = app.docs.filter((d) => d.date >= jour).sort((a, b) => cle(a).localeCompare(cle(b)));
  const annulees = Object.values(app.etat.fiches).filter((f) => f.type === 'seance' && !f.supprimee && f.data.annulee).map((f) => ({ id: f.id, date: f.data.date || f.id.slice(6), time: '' }));
  const passees = app.docs.filter((d) => d.date < jour && (d.groups.length || d.etat !== 'preparation')).sort((a, b) => cle(b).localeCompare(cle(a)));
  const ligne = (d) => (
    <li key={d.id} className={`srow ${d.id === app.doc?.id ? 'on' : ''}`}>
      <button className="srow-main" onClick={() => app.open(d.id, 'accueil')}>
        <b>{dateLabel(d)}{d.title && <i> {d.title}</i>}</b>
        <small>{d.prevision && 'Date prévue, pas encore sur le site. '}{ETATS[d.etat]}, {plural(d.groups.length, 'réservation')}, {plural(d.groups.reduce((t, g) => t + sum(g.n), 0), 'personne')}</small>
      </button>
      <button className="btn sm" onClick={() => setSheet({ edit: d.id })}>Modifier</button>
    </li>
  );
  const d = sheet?.edit && app.docs.find((x) => x.id === sheet.edit);
  return (
    <div className="scroll"><div className="narrow">
      <div className="h-row"><h1>Séances</h1><button className="btn gold" onClick={() => setSheet({ add: true })}>Nouvelle séance</button></div>
      <p className="hint">Les séances {spectacle.titre} sont inscrites d’avance jusqu’au {new Date(`${spectacle.fin}T12:00`).toLocaleDateString('fr-FR', { dateStyle: 'long' })}. Ajoutez ici les séances en plus.</p>
      <ul className="slist">{suite.slice(0, combien).map(ligne)}</ul>
      {suite.length > combien && <button className="btn wide-btn" onClick={() => setCombien(combien + 40)}>Voir la suite ({suite.length - combien})</button>}
      {passees.length > 0 && <><h2>Passées</h2><ul className="slist">{passees.map(ligne)}</ul></>}
      {annulees.length > 0 && <><h2>Retirées du programme</h2><ul className="slist">{annulees.map((d) => <li key={d.id} className="srow"><span className="srow-main"><b>{dateLabel(d)}</b></span><button className="btn sm" onClick={() => app.poser('seance', d.id, { annulee: null }, 'Séance remise au programme.')}>Remettre</button></li>)}</ul></>}
      {sheet?.add && <Sheet title="Nouvelle séance" onClose={() => setSheet(null)}><SeanceForm label="Créer la séance" onSubmit={(x) => app.create(x, 'accueil')} /></Sheet>}
      {d && (
        <Sheet title="Modifier la séance" onClose={() => setSheet(null)}>
          <SeanceForm initial={d} label="Enregistrer" onSubmit={(x) => { app.poser('seance', d.id, x, 'Séance modifiée.'); setSheet(null); }} />
          {app.liste('personne').length > 0 && <div className="f">Personnel<span className="puces">{app.liste('personne').filter((o) => o.statut !== 'Partie').map((o) => { const l = d.personnes || [], mis = l.includes(o.titre); return <button type="button" key={o.id} aria-pressed={mis} className={mis ? 'mis' : ''} onClick={() => app.poser('seance', d.id, { personnes: mis ? l.filter((x) => x !== o.titre) : [...l, o.titre] })}>{o.titre}</button>; })}</span></div>}
          <label className="f">État<select value={d.etat} onChange={(e) => app.poser('seance', d.id, { etat: e.target.value })}>{Object.entries(ETATS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
          <div className="row">
            <button className="btn" onClick={() => { app.create(newSeance({ date: d.date, time: '', title: d.title, blocked: d.blocked, opts: d.opts })); setSheet(null); app.say('Copie vide créée : mêmes places condamnées, sans réservation.'); }}>Copier sans les réservations</button>
            <button className="btn danger-s" onClick={async () => {
              if (estProgramme(d.id)) {
                if (d.groups.length && !await confirmer(`Retirer du programme « ${dateLabel(d)} » ? Ses ${d.groups.length} réservations sont gardées et reviennent si vous la remettez.`, 'Retirer')) return;
                app.poser('seance', d.id, { annulee: true }, 'Séance retirée du programme.'); setSheet(null); return;
              }
              if (d.groups.length && !await confirmer(`Mettre à la corbeille « ${dateLabel(d)} » et ses ${d.groups.length} réservations ?`, 'Mettre à la corbeille', true)) return;
              app.agir([...d.groups.map((g) => ({ op: 'effacer', id: g.id, type: 'reservation' })), { op: 'effacer', id: d.id, type: 'seance' }], 'Séance mise à la corbeille.');
              setSheet(null);
            }}>{estProgramme(d.id) ? 'Retirer du programme' : 'Supprimer'}</button>
          </div>
        </Sheet>
      )}
    </div></div>
  );
}
