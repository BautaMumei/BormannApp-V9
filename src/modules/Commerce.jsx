// Clients, catalogue, devis, factures, règlements
import { confirmer, demander } from '../ui/dialogue.jsx';
import { useEffect, useState } from 'react';
import { GENRES, STATUTS_DEVIS, STATUTS_FACTURE, TAUX, avoirDe, calcul, echeanceDe, factureAcompte, factureFinale, ligneHT, lignesDepuis, manques, numeroDevis, soldeDe, statutDevis } from '../core/commerce.js';
import { ajouterJours, plat } from '../core/activites.js';
import { TYPES, euro, jourTexte } from '../core/types.js';
import { today, uid } from '../core/seance.js';
import FicheVue from '../ui/FicheVue.jsx';
import Sheet from '../ui/Sheet.jsx';
import Verrou from '../ui/Verrou.jsx';

const ONGLETS = { devis: 'Devis', facture: 'Factures', reglement: 'Règlements', client: 'Clients', prestation: 'Catalogue', entite: 'Société' };
const TON = { Accepté: 'avance', Payée: 'avance', Envoyé: 'place', 'À payer': 'place', 'En partie': 'non', 'En retard': 'absent', Refusé: 'absent', Expiré: 'absent', Annulée: 'absent' };
export const ACT = ['Spectacles', 'Ateliers', 'Anniversaires', 'Événements privés', 'Silvanout’s Events', 'Autre'];

export default function Commerce(p) { return <Verrou app={p.app}><Page {...p} /></Verrou>; }
function Page({ app }) {
  const [tab, setTab] = useState('devis');
  const [f, setF] = useState({ q: '', statut: '', activite: '', du: '', au: '' });
  const [sheet, setSheet] = useState(null); // { doc } | { fiche: type, id } | { ligne… }
  const clients = app.liste('client'), entites = app.liste('entite'), factures = app.liste('facture'), reglements = app.liste('reglement'), devis = app.liste('devis');
  const client = (id) => clients.find((c) => c.id === id), entite = (id) => entites.find((c) => c.id === id);
  const defaut = entites[0];

  const creer = (type, x, ouvrir = true) => {
    const id = uid(), e = entite(x.entite) || defaut;
    const base = { entite: e?.id || '', client: '', titre: '', activite: '', lignes: [], remise: 0, remarques: '', source: null, datePrestation: '', ...x };
    app.poser(type, id, type === 'devis' ? { statut: 'Brouillon', date: today(), validite: ajouterJours(today(), 30), numero: numeroDevis(id, today()), ...base } : { ...base, echeance: x.genre === 'avoir' ? '' : echeanceDe(e), cree: today() }, type === 'devis' ? 'Devis créé.' : 'Facture en brouillon créée.');
    if (ouvrir) { setTab(type); setSheet({ type, id }); }
    return id;
  };
  // Arrivée depuis une activité : on prépare le devis avec ce qui est déjà connu
  useEffect(() => {
    const m = String(app.cible || '').match(/^devis:([a-z]+):(.+)$/);
    if (!m) return;
    app.oublier();
    const deja = devis.find((d) => d.source?.id === m[2] && !['Refusé', 'Expiré'].includes(statutDevis(d))), a = app.fiche(m[2]);
    if (deja) { setSheet({ type: 'devis', id: deja.id }); return; }
    if (!a) return;
    const nom = a.client || a.organisme || a.contact || '', c = nom && clients.find((x) => plat(x.titre) === plat(nom)), id = c?.id || (nom ? uid() : '');
    if (nom && !c) app.poser('client', id, { titre: nom, contact: a.contact || '', genre: m[1] === 'anniversaire' ? 'Particulier' : 'Entreprise', remarques: a.coordonnees || '' });
    creer('devis', { client: id, titre: `${a.titre}${a.date ? `, ${jourTexte(a.date)}` : ''}`, activite: TYPES[m[1]].recette, source: { type: m[1], id: m[2] }, datePrestation: a.date || '', lignes: lignesDepuis(m[1], a, app.liste('prestation'), TYPES[m[1]].recette) });
  }, []);

  const dateDe = (x) => x.emise || x.date || x.cree || '';
  const garde = (x, st) => (!f.q.trim() || plat([x.numero, x.titre, client(x.client)?.titre].join(' ')).includes(plat(f.q))) && (!f.statut || st === f.statut) && (!f.activite || x.activite === f.activite) && (!f.du || dateDe(x) >= f.du) && (!f.au || dateDe(x) <= f.au);
  const rangees = (tab === 'devis' ? devis.map((d) => ({ x: d, st: statutDevis(d), ttc: calcul(d).ttc })) : factures.map((x) => { const s = soldeDe(x, factures, reglements); return { x, st: s.statut, ttc: s.ttc, reste: s.reste }; })).filter((r) => garde(r.x, r.st)).sort((a, b) => dateDe(b.x).localeCompare(dateDe(a.x)) || String(b.x.numero || '~').localeCompare(String(a.x.numero || '~')));
  const recus = reglements.map((r) => ({ r, x: factures.find((y) => y.id === r.facture) })).filter(({ r, x }) => (!f.q.trim() || plat([x?.numero, r.titre, client(x?.client)?.titre].join(' ')).includes(plat(f.q))) && (!f.activite || x?.activite === f.activite) && (!f.du || r.date >= f.du) && (!f.au || r.date <= f.au)).sort((a, b) => b.r.date.localeCompare(a.r.date));
  const fiches = ['client', 'prestation', 'entite'].includes(tab) && app.liste(tab).filter((x) => !f.q.trim() || plat(x.titre).includes(plat(f.q))).sort((a, b) => a.titre.localeCompare(b.titre, 'fr'));
  const sousTitre = { client: (c) => [c.genre, c.contact].filter(Boolean).join(', '), prestation: (c) => `${euro(c.prix)} HT, ${(c.unite || '').toLowerCase()}, TVA ${String(c.tva).replace('.', ',')} %, ${c.activite}`, entite: (c) => (c.mode === 'Réel' ? 'Factures réelles' : 'Factures d’essai') };
  const imprimer = () => app.imprimer(ONGLETS[tab], tab === 'reglement'
    ? <table><thead><tr><th>Date</th><th>Facture</th><th>Client</th><th>Moyen</th><th>Montant</th></tr></thead><tbody>{recus.map(({ r, x }) => <tr key={r.id}><td>{jourTexte(r.date)}</td><td>{x?.numero}</td><td>{client(x?.client)?.titre}</td><td>{r.mode}</td><td>{euro(r.montant)}</td></tr>)}</tbody></table>
    : <table><thead><tr><th>Numéro</th><th>Date</th><th>Client</th><th>Objet</th><th>Statut</th><th>TTC</th></tr></thead><tbody>{rangees.map(({ x, st, ttc }) => <tr key={x.id}><td>{x.numero || 'Brouillon'}</td><td>{jourTexte(dateDe(x))}</td><td>{client(x.client)?.titre}</td><td>{x.titre}</td><td>{st}</td><td>{euro(ttc)}</td></tr>)}</tbody></table>);

  return (
    <div className="scroll"><div className="wide">
      <div className="h-row"><h1>Devis et factures</h1><div className="row">
        {tab === 'devis' && <button className="btn gold" onClick={() => creer('devis', {})}>Nouveau devis</button>}
        {tab === 'facture' && <button className="btn gold" onClick={() => creer('facture', { genre: 'facture' })}>Nouvelle facture</button>}
        {fiches && <button className="btn gold" onClick={() => setSheet({ fiche: tab })}>Ajouter {TYPES[tab].un}</button>}
        {!fiches && <button className="btn" onClick={imprimer}>Imprimer la liste</button>}
        {app.partage && <button className="btn" onClick={app.fermerGestion}>Refermer l’accès</button>}</div></div>
      {!entites.length && <section className="block invite"><p>Commencez par votre société : elle apparaît en haut des devis et factures.</p><button className="btn gold" onClick={() => setSheet({ fiche: 'entite' })}>Ajouter votre société</button></section>}
      <div className="seg defile">{Object.entries(ONGLETS).map(([k, t]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); setF({ ...f, statut: '' }); }}>{t}</button>)}</div>
      <div className="filtres"><input type="search" placeholder="Chercher un nom ou un numéro" aria-label="Chercher" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        {['devis', 'facture'].includes(tab) && <select aria-label="Statut" value={f.statut} onChange={(e) => setF({ ...f, statut: e.target.value })}><option value="">Tous les statuts</option>{(tab === 'devis' ? STATUTS_DEVIS : STATUTS_FACTURE).map((s) => <option key={s}>{s}</option>)}</select>}
        {!fiches && <><select aria-label="Activité" value={f.activite} onChange={(e) => setF({ ...f, activite: e.target.value })}><option value="">Toutes les activités</option>{ACT.map((s) => <option key={s}>{s}</option>)}</select><label>Du <input type="date" value={f.du} onChange={(e) => setF({ ...f, du: e.target.value })} /></label><label>au <input type="date" value={f.au} onChange={(e) => setF({ ...f, au: e.target.value })} /></label></>}</div>

      {['devis', 'facture'].includes(tab) && <>{!rangees.length && <p className="hint">{(tab === 'devis' ? devis : factures).length ? 'Rien ne correspond à ces filtres.' : tab === 'devis' ? 'Aucun devis. Vous pouvez aussi en créer un depuis un atelier, un anniversaire ou un événement.' : 'Aucune facture. Elles se créent depuis un devis accepté.'}</p>}
        <ul className="slist">{rangees.map(({ x, st, ttc, reste }) => <li key={x.id} className="srow"><button className="srow-main" onClick={() => setSheet({ type: tab, id: x.id })}><b>{client(x.client)?.titre || 'Client à choisir'} <i>{x.titre}</i></b><small>{x.numero || (GENRES[x.genre] || 'Brouillon')}, {jourTexte(dateDe(x))}, <span className={`pay ${TON[st] || ''}`}>{st}</span>{reste > 0 && reste !== ttc && `, reste ${euro(reste)}`}</small></button><b className="somme">{euro(ttc)}</b></li>)}</ul></>}
      {tab === 'reglement' && <>{!recus.length && <p className="hint">Les règlements s’ajoutent depuis une facture émise.</p>}<ul className="slist">{recus.map(({ r, x }) => <li key={r.id} className="srow"><button className="srow-main" onClick={() => setSheet({ fiche: 'reglement', id: r.id })}><b>{client(x?.client)?.titre || 'Client'}</b><small>{jourTexte(r.date)}, {r.mode}, {x?.numero}</small></button><b className="somme">{euro(r.montant)}</b></li>)}</ul></>}
      {fiches && <>{!fiches.length && <p className="hint">{{ client: 'Une seule liste de clients pour toutes les activités.', prestation: 'Forfaits et tarifs par participant. Un devis créé depuis une activité reprend les prestations de cette activité.', entite: 'Ajoutez une fiche par société si vous en avez plusieurs. Chacune a sa propre suite de numéros.' }[tab]}</p>}
        <ul className="slist">{fiches.map((x) => <li key={x.id} className="srow"><button className="srow-main" onClick={() => setSheet(tab === 'client' ? { historique: x.id } : { fiche: tab, id: x.id })}><b>{x.titre}</b><small>{sousTitre[tab](x)}</small></button></li>)}</ul></>}
      <p className="hint">Prix hors taxes. Ces factures ne passent pas par une plateforme agréée : voyez avec votre comptable avant tout usage réel.</p>

      {sheet?.type && app.fiche(sheet.id) && <Document key={sheet.id} app={app} type={sheet.type} id={sheet.id} {...{ clients, entites, factures, reglements, devis, creer, setSheet }} onClose={() => setSheet(null)} />}
      {sheet?.fiche && <FicheVue type={sheet.fiche} id={sheet.id} extra={sheet.extra} app={app} onClose={() => setSheet(sheet.retour || null)} />}
      {sheet?.historique && client(sheet.historique) && (
        <Sheet large title={client(sheet.historique).titre} onClose={() => setSheet(null)}>
          {[['devis', devis], ['facture', factures]].map(([t, l]) => <div key={t}><h3>{ONGLETS[t]}</h3><ul className="slist">{l.filter((x) => x.client === sheet.historique).sort((a, b) => dateDe(b).localeCompare(dateDe(a))).map((x) => <li key={x.id} className="srow"><button className="srow-main" onClick={() => setSheet({ type: t, id: x.id })}><b>{x.titre || x.numero}</b><small>{x.numero || 'Brouillon'}, {jourTexte(dateDe(x))}, {t === 'devis' ? statutDevis(x) : soldeDe(x, factures, reglements).statut}</small></button><b className="somme">{euro(calcul(x).ttc)}</b></li>)}</ul></div>)}
          <div className="row"><button className="btn gold" onClick={() => creer('devis', { client: sheet.historique })}>Nouveau devis</button><button className="btn" onClick={() => setSheet({ fiche: 'client', id: sheet.historique })}>Voir la fiche</button></div>
        </Sheet>
      )}
    </div></div>
  );
}

function Document({ app, type, id, clients, entites, factures, reglements, devis, creer, setSheet, onClose }) {
  const d = app.fiche(id), estDevis = type === 'devis', fige = !!d.numero && !estDevis;
  const [v, setV] = useState(d);
  const [att, setAtt] = useState(false);
  const x = fige ? d : v, client = clients.find((c) => c.id === x.client), entite = entites.find((c) => c.id === x.entite);
  const CLES = ['client', 'entite', 'titre', 'activite', 'lignes', 'remise', 'remarques', 'datePrestation', 'echeance', 'validite', 'commande'];
  const nombre = (s) => +String(s ?? '').replace(',', '.') || 0;
  const net = (l) => (l || []).filter((x) => x.t.trim() || nombre(x.pu)).map((x) => ({ t: x.t.trim(), q: nombre(x.q), pu: nombre(x.pu), tva: nombre(x.tva), r: Math.min(100, Math.max(0, nombre(x.r))) }));
  const propre = () => { const p = {}; for (const k of CLES) { const n = k === 'lignes' ? net(v.lignes) : k === 'remise' ? Math.min(100, Math.max(0, nombre(v.remise))) : v[k] ?? ''; if (JSON.stringify(n) !== JSON.stringify(k === 'lignes' ? net(d.lignes) : d[k] ?? '')) p[k] = n; } return p; };
  const change = !fige && Object.keys(propre()).length > 0;
  const garder = (msg) => { const p = propre(); if (Object.keys(p).length) app.poser(type, id, p, msg); return { ...d, ...p }; };
  const set = (k, y) => setV((s) => ({ ...s, [k]: y })), ligne = (i, p) => set('lignes', v.lignes.map((l, j) => (j === i ? { ...l, ...p } : l)));
  const t = calcul(x), s = !estDevis && soldeDe(d, factures, reglements), st = estDevis ? statutDevis(d) : s.statut;
  const liees = estDevis ? factures.filter((f) => f.devis === id) : [], acomptes = liees.filter((f) => f.genre === 'acompte' && f.numero && soldeDe(f, factures, reglements).statut !== 'Annulée'), finale = liees.find((f) => f.genre === 'facture');
  const pdf = async () => { const e = garder(); try { const { commercePdf } = await import('../core/pdf.js'); await commercePdf(e, { type, vendeur: e.vendeur || entite, acheteur: e.acheteur || client, origine: factures.find((f) => f.id === e.origine) }); } catch { app.say('Le PDF n’a pas pu être créé.'); } };
  const statut = (n) => { const e = garder(); if (n === 'Envoyé' && (!e.client || !e.lignes.length)) { app.say('Il manque un client ou une ligne.'); return; } app.poser('devis', id, { statut: n }, `Devis : ${n.toLowerCase()}.`); };
  const manque = !estDevis && !fige ? manques({ ...v, lignes: v.lignes }, client, entite) : [];
  const emettre = async () => {
    garder();
    if (!await confirmer(`Émettre ${d.genre === 'avoir' ? 'cet avoir' : 'cette facture'} de ${euro(t.ttc)} ? Le numéro est définitif : ensuite, plus rien ne peut être modifié ni supprimé. Une erreur se corrige par un avoir.`, 'Émettre')) return;
    setAtt(true); const r = await app.emettre(id); setAtt(false);
    app.say(r?.ok ? `${GENRES[d.genre]} ${r.numero} émise.` : { incomplet: 'Il manque des informations obligatoires.', gestion: 'L’accès gestion est refermé.', schema: 'La base doit être mise à jour.' }[r?.erreur] || 'La base ne répond pas. Rien n’a été émis.');
  };
  const acompte = async () => { const pct = nombre(await demander('Acompte, en % du devis ?', entite?.acompte ?? 30)); if (pct > 0 && pct <= 100) creer('facture', factureAcompte(garder(), pct)); };
  const champ = (k, label, p = {}) => <label className={`f ${p.large ? 'large' : ''}`}>{label}<input type={p.type || 'text'} value={v[k] ?? ''} onChange={(e) => set(k, e.target.value)} /></label>;
  return (
    <Sheet large title={estDevis ? `Devis ${d.numero}` : `${GENRES[d.genre]} ${d.numero || '(brouillon)'}`} onClose={async () => { if (!change || await confirmer('Fermer sans enregistrer ?', 'Fermer', true)) onClose(); }}>
      <p><span className={`pay ${TON[st] || ''}`}>{st}</span>{d.source && <> <button className="btn sm" onClick={() => app.voir({ type: d.source.type, id: d.source.id })}>Voir l’activité</button></>}{d.devis && devis.some((q) => q.id === d.devis) && <> <button className="btn sm" onClick={() => setSheet({ type: 'devis', id: d.devis })}>Voir le devis</button></>}</p>
      {fige ? (
        <><h3>{d.acheteur?.titre}</h3><p>{d.titre}</p><p className="hint">Émise le {jourTexte(d.emise)}{d.echeance && `, à payer avant le ${jourTexte(d.echeance)}`}. Une facture émise ne se modifie plus.</p>
          <div className="defile"><table className="doc-t"><thead><tr><th>Prestation</th><th>Quantité</th><th>Prix HT</th><th>TVA</th><th>Total HT</th></tr></thead><tbody>{d.lignes.map((l, i) => <tr key={i}><td>{l.t}</td><td>{l.q}</td><td>{euro(l.pu)}</td><td>{l.tva} %</td><td>{euro(ligneHT(l))}</td></tr>)}</tbody></table></div></>
      ) : (
        <>
          <div className="champs">
            <label className="f">Client<select value={v.client || ''} onChange={(e) => { if (e.target.value === '+') { garder(); setSheet({ fiche: 'client', retour: { type, id } }); } else set('client', e.target.value); }}><option value="">À choisir</option>{[...clients].sort((a, b) => a.titre.localeCompare(b.titre, 'fr')).map((c) => <option key={c.id} value={c.id}>{c.titre}</option>)}<option value="+">+ Nouveau client</option></select></label>
            <label className="f">Société<select value={v.entite || ''} onChange={(e) => set('entite', e.target.value)}><option value="">À choisir</option>{entites.map((c) => <option key={c.id} value={c.id}>{c.titre}{c.mode === 'Réel' ? '' : ' (essai)'}</option>)}</select></label>
            {champ('titre', 'Objet', { large: true })}
            <label className="f">Activité<select value={v.activite || ''} onChange={(e) => set('activite', e.target.value)}><option value="">Non précisée</option>{ACT.map((a) => <option key={a}>{a}</option>)}</select></label>
            {champ('datePrestation', 'Date de la prestation', { type: 'date' })}
            {estDevis ? champ('validite', 'Valable jusqu’au', { type: 'date' }) : d.genre !== 'avoir' && champ('echeance', 'À payer avant le', { type: 'date' })}
            {champ('commande', 'N° de commande du client')}
          </div>
          <h3>Prestations</h3>
          <ul className="lignes-doc">{v.lignes.map((l, i) => (
            <li key={i}><input className="t" aria-label="Prestation" value={l.t} onChange={(e) => ligne(i, { t: e.target.value })} placeholder="Prestation" />
              <label>Quantité<input inputMode="decimal" value={l.q} onChange={(e) => ligne(i, { q: e.target.value })} /></label><label>Prix HT<input inputMode="decimal" value={l.pu} onChange={(e) => ligne(i, { pu: e.target.value })} /></label>
              <label>TVA %<select value={String(l.tva)} onChange={(e) => ligne(i, { tva: e.target.value })}>{TAUX.map((x_) => <option key={x_} value={String(x_)}>{String(x_).replace('.', ',')}</option>)}</select></label><label>Remise %<input inputMode="decimal" value={l.r ?? 0} onChange={(e) => ligne(i, { r: e.target.value })} /></label>
              <b>{euro(ligneHT(l))}</b><button className="x" aria-label="Retirer la ligne" onClick={() => set('lignes', v.lignes.filter((_, j) => j !== i))}>×</button></li>))}</ul>
          <div className="row"><button className="btn" onClick={() => set('lignes', [...v.lignes, { t: '', q: 1, pu: 0, tva: 20, r: 0 }])}>Ajouter une ligne</button>
            {app.liste('prestation').length > 0 && <select aria-label="Ajouter depuis le catalogue" value="" onChange={(e) => { const p = app.fiche(e.target.value); set('lignes', [...v.lignes, { t: p.titre, q: p.unite === 'Par participant' ? app.fiche(d.source?.id)?.pax || 1 : 1, pu: p.prix || 0, tva: nombre(p.tva), r: 0 }]); }}><option value="" disabled>Depuis le catalogue…</option>{app.liste('prestation').map((p) => <option key={p.id} value={p.id}>{p.titre} ({euro(p.prix)})</option>)}</select>}</div>
          <div className="champs">{champ('remise', 'Remise générale (%)')}<label className="f large">Texte libre en bas<textarea rows="2" value={v.remarques || ''} onChange={(e) => set('remarques', e.target.value)} /></label></div>
        </>
      )}
      <dl className="totaux">{t.remise > 0 && <div><dt>Remise</dt><dd>{euro(-t.remise)}</dd></div>}<div><dt>Total HT</dt><dd>{euro(t.ht)}</dd></div>{t.taux.map((y) => <div key={y.taux}><dt>TVA {String(y.taux).replace('.', ',')} %</dt><dd>{euro(y.tva)}</dd></div>)}<div className="g"><dt>Total TTC</dt><dd>{euro(t.ttc)}</dd></div>
        {fige && d.genre !== 'avoir' && <>{s.avoirs > 0 && <div><dt>Avoirs</dt><dd>{euro(-s.avoirs)}</dd></div>}<div><dt>Réglé</dt><dd>{euro(s.regle)}</dd></div><div className="g"><dt>Reste à payer</dt><dd>{euro(s.reste)}</dd></div></>}</dl>
      <div className="row">
        {!fige && <button className="btn gold" disabled={!change} onClick={() => garder('Enregistré.')}>{change ? 'Enregistrer' : 'Enregistré'}</button>}
        <button className="btn" onClick={pdf}>PDF</button>
        {estDevis && st === 'Brouillon' && <button className="btn" onClick={() => statut('Envoyé')}>Marquer envoyé</button>}
        {estDevis && ['Envoyé', 'Expiré'].includes(st) && <><button className="btn" onClick={() => statut('Accepté')}>Accepté</button><button className="btn" onClick={() => statut('Refusé')}>Refusé</button></>}
        {estDevis && ['Accepté', 'Refusé'].includes(st) && !liees.length && <button className="btn" onClick={() => statut('Envoyé')}>Revenir à « envoyé »</button>}
        {estDevis && st === 'Accepté' && !finale && <><button className="btn" onClick={acompte}>Facture d’acompte</button><button className="btn" onClick={() => creer('facture', factureFinale(garder(), acomptes))}>Facture finale</button></>}
        {!estDevis && !fige && <button className="btn" disabled={att || manque.length > 0 || !app.partage} onClick={emettre}>{att ? 'Émission…' : 'Émettre'}</button>}
        {fige && d.genre !== 'avoir' && s.reste > 0 && <button className="btn gold" onClick={() => setSheet({ fiche: 'reglement', extra: { facture: id, montant: s.reste }, retour: { type, id } })}>Ajouter un règlement</button>}
        {fige && d.genre !== 'avoir' && st !== 'Annulée' && <button className="btn" onClick={() => creer('facture', avoirDe(d))}>Faire un avoir</button>}
        {!fige && (!estDevis || !liees.length) && <button className="btn danger-s" onClick={() => { app.effacer(type, id, 'Mis à la corbeille.'); onClose(); }}>Supprimer</button>}
      </div>
      {!estDevis && !fige && (manque.length > 0 ? <p className="hint">Pour l’émettre, il manque : {manque.join(', ')}.</p> : !app.partage && <p className="hint">Les factures s’émettent seulement avec la base partagée, pour que les numéros se suivent.</p>)}
      {liees.length > 0 && <><h3>Factures de ce devis</h3><ul className="slist">{liees.map((f) => <li key={f.id} className="srow"><button className="srow-main" onClick={() => setSheet({ type: 'facture', id: f.id })}><b>{GENRES[f.genre]} {f.numero || '(brouillon)'}</b><small>{soldeDe(f, factures, reglements).statut}</small></button><b className="somme">{euro(calcul(f).ttc)}</b></li>)}</ul></>}
    </Sheet>
  );
}
