import { useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';
import { CATS, CAT_KEYS, LINES, ZONE_KEYS } from '../core/venue.js';
import { PAY, SOURCES, describeN, nameOf, plural, sum, today, typeAuto, estAnniv } from '../core/seance.js';
import { parseList } from '../core/parse.js';
import { encodeDoc } from '../core/stockage.js';

function SourceSelect({ value, onChange }) {
  return <label className="f">Origine<select value={value} onChange={(e) => onChange(e.target.value)}>{Object.entries(SOURCES).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}</select></label>;
}

export function SeanceForm({ initial, onSubmit, label }) {
  const [date, setDate] = useState(initial?.date || today());
  const [time, setTime] = useState(initial ? initial.time : '15:00');
  const [title, setTitle] = useState(initial?.title || '');
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (date) onSubmit({ date, time, title: title.trim() }); }}>
      <div className="two">
        <label className="f">Date<input type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="f">Heure<input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
      </div>
      <label className="f">Nom<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Facultatif" /></label>
      <button className="btn gold big">{label}</button>
    </form>
  );
}

export function ReservationForm({ initial, stats, onSubmit, label, source: source0 = 'groupe' }) {
  const [name, setName] = useState(initial?.name || '');
  const [source, setSource] = useState(initial?.source || source0);
  const [type, setType] = useState(initial?.type || null); // null : choisi d'après l'origine et le nombre
  const [pay, setPay] = useState(initial?.pay || SOURCES[source0].pay);
  const [ref, setRef] = useState(initial?.ref || '');
  const [note, setNote] = useState(initial?.note || '');
  const [montant, setMontant] = useState(initial?.montant ?? '');
  const [rembourse, setRembourse] = useState(initial?.rembourse ?? '');
  const euros = (v) => (v === '' ? null : Math.max(0, +v || 0));
  const [place, setPlace] = useState(true);
  const pickSource = (k) => { setSource(k); setPay(SOURCES[k].pay); setType(null); };
  const [n, setN] = useState(() => Object.fromEntries(CAT_KEYS.map((c) => [c, initial?.n[c] || ''])));
  const [zones, setZones] = useState(() => ZONE_KEYS.filter((c) => initial?.n[c]).map((c) => ({ k: c, v: initial.n[c] })));
  const nums = {};
  for (const [c, v] of [...Object.entries(n), ...zones.map((z) => [z.k, z.v])]) {
    const k = Math.max(0, Math.floor(+v) || 0);
    if (k) nums[c] = (nums[c] || 0) + k;
  }
  const genre = type || typeAuto(source, sum(nums), name);
  const setZone = (i, patch) => setZones(zones.map((z, j) => (j === i ? { ...z, ...patch } : z)));
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (sum(nums)) onSubmit({ name: name.trim() || initial?.name, type: genre, n: nums, source, pay, ref: ref.trim(), note: note.trim(), montant: euros(montant), rembourse: euros(rembourse) }, place); }}>
      <label className="f">Nom<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Facultatif" autoFocus={!initial} enterKeyHint="next" /></label>
      <div className="two">
        <SourceSelect value={source} onChange={pickSource} />
        <label className="f">Paiement<select value={pay} onChange={(e) => setPay(e.target.value)}>{Object.entries(PAY).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}</select></label>
      </div>
      <div className="grid4">
        {CAT_KEYS.map((c) => (
          <label key={c} className="f cat" style={{ '--c': CATS[c].color }}>{CATS[c].label}
            <input type="number" inputMode="numeric" min="0" max="300" value={n[c]} onChange={(e) => setN({ ...n, [c]: e.target.value })} placeholder="0" />
            <small>{stats.cats[c].free + (initial?.n[c] || 0)} possibles</small>
          </label>
        ))}
      </div>
      {zones.map((z, i) => (
        <div key={i} className="zrow">
          <select aria-label="Section" value={z.k} onChange={(e) => setZone(i, { k: e.target.value })}>{ZONE_KEYS.map((k) => <option key={k} value={k}>{k} : {LINES[k].label}</option>)}</select>
          <input aria-label="Nombre de personnes" type="number" inputMode="numeric" min="0" max="300" placeholder="0" value={z.v} onChange={(e) => setZone(i, { v: e.target.value })} />
          <button type="button" className="x" aria-label="Retirer cette section" onClick={() => setZones(zones.filter((_, j) => j !== i))}>×</button>
        </div>
      ))}
      <button type="button" className="btn sm zadd" onClick={() => setZones([...zones, { k: ZONE_KEYS.find((k) => !zones.some((z) => z.k === k)) || 'F', v: '' }])}>Imposer une section précise</button>
      <div className="seg">
        <button type="button" className={genre === 'groupe' ? 'on' : ''} onClick={() => setType('groupe')}>Groupe, sur les bords</button>
        <button type="button" className={genre === 'client' ? 'on' : ''} onClick={() => setType('client')}>Client, au centre</button>
      </div>
      <details className="more" ><summary>Numéro, montant, remarque</summary>
        <div className="two">
          <label className="f">Montant total (€)<input type="number" inputMode="decimal" min="0" step="0.01" value={montant} onChange={(e) => setMontant(e.target.value)} placeholder="Selon les tarifs" /></label>
          <label className="f">Remboursé (€)<input type="number" inputMode="decimal" min="0" step="0.01" value={rembourse} onChange={(e) => setRembourse(e.target.value)} placeholder="0" /></label>
        </div>
        <label className="f">Numéro de réservation<input value={ref} onChange={(e) => setRef(e.target.value)} /></label>
        <label className="f">Remarque<input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Fauteuil roulant, arrive en retard…" /></label>
      </details>
      {!initial && <label className="check"><input type="checkbox" checked={place} onChange={(e) => setPlace(e.target.checked)} />Attribuer des places tout de suite</label>}
      <button className="btn gold big" disabled={!sum(nums)}>{label}{sum(nums) ? ` (${sum(nums)})` : ''}</button>
    </form>
  );
}

export function ClientForm({ stats, onSubmit }) {
  const [name, setName] = useState('');
  const [tape, setTape] = useState('2');
  const k = Math.min(300, Math.max(0, Math.floor(+tape) || 0));
  // Côtés pris par les groupes : ce client sera installé en face côté (à partir de 12, il compte comme un groupe)
  const relais = k < 12 && !estAnniv(name) && stats.cats.cote.relais >= Math.max(1, k);
  return (
    <div>
      <div className="f"><label htmlFor="nb-caisse">Nombre de personnes</label>
        <div className="combo">
          <input id="nb-caisse" type="number" inputMode="numeric" min="1" max="300" value={tape} onFocus={(e) => e.target.select()} onChange={(e) => setTape(e.target.value)} />
          <select aria-label="Choisir de 1 à 20" value={k >= 1 && k <= 20 ? k : ''} onChange={(e) => setTape(e.target.value)}>{!(k >= 1 && k <= 20) && <option value="" disabled>{k || 'Choisir'}</option>}{Array.from({ length: 20 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select>
          <span aria-hidden="true">▾</span>
        </div>
      </div>
      <label className="f">Nom<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Facultatif" /></label>
      <p className="hint">Touchez la catégorie : les meilleures places libres sont prises aussitôt. Le client est compté comme arrivé et réglé en caisse.</p>
      <div className="grid4 go">
        {CAT_KEYS.map((c) => (
          <button key={c} style={{ '--c': CATS[c].color }} disabled={!k || (stats.cats[c].free < k && !(c === 'cote' && relais))} onClick={() => onSubmit({ name: name.trim(), source: 'caisse', here: k, n: { [c]: k } })}>
            <b>{CATS[c].label}</b><small>{c === 'cote' && relais ? 'installé en face côté' : `${stats.cats[c].free} libres`}</small>
          </button>
        ))}
      </div>
    </div>
  );
}

export function PasteForm({ onSubmit, source: source0 = 'groupe' }) {
  const [source, setSource] = useState(source0);
  const [text, setText] = useState('');
  const { groups, errors } = useMemo(() => parseList(text), [text]);
  return (
    <div>
      <SourceSelect value={source} onChange={setSource} />
      <label className="f">Une réservation par ligne
        <textarea rows="6" autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder={'Groupe 1 : 65 côté, 30 B, 66 GF, 35 L\nÉcole Jean Moulin : 48 FCD, 6 GCCG\nAnniversaire Zoé : 12 B'} />
      </label>
      <details className="codes"><summary>Codes des sections</summary><dl><div><dt>B</dt><dd>Balcons</dd></div><div><dt>L</dt><dd>Loges</dd></div><div><dt>GF, GFC</dt><dd>comme F et FC</dd></div>{ZONE_KEYS.map((k) => <div key={k}><dt>{k}</dt><dd>{LINES[k].label}</dd></div>)}</dl></details>
      {groups.length > 0 && <ul className="prev">{groups.map((g, i) => <li key={i}><b>{g.name || 'Sans nom'}</b> {describeN(g.n)}</li>)}</ul>}
      {errors.length > 0 && <div className="miss"><b>À vérifier, tout n’a pas été compris :</b>{errors.map((e, i) => <span key={i}>{e}</span>)}</div>}
      <button className="btn gold big" disabled={!groups.length} onClick={() => onSubmit(groups.map((g) => ({ ...g, source })))}>Placer {groups.length ? plural(groups.length, 'réservation') : 'la liste'}</button>
    </div>
  );
}

export function Share({ doc, say }) {
  const url = useMemo(() => `${location.origin}${location.pathname}#p=${encodeDoc(doc)}`, [doc]);
  const qr = useMemo(() => {
    try { const q = qrcode(0, 'L'); q.addData(url); q.make(); return q.createSvgTag({ cellSize: 3, margin: 9, scalable: true }); } catch { return null; }
  }, [url]);
  const copy = async () => { try { await navigator.clipboard.writeText(url); say('Lien copié.'); } catch { say('Copie refusée : sélectionnez le lien à la main.'); } };
  return (
    <div>
      <p>Le lien contient une copie du plan tel qu’il est maintenant, noms compris. Ne l’envoyez qu’à l’équipe. Les changements suivants ne se mettent pas à jour tout seuls sur l’autre appareil.</p>
      {qr && <div className="qr" dangerouslySetInnerHTML={{ __html: qr }} />}
      {qr && <p className="hint">Scannez ce code avec l’autre appareil.</p>}
      <input className="link" readOnly value={url} aria-label="Lien du plan" onFocus={(e) => e.target.select()} />
      <div className="row"><button className="btn gold" onClick={copy}>Copier le lien</button>{navigator.share && <button className="btn" onClick={() => navigator.share({ title: nameOf(doc), url }).catch(() => {})}>Partager</button>}</div>
    </div>
  );
}
