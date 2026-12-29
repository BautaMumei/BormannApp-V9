import { confirmer } from '../ui/dialogue.jsx';
import { X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CATS, CAT_KEYS, LINES, isGradin } from '../core/venue.js';
import { PAY, SOURCES, describe, describeN, dateLabel, editReservation, expected, linesOf, missing, moveTo, optimize, placeElsewhere, placeMissing, plural, removeReservation, seatsOf, setHere, setSeated, sum, toggleBlocked, toggleSeat, whereText } from '../core/seance.js';
import { reglagesSpectacle } from '../core/programme.js';
import { PALETTE } from '../core/stockage.js';
import { ClientForm, PasteForm, ReservationForm } from '../ui/forms.jsx';
import PlanSalle from '../ui/PlanSalle.jsx';
import Sheet from '../ui/Sheet.jsx';

const ARRIVEE = { attendu: ['Attendus', '#ff8c42'], partiel: ['En partie', '#ffd21f'], arrive: ['Arrivés', '#4cc9f0'], installe: ['Installés', '#7ae582'] };
const arrivee = (g) => (g.seated ? 'installe' : g.here ? (expected(g) ? 'partiel' : 'arrive') : 'attendu');

function Arrival({ g, doc, change, small }) {
  const cls = `btn ${small ? 'sm' : ''}`;
  if (g.seated) return <button className={cls} onClick={() => change(setSeated(doc, g, false))}>Pas encore installés</button>;
  if (g.here) return <><button className={`${cls} gold`} onClick={() => change(setSeated(doc, g, true))}>Installés</button><button className={cls} onClick={() => change(setHere(doc, g, 0))}>Annuler l’arrivée</button></>;
  return <button className={`${cls} gold`} onClick={() => change(setHere(doc, g, sum(g.n)))} disabled={!expected(g)}>Arrivé</button>;
}

export default function Placement({ app }) {
  const { doc, venue, stats, change, say } = app;
  const [sel, setSel] = useState(app.target);
  const [mode, setMode] = useState(null); // 'move' | 'seats' | 'block'
  const [moveCat, setMoveCat] = useState(null);
  const [tab, setTab] = useState(app.target ? 'plan' : 'groupes');
  const [sheet, setSheet] = useState(null); // 'add' | 'client' | 'paste' | 'options' | {edit}
  const [focus, setFocus] = useState(null);
  const [paint, setPaint] = useState('groupe');
  const [q, setQ] = useState('');
  const [etendue, setEtendue] = useState('place');
  const spectacle = reglagesSpectacle(app.etat);

  useEffect(() => { if (app.target) setFocus({ seats: seatsOf(doc, venue, app.target), k: Date.now() }); }, []);

  const colors = useMemo(() => Object.fromEntries(doc.groups.map((g) => [g.id,
    paint === 'arrivee' ? ARRIVEE[arrivee(g)][1] : paint === 'paiement' ? PAY[g.pay].color : paint === 'origine' ? SOURCES[g.source].color : PALETTE[(g.num - 1) % PALETTE.length]])), [doc.groups, paint]);
  const legend = paint === 'arrivee' ? Object.values(ARRIVEE) : paint === 'paiement' ? Object.values(PAY).map((p) => [p.label, p.color])
    : paint === 'origine' ? Object.keys(stats.sources).map((k) => [SOURCES[k].label, SOURCES[k].color]) : [];

  const add = (list, place) => {
    const r = app.addTo(list, place);
    setSheet(null); setMode(null);
    if (r.groups.length === 1) {
      setSel(r.groups[0].id);
      setFocus({ seats: seatsOf(r.doc, venue, r.groups[0].id), k: Date.now() });
      if (r.groups[0].source === 'caisse') setTab('plan');
    } else { setSel(null); setFocus({ k: Date.now() }); }
  };
  const reoptimize = () => {
    const r = optimize(doc, venue);
    if (!r.moved) { say('Rien à réorganiser : tous les groupes sont arrivés ou verrouillés.'); return; }
    change(r.doc, `${plural(r.moved, 'groupe')} réorganisé${r.moved > 1 ? 's' : ''}${r.kept ? `, ${r.kept} non touché${r.kept > 1 ? 's' : ''}` : ''}.`);
    setFocus({ k: Date.now() });
  };
  const overflow = (g, from, to, k) => {
    const r = placeElsewhere(doc, venue, g, from, to, k);
    change(r.doc, `${plural(r.seats.length, 'personne')} de ${g.name} en ${CATS[to].label}.`);
    setFocus({ seats: r.seats, k: Date.now() });
  };
  const group = doc.groups.find((g) => g.id === sel);
  const show = (g) => { setSel(g.id); setMode(null); setTab('plan'); setFocus({ seats: seatsOf(doc, venue, g.id), k: Date.now() }); };
  const startMove = () => { setMoveCat(linesOf(group).sort((a, b) => group.n[b] - group.n[a])[0]); setMode('move'); setTab('plan'); setFocus({ k: Date.now() }); };
  const apply = (r, msg) => { if (r.error) { say(r.error); return false; } change(r.doc, msg); return true; };
  const onSeat = (s) => {
    if (mode === 'block') { const r = toggleBlocked(doc, s, etendue); apply(r, r.error ? '' : `${plural(r.nombre, 'place')} ${r.rouvrir ? 'rouverte' : 'condamnée'}${r.nombre > 1 ? 's' : ''}.`); return; }
    if (mode === 'seats' && group) { apply(toggleSeat(doc, venue, group, s)); return; }
    if (mode === 'move' && group) {
      const r = moveTo(doc, venue, group, moveCat, s);
      if (apply(r, `${group.name} déplacé et verrouillé.`)) { setMode(null); setFocus({ seats: r.seats, k: Date.now() }); }
      return;
    }
    const at = doc.seats[s.id];
    setSel(at ? at.split(':')[0] : null);
    if (!at) say(`Place ${s.code} (${s.sector.label}, rang ${s.rang}, n° ${s.no}) : ${doc.blocked.includes(s.id) ? 'condamnée' : 'libre'}.`);
  };
  const nq = q.trim().toLowerCase();
  const list = doc.groups.filter((g) => !nq || g.name.toLowerCase().includes(nq) || String(g.num) === nq).sort((a, b) => (a.here > 0) - (b.here > 0) || a.num - b.num);
  const edited = sheet?.edit && doc.groups.find((g) => g.id === sheet.edit);

  return (
    <div className={`placement tab-${tab}`}>
      <div className="stats">
        {CAT_KEYS.map((c) => (
          <div key={c} className="stat" style={{ '--c': CATS[c].color }}>
            <div><span>{CATS[c].label}<i> {CATS[c].price} €</i></span><b>{stats.cats[c].free}<i> libres</i></b></div>
            <div className="bar"><i style={{ width: `${100 - (100 * stats.cats[c].free) / (stats.cats[c].cap || 1)}%` }} /></div>
            <small>{isGradin(c) ? `${stats.cats[c].back} sans le 1er rang` : `sur ${stats.cats[c].cap}`}</small>
          </div>
        ))}
        <div className="stat total" style={{ '--c': '#ffd21f' }}>
          <div><span>Total</span><b>{stats.free}<i> libres</i></b></div>
          <div className="bar"><i style={{ width: `${100 - (100 * stats.free) / (stats.cap || 1)}%` }} /></div>
          <small>{stats.back} sans les 1ers rangs</small>
        </div>
      </div>

      <main>
        <section className="side">
          <div className="add">
            <button className="btn gold" onClick={() => setSheet('add')}>Ajouter un groupe</button>
            <button className="btn" onClick={() => setSheet('client')}>Client à la caisse</button>
            <button className="btn" onClick={() => setSheet('paste')}>Coller une liste</button>
          </div>
          {doc.groups.length > 0 && (
            <div className="tools">
              <input type="search" placeholder="Chercher un nom" aria-label="Chercher un nom" value={q} onChange={(e) => setQ(e.target.value)} />
              <button className="btn" onClick={reoptimize}>Réoptimiser</button>
              <button className="btn" onClick={() => setSheet('options')}>Options</button>
            </div>
          )}
          {stats.missing > 0 && <button className="btn gold wide-btn" onClick={() => { const d = placeMissing(doc, venue); change(d, 'Places attribuées.'); }}>Attribuer les places manquantes ({stats.missing})</button>}
          {!doc.groups.length && (
            <div className="empty">
              <b>Entrez les groupes donnés par le bureau.</b>
              <p>L’application les place aussitôt : les clients au plus près de la face, un balcon par réservation tant qu’il en reste, et les groupes sur des rangs entiers dans une seule section.</p>
            </div>
          )}
          {nq && !list.length && <div className="empty">Aucun groupe à ce nom.</div>}
          <ul className="list">
            {list.map((g) => {
              const seats = seatsOf(doc, venue, g.id);
              const miss = missing(doc, venue, g);
              return (
                <li key={g.id} className={`card ${g.id === sel ? 'on' : ''} ${g.here ? 'here' : ''}`} style={{ '--g': colors[g.id] }}>
                  <button className="card-main" onClick={() => show(g)}>
                    <span className="num">{g.num}</span>
                    <span className="who"><b>{g.name}</b><small>{describeN(g.n)}{g.locked ? ', verrouillé' : ''}{g.here ? `, ${g.here} arrivé${g.here > 1 ? 's' : ''}` : ''}{g.absent ? `, ${g.absent} absent${g.absent > 1 ? 's' : ''}` : ''}</small></span>
                    <span className="tot">{sum(g.n)}</span>
                  </button>
                  <div className="where">{describe(seats, venue).map((p) => (
                    <span key={p.id}><b>{p.label}</b>{p.full ? ' (entier)' : `, ${p.rows.length > 2 ? `rangs ${p.rangs} (${p.n})` : p.rows.map((r) => `rang ${r.r} : ${r.t}`).join(' ; ')}`}</span>
                  ))}</div>
                  {miss.map(([c, k]) => (
                    <div key={c} className="miss">
                      <b>{k} sans place en {LINES[c].label}.</b>
                      {CAT_KEYS.filter((o) => o !== c && stats.cats[o].free > 0).map((o) => (
                        <button key={o} className="btn sm" onClick={() => overflow(g, c, o, k)}>{Math.min(k, stats.cats[o].free)} en {CATS[o].label}</button>
                      ))}
                    </div>
                  ))}
                  <div className="card-act">
                    <Arrival g={g} change={change} doc={doc} small />
                    <button className="btn sm" onClick={() => setSheet({ edit: g.id })}>Modifier</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="map nuit">
          <div className="paint"><label>Couleurs <select value={paint} onChange={(e) => setPaint(e.target.value)}><option value="groupe">par groupe</option><option value="arrivee">par arrivée</option><option value="paiement">par paiement</option><option value="origine">par origine</option></select></label>{legend.map(([t, c]) => <span key={t}><i style={{ background: c }} />{t}</span>)}</div>
          <PlanSalle venue={venue} doc={doc} colors={colors} selected={sel} mode={mode} focus={focus} direct={mode === 'block' && etendue !== 'place'} onSeat={onSeat} onArea={() => { if (!mode) setSel(null); }} />
          {mode === 'block' && <div className="dock"><p><b>Condamner des places.</b> Touchez le plan pour fermer ou rouvrir. {plural(doc.blocked.length, 'place')} fermée{doc.blocked.length > 1 ? 's' : ''}.</p><div className="seg">{[['place', 'Une place'], ['rang', 'Un rang'], ['zone', 'Toute la zone']].map(([k, t]) => <button key={k} className={etendue === k ? 'on' : ''} onClick={() => setEtendue(k)}>{t}</button>)}</div><div className="row"><button className="btn" onClick={async () => { if (await confirmer(`Condamner ces ${doc.blocked.length} places par défaut dans toutes les séances ${spectacle.titre} ? Les séances où vous avez déjà changé les condamnations ne bougent pas, et une place occupée reste ouverte.`, 'Condamner')) app.poser('reglages', 'spectacle', { blocked: doc.blocked }, `Réglage gardé pour ${spectacle.titre}.`); }}>Garder pour toutes les séances {spectacle.titre}</button><button className="btn gold" onClick={() => setMode(null)}>Terminé</button></div></div>}
          {group && mode !== 'block' && (
            <div className="dock" style={{ '--g': colors[group.id] }}>
              <div className="dock-h"><span className="num">{group.num}</span><b>{group.name}</b><button className="x" onClick={() => { setSel(null); setMode(null); }} aria-label="Fermer"><X size={22} aria-hidden="true" /></button></div>
              {mode === 'move' ? (
                <>
                  {linesOf(group).length > 1 && <div className="seg">{linesOf(group).map((c) => <button key={c} className={c === moveCat ? 'on' : ''} onClick={() => setMoveCat(c)}>{group.n[c]} {LINES[c].label}</button>)}</div>}
                  <p>Touchez une place libre : les {group.absent ? seatsOf(doc, venue, group.id, moveCat).length : group.n[moveCat]} personnes s’installent autour.</p>
                  <div className="row"><button className="btn" onClick={() => setMode(null)}>Abandonner</button></div>
                </>
              ) : mode === 'seats' ? (
                <>
                  <p>Touchez une place pour l’ajouter ou la retirer.{missing(doc, venue, group).length ? ` Encore ${missing(doc, venue, group).reduce((t, [, k]) => t + k, 0)} à replacer.` : ''}</p>
                  <div className="row"><button className="btn gold" onClick={() => setMode(null)}>Terminé</button></div>
                </>
              ) : (
                <>
                  <div className="where detail">{describe(seatsOf(doc, venue, group.id), venue).map((p) => (
                    <span key={p.id}><b>{p.label}</b>{p.full ? ' (entier)' : ` ${p.rows.map((r) => `rang ${r.r} : ${r.t}`).join(' ; ')}`}</span>
                  ))}</div>
                  <div className="row">
                    <Arrival g={group} change={change} doc={doc} />
                    <button className="btn" onClick={startMove}>Déplacer</button>
                    <button className="btn" onClick={() => { setMode('seats'); setTab('plan'); }}>Place par place</button>
                    <button className="btn" onClick={() => change(editReservation(doc, venue, group, { locked: !group.locked }))}>{group.locked ? 'Déverrouiller' : 'Verrouiller'}</button>
                  </div>
                </>
              )}
            </div>
          )}
        </section>
      </main>

      <div className="tabs">
        <button className={tab === 'groupes' ? 'on' : ''} onClick={() => setTab('groupes')}>Groupes</button>
        <button className={tab === 'plan' ? 'on' : ''} onClick={() => setTab('plan')}>Plan</button>
        <button className="gold" onClick={() => setSheet('client')}>+ Client</button>
      </div>

      {sheet === 'add' && <Sheet title="Ajouter un groupe" onClose={() => setSheet(null)}><ReservationForm stats={stats} onSubmit={(g, place) => add([g], place)} label="Ajouter" /></Sheet>}
      {sheet === 'client' && <Sheet title="Client à la caisse" onClose={() => setSheet(null)}><ClientForm stats={stats} onSubmit={(g) => add([g])} /></Sheet>}
      {sheet === 'paste' && <Sheet title="Coller une liste" onClose={() => setSheet(null)}><PasteForm onSubmit={add} /></Sheet>}
      {edited && (
        <Sheet title="Modifier" onClose={() => setSheet(null)}>
          <ReservationForm initial={edited} stats={stats} label="Enregistrer" onSubmit={(p) => { change(editReservation(doc, venue, edited, p)); setSheet(null); }} />
          <button className="btn danger" onClick={() => { change(removeReservation(doc, edited), `${edited.name} supprimé. « Annuler » pour revenir en arrière.`); setSel(null); setMode(null); setSheet(null); }}>Supprimer et libérer les places</button>
        </Sheet>
      )}
      {sheet === 'options' && (
        <Sheet title="Options du plan" onClose={() => setSheet(null)}>
          <div className="row"><button className="btn" onClick={() => { setSheet(null); setFocus({ k: Date.now() }); setSel(null); setTimeout(() => print(), 300); }}>Imprimer le plan</button><button className="btn" onClick={() => { setSel(null); setMode('block'); setTab('plan'); setSheet(null); }}>Condamner des places</button></div>
          <label className="f">Rangs de gradins à garder pour la fin
            <select value={doc.opts.avoidRows} onChange={(e) => change({ ...doc, opts: { ...doc.opts, avoidRows: +e.target.value } }, 'Réglage appliqué aux prochains placements.')}>
              <option value="0">Aucun</option><option value="1">Le 1er rang</option><option value="2">Les 2 premiers rangs</option>
            </select>
          </label>
        </Sheet>
      )}

      <table className="print">
        <caption>{dateLabel(doc)} {doc.title}</caption>
        <thead><tr><th>N°</th><th>Nom</th><th>Pers.</th><th>Emplacement</th></tr></thead>
        <tbody>{doc.groups.map((g) => <tr key={g.id}><td>{g.num}</td><td>{g.name}</td><td>{sum(g.n)}</td><td>{whereText(seatsOf(doc, venue, g.id), venue)}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
