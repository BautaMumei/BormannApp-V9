// Éditeur de plan de salle, commun à l'équipe et à la page client.
import { confirmer, demander } from './dialogue.jsx';
import { useEffect, useRef, useState } from 'react';
import { ESPACES, ETATS_ZONE, LIEU, MODELES, OBJETS, RANGS_TABLE, cadre, caler, capacite, coursivesHabituelles, hallHabituel, detailZone, enTables, espaceDe, espacesDe, etatDe, metre, nettoyer, numeroter, objet, planVide, rangsTable } from '../core/amenagement.js';
import { RANGS } from '../core/venue.js';
import { plural } from '../core/seance.js';
import Dessin, { gradin } from './Dessin.jsx';
import Sheet from './Sheet.jsx';

export default function PlanEditeur({ venue, lieu, titre, date, pax, depart, client, modeles = [], onEnregistrer, onRetour, onModele, onOterModele, onLieu, onPdf, haut: bandeau, outils }) {
  const [plan, setPlan] = useState(() => (depart ? nettoyer({ ...planVide(), ...depart }) : planVide()));
  const [sel, setSel] = useState(null);
  const [zone, setZone] = useState(null);
  const [espace, setEspace] = useState(null);
  const [sheet, setSheet] = useState(null);
  const [sale, setSale] = useState(!depart && !client);
  const actifs = espacesDe(plan);
  const [vue, setVue] = useState(() => cadre(actifs, lieu));
  const [occupe, setOccupe] = useState('');
  const passe = useRef([]), svg = useRef(null), geste = useRef(null), doigts = useRef(new Map());
  const u = metre(), cap = capacite(venue, plan, lieu), o = plan.objets.find((x) => x.id === sel), tout = cadre(actifs, lieu);
  const changer = (p, garder = true) => { if (garder) passe.current = [...passe.current.slice(-40), plan]; setPlan(p); setSale(true); };
  const majObjet = (patch) => changer({ ...plan, objets: plan.objets.map((x) => (x.id === sel ? { ...x, ...patch } : x)) });
  const choisir = (s = null, z = null, e = null) => { setSel(s); setZone(z); setEspace(e); };
  const retour = () => { const p = passe.current.pop(); if (p) { setPlan(p); setSale(true); choisir(); } };
  const point = (e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current.getScreenCTM().inverse());
  const zoomer = (k, c) => setVue((v) => {
    const max = Math.max(tout.w, tout.h) * 1.15, w = Math.min(Math.max(v.w * k, 90), max * (v.w >= v.h ? 1 : v.w / v.h)), f = w / v.w;
    if (k > 1 && v.w * k >= tout.w && v.h * k >= tout.h) return tout;
    const p = c || { x: v.x + v.w / 2, y: v.y + v.h / 2 };
    return { x: p.x - (p.x - v.x) * f, y: p.y - (p.y - v.y) * f, w, h: v.h * f };
  });
  useEffect(() => { const el = svg.current, r = (e) => { e.preventDefault(); zoomer(Math.exp(e.deltaY * 0.0015), point(e)); }; el.addEventListener('wheel', r, { passive: false }); return () => el.removeEventListener('wheel', r); });

  const bas = (e) => {
    if (e.button) return;
    svg.current.setPointerCapture(e.pointerId);
    doigts.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (doigts.current.size > 1) { if (geste.current?.objet && geste.current.bouge) setPlan(geste.current.avant); geste.current = { pince: true }; return; }
    const g = e.target.closest('[data-objet]'), z = e.target.closest('[data-zone]'), s = e.target.closest('[data-espace]'), x = g && plan.objets.find((q) => q.id === g.dataset.objet);
    geste.current = { p: point(e), cx: e.clientX, cy: e.clientY, objet: x, zone: z?.dataset.zone, espace: s?.dataset.espace, bouge: false, avant: plan };
    if (x) choisir(x.id);
  };
  const glisse = (e) => {
    const g = geste.current, avant = doigts.current.get(e.pointerId);
    if (!g || !avant) return;
    if (g.pince) {
      const autre = [...doigts.current].find(([id]) => id !== e.pointerId)?.[1];
      if (autre) { const d0 = Math.hypot(avant[0] - autre[0], avant[1] - autre[1]), d1 = Math.hypot(e.clientX - autre[0], e.clientY - autre[1]); if (d1 > 5) zoomer(d0 / d1, point({ clientX: (e.clientX + autre[0]) / 2, clientY: (e.clientY + autre[1]) / 2 })); }
      doigts.current.set(e.pointerId, [e.clientX, e.clientY]);
      return;
    }
    if (!g.bouge && Math.hypot(e.clientX - g.cx, e.clientY - g.cy) < 6) return;
    g.bouge = true;
    const p = point(e);
    if (g.objet) {
      const x = caler(g.objet.x + (p.x - g.p.x) / u), y = caler(g.objet.y + (p.y - g.p.y) / u);
      const autre = (k, v) => plan.objets.find((q) => q.id !== g.objet.id && Math.abs(q[k] - v) < 0.26)?.[k] ?? v; // s'aligne sur un voisin
      setPlan((q) => ({ ...q, objets: q.objets.map((t) => (t.id === g.objet.id ? { ...t, x: autre('x', x), y: autre('y', y) } : t)) }));
    } else setVue((v) => ({ ...v, x: Math.min(tout.x + tout.w - 40, Math.max(tout.x - v.w + 40, v.x + g.p.x - p.x)), y: Math.min(tout.y + tout.h - 40, Math.max(tout.y - v.h + 40, v.y + g.p.y - p.y)) }));
  };
  const haut = (e) => {
    const g = geste.current;
    doigts.current.delete(e.pointerId);
    if (doigts.current.size) return;
    geste.current = null;
    if (!g || g.pince) return;
    if (g.objet) {
      if (!g.bouge) return;
      const x = plan.objets.find((q) => q.id === g.objet.id), ou = x && espaceDe(x, lieu);
      // Un objet déposé dans un espace fermé l'ouvre : il ne disparaît pas de l'écran
      if (ou && !actifs.includes(ou)) setPlan((q) => ({ ...q, espaces: [...espacesDe(q), ou] }));
      passe.current = [...passe.current.slice(-40), g.avant]; setSale(true);
    } else if (!g.bouge) choisir(null, g.zone || null, g.zone ? null : g.espace || null);
  };
  useEffect(() => {
    const touche = (e) => {
      if (!o || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return;
      const d = { ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, -0.25], ArrowDown: [0, 0.25] }[e.key];
      if (d) { e.preventDefault(); majObjet({ x: o.x + d[0], y: o.y + d[1] }); }
      if (e.key === 'Delete') oter();
    };
    addEventListener('keydown', touche);
    return () => removeEventListener('keydown', touche);
  });
  useEffect(() => { if (!sale) return undefined; const f = (e) => e.preventDefault(); addEventListener('beforeunload', f); return () => removeEventListener('beforeunload', f); }, [sale]);
  const oter = () => { changer({ ...plan, objets: plan.objets.filter((x) => x.id !== sel) }); choisir(); };
  const ajouter = (t) => {
    let x = caler((vue.x + vue.w / 2) / u), y = caler((vue.y + vue.h / 2) / u);
    const ou = espaceDe({ x, y }, lieu);
    if (ou ? !actifs.includes(ou) : actifs.length) { const k = actifs.find((q) => q !== 'abords') || 'chapiteau'; [x, y] = k === 'chapiteau' ? [0, 0] : k === 'coursives' ? [-17.5, 0] : [lieu[k].x, lieu[k].y]; }
    const n = objet(t, x, y); changer({ ...plan, objets: [...plan.objets, n] }); choisir(n.id); setSheet(null);
  };
  const basculer = (k) => {
    const l = actifs.includes(k) ? actifs.filter((x) => x !== k) : Object.keys(ESPACES).filter((x) => x === k || actifs.includes(x));
    if (!l.length) return;
    // Le hall s'ouvre avec son mobilier habituel ; ensuite on enlève ou on déplace ce qu'on veut
    const meubler = k === 'hall' && l.includes(k) && !plan.objets.some((x) => espaceDe(x, lieu) === 'hall');
    changer({ ...plan, espaces: l, objets: meubler ? [...plan.objets, ...hallHabituel(lieu)] : plan.objets }); choisir(); setVue(cadre(l, lieu));
  };
  const poserZone = (ids, e) => changer({ ...plan, zones: { ...plan.zones, ...Object.fromEntries(ids.map((i) => [i, e])) } });
  const z = zone && venue.sectors.find((s) => s.id === zone), dz = z && detailZone(z, plan.zones[zone], plan);
  const nombre = (k, label, pas = 0.25, min = 0.25, max = 60) => <label className="f">{label}<input type="number" step={pas} min={min} max={max} value={o[k]} onChange={(e) => majObjet({ [k]: Math.min(max, Math.max(min, +e.target.value || min)) })} /></label>;
  const enregistrer = async () => { setOccupe('sauve'); const ok = await onEnregistrer(plan); setOccupe(''); if (ok !== false) setSale(false); };
  const pdf = async () => { setOccupe('pdf'); try { await onPdf({ plan, cap, lieu, venue, titre, date, pax }); } finally { setOccupe(''); } };
  const cercle = plan.objets.some((x) => espaceDe(x, lieu) === 'coursives');

  return (
    <div className="amenagement">
      <div className="am-tete">
        {onRetour && <button className="btn" onClick={async () => { if (!sale || await confirmer('Quitter sans enregistrer le plan ?', 'Quitter', true)) onRetour(); }}>Retour</button>}
        <div className="am-titre"><b>{titre}</b><span>{plural(cap.total, 'place')} : {cap.couverts} à table et {cap.sieges} en sièges autour de la piste, {cap.objets} aux tables ajoutées{pax ? `. ${pax} attendus` : ''}</span></div>
        <button className="btn" onClick={retour} disabled={!passe.current.length}>Annuler</button>
        <button className="btn" onClick={pdf} disabled={!!occupe}>{occupe === 'pdf' ? 'PDF…' : 'PDF'}</button>
        <button className="btn gold" onClick={enregistrer} disabled={!sale || !!occupe}>{client ? (sale ? 'Envoyer au cirque' : 'Envoyé') : sale ? 'Enregistrer' : 'Enregistré'}</button>
      </div>
      <div className="am-vues">
        {bandeau}
        <div className="puces" role="group" aria-label="Espaces utilisés">{Object.entries(ESPACES).map(([k, t]) => <button key={k} aria-pressed={actifs.includes(k)} className={actifs.includes(k) ? '' : 'off'} onClick={() => basculer(k)}>{t}</button>)}
          {actifs.length > 1 && <select aria-label="Cadrer la vue" value="" onChange={(e) => setVue(e.target.value === 'tout' ? tout : cadre([e.target.value], lieu))}><option value="" disabled>Voir de près…</option><option value="tout">Tout</option>{actifs.map((k) => <option key={k} value={k}>{ESPACES[k]}</option>)}</select>}</div>
        {pax > cap.total && <p className="alert am-alerte">Il manque {pax - cap.total} places pour les {pax} participants prévus.</p>}
      </div>
      <div className="am-corps">
        <div className="plan nuit">
          <svg ref={svg} className="plan-svg" viewBox={`${vue.x} ${vue.y} ${vue.w} ${vue.h}`} onPointerDown={bas} onPointerMove={glisse} onPointerUp={haut} onPointerCancel={haut} role="img" aria-label="Plan d’aménagement">
            <Dessin venue={venue} plan={plan} lieu={lieu} sel={sel} zone={zone} espace={espace} />
          </svg>
          <div className="plan-zoom"><button onClick={() => zoomer(0.7)} aria-label="Agrandir">+</button><button onClick={() => zoomer(1.45)} aria-label="Réduire">−</button></div>
        </div>
        <div className="am-panneau">
          {o ? (
            <>
              <h3>{OBJETS[o.t].nom}</h3>
              <div className="champs">
                <label className="f">Nom<input maxLength="60" value={o.nom} onChange={(e) => majObjet({ nom: e.target.value })} /></label>
                <label className="f">Groupe<input maxLength="60" value={o.groupe} onChange={(e) => majObjet({ groupe: e.target.value })} placeholder="À qui est cette table ?" /></label>
                {nombre('w', OBJETS[o.t].rond ? 'Diamètre (m)' : 'Longueur (m)')}
                {!OBJETS[o.t].rond && nombre('h', 'Largeur (m)')}
                {(OBJETS[o.t].table || OBJETS[o.t].places > 0) && nombre('places', 'Personnes', 1, 0, 40)}
                <label className="f">Rotation<input type="range" min="0" max="345" step="15" value={o.r} onChange={(e) => majObjet({ r: +e.target.value })} /></label>
              </div>
              <div className="row"><button className="btn" onClick={() => { const c = { ...o, id: objet(o.t, 0, 0).id, x: o.x + o.w + 1, nom: '' }; changer({ ...plan, objets: [...plan.objets, c] }); setSel(c.id); }}>Dupliquer</button><button className="btn danger-s" onClick={oter}>Supprimer</button></div>
            </>
          ) : z ? (
            <>
              <h3>{z.label}</h3><p className="hint">{plural(dz.couverts, 'personne')} à table, {plural(dz.sieges, 'siège')}</p>
              <div className="seg">{Object.entries(ETATS_ZONE).map(([k, t]) => <button key={k} className={etatDe(plan.zones[zone]) === k ? 'on' : ''} onClick={() => poserZone([zone], k === 'tables' ? enTables(z) : k)}>{t}</button>)}</div>
              {gradin(z) && etatDe(plan.zones[zone]) === 'tables' && <><p className="hint">Rangs où poser les tables (A est le 1er rang, C le 3e, E le 5e). Les convives s’assoient juste derrière, les autres rangs restent en sièges.</p><div className="seg">{RANGS_TABLE.map((r) => { const l = rangsTable(plan.zones[zone]), mis = l.includes(r); return <button key={r} aria-pressed={mis} className={mis ? 'on' : ''} onClick={() => poserZone([zone], mis ? l.filter((x) => x !== r) : [...l, r].sort())}>Rang {RANGS[r - 1]}</button>; })}</div></>}
              <p className="hint">Appliquer le même choix ailleurs :</p>
              <button className="btn wide-btn" onClick={() => poserZone(venue.sectors.filter((s) => s.cat === z.cat).map((s) => s.id), plan.zones[zone] || 'sieges')}>Tout {{ loge: 'en loges', balcon: 'en balcons', face: 'en face', cote: 'en côté' }[z.cat]}</button>
              {gradin(z) && <button className="btn wide-btn" onClick={() => poserZone(venue.sectors.filter(gradin).map((s) => s.id), plan.zones[zone] || 'sieges')}>Tous les gradins</button>}
              {['6', '7'].includes(z.short) && z.cat === 'loge' && <button className="btn wide-btn" onClick={() => { changer({ ...plan, pont: { largeur: 2 } }); choisir(); }}>Remplacer les loges 6 et 7 par un pont</button>}
            </>
          ) : espace ? (
            <>
              <h3>{ESPACES[espace]}</h3>
              {espace === 'coursives' && <button className="btn wide-btn" onClick={() => changer({ ...plan, objets: [...plan.objets, ...coursivesHabituelles(lieu)] })}>Installer traiteurs à gauche et vestiaire à droite</button>}
              {espace === 'hall' && <><button className="btn wide-btn" onClick={() => changer({ ...plan, objets: [...plan.objets.filter((x) => espaceDe(x, lieu) !== 'hall'), ...hallHabituel(lieu)] })}>Remettre le mobilier habituel</button><button className="btn wide-btn" onClick={() => changer({ ...plan, objets: plan.objets.filter((x) => espaceDe(x, lieu) !== 'hall') })}>Vider le hall</button></>}
              {onLieu && <><p className="hint">Taille et position en mètres depuis le centre de la piste. Ce réglage vaut pour tous les événements.</p>
                <div className="champs" key={espace + JSON.stringify(lieu[espace])}>{(espace === 'coursives' ? [['largeur', 'Largeur']] : [['w', 'Longueur'], ['h', 'Largeur'], ['x', 'Vers la droite'], ['y', 'Vers la face']]).map(([k, t]) => <label key={k} className="f">{t} (m)<input type="number" step="0.5" defaultValue={lieu[espace][k]} onBlur={(e) => { const v = +e.target.value; if (Number.isFinite(v) && v !== lieu[espace][k]) onLieu(espace, { [k]: v }); }} /></label>)}</div></>}
              <button className="btn wide-btn" onClick={() => basculer(espace)}>Ne pas utiliser cet espace</button>
            </>
          ) : (
            <>
              <p className="hint">Choisissez en haut les espaces utilisés. Touchez un gradin, une loge ou un balcon pour changer ses sièges ou ses tables. Faites glisser les objets.</p>
              <button className="btn gold wide-btn" onClick={() => setSheet('objets')}>Ajouter un objet</button>
              {actifs.includes('chapiteau') && <label className="check"><input type="checkbox" checked={!!plan.pont} onChange={(e) => changer({ ...plan, pont: e.target.checked ? { largeur: 2 } : null })} />Pont vers la piste, à la place des loges 6 et 7</label>}
              {plan.pont && <label className="f">Largeur du pont (m)<input type="number" min="0.8" max="4" step="0.1" value={plan.pont.largeur} onChange={(e) => changer({ ...plan, pont: { largeur: Math.min(4, Math.max(0.8, +e.target.value || 2)) } })} /></label>}
              {actifs.includes('coursives') && !cercle && <button className="btn wide-btn" onClick={() => changer({ ...plan, objets: [...plan.objets, ...coursivesHabituelles(lieu)] })}>Traiteurs à gauche, vestiaire à droite</button>}
              <button className="btn wide-btn" onClick={() => setSheet('modeles')}>Partir d’un modèle</button>
              <button className="btn wide-btn" onClick={() => changer(numeroter(plan))}>Numéroter les tables</button>
              {outils}
              {onModele && <button className="btn wide-btn" onClick={async () => { const nom = await demander('Nom de cette configuration ?', titre); if (nom?.trim()) onModele(nom.trim(), plan); }}>Garder comme modèle</button>}
              <div className="champs"><label className="f">Personnes par loge<input type="number" min="0" max="12" value={plan.loge} onChange={(e) => changer({ ...plan, loge: Math.min(12, Math.max(0, Math.floor(+e.target.value) || 0)) })} /></label></div>
              <p className="hint">Piste de 13 m et chapiteau de 32 m à l’échelle. Les espaces autour suivent votre dessin ; leurs longueurs restent à mesurer. Ce plan ne remplace pas la validation de sécurité de l’événement.</p>
            </>
          )}
          {(o || z || espace) && <button className="btn wide-btn" onClick={() => choisir()}>Terminé</button>}
        </div>
      </div>
      {sheet === 'objets' && <Sheet title="Ajouter un objet" onClose={() => setSheet(null)}><div className="grid4 go objets">{Object.entries(OBJETS).map(([k, d]) => <button key={k} style={{ '--c': d.couleur }} onClick={() => ajouter(k)}><b>{d.nom}</b></button>)}</div></Sheet>}
      {sheet === 'modeles' && <Sheet title="Partir d’un modèle" onClose={() => setSheet(null)}><p>Le plan actuel est remplacé. « Annuler » permet de revenir en arrière.</p>{Object.keys(MODELES).map((k) => <button key={k} className="btn wide-btn" onClick={() => { changer(MODELES[k](venue)); setVue(cadre(['chapiteau'], lieu)); choisir(); setSheet(null); }}>{k}</button>)}{modeles.length > 0 && <h3>Vos modèles</h3>}{modeles.map((c) => <div key={c.id} className="row nowrap"><button className="btn wide-btn" onClick={() => { const p = nettoyer(c.plan); changer(p); setVue(cadre(espacesDe(p), lieu)); choisir(); setSheet(null); }}>{c.titre}</button><button className="x" aria-label={`Supprimer ${c.titre}`} onClick={() => onOterModele(c.id)}>×</button></div>)}</Sheet>}
    </div>
  );
}
export { LIEU };
