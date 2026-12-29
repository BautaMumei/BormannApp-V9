// Personnel : planning général ou individuel, absences, conflits
import { useState } from 'react';
import { COULEURS, NOMS, agenda, ajouterJours, conflits, lundi, plat } from '../core/activites.js';
import { absences, changements, estPour, heures, libres, trace } from '../core/personnel.js';
import { jourTexte } from '../core/types.js';
import { plural, today } from '../core/seance.js';
import { prefs } from '../core/local.js';
import FicheVue from '../ui/FicheVue.jsx';
import Sheet from '../ui/Sheet.jsx';

export default function Equipe({ app }) {
  const [tab, setTab] = useState('planning');
  const [qui, setQui] = useState(() => prefs.get('moi') || '');
  const [sem, setSem] = useState(lundi(today()));
  const [sheet, setSheet] = useState(null);
  const [vu, setVu] = useState(() => prefs.get('vu') || {});
  const gens = app.liste('personne').filter((p) => p.statut !== 'Partie').sort((a, b) => a.titre.localeCompare(b.titre, 'fr')), indispos = app.liste('indispo');
  const tous = agenda(app.liste, app.docs).filter((e) => !['soin', 'entretien'].includes(e.type)), futurs = tous.filter((e) => e.date >= today());
  const pour = (l) => (qui ? l.filter((e) => estPour(e, qui)) : l);
  const jours = Array.from({ length: 7 }, (_, i) => ajouterJours(sem, i)), semaine = pour(tous).filter((e) => e.date >= sem && e.date <= jours[6]);
  const mois = pour(tous).filter((e) => e.date.startsWith(sem.slice(0, 7)));
  const abs = absences(futurs, indispos).filter((x) => !qui || plat(x.i.personne) === plat(qui)), heurts = conflits(futurs).filter((c) => c.genre === 'personnes' && (!qui || plat(c.quoi) === plat(qui)));
  const miens = qui ? pour(futurs) : [], ch = qui ? changements(miens, vu[qui]) : { neuf: [], modifie: [], retire: 0 }, nb = ch.neuf.length + ch.modifie.length + ch.retire;
  const lu = () => { const n = { ...vu, [qui]: trace(miens) }; prefs.set('vu', n); setVu(n); };
  const cur = sheet?.affecter && tous.find((e) => e.id === sheet.affecter);
  const affecter = (nom) => { const l = cur.personnes; app.poser(cur.type, cur.id, { personnes: l.some((p) => plat(p) === plat(nom)) ? l.filter((p) => plat(p) !== plat(nom)) : [...l, nom] }); };
  const dispo = cur ? new Set(libres(gens, tous, indispos, cur).map((p) => p.id)) : null;
  const absent = (d) => indispos.filter((i) => i.date <= d && (i.jusquau || i.date) >= d && (!qui || plat(i.personne) === plat(qui)));
  const Tableau = () => <table><thead><tr><th>Jour</th><th>Horaire</th><th>Activité</th><th>Personnel</th></tr></thead><tbody>{semaine.map((e) => <tr key={e.id}><td>{jourTexte(e.date, true)}</td><td>{e.montage && `montage ${e.montage}, `}{e.debut}{e.fin && ` à ${e.fin}`}</td><td>{e.titre}</td><td>{e.personnes.join(', ')}</td></tr>)}</tbody></table>;
  return (
    <div className="scroll"><div className="wide">
      <div className="h-row"><h1>Personnel</h1><div className="row">
        {tab === 'planning' ? <button className="btn" onClick={() => app.imprimer(`Planning${qui ? ` de ${qui}` : ''}, semaine du ${jourTexte(sem)}`, <Tableau />)}>Imprimer</button> : <button className="btn gold" onClick={() => setSheet({ fiche: tab })}>Ajouter {tab === 'personne' ? 'une personne' : 'une absence'}</button>}</div></div>
      <div className="seg defile">{[['planning', 'Planning'], ['personne', 'Équipe'], ['indispo', 'Absences']].map(([k, t]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t}</button>)}</div>
      {tab === 'planning' && <>
        <div className="h-row outils"><label className="qui">Planning de <select value={qui} onChange={(e) => { setQui(e.target.value); prefs.set('moi', e.target.value || null); }}><option value="">toute l’équipe</option>{gens.map((p) => <option key={p.id}>{p.titre}</option>)}{qui && !gens.some((p) => p.titre === qui) && <option>{qui}</option>}</select></label>
          <div className="row"><button className="btn" aria-label="Semaine précédente" onClick={() => setSem(ajouterJours(sem, -7))}>‹</button><button className="btn" onClick={() => setSem(lundi(today()))}>Cette semaine</button><button className="btn" aria-label="Semaine suivante" onClick={() => setSem(ajouterJours(sem, 7))}>›</button></div></div>
        {!gens.length && <p className="hint">Ajoutez d’abord les personnes dans « Équipe ». Vous pourrez ensuite les affecter aux séances et activités.</p>}
        {qui && !vu[qui] && <p className="hint">Touchez « J’ai lu ce planning » : l’application signalera ensuite, sur cet appareil, ce qui change. <button className="btn sm" onClick={lu}>J’ai lu ce planning</button></p>}
        {qui && vu[qui] && nb > 0 && <section className="block annonce"><b>{plural(nb, 'changement')} depuis votre dernière lecture</b><ul className="simple">{miens.filter((e) => ch.neuf.includes(e.id) || ch.modifie.includes(e.id)).map((e) => <li key={e.id}><span>{ch.neuf.includes(e.id) ? 'Nouveau' : 'Modifié'} : {e.titre}</span><b>{jourTexte(e.date)}</b></li>)}</ul>{ch.retire > 0 && <p>{plural(ch.retire, 'activité')} en moins.</p>}<button className="btn" onClick={lu}>J’ai lu</button></section>}
        {(abs.length > 0 || heurts.length > 0) && <section className="block urgent"><h2>À régler</h2>{abs.map(({ e, i }, k) => <p key={k}>{jourTexte(e.date)} : <b>{i.personne}</b> est absent mais prévu pour « {e.titre} ».</p>)}{heurts.map((c, k) => <p key={`h${k}`}>{jourTexte(c.date)} : <b>{c.quoi}</b> est prévu en même temps pour « {c.a.titre} » et « {c.b.titre} ».</p>)}</section>}
        <p className="hint">Semaine du {jourTexte(sem)} : {String(heures(semaine)).replace('.', ',')} h prévues{qui ? '' : ' d’activité'}. Mois : {String(heures(mois)).replace('.', ',')} h. Calculé avec les horaires des fiches, montage compris.</p>
        {jours.map((d) => { const l = semaine.filter((e) => e.date === d), a = absent(d); return (
          <section key={d} className={`jour ${d === today() ? 'auj' : ''}`}><h3 className="cap">{jourTexte(d, true)}</h3>
            {a.length > 0 && <p className="hint">Absents : {a.map((i) => `${i.personne}${i.debut ? ` (${i.debut} à ${i.fin})` : ''}`).join(', ')}</p>}
            {!l.length ? <p className="hint">Rien de prévu.</p> : <ul className="lignes">{l.map((e) => <li key={e.id}><button onClick={() => setSheet({ affecter: e.id })}><i style={{ background: COULEURS[e.type] }} /><span><b>{e.titre}</b><small>{e.debut || 'journée'}{e.fin && ` à ${e.fin}`}, {NOMS[e.type]}. {e.personnes.length ? e.personnes.join(', ') : 'Personne d’affecté'}</small></span></button></li>)}</ul>}</section>); })}
      </>}
      {tab === 'personne' && <><ul className="slist">{app.liste('personne').sort((a, b) => a.titre.localeCompare(b.titre, 'fr')).map((p) => <li key={p.id} className="srow"><button className="srow-main" onClick={() => setSheet({ fiche: 'personne', id: p.id })}><b>{p.titre}</b><small>{[(p.fonctions || []).join(', '), p.habitudes, p.statut === 'Partie' && 'partie'].filter(Boolean).join('. ')}</small></button></li>)}</ul><p className="hint">Toute l’équipe voit cette liste. N’y mettez ni salaire, ni motif d’absence, ni donnée de santé.</p></>}
      {tab === 'indispo' && <ul className="slist">{indispos.sort((a, b) => b.date.localeCompare(a.date)).map((i) => <li key={i.id} className="srow"><button className="srow-main" onClick={() => setSheet({ fiche: 'indispo', id: i.id })}><b>{i.personne}</b><small>{jourTexte(i.date)}{i.jusquau && i.jusquau !== i.date && ` au ${jourTexte(i.jusquau)}`}{i.debut && `, ${i.debut} à ${i.fin}`}</small></button></li>)}</ul>}
      {sheet?.fiche && <FicheVue type={sheet.fiche} id={sheet.id} extra={sheet.fiche === 'indispo' && qui ? { personne: qui } : {}} app={app} onClose={() => setSheet(null)} />}
      {cur && (
        <Sheet title={cur.titre} onClose={() => setSheet(null)}>
          <p>{jourTexte(cur.date, true)}{cur.debut && `, ${cur.debut}`}{cur.fin && ` à ${cur.fin}`}</p>
          <div className="puces">{gens.map((p) => { const mis = estPour(cur, p.titre); return <button key={p.id} aria-pressed={mis} className={mis ? 'mis' : dispo.has(p.id) ? '' : 'off'} onClick={() => affecter(p.titre)}>{p.titre}{!mis && !dispo.has(p.id) && ' (pris ou absent)'}</button>; })}</div>
          {cur.personnes.filter((n) => !gens.some((p) => plat(p.titre) === plat(n))).length > 0 && <p className="hint">Aussi : {cur.personnes.filter((n) => !gens.some((p) => plat(p.titre) === plat(n))).join(', ')}</p>}
          {!gens.length && <p className="hint">Ajoutez d’abord les personnes dans « Équipe ».</p>}
          <button className="btn wide-btn" onClick={() => app.voir(cur)}>Ouvrir l’activité</button>
        </Sheet>
      )}
    </div></div>
  );
}
