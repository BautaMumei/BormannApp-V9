import { confirmer } from '../ui/dialogue.jsx';
import { Jauge } from '../ui/Salle.jsx';
import { useState } from 'react';
import { CATS, CAT_KEYS, LINES } from '../core/venue.js';
import { ETATS, PAY, SOURCES, dateLabel, describeN, editReservation, expected, linesOf, missing, plural, release, removeReservation, restore, seatsOf, setHere, setPay, setSeated, sum, whereText } from '../core/seance.js';
import { estimer } from '../core/finances.js';
import { PasteForm, ReservationForm } from '../ui/forms.jsx';
import ImportPdf from './ImportPdf.jsx';
import Sheet from '../ui/Sheet.jsx';
import { Fig } from '../ui/Fig.jsx';

const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const STATUTS = {
  attendus: ['Attendus', (g) => expected(g) > 0],
  arrives: ['Arrivés', (g) => g.here > 0],
  regler: ['À régler', (g) => g.pay === 'non'],
  sans: ['Sans place', (g, doc, venue) => missing(doc, venue, g).length > 0],
  absents: ['Places libérées', (g) => g.absent > 0],
};

export default function Accueil({ app }) {
  const { doc, venue, stats: s, change, say } = app;
  const [q, setQ] = useState('');
  const [f, setF] = useState({ source: '', cat: '', statut: '' });
  const [sheet, setSheet] = useState(null); // 'add' | 'paste' | {edit} | {arrive}
  const list = doc.groups.filter((g) => (!q.trim() || plain(`${g.name} ${g.ref} ${g.num}`).includes(plain(q.trim())))
    && (!f.source || g.source === f.source) && (!f.cat || linesOf(g).some((c) => LINES[c].cat === f.cat)) && (!f.statut || STATUTS[f.statut][1](g, doc, venue)))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr', { numeric: true }));
  const late = doc.groups.filter((g) => expected(g) > 0);
  const lateFree = late.filter((g) => g.pay === 'non' && g.source === 'site'), latePaid = late.filter((g) => g.pay !== 'non');
  const people = (gs) => gs.reduce((t, g) => t + expected(g), 0);
  const free1 = (g) => { const r = release(doc, venue, g); if (r.error) say(r.error); else change(r.doc, `${g.name} : ${plural(r.freed, 'place')} libérée${r.freed > 1 ? 's' : ''}.`); };
  const freeAll = async () => {
    if (!await confirmer(`Libérer les places de ${plural(people(lateFree), 'personne')} du site officiel, non arrivées et non réglées ?`, 'Libérer')) return;
    change(lateFree.reduce((d, g) => release(d, venue, g).doc, doc), `Places libérées pour ${plural(lateFree.length, 'réservation')}.`);
  };
  const estimation = estimer(doc, app.docs);
  const active = (id) => doc.groups.find((g) => g.id === id);

  return (
    <div className="scroll"><div className="wide">
      <section className="block">
        <div className="h-row"><h1>{s.here} arrivé{s.here > 1 ? 's' : ''} sur {s.reserved}</h1><span className={`etat ${doc.etat}`}>{ETATS[doc.etat]}</span></div>
        <Jauge parts={[[s.here, 'arrivés', 'var(--ok)'], [s.expected, 'attendus', 'var(--gold)'], [s.free, 'places libres', 'var(--line2)']]} />
        {(s.non > 0 || s.missing > 0) && <p className="alert">{[s.non && `${plural(s.non, 'place')} à régler`, s.missing && `${plural(s.missing, 'personne')} sans place attribuée`].filter(Boolean).join(', ')}.</p>}
        {estimation && doc.etat === 'preparation' && <p className="hint">Estimation : environ {estimation.venus} personnes devraient venir, d’après les séances passées. Aucune place n’est libérée sur cette base.</p>}
        <details className="more"><summary>Tout le détail</summary>
          <div className="figs">
            <Fig n={s.revendeur} t="par les revendeurs" /><Fig n={s.site} t="sur le site officiel" /><Fig n={s.caisse} t="en caisse" /><Fig n={s.groupe} t="groupes du bureau" />
            <Fig n={s.avance} t="prépayées" /><Fig n={s.place} t="réglées sur place" /><Fig n={s.assigned} t="attribuées sur le plan" /><Fig n={s.seated} t="installés" />
            <Fig n={s.absent} t="absents" /><Fig n={s.blocked} t="condamnées" /><Fig n={`${s.rate} %`} t="de remplissage" />
          </div>
          <div className="tables">
            <table><thead><tr><th>Origine</th><th>Réservées</th><th>Arrivés</th><th>Attendus</th></tr></thead><tbody>{Object.entries(s.sources).map(([k, x]) => <tr key={k}><td>{SOURCES[k].label}</td><td>{x.reserved}</td><td>{x.here}</td><td>{x.expected}</td></tr>)}</tbody></table>
            <table><thead><tr><th>Catégorie</th><th>Réservées</th><th>Libres</th><th>Capacité</th></tr></thead><tbody>{CAT_KEYS.map((c) => <tr key={c}><td>{CATS[c].label}</td><td>{s.cats[c].reserved}</td><td>{s.cats[c].free}</td><td>{s.cats[c].cap}</td></tr>)}</tbody></table>
          </div>
        </details>
        <div className="row">
          {doc.etat === 'preparation' && <button className="btn" onClick={() => change({ ...doc, etat: 'en_cours' }, 'Spectacle commencé. Vous pouvez libérer les places des absents.')}>Début du spectacle</button>}
          {doc.etat === 'en_cours' && <button className="btn" onClick={() => change({ ...doc, etat: 'terminee' }, 'Séance terminée.')}>Terminer la séance</button>}
          {doc.etat !== 'preparation' && <button className="btn" onClick={() => change({ ...doc, etat: 'preparation' }, `Séance remise « ${ETATS.preparation} ».`)}>Revenir à la préparation</button>}
          <button className="btn" onClick={() => app.imprimer(dateLabel(doc), <Liste list={list} doc={doc} venue={venue} />)}>Imprimer la liste</button>
        </div>
      </section>

      {doc.etat === 'en_cours' && late.length > 0 && (
        <section className="block late">
          <h2>{plural(people(late), 'personne')} non arrivée{people(late) > 1 ? 's' : ''}</h2>
          <p>{people(lateFree)} du site officiel non réglées, {people(latePaid)} déjà réglées, {people(late) - people(lateFree) - people(latePaid)} autres. Rien n’est libéré automatiquement.</p>
          {lateFree.length > 0 && <button className="btn" onClick={freeAll}>Libérer les {people(lateFree)} places du site officiel</button>}
          <p className="hint">Pour un groupe ou une réservation déjà réglée, utilisez « Libérer » sur sa ligne.</p>
        </section>
      )}

      <div className="bar-add">
        <button className="btn gold" onClick={() => setSheet('add')}>Ajouter une réservation</button>
        <button className="btn" onClick={() => setSheet('pdf')}>Importer des PDF</button>
        <button className="btn" onClick={() => setSheet('paste')}>Coller une liste</button>
      </div>
      <div className="barre-liste"><div className="filters">
        <input type="search" placeholder="Nom ou numéro" aria-label="Chercher une réservation" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Origine" value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })}><option value="">Toutes origines</option>{Object.entries(SOURCES).map(([k, x]) => <option key={k} value={k}>{x.label}</option>)}</select>
        <select aria-label="Catégorie" value={f.cat} onChange={(e) => setF({ ...f, cat: e.target.value })}><option value="">Toutes catégories</option>{CAT_KEYS.map((c) => <option key={c} value={c}>{CATS[c].label}</option>)}</select>
      </div>
      {doc.groups.length > 0 && <div className="puces" role="group" aria-label="Statut">{[['', ['Tous', () => true]], ...Object.entries(STATUTS)].map(([k, [t, test]]) => { const n = doc.groups.filter((g) => test(g, doc, venue)).length; return (n > 0 || !k || f.statut === k) && <button key={k} aria-pressed={f.statut === k} className={f.statut === k ? 'on' : ''} onClick={() => setF({ ...f, statut: k })}>{t}<b>{n}</b></button>; })}</div>}</div>

      {!doc.groups.length && <p className="hint">Ajoutez les réservations une par une, ou collez une liste : une réservation par ligne, avec le nom, le nombre et la catégorie.</p>}
      {doc.groups.length > 0 && !list.length && <p className="hint">Aucune réservation ne correspond.</p>}
      <ul className="rlist">
        {list.map((g) => {
          const seats = seatsOf(doc, venue, g.id), n = sum(g.n), wait = expected(g);
          return (
            <li key={g.id} className={`res ${wait ? '' : 'done'}`}>
              <button className="res-main" onClick={() => setSheet({ edit: g.id })}>
                <span className="who"><b>{g.name}</b><small>{SOURCES[g.source].label}{g.ref && `, n° ${g.ref}`}</small><small>{describeN(g.n)}</small>{g.note && <small className="note">{g.note}</small>}</span>
                <span className="tot">{g.here ? `${g.here}/${n}` : n}</span>
              </button>
              <div className="res-info">
                <span className={`pay ${g.pay}`}>{PAY[g.pay].label}</span>
                {g.seated && <span className="pay seated">Installés</span>}
                {g.absent > 0 && <span className="pay absent">{plural(g.absent, 'absent')}</span>}
                <span className="seats">{seats.length ? whereText(seats, venue) : 'Aucune place attribuée'}</span>
              </div>
              <div className="card-act">
                {wait > 0 && <button className="btn sm gold" onClick={() => change(setHere(doc, g, g.here + wait), `${g.name} : arrivés.`)}>{g.here ? `Les ${wait} autres` : n > 1 ? `Arrivés (${n})` : 'Arrivé'}</button>}
                {(n > 1 || g.here > 0) && <button className="btn sm" onClick={() => setSheet({ arrive: g.id })}>{g.here ? 'Corriger' : 'En partie'}</button>}
                {g.pay === 'non' && <button className="btn sm" onClick={() => change(setPay(doc, g, 'place'), `${g.name} : réglé sur place.`)}>Encaissé</button>}
                {g.here > 0 && !g.seated && <button className="btn sm" onClick={() => change(setSeated(doc, g, true))}>Installés</button>}
                {seats.length > 0 && <button className="btn sm" onClick={() => app.go('placement', g.id)}>Plan</button>}
                {doc.etat === 'en_cours' && wait > 0 && <button className="btn sm" onClick={() => free1(g)}>Libérer</button>}
                {g.absent > 0 && <button className="btn sm" onClick={() => change(restore(doc, venue, g), `${g.name} : de nouveau attendus.`)}>Rétablir</button>}
              </div>
            </li>
          );
        })}
      </ul>

      {sheet === 'add' && <Sheet title="Ajouter une réservation" onClose={() => setSheet(null)}><ReservationForm source="site" stats={s} label="Ajouter" onSubmit={(g, place) => { app.addTo([g], place); setSheet(null); }} /></Sheet>}
      {sheet === 'pdf' && <Sheet large title="Importer des PDF" onClose={() => setSheet(null)}><ImportPdf app={app} onClose={() => setSheet(null)} /></Sheet>}
      {sheet === 'paste' && <Sheet title="Coller une liste" onClose={() => setSheet(null)}><PasteForm source="fnac" onSubmit={(gs) => { app.addTo(gs); setSheet(null); }} /></Sheet>}
      {sheet?.edit && active(sheet.edit) && (
        <Sheet title="Modifier la réservation" onClose={() => setSheet(null)}>
          <ReservationForm initial={active(sheet.edit)} stats={s} label="Enregistrer" onSubmit={(p) => { change(editReservation(doc, venue, active(sheet.edit), p)); setSheet(null); }} />
          <button className="btn danger" onClick={() => { const g = active(sheet.edit); change(removeReservation(doc, g), `${g.name} supprimé. « Annuler » pour revenir en arrière.`); setSheet(null); }}>Supprimer et libérer les places</button>
        </Sheet>
      )}
      {sheet?.arrive && active(sheet.arrive) && <Partial g={active(sheet.arrive)} onClose={() => setSheet(null)} onSave={(k) => { const g = active(sheet.arrive); change(setHere(doc, g, k), `${g.name} : ${k} sur ${sum(g.n)}.`); setSheet(null); }} />}
    </div></div>
  );
}

function Liste({ list, doc, venue }) {
  return (
    <table>
      <thead><tr><th></th><th>Nom</th><th>Origine</th><th>Pers.</th><th>Catégorie</th><th>Paiement</th><th>Places</th></tr></thead>
      <tbody>{list.map((g) => <tr key={g.id}><td>{expected(g) ? '☐' : '☑'}</td><td>{g.name}{g.note && ` (${g.note})`}</td><td>{SOURCES[g.source].label}</td><td>{sum(g.n)}</td><td>{describeN(g.n)}</td><td>{PAY[g.pay].label}</td><td>{whereText(seatsOf(doc, venue, g.id), venue)}</td></tr>)}</tbody>
    </table>
  );
}

function Partial({ g, onClose, onSave }) {
  const max = sum(g.n) - g.absent;
  const [k, setK] = useState(g.here || max);
  const put = (v) => setK(Math.max(0, Math.min(max, v)));
  return (
    <Sheet title={g.name} onClose={onClose}>
      <p>Combien de personnes sont arrivées, sur {max} ?</p>
      <div className="step"><button className="btn" onClick={() => put(k - 1)} aria-label="Moins">−</button><input type="number" inputMode="numeric" aria-label="Personnes arrivées" value={k} onChange={(e) => put(Math.floor(+e.target.value) || 0)} /><button className="btn" onClick={() => put(k + 1)} aria-label="Plus">+</button></div>
      <button className="btn gold big" onClick={() => onSave(k)}>Enregistrer</button>
    </Sheet>
  );
}
