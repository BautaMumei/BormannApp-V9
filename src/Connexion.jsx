// Entrée dans la base partagée : un code commun à l'équipe, pas de compte individuel
import { useEffect, useState } from 'react';
import { BASE, POSTES } from './config.js';
import { creerEquipe, entrer, etatBase, verifierConf } from './core/distant.js';
import { prefs } from './core/local.js';

const ERREURS = {
  code_faux: 'Ce code n’est pas le bon.', code_court: 'Choisissez au moins 8 caractères.', patience: 'Trop d’essais. Réessayez dans 10 minutes.',
  deja_cree: 'Le code vient d’être choisi sur un autre appareil : entrez-le.', pas_cree: 'Aucun code n’existe encore.',
};
export default function Connexion({ conf, onEntrer, onLocal }) {
  const [c, setC] = useState(conf);
  const [etat, setEtat] = useState(null); // null | 'nouvelle' | 'prete' | 'schema' | 'injoignable'
  const [code, setCode] = useState('');
  const [code2, setCode2] = useState('');
  const [poste, setPoste] = useState(prefs.get('poste') || 'Bureau');
  const [err, setErr] = useState('');
  const [occupe, setOccupe] = useState(false);
  const [form, setForm] = useState({ url: '', cle: '' });
  const tester = (x) => { setEtat(null); etatBase(x).then((r) => setEtat(r.equipe ? 'prete' : 'nouvelle')).catch((e) => setEtat(e.schema ? 'schema' : 'injoignable')); };
  useEffect(() => { if (c?.url) tester(c); }, [c]);
  const valider = async (e) => {
    e.preventDefault();
    if (etat === 'nouvelle' && code !== code2) { setErr('Les deux codes sont différents.'); return; }
    setOccupe(true); setErr('');
    try {
      const r = await (etat === 'nouvelle' ? creerEquipe : entrer)(c, code, poste);
      if (r.jeton) { prefs.set('poste', poste); onEntrer(c, r.jeton, poste); return; }
      setErr(ERREURS[r.erreur] || 'Connexion refusée.');
      if (r.erreur === 'deja_cree') setEtat('prete');
    } catch { setErr('La base ne répond pas. Vérifiez le réseau.'); }
    setOccupe(false);
  };
  return (
    <div className="connexion nuit"><div>
      <img src="./logo.png" width="150" height="150" alt="Cirque Bormann Moreno" />
      <h1>BormannApp</h1>
      {!c?.url ? (
        <form onSubmit={(e) => { e.preventDefault(); const x = { url: form.url.trim().replace(/\/$/, ''), cle: form.cle.trim() }; const m = verifierConf(x.url, x.cle); setErr(m || ''); if (!m) { prefs.set('base', x); setC(x); } }}>
          <p>Indiquez l’adresse et la clé publique de votre projet Supabase.</p>
          <label className="f">Adresse du projet<input value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://xxxx.supabase.co" autoCapitalize="none" /></label>
          <label className="f">Clé publique (publishable)<input value={form.cle} onChange={(e) => setForm({ ...form, cle: e.target.value })} placeholder="sb_publishable_…" autoCapitalize="none" /></label>
          {err && <p className="alert" role="alert">{err}</p>}
          <button className="btn gold big">Continuer</button>
        </form>
      ) : etat === null ? <p>Connexion à la base…</p>
        : etat === 'injoignable' || etat === 'schema' ? <><p>{etat === 'schema' ? 'La base existe, mais le script d’installation n’a pas été exécuté.' : 'La base ne répond pas. Le réseau est peut-être coupé, ou le projet Supabase est en pause.'}</p><button className="btn gold big" onClick={() => tester(c)}>Réessayer</button>{!BASE.url && <button className="btn wide-btn" onClick={() => { prefs.set('base', null); setC(null); }}>Changer d’adresse</button>}</>
          : (
            <form onSubmit={valider}>
              <p>{etat === 'nouvelle' ? 'Première ouverture : choisissez le code que toute l’équipe utilisera. Une phrase courte est plus sûre qu’un mot.' : 'Entrez le code de l’équipe.'}</p>
              <label className="f">Code d’équipe<input type="password" autoComplete={etat === 'nouvelle' ? 'new-password' : 'current-password'} required minLength={etat === 'nouvelle' ? 8 : 1} value={code} onChange={(e) => setCode(e.target.value)} /></label>
              {etat === 'nouvelle' && <label className="f">Encore une fois<input type="password" autoComplete="new-password" required value={code2} onChange={(e) => setCode2(e.target.value)} /></label>}
              <label className="f">Poste de cet appareil<select value={poste} onChange={(e) => setPoste(e.target.value)}>{POSTES.map((p) => <option key={p}>{p}</option>)}</select></label>
              {err && <p className="alert" role="alert">{err}</p>}
              <button className="btn gold big" disabled={occupe}>{etat === 'nouvelle' ? 'Créer le code et entrer' : 'Entrer'}</button>
            </form>
          )}
      <button className="btn wide-btn discret" onClick={onLocal}>Essayer sur cet appareil seulement</button>
    </div></div>
  );
}
