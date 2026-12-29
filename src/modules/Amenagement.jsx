// Plan de salle d'un événement : éditeur, envoi au client, proposition reçue
import { useState } from 'react';
import { lireLieu, nettoyer } from '../core/amenagement.js';
import { jourTexte } from '../core/types.js';
import PlanEditeur from '../ui/PlanEditeur.jsx';
import Sheet from '../ui/Sheet.jsx';

export default function Amenagement({ app, id, onClose }) {
  const f = app.fiche(id), lieu = lireLieu(app.fiche('lieu'));
  const [sheet, setSheet] = useState(null);
  const [lien, setLien] = useState(null);
  const [voir, setVoir] = useState(false); // true : on regarde la proposition du client
  const [attente, setAttente] = useState(false);
  const inviter = async (jours) => {
    setAttente(true);
    const r = await app.inviter(id, jours);
    setAttente(false);
    if (r?.cle) setLien(`${location.origin}${location.pathname}#client=${r.cle}`);
    else if (r?.ok) { setLien(null); app.say('Le lien est fermé.'); setSheet(null); }
  };
  const copier = async () => { try { await navigator.clipboard.writeText(lien); app.say('Lien copié.'); } catch { app.say('Copie refusée : sélectionnez le lien à la main.'); } };
  const bandeau = f.planClient && (
    <p className="am-recu">{voir ? <><b>Proposition du client.</b> Elle ne remplace votre plan que si vous enregistrez. <button className="btn sm" onClick={() => setVoir(false)}>Revenir à mon plan</button></> : <><b>Plan reçu du client</b>, le {jourTexte(f.planClientLe?.slice(0, 10))} à {f.planClientLe?.slice(11)}.{f.noteClient && ` « ${f.noteClient} »`} <button className="btn sm" onClick={() => setVoir(true)}>Voir sa proposition</button></>}</p>
  );
  return (
    <>
      <PlanEditeur key={voir ? `c${f.planClientLe}` : 'nous'} venue={app.venue} lieu={lieu} titre={voir ? `${f.titre}, proposition du client` : f.titre} date={f.date} pax={f.pax} depart={voir ? nettoyer(f.planClient) : f.plan}
        modeles={app.liste('config')} onRetour={onClose} haut={bandeau} onPdf={async (x) => { try { const { planPdf } = await import('../core/pdf.js'); await planPdf(x); } catch { app.say('Le PDF n’a pas pu être créé.'); } }}
        onEnregistrer={(plan) => { app.poser('evenement', id, { plan }, 'Plan de salle enregistré.'); setVoir(false); }}
        onModele={(titre, plan) => app.poser('config', null, { titre, plan }, 'Configuration enregistrée comme modèle.')} onOterModele={(x) => app.effacer('config', x, 'Modèle supprimé.')}
        onLieu={(k, p) => app.poser('reglages', 'lieu', { [k]: { ...app.fiche('lieu')?.[k], ...p } }, 'Espace réglé pour tous les événements.')}
        outils={<><button className="btn wide-btn" onClick={() => setSheet('client')}>Laisser le client dessiner</button></>} />
      {sheet === 'client' && (
        <Sheet title="Laisser le client dessiner" onClose={() => setSheet(null)}>
          <p>Le client reçoit un lien qui ouvre seulement ce plan de salle. Il ne voit ni les réservations, ni les prix, ni les noms de groupes. Sa proposition arrive ici, à côté de votre plan.</p>
          {!app.partage ? <p className="alert">Il faut être connecté à la base partagée pour créer un lien.</p> : lien ? (
            <>
              <input className="link" readOnly value={lien} aria-label="Lien pour le client" onFocus={(e) => e.target.select()} />
              <div className="row"><button className="btn gold" onClick={copier}>Copier le lien</button><a className="btn" href={`mailto:?subject=${encodeURIComponent(`Plan de salle, ${f.titre}`)}&body=${encodeURIComponent(`Bonjour,\n\nVoici le lien pour préparer votre plan de salle :\n${lien}\n\nCirque Bormann`)}`}>Préparer un e-mail</a></div>
              <p className="hint">Toute personne qui a ce lien peut proposer un plan. Il se ferme tout seul au bout de 30 jours.</p>
              <button className="btn wide-btn" disabled={attente} onClick={() => inviter(0)}>Fermer ce lien</button>
            </>
          ) : <><p className="hint">Enregistrez d’abord votre plan : le client part de là. Un nouveau lien remplace l’ancien.</p><div className="row"><button className="btn gold" disabled={attente} onClick={() => inviter(30)}>Créer un lien pour 30 jours</button><button className="btn" disabled={attente} onClick={() => inviter(0)}>Fermer l’ancien lien</button></div></>}
        </Sheet>
      )}
    </>
  );
}
