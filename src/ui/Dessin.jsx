// Dessin du plan d'aménagement, à l'échelle réelle. Sert à l'éditeur, à la page client et au PDF.
import { ABORDS, BORD, COURSIVES, MATS, OBJETS, LOGES_PONT, echelle, espacesDe, etatDe, metre, rangsTable, visibles } from '../core/amenagement.js';

const rad = (a) => (a * Math.PI) / 180;
const pt = (r, a) => `${(Math.cos(rad(a)) * r).toFixed(2)} ${(Math.sin(rad(a)) * r).toFixed(2)}`;
const secteur = (s) => { const p = echelle(s.r0), q = echelle(s.r1); return `M${pt(p, s.a0)}A${p} ${p} 0 0 1 ${pt(p, s.a1)}L${pt(q, s.a1)}A${q} ${q} 0 0 0 ${pt(q, s.a0)}Z`; };
export const gradin = (s) => s.cat === 'face' || s.cat === 'cote';

export default function Dessin({ venue, plan, lieu, sel, zone, espace, noms = true }) {
  const u = metre(), actifs = espacesDe(plan), chap = actifs.includes('chapiteau');
  const siege = (q) => { const r = echelle(q.sector.radii[q.row - 1]), a = rad(q.a); return <circle key={q.id} cx={Math.cos(a) * r} cy={Math.sin(a) * r} r="2.6" className="am-siege" />; };
  const bout = BORD + 3 + lieu.coursives.largeur * u, lettre = (e) => Math.max(10, Math.min(30, Math.min(e.w, e.h) * 1.4));
  const rayon = (a, r0, r1, c) => <path key={`${c}${a}`} className={c} d={`M${pt(r0, a)}L${pt(r1, a)}`} />;
  const rc = BORD + 3 + (lieu.coursives.largeur * u) / 2;
  return (
    <>
      {actifs.includes('abords') && <g className="am-abords">
        {ABORDS.batiments.map((b) => <g key={b.nom}><rect x={b.x * u} y={b.y * u} width={b.w * u} height={b.h * u} rx="14" /><text fontSize="22" x={(b.x + b.w / 2) * u} y={(b.y + b.h / 2) * u} dy=".35em">{b.nom}</text></g>)}
        {ABORDS.barrieres.map((l, i) => <path key={i} d={`M${l.map(([x, y]) => `${x * u} ${y * u}`).join('L')}`} />)}
        <text fontSize="16" x={ABORDS.secours[0] * u} y={ABORDS.secours[1] * u}>Sortie de secours</text>
      </g>}
      {actifs.filter((k) => !['chapiteau', 'coursives', 'abords'].includes(k)).map((k) => { const e = lieu[k]; return (
        <g key={k} data-espace={k} className={`am-espace ${e.dehors ? 'dehors' : ''} ${espace === k ? 'sel' : ''}`}>
          <rect x={(e.x - e.w / 2) * u} y={(e.y - e.h / 2) * u} width={e.w * u} height={e.h * u} rx={e.dehors ? 2 : 18} /><text fontSize={lettre(e)} x={e.x * u} y={e.y * u} dy=".35em">{e.nom}</text>
          {k === 'hall' && MATS.map(([x, y]) => <g key={x} className="am-mat"><rect x={(e.x + x * e.w) * u - 7} y={(e.y + y * e.h) * u - 7} width="14" height="14" rx="1" /><text x={(e.x + x * e.w) * u} y={(e.y + y * e.h) * u + 17}>Mât</text></g>)}
        </g>); })}
      {actifs.includes('coursives') && <g data-espace="coursives" className={`am-espace coursives ${espace === 'coursives' ? 'sel' : ''}`}><circle r={rc} strokeWidth={lieu.coursives.largeur * u} />
        <text transform={`translate(${-rc} 0) rotate(-90)`} dy=".35em">Coursive gauche (traiteurs)</text><text transform={`translate(${rc} 0) rotate(90)`} dy=".35em">Coursive droite (vestiaires)</text><text y={-rc} dy=".35em">Loges artistes</text>
        {COURSIVES.cloisons.map((a) => rayon(a, BORD + 3, bout, 'am-cloison'))}{COURSIVES.rideaux.map((a) => rayon(a, BORD + 3, bout, 'am-rideau'))}
        {COURSIVES.acces.map(([a, t]) => <g key={t}>{rayon(a - 4, bout, bout + 22, 'am-cloison')}{rayon(a + 4, bout, bout + 22, 'am-cloison')}<text x={Math.cos(rad(a)) * (bout + 34)} y={Math.sin(rad(a)) * (bout + 30)} dy=".35em" style={{ textAnchor: Math.abs(Math.cos(rad(a))) < 0.2 ? 'middle' : Math.cos(rad(a)) < 0 ? 'end' : 'start' }}>{t}</text></g>)}</g>}
      {chap && <>
        <circle r={BORD + 3} className="am-toile" />
        <circle r="93" className="piste" />
        <g className="regie"><rect x="-10" y="206" width="20" height="21" rx="2" /><text y="217" dy=".35em">Régie</text></g>
        {venue.sectors.filter((s) => !(plan.pont && LOGES_PONT.includes(s.id))).map((s) => {
          const e = etatDe(plan.zones[s.id]), m = rad((s.a0 + s.a1) / 2), rm = echelle((s.r0 + s.r1) / 2), t = s.cat === 'balcon' ? [1] : rangsTable(plan.zones[s.id]);
          const cx = Math.cos(m) * rm, cy = Math.sin(m) * rm;
          return (
            <g key={s.id} data-zone={s.id} className={`am-zone ${e} ${zone === s.id ? 'sel' : ''}`}>
              <path d={secteur(s)} />
              {e === 'sieges' && s.seats.map(siege)}
              {e === 'tables' && s.cat !== 'loge' && s.rows.map((_, i) => { const r = echelle(s.radii[i]); return t.includes(i + 1) ? <path key={i} className="am-nappe" d={`M${pt(r, s.a0 + 1.5)}A${r} ${r} 0 0 1 ${pt(r, s.a1 - 1.5)}`} /> : s.seats.filter((q) => q.row === i + 1).map(siege); })}
              {e === 'tables' && s.cat === 'loge' && <><circle cx={cx} cy={cy} r="8" className="am-ronde" />{Array.from({ length: plan.loge }, (_, i) => <circle key={i} cx={cx + Math.cos((i * 2 * Math.PI) / plan.loge) * 11.5} cy={cy + Math.sin((i * 2 * Math.PI) / plan.loge) * 11.5} r="2.2" className="am-siege" />)}</>}
            </g>
          );
        })}
        {plan.pont && <g data-pont="1" className="am-pont"><rect x={(-plan.pont.largeur * u) / 2} y="80" width={plan.pont.largeur * u} height="51" rx="2" />{[88, 96, 104, 112, 120].map((y) => <path key={y} d={`M${(-plan.pont.largeur * u) / 2 + 2} ${y}H${(plan.pont.largeur * u) / 2 - 2}`} />)}<text y="105" dy=".35em">Pont</text></g>}
        {venue.sectors.filter(gradin).map((s) => { const m = rad((s.a0 + s.a1) / 2); return <text key={s.id} className="am-code" x={Math.cos(m) * 203} y={Math.sin(m) * 203} dy=".35em">{s.code}</text>; })}
      </>}
      {visibles(plan, lieu).sort((a, b) => !!OBJETS[b.t].zone - !!OBJETS[a.t].zone).map((o) => {
        const d = OBJETS[o.t], w = o.w * u, h = o.h * u, nb = d.table ? +o.places || 0 : 0;
        const chaises = Array.from({ length: nb }, (_, i) => {
          if (d.rond) { const a = (i * 2 * Math.PI) / nb; return [Math.cos(a) * (w / 2 + 4.5), Math.sin(a) * (h / 2 + 4.5)]; }
          const haut = Math.ceil(nb / 2), dessus = i < haut, k = dessus ? i : i - haut, m = dessus ? haut : nb - haut;
          return [-w / 2 + ((k + 0.5) * w) / m, (dessus ? -1 : 1) * (h / 2 + 4.5)];
        });
        return (
          <g key={o.id} data-objet={o.id} transform={`translate(${o.x * u} ${o.y * u})`} className={`am-objet ${sel === o.id ? 'sel' : ''} ${d.zone ? 'zone' : ''}`}>
            <g transform={`rotate(${o.r})`}>
              {chaises.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.2" className="am-siege" />)}
              {d.rond ? <ellipse rx={w / 2} ry={h / 2} fill={d.couleur} /> : <rect x={-w / 2} y={-h / 2} width={w} height={h} rx="1.5" fill={d.couleur} />}
              {o.t === 'cordon' && [-w / 2, w / 2].map((x) => <circle key={x} cx={x} r="3" fill={d.couleur} />)}
              <rect className="prise" x={-Math.max(w, 16) / 2} y={-Math.max(h, 16) / 2} width={Math.max(w, 16)} height={Math.max(h, 16)} fill="transparent" />
            </g>
            <text dy=".35em">{o.nom || (d.table || d.muet ? '' : d.nom)}</text>
            {noms && o.groupe && <text dy="1.7em" className="gr">{o.groupe}</text>}
          </g>
        );
      })}
    </>
  );
}
