// Régie : matériel, pannes, entretiens, listes de contrôle, étiquettes QR
import { demander } from '../ui/dialogue.jsx';
import { useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';
import { TYPES, euro, jourTexte } from '../core/types.js';
import { plat } from '../core/activites.js';
import { dateLabel, plural, today } from '../core/seance.js';
import { entretiens, pannes, prochain } from '../core/technique.js';
import FicheVue, { Detail } from '../ui/FicheVue.jsx';

const adresse = (id) => `${location.origin}${location.pathname}#/technique?e=${id}`;
const Qr = ({ id }) => { const svg = useMemo(() => { const q = qrcode(0, 'M'); q.addData(adresse(id)); q.make(); return q.createSvgTag({ cellSize: 3, margin: 6, scalable: true }); }, [id]); return <span className="qr-e" dangerouslySetInnerHTML={{ __html: svg }} />; };
export default function Technique({ app }) {
  const [tab, setTab] = useState('materiel');
  const [id, setId] = useState(app.cible);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [sheet, setSheet] = useState(null);
  const parc = app.liste('equipement').sort((a, b) => a.titre.localeCompare(b.titre, 'fr')), inter = app.liste('intervention');
  const l = parc.filter((e) => (!cat || e.categorie === cat) && (!q.trim() || plat([e.titre, e.marque, e.serie, e.emplacement].join(' ')).includes(plat(q)))), ouvertes = pannes(inter), echeances = entretiens(app.liste);
  const nom = (x) => app.fiche(x)?.titre || 'Équipement supprimé', e = id && app.fiche(id);
  const histo = (x) => inter.filter((i) => i.equipement === x).sort((a, b) => b.date.localeCompare(a.date));
  const fini = (i) => { app.agir([{ op: 'poser', id: i.id, type: 'intervention', patch: { statut: 'Terminée' } }, ...(i.genre === 'Panne' && app.fiche(i.equipement) ? [{ op: 'poser', id: i.equipement, type: 'equipement', patch: { etat: 'En service' } }] : [])], 'Terminé. L’équipement est noté en service.'); };
  const Inter = ({ x, avec }) => <li className="srow"><button className="srow-main" onClick={() => setSheet({ type: 'intervention', id: x.id, extra: { equipement: x.equipement } })}><b>{avec && `${nom(x.equipement)} : `}{x.titre}</b><small>{jourTexte(x.date)}, {x.genre}, <span className={`pay ${x.statut === 'Terminée' ? 'avance' : 'non'}`}>{x.statut}</span>{x.par && `, ${x.par}`}{x.cout ? `, ${euro(x.cout)}` : ''}</small></button>{x.statut !== 'Terminée' && <button className="btn sm" onClick={() => fini(x)}>Terminé</button>}</li>;
  // Une panne signalée change l'état du matériel en même temps
  const signaler = async (x) => { const t = await demander(`Quel est le problème avec « ${x.titre} » ?`, '', 'Signaler'); if (t?.trim()) app.agir([{ op: 'poser', id: `i${Date.now().toString(36)}`, type: 'intervention', patch: { equipement: x.id, titre: t.trim(), genre: 'Panne', statut: 'À faire', date: today(), par: '', cout: null, remarques: `Signalé par : ${app.poste}` } }, { op: 'poser', id: x.id, type: 'equipement', patch: { etat: 'En panne' } }], 'Panne signalée.'); };
  if (e) {
    const p = prochain(e, inter);
    return (
      <div className="scroll"><div className="narrow">
        <div className="h-row"><button className="btn" onClick={() => { setId(null); app.oublier(); }}>Tout le matériel</button><div className="row"><button className="btn" onClick={() => setSheet({ type: 'equipement', id: e.id, edit: true })}>Modifier</button><button className="btn" onClick={() => app.imprimer(e.titre, <><div className="etiquettes"><div><Qr id={e.id} /><b>{e.titre}</b><small>{e.serie}</small></div></div><Detail type="equipement" f={e} app={app} /><h3>Historique</h3><ul>{histo(e.id).map((i) => <li key={i.id}>{jourTexte(i.date)}, {i.genre} : {i.titre} ({i.statut})</li>)}</ul></>)}>Imprimer</button></div></div>
        <h1>{e.titre}</h1><section className="block fiche-qr"><Detail type="equipement" f={e} app={app} /><Qr id={e.id} /></section>
        {p && <p className={p < today() ? 'alert' : 'hint'}>Prochain entretien : {jourTexte(p)}{p < today() && ', en retard'}.</p>}
        <div className="row"><button className="btn gold" onClick={() => signaler(e)}>Signaler une panne</button><button className="btn" onClick={() => setSheet({ type: 'intervention', extra: { equipement: e.id, genre: 'Entretien', statut: 'Terminée' } })}>Noter un entretien ou une réparation</button></div>
        <h2>Historique</h2>{!histo(e.id).length && <p className="hint">Aucune intervention.</p>}<ul className="slist">{histo(e.id).map((x) => <Inter key={x.id} x={x} />)}</ul>
        {sheet && <FicheVue type={sheet.type} id={sheet.id} initialEdit={sheet.edit} extra={sheet.extra} app={app} onClose={() => setSheet(null)} />}
      </div></div>
    );
  }
  return (
    <div className="scroll"><div className="narrow">
      <div className="h-row"><h1>Technique</h1><div className="row">{tab === 'materiel' && <><button className="btn gold" onClick={() => setSheet({ type: 'equipement' })}>Ajouter un équipement</button>{l.length > 0 && <button className="btn" onClick={() => app.imprimer('Étiquettes du matériel', <div className="etiquettes">{l.map((x) => <div key={x.id}><Qr id={x.id} /><b>{x.titre}</b><small>{x.serie}</small></div>)}</div>)}>Étiquettes QR</button>}</>}{tab === 'listes' && <button className="btn gold" onClick={() => setSheet({ type: 'modelecheck' })}>Ajouter une liste</button>}</div></div>
      <div className="seg defile">{[['materiel', 'Matériel'], ['pannes', `Pannes${ouvertes.length ? ` (${ouvertes.length})` : ''}`], ['entretien', 'Entretien'], ['listes', 'Listes de contrôle']].map(([k, t]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t}</button>)}</div>
      {tab === 'materiel' && <>
        <div className="filtres"><input type="search" placeholder="Chercher" aria-label="Chercher" value={q} onChange={(x) => setQ(x.target.value)} /><select aria-label="Catégorie" value={cat} onChange={(x) => setCat(x.target.value)}><option value="">Toutes les catégories</option>{[...new Set(parc.map((x) => x.categorie))].map((c) => <option key={c}>{c}</option>)}</select></div>
        {!parc.length && <p className="hint">Son, lumière, chauffage, groupe électrogène… Une fiche par appareil, avec sa notice, ses pannes et ses entretiens.</p>}
        <ul className="slist">{l.map((x) => <li key={x.id} className={`srow ${x.etat === 'En panne' ? 'stock-bas' : ''}`}><button className="srow-main" onClick={() => setId(x.id)}><b>{x.titre}</b><small>{[x.categorie, x.emplacement, x.etat].filter(Boolean).join(', ')}</small></button></li>)}</ul></>}
      {tab === 'pannes' && <>{!ouvertes.length && <p className="hint">Aucune panne en cours.</p>}<ul className="slist">{ouvertes.map((x) => <Inter key={x.id} x={x} avec />)}</ul></>}
      {tab === 'entretien' && <>{!echeances.length && <p className="hint">Indiquez « Entretien tous les … mois » sur une fiche : la date apparaîtra ici et dans le calendrier.</p>}<ul className="slist">{echeances.map(({ e: x, date }) => <li key={x.id} className={`srow ${date < today() ? 'stock-bas' : ''}`}><button className="srow-main" onClick={() => setId(x.id)}><b>{x.titre}</b><small>{date < today() ? 'En retard depuis le' : 'Prévu le'} {jourTexte(date)}</small></button><button className="btn sm" onClick={() => app.poser('intervention', null, { equipement: x.id, titre: 'Entretien', genre: 'Entretien', statut: 'Terminée', date: today(), par: '', cout: null, remarques: '' }, 'Entretien noté.')}>Fait aujourd’hui</button></li>)}</ul></>}
      {tab === 'listes' && <Controles app={app} modifier={(x) => setSheet({ type: 'modelecheck', id: x })} />}
      {sheet && <FicheVue type={sheet.type} id={sheet.id} extra={sheet.extra} app={app} onClose={() => setSheet(null)} />}
    </div></div>
  );
}
function Controles({ app, modifier }) {
  const jour = today(), proches = app.docs.filter((d) => d.date >= jour).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).slice(0, 10);
  const [seance, setSeance] = useState(proches[0]?.id || '');
  const modeles = app.liste('modelecheck').sort((a, b) => a.moment.localeCompare(b.moment) * -1);
  const d = app.docs.find((x) => x.id === seance);
  if (!modeles.length) return <p className="hint">Créez une liste, un point par ligne : « Extincteurs en place », « Sorties dégagées »… Elle se coche ensuite à chaque séance.</p>;
  return (
    <>
      <label className="f">Séance<select value={seance} onChange={(e) => setSeance(e.target.value)}>{proches.map((x) => <option key={x.id} value={x.id}>{dateLabel(x)} {x.title}</option>)}</select></label>
      {modeles.map((m) => {
        const cle = `controle-${seance}-${m.id}`, c = app.fiche(cle) || {}, points = (m.points || '').split('\n').map((s) => s.trim()).filter(Boolean), faits = points.filter((p) => c[`p:${p}`]).length;
        return (
          <section key={m.id} className="block"><div className="h-row"><h3>{m.titre}</h3><span className={`pay ${faits === points.length ? 'avance' : 'non'}`}>{m.moment}, {faits} sur {plural(points.length, 'point')}</span></div>
            {points.map((p) => <label key={p} className="check"><input type="checkbox" checked={!!c[`p:${p}`]} disabled={!d} onChange={(e) => app.poser('controle', cle, { seance, modele: m.id, [`p:${p}`]: e.target.checked ? app.poste : null })} />{p}{c[`p:${p}`] && <small className="hint"> {c[`p:${p}`]}</small>}</label>)}
            <button className="btn sm" onClick={() => modifier(m.id)}>Modifier la liste</button></section>
        );
      })}
    </>
  );
}
export { TYPES };
