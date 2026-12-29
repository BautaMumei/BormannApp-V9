// Fenêtre de consultation d'une fiche : lire, modifier, copier, imprimer, supprimer
import { useState } from 'react';
import { TYPES, valeurTexte } from '../core/types.js';
import { nameOf } from '../core/seance.js';
import FicheForm from './FicheForm.jsx';
import Sheet from './Sheet.jsx';

export const Detail = ({ type, f, app }) => (
  <dl className="detail-fiche">{TYPES[type].champs.map((c) => {
    const d = c.t === 'seance' && app.docs.find((x) => x.id === f[c.k]);
    const t = c.t === 'seance' ? d && nameOf(d) : valeurTexte(c, f[c.k]);
    return t && c.k !== 'titre' ? <div key={c.k}><dt>{c.label}</dt><dd>{c.t === 'lien' ? <a href={f[c.k]} target="_blank" rel="noreferrer noopener">Ouvrir</a> : t}</dd></div> : null;
  })}</dl>
);
export default function FicheVue({ type, id, extra = {}, app, onClose, children, initialEdit = false }) {
  const f = id ? app.fiche(id) : null;
  const [edit, setEdit] = useState(!id || initialEdit);
  const def = TYPES[type];
  if (id && !f) return null;
  return (
    <Sheet large title={f && !edit ? f.titre || def.titre : id ? 'Modifier' : `Ajouter ${def.un}`} onClose={onClose}>
      {edit ? <FicheForm type={type} initial={f || extra} app={app} label={id ? 'Enregistrer' : 'Ajouter'} onSubmit={(p) => { app.poser(type, id, id ? p : { ...extra, ...p }, id ? 'Enregistré.' : 'Ajouté.'); if (id) setEdit(false); else onClose(); }} /> : (
        <>
          <Detail type={type} f={f} app={app} />
          {children}
          <div className="row">
            <button className="btn gold" onClick={() => setEdit(true)}>Modifier</button>
            <button className="btn" onClick={() => app.imprimer(f.titre || def.titre, <Detail type={type} f={f} app={app} />)}>Imprimer</button>
            {def.calendrier && <button className="btn" onClick={() => { const { id: _, ...copie } = f; app.poser(type, null, { ...copie, titre: `${f.titre} (copie)`, paiement: copie.paiement && 'À régler', acompte: null }, 'Copie créée.'); onClose(); }}>Dupliquer</button>}
            <button className="btn danger-s" onClick={() => { app.effacer(type, id, `${f.titre || 'Fiche'} : mis à la corbeille.`); onClose(); }}>Supprimer</button>
          </div>
        </>
      )}
    </Sheet>
  );
}
