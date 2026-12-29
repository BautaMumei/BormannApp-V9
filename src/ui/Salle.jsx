// La vraie salle en miniature : chaque point est une place de la séance
import { memo } from 'react';

const ETAT = { arrive: '#f2c14e', reserve: '#ff6f86', libre: '#3a3a80', ferme: 'none' };
export const LEGENDE = [['arrive', 'arrivés'], ['reserve', 'attendus'], ['libre', 'places libres']];
export const couleur = (k) => ETAT[k];
export default memo(function Salle({ doc, venue, grand, petit }) {
  const ici = Object.fromEntries(doc.groups.map((g) => [g.id, g])), ferme = new Set(doc.blocked);
  // On ne sait pas qui est assis où : les premières places d'une réservation s'allument à l'arrivée
  const vus = {};
  return (
    <div className="salle" aria-hidden="true">
      <svg viewBox="-338 -338 676 676">
        <circle r="92" fill="#ecd3a0" /><circle r="84" fill="none" stroke="#b98f4d" strokeWidth="1.2" />
        {venue.seats.map((s) => {
          const id = doc.seats[s.id]?.split(':')[0], g = id && ici[id], n = g ? (vus[id] = (vus[id] || 0) + 1) : 0;
          const k = ferme.has(s.id) ? 'ferme' : g ? (n <= g.here ? 'arrive' : 'reserve') : 'libre';
          return <circle key={s.id} cx={s.x} cy={s.y} r={s.cat === 'balcon' ? 4 : 4.6} fill={ETAT[k]} stroke={k === 'ferme' ? '#2b2b5e' : undefined} />;
        })}
      </svg>
      <div><b>{grand}</b><small>{petit}</small></div>
    </div>
  );
});
export const Jauge = ({ parts }) => <><div className="jauge" aria-hidden="true">{parts.filter(([n]) => n > 0).map(([n, t, c]) => <i key={t} style={{ flex: `${n} 1 0`, background: c }} />)}</div><ul className="legende">{parts.map(([n, t, c]) => <li key={t}><i style={{ background: c }} /><span><b>{n}</b> {t}</span></li>)}</ul></>;
