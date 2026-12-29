import { useState } from 'react';
import { TYPES, jourTexte, valeurTexte } from '../core/types.js';
import { today } from '../core/seance.js';
import FicheVue, { Detail } from '../ui/FicheVue.jsx';

export default function Animaux({ app }) {
  const [id, setId] = useState(app.cible);
  const [sheet, setSheet] = useState(null);
  const animaux = app.liste('animal').sort((a, b) => a.titre.localeCompare(b.titre, 'fr'));
  const a = id && app.fiche(id);
  const soinsDe = (x) => app.liste('soin').filter((s) => s.animal === x).sort((p, q) => q.date.localeCompare(p.date));
  const rappel = (x) => soinsDe(x).filter((s) => s.rappel >= today()).sort((p, q) => p.rappel.localeCompare(q.rappel))[0];
  const Histo = ({ l }) => <table><thead><tr><th>Date</th><th>Nature</th><th>Objet</th><th>Rappel</th><th>Poids</th><th>Remarques</th></tr></thead><tbody>{l.map((s) => <tr key={s.id}><td>{jourTexte(s.date)}</td><td>{s.genre}</td><td>{s.titre}</td><td>{jourTexte(s.rappel)}</td><td>{s.poids ? `${s.poids} kg` : ''}</td><td>{s.remarques}</td></tr>)}</tbody></table>;
  if (a) {
    const l = soinsDe(a.id);
    return (
      <div className="scroll"><div className="narrow">
        <div className="h-row"><button className="btn" onClick={() => { setId(null); app.oublier(); }}>Tous les animaux</button><div className="row"><button className="btn" onClick={() => setSheet({ type: 'animal', id: a.id, edit: true })}>Modifier</button><button className="btn" onClick={() => app.imprimer(`Dossier de ${a.titre}`, <><Detail type="animal" f={a} app={app} /><h3>Historique</h3><Histo l={l} /></>)}>Imprimer le dossier</button></div></div>
        <h1>{a.titre}</h1><section className="block"><Detail type="animal" f={a} app={app} /></section>
        <div className="h-row"><h2>Historique des soins</h2><button className="btn gold" onClick={() => setSheet({ type: 'soin' })}>Ajouter un soin</button></div>
        {!l.length && <p className="hint">Aucun soin enregistré.</p>}
        <ul className="slist">{l.map((s) => <li key={s.id} className="srow"><button className="srow-main" onClick={() => setSheet({ type: 'soin', id: s.id })}><b>{s.titre}</b><small>{jourTexte(s.date)}, {s.genre}{s.rappel && `, rappel le ${jourTexte(s.rappel)}`}{s.poids ? `, ${valeurTexte(TYPES.soin.champs.find((c) => c.k === 'poids'), s.poids)} kg` : ''}</small></button></li>)}</ul>
        {sheet && <FicheVue type={sheet.type} id={sheet.id} initialEdit={sheet.edit} extra={{ animal: a.id }} app={app} onClose={() => setSheet(null)} />}
      </div></div>
    );
  }
  return (
    <div className="scroll"><div className="narrow">
      <div className="h-row"><h1>Animaux</h1><button className="btn gold" onClick={() => setSheet({ type: 'animal' })}>Ajouter un animal</button></div>
      {!animaux.length && <p className="hint">Une fiche par animal, avec ses soins, vaccins et rappels. Les rappels apparaissent dans le calendrier.</p>}
      <ul className="slist">{animaux.map((x) => { const r = rappel(x.id); return <li key={x.id} className="srow"><button className="srow-main" onClick={() => setId(x.id)}><b>{x.titre}</b><small>{[x.espece, x.sexe].filter(Boolean).join(', ')}{r && `. Rappel le ${jourTexte(r.rappel)} : ${r.titre}`}</small></button></li>; })}</ul>
      {sheet && <FicheVue type="animal" app={app} onClose={() => setSheet(null)} />}
    </div></div>
  );
}
