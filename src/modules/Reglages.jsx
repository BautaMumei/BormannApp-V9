import { confirmer } from '../ui/dialogue.jsx';
import { THEMES, choisirTheme, themeChoisi } from '../core/theme.js';
import { useEffect, useRef, useState } from 'react';
import { POSTES } from '../config.js';
import { TYPES } from '../core/types.js';
import { getVenue } from '../core/venue.js';
import { comparer } from '../core/moteur.js';
import { plural, today } from '../core/seance.js';
import { anciennesSeances, backup, restaurer } from '../core/stockage.js';
import { reglagesSpectacle } from '../core/programme.js';
import { demo } from '../core/demo.js';

const NOM = { seance: 'Séance', reservation: 'Réservation', course: 'Course', message: 'Message', config: 'Modèle de plan', reglages: 'Réglages', atelier: 'Atelier', anniversaire: 'Anniversaire', evenement: 'Événement', silvanout: 'Prestation', rdv: 'Rendez-vous', article: 'Article', animal: 'Animal', soin: 'Soin', vente: 'Vente', annonce: 'Annonce', controle: 'Contrôle' };
export default function Reglages({ app }) {
  const file = useRef(null), sp = reglagesSpectacle(app.etat);
  const [theme, setTheme] = useState(themeChoisi);
  const [journal, setJournal] = useState(null);
  const [codes, setCodes] = useState({ a: '', n: '' });
  const [vieilles] = useState(anciennesSeances);
  const fiches = Object.values(app.etat.fiches);
  const corbeille = fiches.filter((f) => f.supprimee);
  const seancesPassees = app.docs.filter((d) => d.date < today() && d.groups.some((g) => !/^Réservation \d+$/.test(g.name) || g.ref || g.note));
  const seancesDemo = new Set(fiches.filter((f) => f.type === 'seance' && f.data.title === 'Démo').map((f) => f.id));
  const fictives = fiches.filter((f) => f.data?.demo || seancesDemo.has(f.id) || (f.type === 'reservation' && seancesDemo.has(f.data.seance)));
  useEffect(() => { if (app.partage) app.journal().then(setJournal).catch(() => setJournal([])); }, [app.partage]);
  const restaurerFichier = async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try { const ops = restaurer(app.etat, await f.text()); app.agir(ops, ops.length ? 'Sauvegarde restaurée. Les fiches déjà présentes n’ont pas été modifiées.' : 'Tout était déjà présent.'); } catch { app.say('Ce fichier n’est pas une sauvegarde BormannApp. Rien n’a changé.'); }
  };
  return (
    <div className="scroll"><div className="narrow">
      <h1>Réglages</h1>
      <section className="block"><h2>Apparence</h2><p className="hint">Claire pour le bureau et la caisse, sombre pour travailler sous le chapiteau sans éblouir. Ce choix reste sur cet appareil.</p><div className="seg">{Object.entries(THEMES).map(([k, t]) => <button key={k} className={theme === k ? 'on' : ''} aria-pressed={theme === k} onClick={() => { choisirTheme(k); setTheme(k); }}>{t}</button>)}</div></section>
      <section className="block"><h2>Base partagée</h2>
        {app.partage ? (
          <>
            <p>{app.statut === 'en_ligne' ? 'Connecté. Les changements arrivent sur tous les appareils.' : 'Hors ligne pour l’instant. Vos changements partiront au retour du réseau.'}{app.attente > 0 && ` ${plural(app.attente, 'changement')} en attente.`}</p>
            <label className="f">Poste de cet appareil<select value={app.poste} onChange={(e) => app.changerPoste(e.target.value)}>{POSTES.map((p) => <option key={p}>{p}</option>)}</select></label>
            <p className="hint">Le poste sert au journal et aux messages. Il ne limite pas les accès : toute personne qui a le code d’équipe voit les séances, réservations, activités, animaux et le matériel. Clients, devis, factures et finances demandent en plus le code gestion.</p>
            <details className="more"><summary>Changer le code d’équipe</summary>
              <form onSubmit={async (e) => { e.preventDefault(); if (await app.changerCode(codes.a, codes.n)) setCodes({ a: '', n: '' }); }}>
                <label className="f">Code actuel<input type="password" autoComplete="current-password" value={codes.a} onChange={(e) => setCodes({ ...codes, a: e.target.value })} /></label>
                <label className="f">Nouveau code, 8 caractères au moins<input type="password" autoComplete="new-password" minLength="8" value={codes.n} onChange={(e) => setCodes({ ...codes, n: e.target.value })} /></label>
                <button className="btn">Changer et déconnecter les autres appareils</button>
              </form></details>
            {app.gestion && <details className="more"><summary>Changer le code gestion</summary>
              <form onSubmit={async (e) => { e.preventDefault(); const f = e.target, d = new FormData(f); if (await app.changerGestion(d.get('a'), d.get('n'))) f.reset(); }}>
                <label className="f">Code gestion actuel<input name="a" type="password" autoComplete="off" required /></label><label className="f">Nouveau code, 8 caractères au moins<input name="n" type="password" autoComplete="new-password" minLength="8" required /></label><button className="btn">Changer le code gestion</button></form></details>}
            <button className="btn" onClick={async () => { if (!app.attente || await confirmer('Des changements n’ont pas encore été envoyés et seront perdus. Quitter quand même ?', 'Quitter', true)) app.sortir(); }}>Déconnecter cet appareil</button>
          </>
        ) : <><p>Mode « cet appareil seulement » : rien n’est partagé avec les autres.</p><button className="btn gold" onClick={app.connecter}>Connecter à la base partagée</button></>}
      </section>
      <section className="block"><h2>Spectacle en cours</h2>
        <form key={`${sp.titre}${sp.heure}${sp.fin}`} onSubmit={(e) => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); app.poser('reglages', 'spectacle', { titre: d.titre.trim(), heure: d.heure, fin: d.fin }, 'Spectacle enregistré.'); }}>
          <div className="champs"><label className="f">Titre<input name="titre" required defaultValue={sp.titre} /></label><label className="f">Heure<input name="heure" type="time" required defaultValue={sp.heure} /></label><label className="f">Jusqu’au<input name="fin" type="date" required defaultValue={sp.fin} /></label></div>
          <p className="hint">Dates du site officiel jusqu’au 15 août 2027. Ensuite, dates prévues : mercredi, samedi, dimanche, jours fériés, et tous les jours des petites vacances sauf le lundi.</p>
          <p className="hint">{plural(sp.blocked.length, 'place')} condamnées par défaut. Pour les changer : Placement, Options, Condamner des places.</p>
          <button className="btn">Enregistrer</button>
        </form>
      </section>
      <section className="block"><h2>Sauvegarde</h2>
        <p>L’offre gratuite de Supabase ne garde pas de sauvegarde. Téléchargez une copie après chaque journée, et gardez-la en lieu sûr : elle contient des noms.{app.partage && !app.gestion && ' Ouvrez l’accès gestion avant, sinon les devis et factures n’y seront pas.'}</p>
        <div className="row"><button className="btn gold" onClick={() => app.telecharger(`bormann-sauvegarde-${today()}.json`, backup(app.etat), 'application/json')}>Télécharger une sauvegarde</button><button className="btn" onClick={() => file.current.click()}>Restaurer un fichier</button></div>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={restaurerFichier} />
      </section>
      {vieilles.length > 0 && <section className="block"><h2>Séances des anciennes versions</h2><p>{plural(vieilles.length, 'séance')} d’une ancienne version {vieilles.length > 1 ? 'sont' : 'est'} sur cet appareil.{app.partage && ' Les reprendre les enverra dans la base partagée, noms compris.'}</p><button className="btn" onClick={() => { const ops = vieilles.filter((d) => !app.etat.fiches[d.id]).flatMap((d) => comparer(null, d)); app.agir(ops, ops.length ? 'Séances reprises.' : 'Elles sont déjà là.'); }}>Reprendre ces séances</button></section>}
      <section className="block"><h2>Données fictives</h2><p>Pour essayer toutes les rubriques sans aucun vrai nom.</p><div className="row"><button className="btn" disabled={fictives.some((f) => !f.supprimee)} onClick={() => app.agir(demo(getVenue()), 'Données fictives chargées.')}>Charger</button><button className="btn" disabled={!fictives.length} onClick={() => app.agir(fictives.flatMap((f) => [{ op: 'effacer', id: f.id, type: f.type }, { op: 'purger', id: f.id, type: f.type }]), 'Données fictives effacées.')}>Tout effacer</button></div></section>
      <section className="block"><h2>Noms des clients</h2><p>Remplace définitivement les noms, numéros et remarques des séances passées par « Réservation 1, 2, 3… ». Les statistiques restent.</p>
        <button className="btn" disabled={!seancesPassees.length} onClick={async () => { if (await confirmer(`Effacer définitivement les noms de ${plural(seancesPassees.length, 'séance')} ?`, 'Effacer', true)) app.agir(seancesPassees.flatMap((d) => d.groups.map((g) => ({ op: 'poser', id: g.id, type: 'reservation', patch: { name: `Réservation ${g.num}`, ref: '', note: '' } }))), 'Noms effacés.', false); }}>{seancesPassees.length ? `Effacer les noms de ${plural(seancesPassees.length, 'séance')}` : 'Aucun nom à effacer'}</button></section>
      <section className="block"><h2>Corbeille</h2>
        {!corbeille.length ? <p className="hint">Vide.</p> : <>
          <ul className="simple defiler">{corbeille.slice(0, 200).map((f) => <li key={f.id}><span>{NOM[f.type] || TYPES[f.type]?.titre || f.type} : {f.data.titre || f.data.name || f.data.title || f.data.date || ''}</span><button className="btn sm" onClick={() => app.agir([{ op: 'poser', id: f.id, type: f.type, patch: {}, retablir: true }, ...(f.type === 'seance' ? corbeille.filter((r) => r.type === 'reservation' && r.data.seance === f.id).map((r) => ({ op: 'poser', id: r.id, type: 'reservation', patch: {}, retablir: true })) : [])], 'Rétabli.')}>Rétablir</button></li>)}</ul>
          <button className="btn danger-s" onClick={async () => { if (await confirmer(`Effacer définitivement ${plural(corbeille.length, 'élément')} ? C’est irréversible.`, 'Effacer', true)) app.agir(corbeille.map((f) => ({ op: 'purger', id: f.id, type: f.type })), 'Corbeille vidée.', false); }}>Vider la corbeille</button></>}
      </section>
      {app.partage && <section className="block"><h2>Journal</h2>{!journal ? <p className="hint">Chargement…</p> : <ul className="simple defiler">{journal.map((j) => <li key={j.id}><span>{j.poste} : {j.action}, {(NOM[j.type] || j.type || '').toLowerCase()}{j.champs && <small> ({j.champs})</small>}</span><small>{new Date(j.quand).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small></li>)}</ul>}</section>}
      <p className="hint">BormannApp V9, version d’essai</p>
    </div></div>
  );
}
