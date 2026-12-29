// Gradins de côté : garder chaque groupe d'un seul tenant.
// Les groupes se suivent du 1er rang vers le haut. Dans un rang partagé, le groupe du dessous a les places
// côté face et celui du dessus le reste. S'il manque des places, c'est le groupe du haut qui continue
// dans le face côté voisin, par le dernier rang.
import { LINES } from './venue.js';
import { placePart } from './placement.js';

const PAIRES = { D: ['cote_droit', 'face_cote_droite'], G: ['cote_gauche', 'face_cote_gauche'] };
const voisines = (p, q) => {
  if (p.sector === q.sector) return p.row === q.row ? Math.abs(p.no - q.no) === 1 : Math.abs(p.row - q.row) === 1 && Math.abs(p.a - q.a) <= 3.5;
  // De part et d'autre de l'allée, dans le même rang
  const [c, f] = p.cat === 'cote' ? [p, q] : [q, p];
  return p.row === q.row && p.sector.side === q.sector.side && c.sector.id.startsWith('cote') && f.sector.id.startsWith('face_cote') && c.no === 1 && f.no === f.sector.rows[f.row - 1];
};
// Morceaux séparés d'un groupe
export function morceaux(seats) {
  const reste = new Set(seats), out = [];
  while (reste.size) {
    const [a] = reste, m = [a];
    reste.delete(a);
    for (let i = 0; i < m.length; i++) for (const s of [...reste]) if (voisines(m[i], s)) { m.push(s); reste.delete(s); }
    out.push(m.length);
  }
  return out;
}
export function eclat(seats) {
  if (!seats.length) return 0;
  const rangs = {};
  for (const s of seats) rangs[`${s.sector.id}${s.row}`] = (rangs[`${s.sector.id}${s.row}`] || 0) + 1;
  const fc = seats.filter((s) => s.cat !== 'cote').length;
  return (morceaux(seats).length - 1) * 3 + (new Set(seats.map((s) => s.sector)).size - 1) * 1 + fc * 0.06 + Object.values(rangs).filter((k) => k < 3).length * 0.1;
}
function* ordres(l) {
  if (l.length < 2) { yield l; return; }
  if (l.length > 6) { const t = [...l].sort((a, b) => a.n - b.n); yield t; yield [...t.slice(1), t[0]]; yield [...t].reverse(); return; }
  for (let i = 0; i < l.length; i++) for (const r of ordres([...l.slice(0, i), ...l.slice(i + 1)])) yield [l[i], ...r];
}
// items : [{ cle, n, line, cote }]. Renvoie { places: { cle: sièges }, cout } ou null si tout le monde n'entre pas.
export function serrer(venue, items, taken) {
  const secteur = (id) => venue.sectors.find((s) => s.id === id), memo = {};
  const suites = Object.fromEntries(Object.entries(PAIRES).map(([k, [gc, fc]]) => [k, [
    secteur(gc).seats.filter((s) => !taken.has(s.id)).sort((a, b) => a.row - b.row || a.no - b.no),
    secteur(fc).seats.filter((s) => !taken.has(s.id)).sort((a, b) => b.row - a.row || b.no - a.no)]]));
  const cote = (k, masque) => (memo[k + masque] ??= (() => {
    const l = items.filter((_, i) => masque & (1 << i)), t = l.reduce((x, y) => x + y.n, 0), [gc, fc] = suites[k];
    if (l.some((x) => LINES[x.line].in && !LINES[x.line].in.includes(PAIRES[k][0]))) return { cout: Infinity };
    if (t > gc.length + fc.length) return { cout: Infinity };
    if (!l.length) return { cout: 0, places: {} };
    // S'il reste de la place, elle reste en bas : le 1er rang sert en dernier
    const file = [...gc.slice(Math.max(0, gc.length - t)), ...fc];
    let best = null;
    for (const o of ordres(l)) {
      let i = 0, cout = 0;
      const places = {};
      for (const x of o) { places[x.cle] = file.slice(i, i + x.n); i += x.n; cout += eclat(places[x.cle]) + (x.cote && x.cote !== k ? 1.2 : 0); if (best && cout >= best.cout) break; }
      if (!best || cout < best.cout) best = { cout, places };
    }
    return best;
  })());
  let best = null;
  if (items.length <= 9) {
    for (let m = 0; m < 1 << items.length; m++) {
      const d = cote('D', m), g = cote('G', ((1 << items.length) - 1) ^ m), cout = d.cout + g.cout;
      if (cout < (best?.cout ?? Infinity) - 1e-9) best = { cout, places: { ...d.places, ...g.places } };
    }
  } else {
    // Beaucoup de groupes : les plus grands d'abord, du côté où il reste le plus de places
    let m = 0;
    const libre = { D: suites.D[0].length, G: suites.G[0].length };
    for (const [x, i] of items.map((x, i) => [x, i]).sort((a, b) => b[0].n - a[0].n)) { const permis = LINES[x.line].in, k = ['D', 'G'].filter((q) => !permis || permis.includes(PAIRES[q][0])).sort((a, b) => libre[b] - libre[a])[0]; if (k === 'D') m |= 1 << i; libre[k] -= x.n; }
    const d = cote('D', m), g = cote('G', ((1 << items.length) - 1) ^ m);
    if (Number.isFinite(d.cout + g.cout)) best = { cout: d.cout + g.cout, places: { ...d.places, ...g.places } };
  }
  return best && Number.isFinite(best.cout) ? best : null;
}

// Reprend un plan déjà fait : si un groupe de côté est en morceaux, on resserre les groupes de côté.
// groups : ceux qu'on a le droit de déplacer.
export function resserrerCote(venue, groups, seats, blocked, opts = {}) {
  const par = {}, types = { ...opts.types, ...Object.fromEntries(groups.map((g) => [g.id, g.type])) };
  for (const id in seats) (par[seats[id]] ||= []).push(venue.byId[id]);
  const lignes = groups.flatMap((g) => Object.keys(g.n).filter((l) => g.n[l] > 0).map((line) => ({ g, line, cle: `${g.id}:${line}`, n: par[`${g.id}:${line}`]?.length || 0 }))).filter((x) => x.n);
  const items = lignes.filter((x) => x.g.type !== 'client' && LINES[x.line].cat === 'cote' && !x.line.startsWith('GCC') && !par[x.cle].some((s) => s.sector.id.startsWith('arriere')))
    .map((x) => ({ ...x, cote: Object.entries(par).filter(([k]) => k.startsWith(`${x.g.id}:`) && k !== x.cle).map(([, l]) => l[0].sector.side)[0] }));
  if (!items.length || !items.some((x) => morceaux(par[x.cle]).length > 1 || par[x.cle].some((s) => s.cat !== 'cote'))) return seats;
  const clients = lignes.filter((x) => x.g.type === 'client' && LINES[x.line].cat === 'cote');
  const fc = lignes.filter((x) => x.g.type !== 'client' && LINES[x.line].cat === 'face' && par[x.cle].some((s) => s.sector.id.startsWith('face_cote')));
  const note = (l, pl) => l.reduce((t, x) => t + eclat(pl[x.cle]) + (LINES[x.line].cat === 'cote' && x.cote && pl[x.cle][0].sector.side !== x.cote ? 1.2 : 0), 0);
  let best = { cout: note([...items, ...fc], par) - 0.5, seats };
  // On essaie de ne toucher qu'aux groupes de côté, puis aussi aux clients, puis aux groupes du face côté
  for (const autres of [[], clients, [...clients, ...fc]]) {
    const bouge = new Set([...items, ...autres].map((x) => x.cle)), garde = Object.fromEntries(Object.entries(seats).filter(([, v]) => !bouge.has(v)));
    const taken = new Set([...Object.keys(garde), ...blocked]), r = serrer(venue, items, taken);
    if (!r) continue;
    const pl = { ...par, ...r.places };
    for (const x of items) for (const s of pl[x.cle]) { taken.add(s.id); garde[s.id] = x.cle; }
    let perdu = false;
    for (const x of [...autres].sort((a, b) => (a.g.type === 'client') - (b.g.type === 'client') || b.n - a.n)) {
      const q = placePart(venue, x.line, x.n, taken, { type: x.g.type, avoidRows: opts.avoidRows, types, qui: (id) => garde[id]?.split(':')[0] });
      if (q.missing) { perdu = true; break; }
      pl[x.cle] = q.seats;
      for (const s of q.seats) { taken.add(s.id); garde[s.id] = x.cle; }
    }
    if (perdu) continue;
    const cout = note([...items, ...fc], pl);
    if (cout < best.cout) best = { cout, seats: garde };
  }
  return best.seats;
}
