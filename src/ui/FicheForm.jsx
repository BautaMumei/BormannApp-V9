// Formulaire construit à partir de la description des champs (core/types.js)
import { useState } from 'react';
import { TYPES } from '../core/types.js';
import { nameOf, today } from '../core/seance.js';

export default function FicheForm({ type, initial = {}, app, onSubmit, label = 'Enregistrer' }) {
  const { champs } = TYPES[type];
  const [v, setV] = useState(() => Object.fromEntries(champs.map((c) => {
    const x = initial[c.k];
    if (c.t === 'liste') return [c.k, (x || []).join(', ')];
    if (c.t === 'coches') return [c.k, x || []];
    return [c.k, x ?? (initial.id ? '' : c.defaut ?? (c.k === 'date' && c.requis ? today() : ''))];
  })));
  const set = (k, x) => setV((s) => ({ ...s, [k]: x }));
  const envoyer = (e) => {
    e.preventDefault();
    const out = {};
    for (const c of champs) {
      let x = v[c.k];
      if (c.t === 'liste') x = x.split(',').map((s) => s.trim()).filter(Boolean);
      else if (c.t === 'nombre' || c.t === 'euro') x = x === '' ? null : Math.max(0, +String(x).replace(',', '.') || 0);
      else if (c.t === 'coches') x = x.filter((y) => y.t.trim());
      else if (typeof x === 'string') x = x.trim();
      if (c.t === 'lien' && x && !/^https?:\/\//.test(x)) x = `https://${x}`;
      if (JSON.stringify(x) !== JSON.stringify(initial[c.k] ?? (c.t === 'liste' || c.t === 'coches' ? [] : c.t === 'nombre' || c.t === 'euro' ? null : ''))) out[c.k] = x;
    }
    onSubmit(out);
  };
  return (
    <form onSubmit={envoyer}>
      <div className="champs">
        {champs.map((c) => {
          const p = { value: v[c.k], required: c.requis, onChange: (e) => set(c.k, e.target.value) };
          if (c.t === 'coches') return <Coches key={c.k} label={c.label} value={v[c.k]} onChange={(x) => set(c.k, x)} />;
          return (
            <Champ key={c.k} div={c.k === 'personnes'} className={`f ${c.large || c.t === 'texte' ? 'large' : ''}`}>{c.label}{c.requis && ' *'}
              {c.t === 'texte' ? <textarea rows="3" {...p} />
                : c.t === 'choix' && c.libre ? <><input list={`o-${c.k}`} {...p} /><datalist id={`o-${c.k}`}>{c.o.map((o) => <option key={o} value={o} />)}</datalist></>
                  : c.t === 'choix' ? <select {...p}>{c.o.map((o) => <option key={o} value={o}>{o || 'Non précisé'}</option>)}</select>
                    : c.t === 'ref' ? <select {...p}><option value="">À choisir</option>{app.liste(c.de).map((o) => <option key={o.id}>{o.titre}</option>)}{v[c.k] && !app.liste(c.de).some((o) => o.titre === v[c.k]) && <option>{v[c.k]}</option>}</select>
                    : c.t === 'seance' ? <select {...p}><option value="">Aucune</option>{app.docs.filter((d) => d.date >= today() || d.id === v[c.k]).sort((a, b) => a.date.localeCompare(b.date)).map((d) => <option key={d.id} value={d.id}>{nameOf(d)} {d.title && d.date}</option>)}</select>
                      : <input {...p} aria-label={c.k === 'personnes' ? c.label : undefined} type={{ date: 'date', heure: 'time', nombre: 'number', euro: 'number' }[c.t] || 'text'} step={c.t === 'euro' ? '0.01' : c.t === 'nombre' ? 'any' : undefined} min={c.t === 'nombre' || c.t === 'euro' ? 0 : undefined} inputMode={c.t === 'nombre' || c.t === 'euro' ? 'decimal' : undefined} placeholder={c.aide} />}
              {c.k === 'personnes' && app.liste('personne').some((o) => o.statut !== 'Partie') && <span className="puces">{app.liste('personne').filter((o) => o.statut !== 'Partie').map((o) => { const l = v.personnes.split(',').map((s) => s.trim()).filter(Boolean), mis = l.includes(o.titre); return <button type="button" key={o.id} aria-pressed={mis} className={mis ? 'mis' : ''} onClick={() => set('personnes', (mis ? l.filter((s) => s !== o.titre) : [...l, o.titre]).join(', '))}>{o.titre}</button>; })}</span>}
            </Champ>
          );
        })}
      </div>
      <button className="btn gold big">{label}</button>
    </form>
  );
}

const Champ = ({ div, children, ...p }) => (div ? <div role="group" aria-label="Personnel" {...p}>{children}</div> : <label {...p}>{children}</label>);

function Coches({ label, value, onChange }) {
  const [t, setT] = useState('');
  const ajouter = () => { if (t.trim()) { onChange([...value, { t: t.trim(), ok: false }]); setT(''); } };
  return (
    <fieldset className="coches large"><legend>{label}</legend>
      {value.map((x, i) => (
        <div key={i}><label className="check"><input type="checkbox" checked={x.ok} onChange={() => onChange(value.map((y, j) => (j === i ? { ...y, ok: !y.ok } : y)))} />{x.t}</label><button type="button" className="x" aria-label={`Retirer ${x.t}`} onClick={() => onChange(value.filter((_, j) => j !== i))}>×</button></div>
      ))}
      <div className="row nowrap"><input value={t} aria-label={`Ajouter à ${label}`} placeholder="Ajouter une ligne" onChange={(e) => setT(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); ajouter(); } }} /><button type="button" className="btn" onClick={ajouter}>Ajouter</button></div>
    </fieldset>
  );
}
