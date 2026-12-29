// Page ouverte par le client avec son lien. Elle ne connaît que ce plan : ni code d'équipe, ni autres données.
import { useEffect, useState } from 'react';
import { clientEcrire, clientLire } from './core/distant.js';
import { lireLieu, nettoyer } from './core/amenagement.js';
import { getVenue } from './core/venue.js';
import { jourTexte } from './core/types.js';
import { Dialogues } from './ui/dialogue.jsx';
import PlanEditeur from './ui/PlanEditeur.jsx';

const venue = getVenue();
export default function ClientPlan({ conf, cle }) {
  const [d, setD] = useState(null);
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState('');
  const charger = () => clientLire(conf, cle).then((r) => { setD(r); setNote(r.note || ''); }).catch(() => setD({ erreur: 'reseau' }));
  useEffect(() => { charger(); }, []);
  useEffect(() => { if (!msg) return undefined; const t = setTimeout(() => setMsg(''), 7000); return () => clearTimeout(t); }, [msg]);
  if (!d || d.erreur) {
    return <div className="connexion nuit"><div><img src="./logo.png" width="150" height="150" alt="Cirque Bormann Moreno" /><h1>Plan de salle</h1><p>{!d ? 'Ouverture du plan…' : d.erreur === 'reseau' ? 'Le plan ne s’ouvre pas. Vérifiez votre connexion.' : 'Ce lien n’est plus valable. Demandez-en un nouveau au cirque.'}</p>{d?.erreur === 'reseau' && <button className="btn gold big" onClick={() => { setD(null); charger(); }}>Réessayer</button>}</div></div>;
  }
  const envoyer = async (plan) => {
    try {
      const r = await clientEcrire(conf, cle, plan, note);
      setMsg(r.ok ? 'Votre plan est envoyé au cirque. Vous pouvez encore le modifier et le renvoyer.' : 'Ce lien n’est plus valable. Téléchargez le PDF pour garder votre plan.');
      return !!r.ok;
    } catch { setMsg('L’envoi n’a pas marché. Vérifiez votre connexion et réessayez.'); return false; }
  };
  return (
    <div className="client-page">
      <header className="top"><span className="marque"><img src="./logo.png" width="46" height="46" alt="" /><b>Bormann</b></span><span className="client-titre">Votre plan de salle{d.date ? `, ${jourTexte(d.date, true)}` : ''}</span></header>
      <PlanEditeur client venue={venue} lieu={lireLieu(d.lieu)} titre={d.titre || 'Votre événement'} date={d.date} pax={d.pax} depart={d.plan ? nettoyer(d.plan) : null} onEnregistrer={envoyer}
        onPdf={async (x) => { try { const { planPdf } = await import('./core/pdf.js'); await planPdf(x); } catch { setMsg('Le PDF n’a pas pu être créé.'); } }}
        outils={<label className="f">Un mot pour le cirque<textarea rows="3" maxLength="1000" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Nombre d’invités, souhaits… Envoyé avec le plan." /></label>} />
      <Dialogues />
      {msg && <div className="toast" role="status">{msg}</div>}
    </div>
  );
}
