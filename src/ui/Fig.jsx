export const Fig = ({ n, t, tone }) => <div className={`fig ${tone || ''}`}><b>{n}</b><span>{t}</span></div>;
// Barres horizontales : une mesure, un libellé et sa valeur écrite
export function Barres({ data, max, texte = (v) => v }) {
  const m = max || Math.max(1, ...data.map((d) => d.v));
  return <ul className="barres">{data.map((d) => <li key={d.nom}><span>{d.nom}</span><i><b style={{ width: `${Math.max(1, (100 * d.v) / m)}%` }} /></i><em>{texte(d.v)}</em></li>)}</ul>;
}
