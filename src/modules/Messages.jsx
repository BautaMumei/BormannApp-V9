import { useEffect, useRef, useState } from 'react';
import { jourTexte } from '../core/types.js';
import { today } from '../core/seance.js';
import FicheVue from '../ui/FicheVue.jsx';

const SALONS = ['Général', 'Bureau', 'Accueil', 'Placement', 'Technique', 'Ateliers', 'Événementiel', 'Silvanout’s Events'];
export default function Messages({ app }) {
  const [salon, setSalon] = useState('Général');
  const [t, setT] = useState('');
  const [sheet, setSheet] = useState(null);
  const bas = useRef(null);
  const l = app.liste('message').filter((m) => m.salon === salon).sort((a, b) => a.quand - b.quand).slice(-200);
  const annonces = app.liste('annonce').sort((a, b) => (b.urgent === 'Urgente') - (a.urgent === 'Urgente'));
  useEffect(() => { bas.current?.scrollIntoView({ block: 'nearest' }); }, [l.length, salon]);
  const envoyer = (e) => { e.preventDefault(); if (!t.trim()) return; app.poser('message', null, { salon, texte: t.trim().slice(0, 2000), poste: app.poste, quand: Date.now() }); setT(''); };
  return (
    <div className="messages">
      <div className="msg-haut">
        <div className="h-row"><h1>Messages</h1><button className="btn gold" onClick={() => setSheet({})}>Publier une annonce</button></div>
        {annonces.map((a) => <button key={a.id} className={`block annonce ${a.urgent === 'Urgente' ? 'urgent' : ''}`} onClick={() => setSheet({ id: a.id })}><b>{a.titre}</b>{a.date && <small> jusqu’au {jourTexte(a.date)}{a.date < today() && ' (passée)'}</small>}<p>{a.remarques}</p></button>)}
        <div className="puces">{SALONS.map((s) => <button key={s} className={s === salon ? 'on' : ''} onClick={() => setSalon(s)}>{s}</button>)}</div>
        {!app.partage && <p className="hint">Sans base partagée, ces messages restent sur cet appareil.</p>}
      </div>
      <div className="fil">{!l.length && <p className="hint">Aucun message dans « {salon} ».</p>}{l.map((m) => <div key={m.id} className={m.poste === app.poste ? 'moi' : ''}><small>{m.poste}, {new Date(m.quand).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}<button aria-label="Supprimer ce message" onClick={() => app.effacer('message', m.id, 'Message supprimé.')}>×</button></small><p>{m.texte}</p></div>)}<span ref={bas} /></div>
      <form className="row nowrap saisie" onSubmit={envoyer}><input value={t} maxLength={2000} onChange={(e) => setT(e.target.value)} aria-label={`Message pour ${salon}`} placeholder={`Écrire dans « ${salon} »`} /><button className="btn gold">Envoyer</button></form>
      {sheet && <FicheVue type="annonce" id={sheet.id} app={app} onClose={() => setSheet(null)} />}
    </div>
  );
}
