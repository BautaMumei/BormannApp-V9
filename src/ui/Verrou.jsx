// Rubriques réservées : la base n'envoie ces fiches qu'après le code gestion.
import { useState } from 'react';

const ERR = { code_faux: 'Ce code n’est pas le bon.', code_court: 'Choisissez au moins 8 caractères.', code_identique: 'Choisissez un code différent du code d’équipe.', patience: 'Trop d’essais. Réessayez dans 10 minutes.', schema: 'La base doit d’abord être mise à jour avec le script de la V8.' };
export default function Verrou({ app, children }) {
  const [code, setCode] = useState('');
  const [code2, setCode2] = useState('');
  const [err, setErr] = useState('');
  const [occupe, setOccupe] = useState(false);
  if (app.gestion) return children;
  const neuf = app.gestionPrete === false;
  const valider = async (e) => {
    e.preventDefault();
    if (neuf && code !== code2) { setErr('Les deux codes sont différents.'); return; }
    setOccupe(true); setErr('');
    const r = await app.ouvrirGestion(code);
    setOccupe(false);
    if (!r.ok) setErr(ERR[r.erreur] || 'La base ne répond pas.');
  };
  return (
    <div className="scroll"><div className="narrow"><section className="block verrou">
      <h1>Accès gestion</h1>
      <p>{neuf ? 'Première ouverture : choisissez le code gestion. Donnez-le seulement aux personnes qui peuvent voir les clients, devis, factures et comptes.' : 'Clients, devis, factures et comptes sont réservés aux personnes qui ont le code gestion.'}</p>
      <form onSubmit={valider}>
        <label className="f">Code gestion<input type="password" required autoComplete={neuf ? 'new-password' : 'off'} value={code} onChange={(e) => setCode(e.target.value)} /></label>
        {neuf && <label className="f">Encore une fois<input type="password" required autoComplete="new-password" value={code2} onChange={(e) => setCode2(e.target.value)} /></label>}
        {err && <p className="alert" role="alert">{err}</p>}
        <button className="btn gold big" disabled={occupe}>{neuf ? 'Créer ce code' : 'Ouvrir'}</button>
      </form>
    </section></div></div>
  );
}
