import { useState } from 'react';
import { CATS, CAT_KEYS } from '../core/venue.js';
import { SOURCES, dateLabel, plural } from '../core/seance.js';
import { extraire, importer, interpreter, rapprocher } from '../core/importpdf.js';

const ETAT = { nouveau: 'Nouvelle', modifie: 'Modifiée', identique: 'Déjà là', annule: 'Annulée', annule_inconnu: 'Annulée' };
export default function ImportPdf({ app, onClose }) {
  const [lus, setLus] = useState([]); // un élément par fichier
  const [occupe, setOccupe] = useState(false);
  const [survol, setSurvol] = useState(false);
  const { doc, venue } = app;
  const lire = async (files) => {
    setOccupe(true);
    const out = [];
    for (const f of files) {
      try {
        const lignes = await extraire(f);
        const r = interpreter(lignes);
        out.push({ nom: f.name, ...r, source: r.source || 'autre', devine: !!r.source, vide: !lignes.length, rows: r.rows.map((x) => ({ ...x, garder: true })) });
      } catch { out.push({ nom: f.name, erreur: true, rows: [], ignorees: [] }); }
    }
    setLus((l) => [...l, ...out]);
    setOccupe(false);
  };
  const maj = (i, patch) => setLus(lus.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const majLigne = (i, k, patch) => maj(i, { rows: lus[i].rows.map((r, j) => (j === k ? { ...r, ...patch } : r)) });
  const plans = lus.map((l) => rapprocher(doc, l.rows, l.source));
  const choisies = (i) => plans[i].lignes.filter((x) => x.r.garder);
  const pret = lus.reduce((t, _, i) => t + choisies(i).filter((x) => (x.etat === 'nouveau' || x.etat === 'modifie') && x.r.cat && x.r.n > 0).length, 0);
  const incomplet = lus.reduce((t, _, i) => t + choisies(i).filter((x) => x.etat === 'nouveau' && (!x.r.cat || !x.r.n)).length, 0);
  const valider = () => {
    let d = doc, a = 0, m = 0;
    lus.forEach((l) => { const r = importer(d, venue, rapprocher(d, l.rows, l.source).lignes.filter((x) => x.r.garder), l.source); d = r.doc; a += r.ajoutees; m += r.modifiees; });
    app.change(d, `${plural(a, 'réservation')} ajoutée${a > 1 ? 's' : ''}, ${m} modifiée${m > 1 ? 's' : ''}.`);
    onClose();
  };
  return (
    <div>
      <label className={`depot ${survol ? 'on' : ''}`} onDragOver={(e) => { e.preventDefault(); setSurvol(true); }} onDragLeave={() => setSurvol(false)} onDrop={(e) => { e.preventDefault(); setSurvol(false); lire([...e.dataTransfer.files].filter((f) => /pdf$/i.test(f.type || f.name))); }}>
        <b>{occupe ? 'Lecture en cours…' : 'Glissez les PDF ici'}</b><span>ou touchez pour choisir. Les fichiers sont lus sur cet appareil et ne sont envoyés nulle part.</span>
        <input type="file" accept="application/pdf,.pdf" multiple onChange={(e) => { lire([...e.target.files]); e.target.value = ''; }} />
      </label>
      {lus.map((l, i) => (
        <section key={i} className="block">
          <div className="h-row"><h3>{l.nom}</h3><button className="x" aria-label="Retirer ce fichier" onClick={() => setLus(lus.filter((_, j) => j !== i))}>×</button></div>
          {l.erreur && <p className="alert">Ce fichier n’a pas pu être ouvert.</p>}
          {l.vide && <p className="alert">Aucun texte dans ce PDF : c’est sans doute un scan. Il faut l’export numérique du revendeur, ou « Coller une liste ».</p>}
          {!l.erreur && !l.vide && (
            <>
              <label className="f">Origine{!l.devine && ' (non reconnue, à choisir)'}<select value={l.source} onChange={(e) => maj(i, { source: e.target.value })}>{Object.entries(SOURCES).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}</select></label>
              {l.date && (l.date !== doc.date || (l.heure && doc.time && l.heure !== doc.time)) && <p className="alert">Le document semble concerner {dateLabel({ date: l.date, time: l.heure || '' })}, alors que la séance ouverte est {dateLabel(doc)}.</p>}
              {!l.rows.length && <p className="alert">Aucune réservation reconnue dans ce document.</p>}
              {l.rows.length > 0 && (
                <div className="defile"><table className="lu"><thead><tr><th></th><th>Nom</th><th>Pers.</th><th>Catégorie</th><th>Numéro</th><th>État</th></tr></thead>
                  <tbody>{plans[i].lignes.map(({ r, etat, avant }, k) => (
                    <tr key={k} className={!r.garder ? 'off' : etat === 'nouveau' && (!r.cat || !r.n) ? 'pb' : ''}>
                      <td><input type="checkbox" aria-label={`Garder ${r.nom}`} checked={r.garder} onChange={(e) => majLigne(i, k, { garder: e.target.checked })} /></td>
                      <td><input aria-label="Nom" value={r.nom} onChange={(e) => majLigne(i, k, { nom: e.target.value })} /></td>
                      <td><input aria-label="Personnes" type="number" min="0" value={r.n} onChange={(e) => majLigne(i, k, { n: Math.floor(+e.target.value) || 0 })} /></td>
                      <td><select aria-label="Catégorie" value={r.cat || ''} onChange={(e) => majLigne(i, k, { cat: e.target.value || null })}><option value="">À choisir</option>{CAT_KEYS.map((c) => <option key={c} value={c}>{CATS[c].label}</option>)}</select></td>
                      <td>{r.ref}</td><td>{ETAT[etat]}{etat === 'modifie' && <small> avant : {avant}</small>}</td>
                    </tr>
                  ))}</tbody></table></div>
              )}
              {plans[i].lignes.some((x) => x.etat === 'annule') && <p className="alert">Annulées par le revendeur, à supprimer vous-même si vous le confirmez : {plans[i].lignes.filter((x) => x.etat === 'annule').map((x) => x.g.name).join(', ')}.</p>}
              {plans[i].disparues.length > 0 && l.rows.length > 0 && <p className="alert">Dans la séance mais absentes de cette liste : {plans[i].disparues.map((g) => g.name).join(', ')}. Rien n’est supprimé.</p>}
              {l.ignorees.length > 0 && <details className="more"><summary>{plural(l.ignorees.length, 'ligne')} non utilisée{l.ignorees.length > 1 ? 's' : ''}</summary>{l.ignorees.slice(0, 60).map((t, k) => <small key={k} className="brut">{t}</small>)}</details>}
            </>
          )}
        </section>
      ))}
      {incomplet > 0 && <p className="alert">{plural(incomplet, 'ligne')} sans catégorie ou sans nombre : complétez ou décochez.</p>}
      {lus.length > 0 && <button className="btn gold big" disabled={!pret || incomplet > 0} onClick={valider}>Valider {plural(pret, 'réservation')}</button>}
    </div>
  );
}
