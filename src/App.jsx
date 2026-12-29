// Coquille : base de données, navigation, séance ouverte, annulation, impression, messages.
import { useEffect, useMemo, useRef, useState } from 'react';
import { BASE } from './config.js';
import { GROUPES, MODULES, raccourcis } from './modules/index.js';
import { getVenue } from './core/venue.js';
import { ETATS, addReservations, dateLabel, nameOf, newSeance, plural, stats as compter, sum, today, uid } from './core/seance.js';
import { Magasin, comparer, composerTout, vide } from './core/moteur.js';
import { estProgramme, materialiser, programme, reglagesSpectacle } from './core/programme.js';
import { changerCode, changerGestion, creerDistant, emettre, fermerGestion, inviter, lireJournal, ouvrirGestion, sortir } from './core/distant.js';
import { ecrire, lire, prefs } from './core/local.js';
import { decodeDoc } from './core/stockage.js';
import { SeanceForm, Share } from './ui/forms.jsx';
import Sheet from './ui/Sheet.jsx';
import { Menu, Search, Share2, Undo2 } from 'lucide-react';
import { Dialogues } from './ui/dialogue.jsx';
import { Icone } from './ui/icones.jsx';
import Recherche from './ui/Recherche.jsx';
import Connexion from './Connexion.jsx';
import ClientPlan from './ClientPlan.jsx';

const conf = () => (BASE.url ? BASE : prefs.get('base'));
export default function App() {
  // Lien donné à un client : une page à part, sans rien de l'application
  const [cle] = useState(() => location.hash.match(/^#client=([0-9a-f]{48})$/)?.[1]);
  return cle ? <ClientPlan conf={conf()} cle={cle} /> : <Interne />;
}
function Interne() {
  const [session, setSession] = useState(() => prefs.get('session')); // { jeton, poste } | { local: true } | null
  const [pret, setPret] = useState(null);
  const c = conf();
  const mode = session?.local || (!c && !session) ? 'local' : session?.jeton && c ? 'partage' : null;
  useEffect(() => {
    let vivant = true;
    setPret(null);
    if (mode) lire(mode).then((d) => vivant && setPret({ mode, d: d || { base: vide(), file: [] } }));
    return () => { vivant = false; };
  }, [mode, session?.jeton]);
  const changer = (s) => { prefs.set('session', s); setSession(s); };
  if (!mode) return <Connexion conf={c} onEntrer={(_, jeton, poste) => changer({ jeton, poste })} onLocal={() => changer({ local: true })} />;
  if (pret?.mode !== mode) return <div className="connexion"><p>Ouverture…</p></div>;
  return <Coquille key={mode + (session?.jeton || '')} mode={mode} conf={c} session={session || { local: true }} depart={pret.d} changerSession={changer} />;
}

// Liste courte en haut de l'écran : les 30 prochaines séances et les dernières qui ont servi
function choixSeances(docs, doc) {
  const j = today(), l = [...docs].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const suite = l.filter((d) => d.date >= j).slice(0, 30), passees = l.filter((d) => d.date < j && (d.groups.length || d.etat !== 'preparation')).reverse().slice(0, 15);
  return [['Ouverte', [...suite, ...passees].includes(doc) ? [] : [doc]], ['À venir', suite], ['Passées', passees]];
}
const pageDe = () => MODULES.find((m) => location.hash.split('?')[0] === `#/${m.id}`)?.id;
const PAGE_DE = { atelier: 'ateliers', anniversaire: 'anniversaires', evenement: 'evenementiel', silvanout: 'silvanout', rdv: 'rendezvous', entretien: 'technique' };
const CONFLITS = { place: 'Une place venait d’être prise sur un autre appareil : votre dernier changement n’a pas été gardé. Recommencez.', supprimee: 'Cette fiche vient d’être supprimée sur un autre appareil.', gestion: 'Ce changement demande le code gestion.', facture_emise: 'Une facture émise ne se modifie plus.', reglement: 'Un règlement ne s’efface pas définitivement.' };

function Coquille({ mode, conf: c, session, depart, changerSession }) {
  const partage = mode === 'partage', jeton = session.jeton;
  const [, dessiner] = useState(0);
  const [page, setPage] = useState(() => pageDe() || 'tableau');
  const [courante, setCourante] = useState(() => (prefs.get('seanceJour') === today() ? prefs.get('seance') : null));
  const [cible, setCible] = useState(() => location.hash.match(/^#\/technique\?e=([\w-]+)$/)?.[1] || null);
  const [toast, setToast] = useState(null);
  const [incoming, setIncoming] = useState(null);
  const [share, setShare] = useState(false);
  const [menu, setMenu] = useState(false);
  const [imp, setImp] = useState(null);
  const [garde, setGarde] = useState(true);
  const [poste, setPoste] = useState(session.poste || prefs.get('poste') || 'Bureau');
  const passe = useRef([]);
  const [cherche, setCherche] = useState(false);
  const say = (text, annulable = false) => setToast({ text, annulable, k: Date.now() });

  const magasin = useRef(null);
  if (!magasin.current) {
    magasin.current = new Magasin({ ...depart, distant: partage ? creerDistant(c, jeton, () => magasin.current.synchroniser()) : null,
      surChangement: (m) => { dessiner((n) => n + 1); ecrire(mode, { base: m.base, file: m.file }).then(setGarde); },
      surConflit: (x) => say(CONFLITS[x] || 'La base a refusé ce changement.') });
  }
  const m = magasin.current, etat = m.vue;
  useEffect(() => {
    if (!partage) return undefined;
    const sync = () => { if (!document.hidden) m.synchroniser(); };
    sync();
    const t = setInterval(sync, 15000);
    addEventListener('online', sync); addEventListener('focus', sync); document.addEventListener('visibilitychange', sync);
    return () => { clearInterval(t); removeEventListener('online', sync); removeEventListener('focus', sync); document.removeEventListener('visibilitychange', sync); m.distant.fermer(); };
  }, []);

  const spectacle = etat.fiches.spectacle;
  const prevues = useMemo(() => programme(reglagesSpectacle(etat)), [spectacle]);
  const docs = useMemo(() => composerTout(etat, prevues), [etat, prevues]);
  const doc = useMemo(() => {
    const j = today(), cle = (d) => d.date + d.time;
    const choix = docs.find((d) => d.id === courante) || [...docs].sort((a, b) => cle(a).localeCompare(cle(b))).find((d) => d.date >= j);
    return choix || null;
  }, [docs, courante]);
  const venue = getVenue(doc ? doc.opts.miroir : true);
  const stats = useMemo(() => (doc ? compter(doc, venue) : null), [doc, venue]);
  const parType = useMemo(() => { const o = {}; for (const f of Object.values(etat.fiches)) if (!f.supprimee) (o[f.type] ||= []).push(f); return o; }, [etat]);

  const go = (id, reservation = null) => { setCible(null); setTarget(reservation); setMenu(false); setPage(id); if (location.hash !== `#/${id}`) location.hash = `/${id}`; };
  const [target, setTarget] = useState(null);
  useEffect(() => {
    const read = () => {
      const x = location.hash.match(/^#p=(.+)/);
      if (x) {
        const d = decodeDoc(x[1]);
        history.replaceState(null, '', `${location.pathname}${location.search}#/tableau`);
        if (d) setIncoming(d); else say('Ce lien de plan est incomplet ou abîmé.');
      } else if (pageDe()) { setPage(pageDe()); const e = location.hash.match(/\?e=([\w-]+)$/); if (e) setCible(e[1]); }
    };
    read();
    addEventListener('hashchange', read);
    return () => removeEventListener('hashchange', read);
  }, []);
  useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(null), 5000); return () => clearTimeout(t); }, [toast]);
  useEffect(() => {
    if (!imp) return undefined;
    const fini = () => setImp(null);
    addEventListener('afterprint', fini);
    const t = setTimeout(() => print(), 150);
    return () => { clearTimeout(t); removeEventListener('afterprint', fini); };
  }, [imp]);

  useEffect(() => {
    const touche = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!document.querySelector('dialog[open]')) setCherche(true); } };
    addEventListener('keydown', touche);
    return () => removeEventListener('keydown', touche);
  }, []);

  // Chaque action mémorise les opérations inverses : annuler ne touche pas au travail des autres
  const inverse = (ops) => ops.flatMap((o) => {
    const f = etat.fiches[o.id];
    if (o.op === 'poser') return (!f || f.supprimee) && !estProgramme(o.id) && o.id !== 'spectacle' ? [{ op: 'effacer', id: o.id, type: o.type }] : [{ op: 'poser', id: o.id, type: o.type, patch: Object.fromEntries(Object.keys(o.patch).map((k) => [k, f?.data[k] ?? null])) }];
    if (o.op === 'effacer') return f ? [{ op: 'poser', id: o.id, type: f.type, patch: {}, retablir: true }] : [];
    if (o.op === 'placer') return [o.avant ? { op: 'placer', seance: o.seance, place: o.place, valeur: o.avant, avant: o.valeur } : { op: 'liberer', seance: o.seance, place: o.place, avant: o.valeur }];
    if (o.op === 'liberer') return [{ op: 'placer', seance: o.seance, place: o.place, valeur: o.avant, avant: null }];
    return [];
  });
  const agir = (ops, msg, annulable = true) => {
    if (ops.length) {
      passe.current = annulable && !ops.some((o) => o.op === 'purger') ? [...passe.current.slice(-49), inverse(ops)] : [];
      m.agir(materialiser(etat, ops));
    }
    if (msg) say(msg, ops.length > 0 && passe.current.length > 0);
  };
  const undo = () => { const ops = passe.current.pop(); if (ops) { m.agir(ops); say('Dernière action annulée.'); } };
  const change = (next, msg) => agir(next && next !== doc ? comparer(doc, next) : [], msg);
  const open = (id, to) => { setCourante(id); prefs.set('seance', id); prefs.set('seanceJour', today()); if (to) go(to); };
  const create = (x, to) => { const d = x.groups ? x : newSeance(x); agir(comparer(null, d)); open(d.id, to); };
  const addTo = (list, place = true) => {
    const r = addReservations(doc, venue, list, { place });
    change(r.doc, r.lost ? `${plural(r.lost, 'personne')} sans place : plus assez de places libres.` : r.groups.length > 1 ? `${r.groups.length} réservations ajoutées.` : `${r.groups[0].name} : ${plural(sum(r.groups[0].n), 'personne')}.`);
    return r;
  };
  const telecharger = (nom, texte, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texte], { type })); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };

  const jouer = async (f) => { try { return await f(); } catch (e) { return { erreur: e.schema ? 'schema' : 'reseau' }; } };
  const mod = MODULES.find((x) => x.id === page);
  const app = {
    etat, docs, doc, venue, stats, partage, poste, statut: m.statut, attente: m.file.length, target, cible,
    liste: (t) => (parType[t] || []).map((f) => ({ ...f.data, id: f.id })), fiche: (id) => { const f = etat.fiches[id]; return f && !f.supprimee ? { ...f.data, id } : null; },
    agir, change, undo, say, go, open, create, addTo, telecharger, imprimer: (titre, contenu) => setImp({ titre, contenu }),
    poser: (type, id, patch, msg) => { if (id && !Object.keys(patch).length) return; agir([{ op: 'poser', id: id || uid(), type, patch }], msg); },
    effacer: (type, id, msg) => agir([{ op: 'effacer', id, type }], msg),
    voir: (e) => { if (e.type === 'seance') open(e.id, 'accueil'); else if (e.type === 'soin') { go('animaux'); setCible(e.animal); } else if (e.type === 'entretien') { go('technique'); setCible(e.equipement); } else { go(PAGE_DE[e.type]); setCible(e.id); } }, oublier: () => setCible(null),
    changerPoste: (p) => { setPoste(p); prefs.set('poste', p); prefs.set('session', { ...session, poste: p }); }, journal: () => lireJournal(c, jeton),
    changerCode: async (a, n) => { try { const r = await changerCode(c, jeton, a, n); say(r.ok ? 'Code changé. Les autres appareils doivent entrer le nouveau.' : { code_faux: 'Le code actuel n’est pas le bon.', code_court: 'Il faut au moins 8 caractères.', patience: 'Trop d’essais. Réessayez dans 10 minutes.' }[r.erreur]); return !!r.ok; } catch { say('La base ne répond pas.'); return false; } },
    sortir: () => { sortir(c, jeton).catch(() => {}); ecrire('partage', undefined).then(() => changerSession(null)); }, connecter: () => { prefs.set('session', null); changerSession(c ? null : { connexion: true }); },
    share: () => setShare(true),
    // Sans base partagée, il n'y a personne à qui cacher quoi que ce soit : tout est ouvert sur l'appareil
    gestion: !partage || !!etat.gestion, gestionPrete: etat.gestionPrete,
    ouvrirGestion: async (code) => { const r = await jouer(() => ouvrirGestion(c, jeton, code)); if (r.ok) await m.gestion(true); return r; },
    fermerGestion: async () => { await m.synchroniser(); await jouer(() => fermerGestion(c, jeton)); passe.current = []; await m.gestion(false); say('Accès gestion refermé sur cet appareil.'); },
    changerGestion: async (a, n) => { const r = await jouer(() => changerGestion(c, jeton, a, n)); say(r.ok ? 'Code gestion changé.' : { code_faux: 'Le code actuel n’est pas le bon.', code_court: 'Il faut au moins 8 caractères.', code_identique: 'Il doit être différent du code d’équipe.', patience: 'Trop d’essais. Réessayez dans 10 minutes.' }[r.erreur] || 'La base ne répond pas.'); return !!r.ok; },
    // La facture doit être arrivée dans la base avant de recevoir son numéro
    emettre: async (id) => { await m.synchroniser(); if (m.file.length) await m.synchroniser(); if (m.file.length) return { erreur: 'reseau' }; const r = await jouer(() => emettre(c, jeton, id)); await m.synchroniser(); passe.current = []; return r; },
    inviter: async (id, jours) => { await m.synchroniser(); if (m.file.length) await m.synchroniser(); const r = await jouer(() => inviter(c, jeton, id, jours)); if (r.erreur) say({ schema: 'La base doit être mise à jour avec le script de la V8.', introuvable: 'Cet événement n’est pas encore dans la base.' }[r.erreur] || 'La base ne répond pas.'); return r; },
    devisPour: (type, id) => { go('commerce'); setCible(`devis:${type}:${id}`); },
  };
  const STATUT = { local: 'Cet appareil', en_ligne: 'En ligne', attente: 'Connexion…', hors_ligne: m.file.length ? `Hors ligne, ${m.file.length} en attente` : 'Hors ligne', session: 'Code à ressaisir' };
  const bas = raccourcis(poste);

  return (
    <>
      <div className={`app page-${page} ${imp ? 'imprime' : ''}`}>
        <nav className="rail nuit" aria-label="Rubriques"><button className="marque" onClick={() => go('tableau')} aria-label="Tableau de bord"><img src="./logo.png" width="44" height="44" alt="" /><b>Bormann</b></button>{GROUPES.map(([t, l]) => <div key={t}><small>{t}</small>{l.filter((x) => !x.cache).map((x) => <button key={x.id} title={x.label} className={x.id === page ? 'on' : ''} aria-current={x.id === page ? 'page' : undefined} onClick={() => go(x.id)}><Icone id={x.id} /><span>{x.label}</span></button>)}</div>)}</nav>
        <header className={`top ${mod.seance && doc ? 'avec' : ''}`}>
          <button className="marque" onClick={() => go('tableau')} aria-label="Tableau de bord"><img src="./logo.png" width="40" height="40" alt="" /><b>Bormann</b></button>
          {mod.seance && doc ? (
            <label className="seance-choix"><select aria-label="Séance ouverte" value={doc.id} onChange={(e) => open(e.target.value)}>{choixSeances(docs, doc).map(([t, l]) => l.length > 0 && <optgroup key={t} label={t}>{l.map((d) => <option key={d.id} value={d.id}>{dateLabel(d, false)}{d.title && ` ${d.title}`}</option>)}</optgroup>)}</select><span>{ETATS[doc.etat]}, {stats.here} arrivés sur {stats.reserved}</span></label>
          ) : <span className="espace" />}
          <button className="chercher" onClick={() => setCherche(true)} aria-label="Rechercher"><Search className="ic" size={19} aria-hidden="true" /><span>Rechercher</span><kbd>Ctrl K</kbd></button>
          <button className={`statut ${m.statut}`} title={STATUT[m.statut]} onClick={() => (m.statut === 'session' ? changerSession(null) : go('reglages'))}>{STATUT[m.statut]}</button>
          <div className="top-act">{mod.seance && doc && <button className="rond large-seul" title="Envoyer une copie" aria-label="Envoyer" onClick={() => setShare(true)}><Share2 size={20} aria-hidden="true" /></button>}<button className="rond" title="Annuler la dernière action" aria-label="Annuler" onClick={undo} disabled={!passe.current.length}><Undo2 size={21} aria-hidden="true" /></button></div>
        </header>
        <div className="page">
          {mod.seance && !doc
            ? <div className="scroll"><div className="narrow"><h1>Créer une séance</h1><p className="hint">Il faut une séance pour gérer l’accueil et le placement.</p><SeanceForm label="Créer" onSubmit={(x) => create(x)} /></div></div>
            : <mod.Page key={mod.seance ? `${mod.id}${doc.id}` : mod.id + (mod.id === 'commerce' ? '' : cible || '')} app={app} type={mod.type} />}
        </div>
        <nav className="bas" aria-label="Raccourcis">{bas.map((x) => <button key={x.id} className={x.id === page ? 'on' : ''} onClick={() => go(x.id)}><Icone id={x.id} t={21} />{x.court || x.label}</button>)}<button className={bas.some((x) => x.id === page) ? '' : 'on'} onClick={() => setMenu(true)}><Menu className="ic" size={21} strokeWidth={1.9} aria-hidden="true" />Menu</button></nav>
        {!garde && <div className="warn">Ce navigateur n’a pas pu garder de copie sur l’appareil. Faites une sauvegarde dans Réglages.</div>}
        {toast && <div className="toast" role="status" key={toast.k}><span>{toast.text}</span>{toast.annulable && passe.current.length > 0 && <button onClick={undo}>Annuler</button>}</div>}
        <Dialogues />
        {cherche && <Recherche app={app} onClose={() => setCherche(false)} />}
        {menu && <Sheet title="Rubriques" onClose={() => setMenu(false)}><div className="menu">{GROUPES.map(([t, l]) => <div key={t}><h3>{t}</h3>{l.filter((x) => !x.cache).map((x) => <button key={x.id} className={x.id === page ? 'on' : ''} onClick={() => go(x.id)}><Icone id={x.id} t={22} />{x.label}</button>)}</div>)}</div></Sheet>}
        {share && doc && <Sheet title="Envoyer une copie" onClose={() => setShare(false)}><Share doc={doc} say={say} /></Sheet>}
        {incoming && (
          <Sheet title="Séance reçue" onClose={() => setIncoming(null)}>
            <p><b>{nameOf(incoming)}</b> : {plural(incoming.groups.length, 'réservation')}, {plural(incoming.groups.reduce((t, g) => t + sum(g.n), 0), 'personne')}. Elle s’ajoute à vos séances, sans en remplacer aucune.</p>
            <div className="row"><button className="btn gold" onClick={() => { create(incoming, 'placement'); setIncoming(null); }}>Ouvrir cette séance</button><button className="btn" onClick={() => setIncoming(null)}>Ignorer</button></div>
          </Sheet>
        )}
      </div>
      {imp && <div className="impression"><header><img src="./logo.png" width="70" height="70" alt="" /><div><h1>{imp.titre}</h1><p>Cirque Bormann, imprimé le {new Date().toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })}</p></div></header>{imp.contenu}</div>}
    </>
  );
}
