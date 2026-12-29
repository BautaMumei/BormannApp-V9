import { demander } from '../ui/dialogue.jsx';
import { useState } from 'react';
import { TYPES, jourTexte } from '../core/types.js';
import { aCommander, plat } from '../core/activites.js';
import { today } from '../core/seance.js';
import FicheVue from '../ui/FicheVue.jsx';

export default function Stocks({ app }) {
  const [vue, setVue] = useState('stock');
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  const [sheet, setSheet] = useState(null);
  const [libre, setLibre] = useState('');
  const articles = app.liste('article').sort((a, b) => (a.titre || '').localeCompare(b.titre || '', 'fr'));
  const cats = [...new Set([...TYPES.article.champs.find((c) => c.k === 'categorie').o, ...articles.map((a) => a.categorie)].filter(Boolean))];
  const l = articles.filter((a) => (!cat || a.categorie === cat) && (!q.trim() || plat(a.titre).includes(plat(q))));
  const bas = aCommander(articles), basIds = new Set(bas.map((a) => a.id));
  const courses = app.liste('course').filter((c) => !c.achete);
  const usages = app.liste('evenement').concat(app.liste('silvanout'), app.liste('atelier')).filter((e) => e.date >= today() && e.statut !== 'Annulé');
  const bouger = (a, k) => app.poser('article', a.id, { quantite: Math.max(0, (+a.quantite || 0) + k) });
  const acheter = async (a, c) => {
    const defaut = a ? Math.max(1, (+a.seuil || 0) * 2 - (+a.quantite || 0)) : 1;
    const r = await demander(`Quantité achetée pour ${a ? a.titre : c.titre} ?`, c?.quantite || defaut);
    if (r === null) return;
    const n = Math.max(0, +String(r).replace(',', '.') || 0), ops = [];
    if (a) ops.push({ op: 'poser', id: a.id, type: 'article', patch: { quantite: (+a.quantite || 0) + n, commande: today() } });
    if (c) ops.push({ op: 'poser', id: c.id, type: 'course', patch: { achete: true } });
    app.agir(ops, 'Acheté, stock mis à jour.');
  };
  const aAcheter = [...bas.map((a) => ({ cle: a.id, a, nom: a.titre, det: `reste ${a.quantite || 0} ${a.unite || ''}, seuil ${a.seuil}${a.fournisseur ? `, ${a.fournisseur}` : ''}` })), ...courses.map((c) => ({ cle: c.id, c, a: c.article && articles.find((x) => x.id === c.article), nom: c.titre, det: 'ajouté à la main' }))];
  return (
    <div className="scroll"><div className="wide">
      <div className="h-row"><h1>Stocks</h1><div className="row"><button className="btn gold" onClick={() => setSheet({})}>Ajouter un article</button>
        <button className="btn" onClick={() => (vue === 'stock' ? app.imprimer('Inventaire', <table><thead><tr><th>Article</th><th>Catégorie</th><th>Quantité</th><th>Seuil</th><th>Emplacement</th></tr></thead><tbody>{l.map((a) => <tr key={a.id}><td>{a.titre}</td><td>{a.categorie}</td><td>{a.quantite || 0} {a.unite}</td><td>{a.seuil}</td><td>{a.emplacement}</td></tr>)}</tbody></table>) : app.imprimer('Liste de courses', <ul>{aAcheter.map((x) => <li key={x.cle}>☐ {x.nom} ({x.det})</li>)}</ul>))}>Imprimer</button></div></div>
      <div className="seg"><button className={vue === 'stock' ? 'on' : ''} onClick={() => setVue('stock')}>Inventaire</button><button className={vue === 'courses' ? 'on' : ''} onClick={() => setVue('courses')}>Liste de courses{aAcheter.length ? ` (${aAcheter.length})` : ''}</button></div>
      {vue === 'courses' ? (
        <>
          <form className="row nowrap" onSubmit={(e) => { e.preventDefault(); if (libre.trim()) { app.poser('course', null, { titre: libre.trim() }); setLibre(''); } }}><input value={libre} onChange={(e) => setLibre(e.target.value)} aria-label="Ajouter à la liste" placeholder="Ajouter un produit à acheter" /><button className="btn gold">Ajouter</button></form>
          {!aAcheter.length && <p className="hint">Rien à acheter. Les articles sous leur seuil s’ajoutent ici tout seuls.</p>}
          <ul className="slist">{aAcheter.map((x) => <li key={x.cle} className="srow"><span className="srow-main"><b>{x.nom}</b><small>{x.det}</small></span><button className="btn sm gold" onClick={() => acheter(x.a, x.c)}>Acheté</button>{x.c && <button className="x" aria-label={`Retirer ${x.nom}`} onClick={() => app.effacer('course', x.c.id)}>×</button>}</li>)}</ul>
        </>
      ) : (
        <>
          <div className="h-row outils"><input type="search" placeholder="Chercher" aria-label="Chercher" value={q} onChange={(e) => setQ(e.target.value)} /><select aria-label="Catégorie" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">Toutes catégories</option>{cats.map((c) => <option key={c}>{c}</option>)}</select></div>
          {!l.length && <p className="hint">Aucun article.</p>}
          <ul className="slist">{l.map((a) => {
            const pris = a.genre === 'Équipement réutilisable' && usages.find((e) => (e.materiel || []).some((m) => plat(m) === plat(a.titre)));
            return (
              <li key={a.id} className={`srow ${basIds.has(a.id) ? 'stock-bas' : ''}`}>
                <button className="srow-main" onClick={() => setSheet({ id: a.id })}><b>{a.titre}</b><small>{a.categorie}{a.emplacement && `, ${a.emplacement}`}{basIds.has(a.id) && ', stock bas'}{a.indisponible && `, indisponible : ${a.indisponible}`}{pris && `, réservé le ${jourTexte(pris.date)}`}</small></button>
                <button className="btn sm" aria-label={`Retirer 1 ${a.titre}`} onClick={() => bouger(a, -1)}>−</button><span className="qte">{a.quantite || 0}<small>{a.unite}</small></span><button className="btn sm" aria-label={`Ajouter 1 ${a.titre}`} onClick={() => bouger(a, 1)}>+</button>
              </li>
            );
          })}</ul>
        </>
      )}
      {sheet && <FicheVue type="article" id={sheet.id} app={app} onClose={() => setSheet(null)} />}
    </div></div>
  );
}
