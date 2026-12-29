// Questions posées dans le style de l'application, à la place des fenêtres du navigateur
import { useEffect, useState } from 'react';
import Sheet from './Sheet.jsx';

let ouvrir = null;
const poser = (q) => new Promise((ok) => (ouvrir ? ouvrir({ ...q, ok }) : ok(q.saisie ? null : false)));
export const confirmer = (texte, oui = 'Continuer', danger = false) => poser({ texte, oui, danger });
export const demander = (texte, valeur = '', oui = 'Valider') => poser({ texte, valeur: String(valeur), oui, saisie: true });
export function Dialogues() {
  const [q, setQ] = useState(null);
  const [v, setV] = useState('');
  useEffect(() => { ouvrir = (x) => { setV(x.valeur || ''); setQ(x); }; return () => { ouvrir = null; }; }, []);
  if (!q) return null;
  const finir = (r) => { setQ(null); q.ok(r); };
  return (
    <Sheet question title={q.saisie ? q.texte : 'Confirmer'} onClose={() => finir(q.saisie ? null : false)}>
      <form onSubmit={(e) => { e.preventDefault(); finir(q.saisie ? v : true); }}>
        {q.saisie ? <input autoFocus aria-label={q.texte} value={v} onFocus={(e) => e.target.select()} onChange={(e) => setV(e.target.value)} /> : <p>{q.texte}</p>}
        <div className="row"><button type="button" autoFocus={q.danger} className="btn" onClick={() => finir(q.saisie ? null : false)}>Abandonner</button><button autoFocus={!q.saisie && !q.danger} className={`btn ${q.danger ? 'danger-plein' : 'gold'}`}>{q.oui}</button></div>
      </form>
    </Sheet>
  );
}
