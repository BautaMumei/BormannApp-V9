import { reglagesSpectacle } from '../core/programme.js';
import { dateLabel } from '../core/seance.js';
import { frequentation } from '../core/finances.js';
import { Barres, Fig } from '../ui/Fig.jsx';

const pc = (v) => (v === null ? 'inconnu' : `${Math.round(v * 100)} %`);
export default function Frequentation({ app }) {
  const cap = app.venue.seats.length - reglagesSpectacle(app.etat).blocked.length;
  const f = frequentation(app.docs, cap), dernieres = f.seances.slice(-14);
  const tables = [['Par origine', f.sources], ['Par jour', f.jours], ['Par horaire', f.heures], ['Par catégorie', f.categories]];
  if (!f.seances.length) return <div className="scroll"><div className="narrow"><h1>Fréquentation</h1><p className="hint">Les chiffres apparaissent dès qu’une séance est marquée « Terminée » dans Accueil.</p></div></div>;
  return (
    <div className="scroll"><div className="wide">
      <div className="h-row"><h1>Fréquentation</h1><button className="btn" onClick={() => app.imprimer('Fréquentation', <table><thead><tr><th>Séance</th><th>Réservés</th><th>Venus</th><th>Présence</th><th>Remplissage</th></tr></thead><tbody>{[...f.seances].reverse().map((s) => <tr key={s.d.id}><td>{dateLabel(s.d, false)}</td><td>{s.reserve}</td><td>{s.venus}</td><td>{pc(s.presence)}</td><td>{pc(s.remplissage)}</td></tr>)}</tbody></table>)}>Imprimer</button></div>
      <section className="block"><div className="figs"><Fig n={f.seances.length} t="séances terminées" /><Fig n={f.total.reserve} t="places réservées" /><Fig n={f.total.venus} t="spectateurs venus" tone="ok" /><Fig n={pc(f.total.presence)} t="de présence" /><Fig n={pc(1 - f.total.presence)} t="de désistement" /><Fig n={pc(f.seances.reduce((t, s) => t + s.remplissage, 0) / f.seances.length)} t="de remplissage moyen" /></div></section>
      <section className="block"><h2>Spectateurs venus par séance</h2><Barres data={dernieres.map((s) => ({ nom: dateLabel(s.d, false), v: s.venus }))} /></section>
      <div className="deux egal">{tables.map(([t, l]) => <section key={t} className="block"><h2>{t}</h2><div className="tables un"><table><thead><tr><th></th><th>Réservés</th><th>Venus</th><th>Présence</th></tr></thead><tbody>{l.map((x) => <tr key={x.nom}><td>{x.nom}</td><td>{x.reserve}</td><td>{x.venus}</td><td>{pc(x.presence)}</td></tr>)}</tbody></table></div></section>)}</div>
      <p className="hint">L’estimation affichée dans Accueil utilise ces taux à partir de 3 séances terminées par origine. Elle reste informative.</p>
    </div></div>
  );
}
