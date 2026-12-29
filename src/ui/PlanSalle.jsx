import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CATS, RANGS } from '../core/venue.js';
import { centroid } from '../core/placement.js';

const FULL = { x: -350, y: -350, w: 700, h: 700 };
const rad = (a) => (a * Math.PI) / 180;
const pt = (r, a) => `${(Math.cos(rad(a)) * r).toFixed(2)} ${(Math.sin(rad(a)) * r).toFixed(2)}`;
const arc = (s) => `M${pt(s.r0, s.a0)}A${s.r0} ${s.r0} 0 0 1 ${pt(s.r0, s.a1)}L${pt(s.r1, s.a1)}A${s.r1} ${s.r1} 0 0 0 ${pt(s.r1, s.a0)}Z`;
const RAD = { loge: 3.5, balcon: 4.4, face: 4.7, cote: 4.7 };

function boxOf(seats, pad) {
  const xs = seats.map((s) => s.x), ys = seats.map((s) => s.y);
  const x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.min(...ys) - pad, y1 = Math.max(...ys) + pad;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export default function PlanSalle({ venue, doc, colors, selected, mode, focus, direct, onSeat, onArea }) {
  const svg = useRef(null);
  const [view, setView] = useState(FULL);
  const viewRef = useRef(view);
  viewRef.current = view;
  const [px, setPx] = useState(1); // pixels par unité du plan
  const ptrs = useRef(new Map());
  const gest = useRef(null);

  const measure = useCallback(() => {
    const r = svg.current.getBoundingClientRect();
    if (r.width) setPx(Math.min(r.width / viewRef.current.w, r.height / viewRef.current.h));
  }, []);
  useLayoutEffect(measure, [view, measure]);
  useEffect(() => {
    const o = new ResizeObserver(measure);
    o.observe(svg.current);
    return () => o.disconnect();
  }, [measure]);

  // Zoom demandé depuis la liste des groupes
  useEffect(() => {
    if (!focus) return;
    if (focus.seats?.length) {
      const b = boxOf(focus.seats, 45);
      setView(b.w > 480 || b.h > 480 ? FULL : b);
    } else setView(FULL);
  }, [focus]);

  const toPlan = (cx, cy) => {
    const p = new DOMPoint(cx, cy).matrixTransform(svg.current.getScreenCTM().inverse());
    return { x: p.x, y: p.y };
  };
  const zoomAt = (p, k) => setView((v) => {
    const w = Math.min(FULL.w, Math.max(70, v.w * k));
    if (w >= FULL.w && v.h * k >= FULL.h * 0.99) return FULL;
    const f = w / v.w;
    return clamp({ x: p.x - (p.x - v.x) * f, y: p.y - (p.y - v.y) * f, w, h: v.h * f });
  });
  const clamp = (v) => ({ ...v, x: Math.min(330, Math.max(-330 - v.w, v.x)), y: Math.min(330, Math.max(-330 - v.h, v.y)) });

  useEffect(() => {
    const el = svg.current;
    const wheel = (e) => { e.preventDefault(); zoomAt(toPlan(e.clientX, e.clientY), Math.exp(e.deltaY * 0.0015)); };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);

  const down = (e) => {
    if (e.button) return;
    svg.current.setPointerCapture(e.pointerId);
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.current.size === 1) gest.current = { x: e.clientX, y: e.clientY, moved: false };
    else if (gest.current) gest.current.moved = true;
  };
  const move = (e) => {
    const prev = ptrs.current.get(e.pointerId);
    if (!prev || !gest.current) return;
    const cur = { x: e.clientX, y: e.clientY };
    if (ptrs.current.size === 1) {
      if (!gest.current.moved && Math.hypot(cur.x - gest.current.x, cur.y - gest.current.y) < 9) return;
      gest.current.moved = true;
      const a = toPlan(prev.x, prev.y), b = toPlan(cur.x, cur.y);
      setView((v) => clamp({ ...v, x: v.x + a.x - b.x, y: v.y + a.y - b.y }));
    } else {
      const other = [...ptrs.current].find(([id]) => id !== e.pointerId)[1];
      const d0 = Math.hypot(prev.x - other.x, prev.y - other.y), d1 = Math.hypot(cur.x - other.x, cur.y - other.y);
      if (d1 > 5) zoomAt(toPlan((cur.x + other.x) / 2, (cur.y + other.y) / 2), d0 / d1);
    }
    ptrs.current.set(e.pointerId, cur);
  };
  const up = (e) => {
    const had = ptrs.current.delete(e.pointerId);
    if (!had || ptrs.current.size || e.type !== 'pointerup' || !gest.current || gest.current.moved) return;
    const p = toPlan(e.clientX, e.clientY);
    let near = null, best = Infinity;
    for (const s of venue.seats) {
      const q = Math.hypot(s.x - p.x, s.y - p.y);
      if (q < best) { best = q; near = s; }
    }
    if (best > 24) { onArea(); return; }
    const small = !direct && RAD[near.cat] * 2 * px < 13; // direct : on vise un rang ou une zone, pas une place
    // Vue d'ensemble sur téléphone : les places sont trop petites, un toucher agrandit la zone
    if (small && mode !== 'move' && !doc.seats[near.id]) { setView(boxOf(near.sector.cat === 'loge' || near.sector.cat === 'balcon' ? venue.seats.filter((s) => s.cat === near.cat && Math.abs(s.a - near.a) < 24) : near.sector.seats, 16)); return; }
    if (small && mode === 'seats') { setView(boxOf(near.sector.seats, 16)); return; }
    onSeat(near);
  };

  const labels = useMemo(() => {
    // Un numéro par bloc de places d'un groupe dans un secteur de gradins (ou suite de loges / balcons)
    const m = {};
    for (const [id, v] of Object.entries(doc.seats)) {
      const s = venue.byId[id];
      const k = `${v}|${s.sector.cat === 'loge' || s.sector.cat === 'balcon' ? s.sector.side : s.sector.id}`;
      (m[k] ||= []).push(s);
    }
    return Object.entries(m).map(([k, seats]) => {
      const c = centroid(seats);
      const gid = k.split(':')[0];
      // On accroche l'étiquette à la place la plus proche du centre du bloc
      const s = seats.reduce((a, b) => (Math.hypot(a.x - c.x, a.y - c.y) <= Math.hypot(b.x - c.x, b.y - c.y) ? a : b));
      return { k, gid, x: seats.length > 3 && s.cat !== 'loge' && s.cat !== 'balcon' ? c.x : s.x, y: seats.length > 3 && s.cat !== 'loge' && s.cat !== 'balcon' ? c.y : s.y, n: seats.length };
    });
  }, [doc.seats, venue]);

  const blocked = new Set(doc.blocked);
  const gmap = Object.fromEntries(doc.groups.map((g) => [g.id, g]));
  const showNum = px * 9 > 15;
  const lab = Math.min(13, Math.max(5, 11 / px));

  return (
    <div className="plan">
      <svg
        ref={svg} className={`plan-svg ${mode ? 'is-tool' : ''}`} viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
        role="img" aria-label="Plan du chapiteau" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      >
        <circle r="93" className="piste" />
        <circle r="84" className="piste-in" />
        <text y="5" className="piste-t">Piste</text>
        <text y="-318" className="repere">Entrée des artistes</text>
        <text y="342" className="repere">Face</text>
        {venue.sectors.map((s) => (
          <path key={s.id} d={arc(s)} className={"zone"} style={{ '--c': CATS[s.cat].color }} />
        ))}
        {venue.sectors.filter((s) => s.short).map((s) => {
          const a = rad((s.a0 + s.a1) / 2), r = s.cat === 'loge' ? 101.5 : 341;
          return <text key={s.id} x={Math.cos(a) * r} y={Math.sin(a) * r} className="box-t" dy=".35em">{s.short}</text>;
        })}
        <g className="regie"><rect x="-14" y="304" width="28" height="27" rx="3" /><text y="317.5" dy=".35em">Régie</text></g>
        {venue.sectors.filter((s) => s.cat === 'face' || s.cat === 'cote').map((s) => {
          const a = rad((s.a0 + s.a1) / 2);
          return <text key={s.id} x={Math.cos(a) * 298} y={Math.sin(a) * 298} className="code-t" dy=".35em">{s.code}</text>;
        })}
        {showNum && venue.sectors.filter((s) => s.cat === 'face' || s.cat === 'cote').flatMap((s) => s.radii.map((r, i) => {
          const a = rad(s.a0 - 1.2 - 40 / r);
          return <text key={`${s.id}${i}`} x={Math.cos(a) * r} y={Math.sin(a) * r} className="rang-t" dy=".35em">{RANGS[i]}</text>;
        }))}
        {venue.seats.map((s) => {
          const gid = doc.seats[s.id]?.split(':')[0];
          const g = gid && gmap[gid];
          const cls = blocked.has(s.id) ? 'seat blocked' : g ? `seat ${g.seated ? 'here' : g.here ? 'came' : 'held'}` : 'seat free';
          const dim = selected && gid && gid !== selected;
          return (
            <circle key={s.id} cx={s.x} cy={s.y} r={RAD[s.cat]} data-seat={s.id} opacity={dim ? 0.35 : 1}
              className={cls + (gid && gid === selected ? ' sel' : '')} style={{ '--g': g ? colors[gid] : CATS[s.cat].color }} />
          );
        })}
        {showNum && venue.seats.map((s) => {
          const g = gmap[doc.seats[s.id]?.split(':')[0]];
          return <text key={s.id} x={s.x} y={s.y} dy=".35em" className={`seat-n ${g?.seated ? 'on' : ''}`} fontSize={RAD[s.cat] * 0.95}>{s.no}</text>;
        })}
        {!showNum && labels.map((l) => {
          const g = gmap[l.gid];
          if (!g || (selected && selected !== l.gid)) return null;
          const t = String(g.num);
          const h = l.n < 4 ? lab * 0.8 : lab * 1.15;
          return (
            <g key={l.k} transform={`translate(${l.x} ${l.y})`} className="tag">
              <rect x={-h * (0.45 + 0.3 * t.length)} y={-h * 0.72} width={h * (0.9 + 0.6 * t.length)} height={h * 1.44} rx={h * 0.35} style={{ fill: colors[l.gid] }} />
              <text dy=".35em" fontSize={h * 1.05}>{t}</text>
            </g>
          );
        })}
      </svg>
      <div className="plan-zoom">
        <button onClick={() => zoomAt({ x: view.x + view.w / 2, y: view.y + view.h / 2 }, 0.65)} aria-label="Agrandir">+</button>
        <button onClick={() => zoomAt({ x: view.x + view.w / 2, y: view.y + view.h / 2 }, 1.55)} aria-label="Réduire">−</button>
        {view !== FULL && <button className="wide" onClick={() => setView(FULL)}>Plan entier</button>}
      </div>
    </div>
  );
}
