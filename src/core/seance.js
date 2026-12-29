// Toutes les règles d'une séance, sans aucune dépendance à l'interface ni au stockage.
// Chaque fonction reçoit une séance et en renvoie une nouvelle : on pourra ainsi brancher
// une base partagée ou une application mobile sans réécrire ces règles.
import { resserrerCote } from './cote.js';
import { CATS, CAT_KEYS, LINES, LINE_KEYS, RANGS, isGradin } from './venue.js';
import { centroid, optimizeAll, placePart, relaisCote, sideOf } from './placement.js';

export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

// D'où vient la réservation. pay : paiement supposé à la saisie, modifiable ensuite.
export const SOURCES = {
  groupe: { label: 'Groupe (bureau)', famille: 'groupe', pay: 'non', color: '#4cc9f0' },
  fnac: { label: 'Fnac / France Billet', famille: 'revendeur', pay: 'avance', color: '#ffd21f' },
  ticketmaster: { label: 'Ticketmaster', famille: 'revendeur', pay: 'avance', color: '#5fa8ff' },
  ticketac: { label: 'Ticketac', famille: 'revendeur', pay: 'avance', color: '#c79bff' },
  billetreduc: { label: 'BilletRéduc', famille: 'revendeur', pay: 'avance', color: '#ff8c42' },
  autre: { label: 'Autre revendeur', famille: 'revendeur', pay: 'avance', color: '#e0a96d' },
  site: { label: 'Site officiel', famille: 'site', pay: 'non', color: '#7ae582' },
  caisse: { label: 'Caisse', famille: 'caisse', pay: 'place', color: '#f7a8d8' },
};
export const PAY = {
  avance: { label: 'Prépayé', color: '#7ae582' },
  place: { label: 'Réglé sur place', color: '#4cc9f0' },
  non: { label: 'À régler', color: '#ff8c42' },
};
export const ETATS = { preparation: 'En préparation', en_cours: 'Spectacle commencé', terminee: 'Terminée' };

export const sum = (n) => Object.values(n).reduce((t, k) => t + k, 0);
export const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
export const linesOf = (g) => LINE_KEYS.filter((c) => g.n[c] > 0);
export const describeN = (n) => LINE_KEYS.filter((c) => n[c] > 0).map((c) => `${n[c]} ${LINES[c].label}`).join(', ');
export const seatsOf = (doc, venue, gid, line) => Object.entries(doc.seats)
  .filter(([, v]) => (line ? v === `${gid}:${line}` : v.startsWith(`${gid}:`))).map(([k]) => venue.byId[k]);
const without = (seats, test) => Object.fromEntries(Object.entries(seats).filter(([k, v]) => !test(v, k)));
const nextNum = (doc) => doc.groups.reduce((m, g) => Math.max(m, g.num), 0) + 1;
const patchGroup = (doc, id, patch) => ({ ...doc, groups: doc.groups.map((g) => (g.id === id ? { ...g, ...patch } : g)) });
// Un groupe arrivé, verrouillé ou dont on a libéré des places n'est jamais déplacé tout seul
export const isFixed = (g) => g.here > 0 || g.locked || g.absent > 0;

/* ---------- séance ---------- */
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const newSeance = (x = {}) => ({
  id: uid(), title: '', date: today(), time: '', etat: 'preparation',
  groups: [], seats: {}, blocked: [], opts: { avoidRows: 1, miroir: true }, ...x,
});
export function dateLabel(doc, long = true) {
  const [y, m, d] = doc.date.split('-').map(Number);
  const s = new Date(y, m - 1, d).toLocaleDateString('fr-FR', long ? { weekday: 'long', day: 'numeric', month: 'long', ...(y !== new Date().getFullYear() && { year: 'numeric' }) } : { weekday: 'short', day: 'numeric', month: 'short' });
  return s[0].toUpperCase() + s.slice(1) + (doc.time ? `, ${doc.time.replace(':', ' h ')}` : '');
}
export const nameOf = (doc) => doc.title || dateLabel(doc);

/* ---------- textes d'emplacement ---------- */
export function span(nums) {
  const out = [];
  [...nums].sort((a, b) => a - b).forEach((n) => {
    const l = out[out.length - 1];
    if (l && l[1] === n - 1) l[1] = n; else out.push([n, n]);
  });
  return out.map(([a, b]) => (a === b ? `${a}` : `${a} à ${b}`)).join(', ');
}
const rangsTexte = (rows) => span(rows).replace(/\d+/g, (n) => RANGS[n - 1]);
export function describe(seats, venue) {
  const out = [];
  for (const sec of venue.sectors) {
    const mine = seats.filter((s) => s.sector === sec);
    if (!mine.length) continue;
    const rows = [...new Set(mine.map((s) => s.row))].sort((a, b) => a - b);
    out.push({
      id: sec.id, label: isGradin(sec.cat) ? `${sec.code}, ${sec.label.toLowerCase()}` : sec.label, n: mine.length, full: mine.length === sec.seats.length,
      rangs: rangsTexte(rows), code: sec.code,
      rows: rows.map((r) => ({ r: RANGS[r - 1], t: span(mine.filter((s) => s.row === r).map((s) => s.no)) })),
    });
  }
  return out;
}
export const whereText = (seats, venue) => describe(seats, venue)
  .map((p) => `${p.label} ${p.full ? '(entier)' : p.rows.map((r) => `${r.r} : ${r.t}`).join(' ; ')}`).join(' / ');

/* ---------- placement ---------- */
export const missing = (doc, venue, g) => (g.absent ? [] : linesOf(g).map((c) => [c, g.n[c] - seatsOf(doc, venue, g.id, c).length]).filter(([, k]) => k > 0));
// À partir de 12 personnes, une réservation se place comme un groupe, d'où qu'elle vienne
// Un anniversaire aussi : on le reconnaît à son nom
export const estAnniv = (nom) => /\banniv/i.test(nom || '');
export const typeAuto = (source, n, nom) => (source === 'groupe' || n >= 12 || estAnniv(nom) ? 'groupe' : 'client');
const quiDe = (seats) => (id) => seats[id]?.split(':')[0];
const takenOf = (doc) => new Set([...Object.keys(doc.seats), ...doc.blocked]);

const typesDe = (doc) => Object.fromEntries(doc.groups.map((g) => [g.id, g.type]));
const optsDe = (doc) => ({ ...doc.opts, types: typesDe(doc) });

function fill(doc, venue, g) {
  const seats = { ...doc.seats };
  const taken = takenOf(doc);
  const lines = linesOf(g).sort((a, b) => !LINES[a].in - !LINES[b].in || g.n[b] - g.n[a]);
  for (const c of lines) {
    const own = seatsOf({ seats }, venue, g.id, c);
    const need = g.n[c] - own.length;
    if (need <= 0) continue;
    const ctx = { type: g.type, source: g.source, side: sideOf(seatsOf({ seats }, venue, g.id)), avoidRows: doc.opts.avoidRows, target: own.length ? centroid(own) : null, qui: quiDe(seats), types: typesDe(doc) };
    // Des clients de côté déjà installés en face côté : les nouveaux restent avec eux
    const suite = g.type === 'client' && LINES[c].cat === 'cote' && own.length && own.every((s) => s.cat === 'face') ? placePart(venue, 'FC', need, taken, ctx) : null;
    const r = suite && !suite.missing ? suite : placePart(venue, c, need, taken, ctx);
    for (const s of r.seats) { seats[s.id] = `${g.id}:${c}`; taken.add(s.id); }
  }
  return { ...doc, seats };
}

export function addReservations(doc, venue, list, { place = true } = {}) {
  const num0 = nextNum(doc);
  const groups = list.map((x, i) => {
    const source = SOURCES[x.source] ? x.source : x.type === 'client' ? 'caisse' : 'groupe';
    const n = { ...x.n };
    return {
      id: uid(), num: num0 + i, name: x.name || `${source === 'groupe' ? 'Groupe' : 'Client'} ${num0 + i}`, type: x.type || typeAuto(source, sum(n), x.name),
      n, source, pay: x.pay || SOURCES[source].pay, ref: x.ref || '', note: x.note || '', here: Math.min(x.here || 0, sum(n)), seated: false, absent: 0, locked: false,
      montant: x.montant ?? null, rembourse: null, importe: !!x.importe,
    };
  });
  let d = { ...doc, groups: [...doc.groups, ...groups] };
  if (place) {
    if (groups.length > 1 && !doc.groups.length) d = { ...d, seats: resserrerCote(venue, groups, optimizeAll(venue, groups, {}, d.blocked, optsDe(d)), d.blocked, optsDe(d)) };
    else {
      for (const g of [...groups].sort((a, b) => sum(b.n) - sum(a.n))) d = fill(d, venue, g);
      d = serrerCote(d, venue, groups);
    }
  }
  return { doc: d, groups, lost: place ? groups.reduce((t, g) => t + missing(d, venue, g).reduce((s, [, k]) => s + k, 0), 0) : 0 };
}

// Un ajout qui laisse un groupe de côté en morceaux fait resserrer les autres groupes de côté.
// Ceux qui sont arrivés ou déplacés à la main ne bougent pas, et plus personne ne bouge une fois l'accueil ouvert.
function serrerCote(doc, venue, neufs) {
  if (doc.etat !== 'preparation' || !neufs.some((g) => seatsOf(doc, venue, g.id).some((s) => s.cat === 'cote'))) return doc;
  const seats = resserrerCote(venue, doc.groups.filter((g) => !isFixed(g)), doc.seats, doc.blocked, optsDe(doc));
  return seats === doc.seats ? doc : { ...doc, seats };
}

export function editReservation(doc, venue, g, patch) {
  const ng = { ...g, ...patch };
  const resized = LINE_KEYS.some((c) => (ng.n[c] || 0) !== (g.n[c] || 0));
  const hadSeats = seatsOf(doc, venue, g.id).length > 0;
  if (resized) { ng.absent = 0; ng.here = g.here === sum(g.n) ? sum(ng.n) : Math.min(ng.here, sum(ng.n)); }
  let d = patchGroup(doc, g.id, ng);
  if ((resized || ng.type !== g.type) && hadSeats) {
    for (const c of LINE_KEYS) {
      const want = ng.n[c] || 0;
      if (want === (g.n[c] || 0) && ng.type === g.type) continue;
      if (!isFixed(g)) d = { ...d, seats: without(d.seats, (v) => v === `${g.id}:${c}`) };
      else d = dropSeats(d, venue, g.id, c, seatsOf(d, venue, g.id, c).length - want);
    }
    d = fill(d, venue, ng);
  }
  return d;
}
// Retire k places d'une ligne, en commençant par les plus éloignées du centre du groupe
function dropSeats(doc, venue, gid, line, k) {
  if (k <= 0) return doc;
  const own = seatsOf(doc, venue, gid, line);
  const m = centroid(own);
  const drop = new Set(own.sort((a, b) => Math.hypot(b.x - m.x, b.y - m.y) - Math.hypot(a.x - m.x, a.y - m.y)).slice(0, k).map((s) => s.id));
  return { ...doc, seats: without(doc.seats, (_, id) => drop.has(id)) };
}
export const removeReservation = (doc, g) => ({ ...doc, groups: doc.groups.filter((x) => x.id !== g.id), seats: without(doc.seats, (v) => v.startsWith(`${g.id}:`)) });

export function placeMissing(doc, venue) {
  return doc.groups.filter((g) => missing(doc, venue, g).length)
    .sort((a, b) => (a.type === 'client') - (b.type === 'client') || sum(b.n) - sum(a.n)).reduce((d, g) => fill(d, venue, g), doc);
}
export function optimize(doc, venue) {
  const free = doc.groups.filter((g) => !isFixed(g));
  const ids = new Set(free.map((g) => g.id));
  const fixed = without(doc.seats, (v) => ids.has(v.split(':')[0]));
  return { doc: free.length ? { ...doc, seats: resserrerCote(venue, free, { ...fixed, ...optimizeAll(venue, free, fixed, doc.blocked, optsDe(doc)) }, doc.blocked, optsDe(doc)) } : doc, moved: free.length, kept: doc.groups.length - free.length };
}
export function placeElsewhere(doc, venue, g, line, cat, k) {
  const free = venue.ring[cat].flatMap((s) => s.seats).filter((s) => !takenOf(doc).has(s.id)).length;
  const r = placePart(venue, cat, Math.min(k, free), takenOf(doc), { type: g.type, source: g.source, avoidRows: doc.opts.avoidRows, side: sideOf(seatsOf(doc, venue, g.id)), qui: quiDe(doc.seats) });
  return { doc: { ...doc, seats: { ...doc.seats, ...Object.fromEntries(r.seats.map((s) => [s.id, `${g.id}:${line}`])) } }, seats: r.seats };
}
export function moveTo(doc, venue, g, line, seat) {
  const key = `${g.id}:${line}`;
  const count = g.absent ? seatsOf(doc, venue, g.id, line).length : g.n[line];
  const rest = without(doc.seats, (v) => v === key);
  if (rest[seat.id] || doc.blocked.includes(seat.id)) return { error: 'Place déjà prise : touchez une place libre.' };
  const r = placePart(venue, seat.cat, count, new Set([...Object.keys(rest), ...doc.blocked]), { type: g.type, source: g.source, avoidRows: doc.opts.avoidRows, must: seat, target: seat });
  if (r.missing) return { error: `Pas assez de places libres en ${CATS[seat.cat].label}.` };
  r.seats.forEach((x) => { rest[x.id] = key; });
  return { doc: patchGroup({ ...doc, seats: rest }, g.id, { locked: true }), seats: r.seats };
}
export function toggleSeat(doc, venue, g, seat) {
  if (doc.blocked.includes(seat.id)) return { error: 'Place condamnée.' };
  const at = doc.seats[seat.id];
  if (at?.startsWith(`${g.id}:`)) return { doc: patchGroup({ ...doc, seats: without(doc.seats, (_, k) => k === seat.id) }, g.id, { locked: true }) };
  if (at) return { error: 'Place déjà prise par un autre groupe.' };
  const miss = missing(doc, venue, g);
  const line = (miss.find(([c]) => LINES[c].cat === seat.cat) || miss[0])?.[0];
  const add = line || linesOf(g).find((c) => LINES[c].cat === seat.cat) || seat.cat;
  return { doc: patchGroup({ ...doc, seats: { ...doc.seats, [seat.id]: `${g.id}:${add}` } }, g.id, line ? { locked: true } : { locked: true, n: { ...g.n, [add]: (g.n[add] || 0) + 1 } }) };
}
// etendue : 'place', 'rang' ou 'zone'. Tout est rouvert si tout était déjà fermé, sinon tout est fermé.
export function toggleBlocked(doc, seat, etendue = 'place') {
  const ids = etendue === 'place' ? [seat.id] : seat.sector.seats.filter((s) => etendue === 'zone' || s.row === seat.row).map((s) => s.id);
  if (ids.some((id) => doc.seats[id])) return { error: ids.length > 1 ? 'Quelqu’un est placé ici : déplacez d’abord le groupe.' : 'Cette place est prise : déplacez d’abord le groupe.' };
  const ferme = new Set(doc.blocked), rouvrir = ids.every((id) => ferme.has(id));
  ids.forEach((id) => (rouvrir ? ferme.delete(id) : ferme.add(id)));
  return { doc: { ...doc, blocked: [...ferme] }, rouvrir, nombre: ids.length };
}

/* ---------- accueil ---------- */
export const setHere = (doc, g, k) => {
  const here = Math.max(0, Math.min(sum(g.n) - g.absent, k));
  return patchGroup(doc, g.id, { here, seated: here ? g.seated : false });
};
export const setSeated = (doc, g, seated) => patchGroup(doc, g.id, { seated, here: seated && !g.here ? sum(g.n) - g.absent : g.here });
export const setPay = (doc, g, pay) => patchGroup(doc, g.id, { pay });
export const expected = (g) => sum(g.n) - g.here - g.absent;

// Libère les places des personnes non arrivées. Refusé avant le début : les places sont garanties jusque-là.
export function release(doc, venue, g) {
  if (doc.etat === 'preparation') return { error: 'Les places restent garanties jusqu’au début du spectacle.' };
  const gone = expected(g);
  if (gone <= 0) return { doc, freed: 0 };
  let d = doc;
  let left = Math.max(0, seatsOf(doc, venue, g.id).length - g.here);
  const freed = left;
  for (const c of [...linesOf(g)].reverse()) {
    const k = Math.min(left, seatsOf(d, venue, g.id, c).length);
    d = dropSeats(d, venue, g.id, c, k);
    left -= k;
  }
  return { doc: patchGroup(d, g.id, { absent: gone }), freed };
}
export const restore = (doc, venue, g) => fill(patchGroup(doc, g.id, { absent: 0 }), venue, { ...g, absent: 0 });

/* ---------- compteurs ---------- */
export function stats(doc, venue) {
  const blocked = new Set(doc.blocked);
  const cats = Object.fromEntries(CAT_KEYS.map((c) => {
    const all = venue.seats.filter((s) => s.cat === c && !blocked.has(s.id));
    const free = all.filter((s) => !doc.seats[s.id]);
    return [c, { cap: all.length, free: free.length, back: isGradin(c) ? free.filter((s) => s.row > 1).length : free.length, reserved: 0, here: 0 }];
  }));
  const add = (k) => CAT_KEYS.reduce((t, c) => t + cats[c][k], 0);
  const t = { reserved: 0, revendeur: 0, site: 0, caisse: 0, groupe: 0, avance: 0, place: 0, non: 0, here: 0, seated: 0, expected: 0, absent: 0, missing: 0 };
  const sources = {};
  for (const g of doc.groups) {
    const n = sum(g.n);
    t.reserved += n;
    t[SOURCES[g.source].famille] += n;
    t[g.pay] += n;
    t.here += g.here;
    if (g.seated) t.seated += g.here;
    t.expected += expected(g);
    t.absent += g.absent;
    t.missing += missing(doc, venue, g).reduce((s, [, k]) => s + k, 0);
    const s = (sources[g.source] ||= { reserved: 0, here: 0, expected: 0, absent: 0 });
    s.reserved += n; s.here += g.here; s.expected += expected(g); s.absent += g.absent;
    for (const c of linesOf(g)) cats[LINES[c].cat].reserved += g.n[c];
  }
  // Clients de côté que l'on installerait en face côté, les côtés étant pris par les groupes
  cats.cote.relais = relaisCote(venue, takenOf(doc), { avoidRows: doc.opts.avoidRows, qui: quiDe(doc.seats), types: typesDe(doc) });
  const cap = add('cap'), free = add('free');
  return { ...t, cats, sources, cap, free, back: add('back'), assigned: Object.keys(doc.seats).length, blocked: doc.blocked.length, rate: cap ? Math.round((100 * (cap - free)) / cap) : 0 };
}
