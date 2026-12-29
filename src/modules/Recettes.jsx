import { useState } from 'react';
import { CATS, CAT_KEYS } from '../core/venue.js';
import { SOURCES, dateLabel, today } from '../core/seance.js';
import { euro, jourTexte } from '../core/types.js';
import { lireTarifs, mouvements, regrouper, semaineDe, totaliser } from '../core/finances.js';
import { ajouterJours } from '../core/activites.js';
import { Barres, Fig } from '../ui/Fig.jsx';
import Verrou from '../ui/Verrou.jsx';
import { synthese } from '../core/commerce.js';
import FicheVue from '../ui/FicheVue.jsx';
import Sheet from '../ui/Sheet.jsx';

const PERIODES = { jour: 'Aujourd’hui', semaine: '7 jours', mois: 'Ce mois', annee: 'Cette année', tout: 'Tout' };
const PAR = {
  activite: ['Activité', (m) => m.activite], source: ['Revendeur ou rayon', (m) => (m.activite === 'Spectacles' || m.activite === 'Ventes annexes' ? m.source : null)], categorie: ['Catégorie de places', (m) => m.categorie || null],
  jour: ['Journée', (m) => m.date], semaine: ['Semaine', (m) => semaineDe(m.date)], mois: ['Mois', (m) => m.date.slice(0, 7)], annee: ['Année', (m) => m.date.slice(0, 4)], seance: ['Représentation', (m) => m.seance || null],
};
const Table = ({ l, nom, titre }) => (
  <table><thead><tr><th>{titre}</th><th>Brut</th><th>Commissions</th><th>Remboursé</th><th>Encaissé</th><th>À percevoir</th></tr></thead>
    <tbody>{l.map((x) => <tr key={x.nom}><td>{nom(x.nom)}</td><td>{euro(x.brut)}</td><td>{euro(x.commission)}</td><td>{euro(x.rembourse)}</td><td>{euro(x.encaisse)}</td><td>{euro(x.reste)}</td></tr>)}</tbody></table>
);
export default function Recettes(p) { return <Verrou app={p.app}><Page {...p} /></Verrou>; }
function Page({ app }) {
  const [periode, setPeriode] = useState('mois');
  const [par, setPar] = useState('activite');
  const [sheet, setSheet] = useState(null);
  const j = today(), tarifs = lireTarifs(app.etat.fiches);
  const garde = { jour: (d) => d === j, semaine: (d) => d > ajouterJours(j, -7) && d <= j, mois: (d) => d.startsWith(j.slice(0, 7)), annee: (d) => d.startsWith(j.slice(0, 4)), tout: () => true }[periode];
  const l = mouvements(app.docs, app.liste, tarifs).filter((m) => garde(m.date));
  const t = totaliser(l);
  const chrono = ['jour', 'semaine', 'mois', 'annee', 'seance'].includes(par);
  const seances = Object.fromEntries(app.docs.map((d) => [d.id, d]));
  const groupes = regrouper(l, PAR[par][1]).sort((a, b) => (par === 'seance' ? (seances[b.nom].date + seances[b.nom].time).localeCompare(seances[a.nom].date + seances[a.nom].time) : chrono ? b.nom.localeCompare(a.nom) : b.brut - a.brut));
  const nom = (n) => (par === 'jour' ? jourTexte(n) : par === 'seance' ? dateLabel(seances[n], false) : par === 'mois' ? new Date(`${n}-15`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }) : n);
  const c = synthese(app.liste, garde), depenses = app.liste('depense').filter((v) => garde(v.date)).sort((a, b) => b.date.localeCompare(a.date)), sorti = depenses.reduce((s, v) => s + (+v.montant || 0), 0);
  const client = (f) => f.acheteur?.titre || app.fiche(f.client)?.titre || 'Client';
  const ventes = app.liste('vente').filter((v) => garde(v.date)).sort((a, b) => b.date.localeCompare(a.date));
  const csv = () => {
    const cel = (v) => { const s = String(v ?? ''); return `"${(/^[=+\-@]/.test(s) && Number.isNaN(+s) ? `'${s}` : s).replace(/"/g, '""')}"`; };
    const lignes = [['Date', 'Activité', 'Origine', 'Catégorie', 'Brut', 'Commission', 'Remboursé', 'Encaissé', 'À percevoir'], ...l.map((m) => [m.date, m.activite, m.source, m.categorie, ...[m.brut, m.commission, m.rembourse, m.encaisse, m.reste].map((v) => v.toFixed(2).replace('.', ','))])];
    app.telecharger(`recettes-${j}.csv`, `\ufeff${lignes.map((r) => r.map(cel).join(';')).join('\r\n')}`, 'text/csv');
  };
  return (
    <div className="scroll"><div className="wide">
      <div className="h-row"><h1>Finances</h1><div className="row"><button className="btn gold" onClick={() => setSheet({ vente: true })}>Ajouter une vente</button><button className="btn" onClick={() => setSheet('tarifs')}>Tarifs et commissions</button><button className="btn" onClick={csv} disabled={!l.length}>Exporter</button><button className="btn" onClick={() => app.imprimer(`Recettes, ${PERIODES[periode].toLowerCase()}`, <Table l={groupes} nom={nom} titre={PAR[par][0]} />)}>Imprimer</button></div></div>
      <div className="seg defile">{Object.entries(PERIODES).map(([k, x]) => <button key={k} className={periode === k ? 'on' : ''} onClick={() => setPeriode(k)}>{x}</button>)}</div>
      <section className="block"><h2>Toutes activités</h2><div className="figs"><Fig n={euro(t.encaisse)} t="réellement encaissé" tone="ok" /><Fig n={euro(t.reste)} t="reste à percevoir" tone={t.reste ? 'due' : ''} /><Fig n={euro(t.brut)} t="recettes brutes" /><Fig n={euro(t.commission)} t="commissions" /><Fig n={euro(t.rembourse)} t="remboursé" />{sorti > 0 && <><Fig n={euro(sorti)} t="dépenses" /><Fig n={euro(t.encaisse - sorti)} t="encaissé moins dépenses" /></>}</div></section>
      <section className="block"><h2>Facturation</h2><div className="figs"><Fig n={euro(c.factureHT)} t="facturé HT" /><Fig n={euro(c.factureTTC)} t="facturé TTC, avoirs déduits" /><Fig n={euro(c.encaisse)} t="règlements reçus" tone="ok" /><Fig n={euro(c.acomptes)} t="dont factures d’acompte" /><Fig n={euro(c.avoirs)} t="avoirs" /></div>
        <div className="figs"><Fig n={euro(c.reste)} t="factures à encaisser, toutes dates" tone={c.reste ? 'due' : ''} /><Fig n={euro(c.retard)} t="en retard" tone={c.retard ? 'due' : ''} /><Fig n={euro(c.prevision)} t="devis acceptés, pas encore facturés" /><Fig n={euro(c.devisEnvoyes)} t="devis en attente de réponse" /></div>
        {c.impayes.length > 0 && <ul className="simple">{c.impayes.slice(0, 12).map(({ f, reste, statut }) => <li key={f.id}><span>{client(f)}, {f.numero}, <span className={`pay ${statut === 'En retard' ? 'absent' : 'non'}`}>{statut.toLowerCase()}</span>{f.echeance && `, avant le ${jourTexte(f.echeance)}`}</span><b>{euro(reste)}</b></li>)}</ul>}
        <div className="row"><button className="btn" onClick={() => app.go('commerce')}>Devis, factures et règlements</button></div></section>
      <div className="h-row outils"><h2>Répartition</h2><select aria-label="Regrouper par" value={par} onChange={(e) => setPar(e.target.value)}>{Object.entries(PAR).map(([k, [x]]) => <option key={k} value={k}>Par {x.toLowerCase()}</option>)}</select></div>
      {groupes.length ? <><section className="block"><h3>Recettes brutes</h3><Barres data={(chrono ? [...groupes].slice(0, 14).reverse() : groupes).map((g) => ({ nom: nom(g.nom), v: g.brut }))} texte={euro} /></section><div className="defile tables un"><Table l={groupes} nom={nom} titre={PAR[par][0]} /></div></> : <p className="hint">Aucune recette sur cette période.</p>}
      {ventes.length > 0 && <><h2>Ventes annexes</h2><ul className="slist">{ventes.map((v) => <li key={v.id} className="srow"><button className="srow-main" onClick={() => setSheet({ id: v.id })}><b>{v.genre} <i>{v.titre}</i></b><small>{jourTexte(v.date)}</small></button><b>{euro(v.tarif)}</b></li>)}</ul></>}
      <div className="h-row"><h2>Dépenses</h2><button className="btn" onClick={() => setSheet({ depense: true })}>Ajouter une dépense</button></div>{depenses.length > 0 ? <ul className="slist">{depenses.map((v) => <li key={v.id} className="srow"><button className="srow-main" onClick={() => setSheet({ depense: true, id: v.id })}><b>{v.titre}</b><small>{jourTexte(v.date)}, {v.categorie}{v.fournisseur && `, ${v.fournisseur}`}{v.paiement === 'À payer' && ', à payer'}</small></button><b className="somme">{euro(v.montant)}</b></li>)}</ul> : <p className="hint">Aucune dépense sur cette période.</p>}
      <p className="hint">Une activité qui a un devis accepté ou une facture compte pour ces montants, et plus pour le tarif de sa fiche. Suivi interne, calculé avec vos tarifs. Il ne remplace ni la caisse ni la comptabilité.</p>
      {sheet === 'tarifs' && <Sheet title="Tarifs et commissions" onClose={() => setSheet(null)}><Tarifs tarifs={tarifs} onSubmit={(p) => { app.poser('reglages', 'tarifs', p, 'Tarifs enregistrés.'); setSheet(null); }} /></Sheet>}
      {sheet?.depense && <FicheVue type="depense" id={sheet.id} app={app} onClose={() => setSheet(null)} />}
      {(sheet?.vente || (sheet?.id && !sheet.depense)) && <FicheVue type="vente" id={sheet.id} app={app} onClose={() => setSheet(null)} />}
    </div></div>
  );
}
function Tarifs({ tarifs, onSubmit }) {
  const [prix, setPrix] = useState(tarifs.prix);
  const [com, setCom] = useState(tarifs.commissions);
  const nombres = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.max(0, +v || 0)]));
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit({ prix: nombres(prix), commissions: nombres(com) }); }}>
      <h3>Prix d’une place (€)</h3>
      <div className="grid4">{CAT_KEYS.map((c) => <label key={c} className="f">{CATS[c].label}<input type="number" min="0" step="0.01" value={prix[c]} onChange={(e) => setPrix({ ...prix, [c]: e.target.value })} /></label>)}</div>
      <h3>Commission des revendeurs (%)</h3>
      <div className="grid4">{Object.entries(SOURCES).filter(([, s]) => s.famille === 'revendeur').map(([k, s]) => <label key={k} className="f">{s.label}<input type="number" min="0" max="100" step="0.1" value={com[k] ?? 0} onChange={(e) => setCom({ ...com, [k]: e.target.value })} /></label>)}</div>
      <p className="hint">Un montant saisi sur une réservation remplace ces tarifs, par exemple pour une place enfant offerte.</p>
      <button className="btn gold big">Enregistrer</button>
    </form>
  );
}
