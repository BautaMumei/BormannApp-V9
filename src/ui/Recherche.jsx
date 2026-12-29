// Recherche rapide : une rubrique, un client, une séance ou une fiche, depuis n'importe où
import { useMemo, useState } from 'react';
import { MODULES } from '../modules/index.js';
import { SOURCES, dateLabel, plural, sum, today } from '../core/seance.js';
import { NOMS, plat } from '../core/activites.js';
import { TYPES, jourTexte } from '../core/types.js';
import { Icone } from './icones.jsx';
import Sheet from './Sheet.jsx';

const FICHES = { atelier: 'ateliers', anniversaire: 'anniversaires', evenement: 'evenementiel', silvanout: 'silvanout', rdv: 'rendezvous', animal: 'animaux', equipement: 'technique', article: 'stocks', client: 'commerce', personne: 'personnel' };
export default function Recherche({ app, onClose }) {
  const [q, setQ] = useState('');
  const [vise, setVise] = useState(0);
  const p = plat(q.trim());
  const groupes = useMemo(() => {
    const a = (t) => plat(String(t || '')).includes(p), jour = today();
    const pages = MODULES.filter((m) => !m.cache && (!p || a(m.label))).map((m) => ({ cle: m.id, icone: m.id, titre: m.label, aller: () => app.go(m.id) }));
    if (!p) return [['Aller à', pages]];
    const docs = [...app.docs].sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time)), suite = docs.filter((d) => d.date >= jour);
    const res = docs.filter((d) => d.groups.length).sort((x, y) => (y.date >= jour) - (x.date >= jour)).flatMap((d) => d.groups.filter((g) => a(g.name) || a(g.ref)).map((g) => ({ cle: g.id, icone: 'accueil', titre: g.name, det: `${dateLabel(d)}, ${plural(sum(g.n), 'personne')}, ${SOURCES[g.source].label}`, aller: () => { app.open(d.id); app.go('placement', g.id); } }))).slice(0, 8);
    const seances = suite.filter((d) => a(`${dateLabel(d)} ${d.title} ${jourTexte(d.date)}`)).slice(0, 5).map((d) => ({ cle: d.id, icone: 'seances', titre: `${dateLabel(d)} ${d.title}`, det: plural(d.groups.length, 'réservation'), aller: () => app.open(d.id, 'accueil') }));
    const fiches = Object.entries(FICHES).flatMap(([t, page]) => app.liste(t).filter((f) => a([f.titre, f.client, f.organisme, f.contact].join(' '))).map((f) => ({ cle: f.id, icone: page, titre: f.titre, det: [NOMS[t] || TYPES[t].titre, f.date && jourTexte(f.date)].filter(Boolean).join(', '), aller: () => (['client', 'article', 'personne'].includes(t) ? app.go(page) : app.voir(t === 'animal' ? { type: 'soin', animal: f.id } : t === 'equipement' ? { type: 'entretien', equipement: f.id } : { type: t, id: f.id })) }))).slice(0, 8);
    return [['Réservations', res], ['Séances', seances], ['Fiches', fiches], ['Rubriques', pages]].filter(([, l]) => l.length);
  }, [p, app.docs, app.etat]);
  const plats = groupes.flatMap(([, l]) => l), choisir = (x) => { onClose(); x.aller(); };
  const touche = (e) => {
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (d) { e.preventDefault(); setVise((v) => (v + d + plats.length) % (plats.length || 1)); }
    if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    if (e.key === 'Enter' && plats[vise]) { e.preventDefault(); choisir(plats[vise]); }
  };
  let i = -1;
  return (
    <Sheet large title="Rechercher" onClose={onClose}><div className="trouver">
      <input type="search" autoFocus value={q} onChange={(e) => { setQ(e.target.value); setVise(0); }} onKeyDown={touche} placeholder="Un nom, une date, une rubrique" aria-label="Rechercher" />
      {groupes.map(([t, l]) => <div key={t}><h3>{t}</h3><ul>{l.map((x) => { i += 1; return <li key={x.cle}><button className={i === vise ? 'vise' : ''} onClick={() => choisir(x)}><Icone id={x.icone} /><span><b>{x.titre}</b>{x.det && <small>{x.det}</small>}</span></button></li>; })}</ul></div>)}
      {!plats.length && <p className="hint">Rien ne correspond à « {q} ».</p>}
    </div></Sheet>
  );
}
