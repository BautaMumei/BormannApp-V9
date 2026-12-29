// Moteur de placement.
// Habitudes du cirque, dans l'ordre où chaque zone se remplit :
// - Plein face (FD, FG) : du centre vers l'extérieur.
// - Face côté et côté : du bout de la section en revenant vers la face.
// - Loges, site officiel et caisse : 6, 7, 5, 8 d'abord, puis vers l'arrière.
//   Groupes et revendeurs : 9 et 4 d'abord, puis vers l'arrière ; celles de face en dernier.
// - Balcons, clients : 1, 2, 3 puis 6 à 16 ; les 4 et 5, moins bonne vue, en dernier.
//   Un balcon entier par réservation tant qu'il en reste, sinon deux par balcon.
// - Balcons, groupes et anniversaires : à partir du 6 vers l'arrière, sur des balcons qui se suivent ;
//   puis ceux de face, et les 4 et 5 en tout dernier.
// - Groupe trop nombreux pour un gradin de côté : il continue dans le face côté voisin, par le haut.
// - Côtés surtout pris par des groupes : les clients de côté vont en face côté, tant qu'il reste assez
//   de places de face à vendre (voir relaisCote).
// Gradins, clients : 1er rang en dernier recours. Groupes : une seule section si possible, quitte à
// prendre le 1er rang, et des rangs entiers pour laisser les autres à un autre groupe.
import { LINES, LINE_KEYS, isGradin } from './venue.js';

const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

function orphans(sector, picked, isFree) {
  // Nombre de places seules laissées dans les rangs utilisés
  const rows = new Set([...picked].map((s) => s.row));
  let count = 0;
  for (const r of rows) {
    let run = 0, touches = false;
    const flush = () => { if (run === 1 && touches) count++; };
    let prev = null;
    for (const s of sector.seats) {
      if (s.row !== r) continue;
      const mine = picked.has(s);
      if (isFree(s) && !mine) {
        if (run === 0) touches = prev === true;
        run++;
      } else {
        if (mine) touches = true;
        flush();
        run = 0; touches = false;
      }
      prev = mine;
    }
    flush();
  }
  return count;
}

function shapeCost(sector, seats, isFree) {
  const n = seats.length;
  const cx = mean(seats.map((s) => s.x)), cy = mean(seats.map((s) => s.y));
  const rms = Math.sqrt(mean(seats.map((s) => (s.x - cx) ** 2 + (s.y - cy) ** 2)));
  const perRow = {};
  for (const s of seats) perRow[s.row] = (perRow[s.row] || 0) + 1;
  const rows = Object.keys(perRow).length;
  let c = (rms / (Math.sqrt(n) * 10)) * 1.1;
  if (n > 1) c += Object.values(perRow).filter((k) => k === 1).length * 0.6;
  if (n <= 6) c += (rows - 1) * 0.25;
  return c + orphans(sector, new Set(seats), isFree) * 0.35 * Math.min(1, 8 / n);
}

// Position dans le sens de remplissage de la section : 0 = première place à donner, 1 = dernière
const sens = (s) => {
  const { d0, d1, id } = s.sector, p = (s.d - d0) / (d1 - d0);
  return id.startsWith('face_cote') || id.startsWith('cote') ? 1 - p : p;
};
const LOGES_CLIENT = ['6', '7', '5', '8', '4', '9', '3', '10', '2', '11', '1', '12', '0D', '0G'];
const LOGES_REVENDEUR = ['9', '4', '10', '3', '11', '2', '12', '1', '8', '5', '7', '6', '0D', '0G'];
const estRevendeur = (source) => !!source && !['groupe', 'site', 'caisse'].includes(source);
function rangLoge(sector, type, source) {
  if (type === 'client') return (estRevendeur(source) ? LOGES_REVENDEUR : LOGES_CLIENT).indexOf(sector.short) * 0.25;
  const n = numero(sector);
  return n === 0 ? 5 : n >= 9 ? (n - 9) * 0.15 : n <= 4 ? (4 - n) * 0.15 : 3 + Math.min(n - 5, 8 - n) * 0.3;
}
// Priorité d'une section : plus c'est bas, plus elle passe tôt
function priorite(sector, type, source) {
  const { id, cat } = sector, client = type === 'client';
  if (cat === 'loge') return rangLoge(sector, type, source);
  if (cat === 'balcon') return rangBalcon(sector, type) * 0.1;
  if (cat === 'face') return id.startsWith('face_cote') === client ? 1.6 : 0;
  return id.startsWith('arriere') ? (client ? 2.5 : 1.2) : 0;
}
const numero = (s) => parseInt(s.short, 10);
function rangBalcon(s, type) {
  const n = numero(s);
  if (type === 'client') return n <= 3 ? n - 1 : n <= 5 ? 25 + n : n - 3;
  return n <= 3 ? 40 + n : n <= 5 ? 65 - n : n - 6;
}
// Combien de réservations occupent déjà ce balcon
const occupants = (s, taken, ctx) => new Set(s.seats.filter((q) => taken.has(q.id) && ctx.qui?.(q.id)).map((q) => ctx.qui(q.id))).size;

// Une réservation de 8 personnes au plus : par colonnes, une place devant et une derrière,
// pour que les enfants soient devant et qu'une deuxième famille puisse prendre l'autre moitié.
function dansUnBalcon(ring, n, taken, ctx) {
  let best = null;
  for (const s of ring) {
    const libres = s.seats.filter((q) => !taken.has(q.id));
    if (libres.length < n) continue;
    const deja = occupants(s, taken, ctx);
    let cost = rangBalcon(s, ctx.type) * 0.1 + (deja >= 2 ? 8 : deja ? 2.2 : 0) + (ctx.side && s.side !== ctx.side ? 1.2 : 0);
    let choix = null;
    for (const dir of [1, -1]) {
      const pris = libres.sort((a, b) => dir * (a.no - b.no) || a.row - b.row).slice(0, n);
      const cols = [...new Set(pris.map((q) => q.no))];
      const trous = Math.max(...cols) - Math.min(...cols) + 1 - cols.length;
      if (!choix || trous < choix.trous) choix = { pris, trous };
    }
    cost += choix.trous * 0.5;
    if (!best || cost < best.cost) best = { seats: choix.pris, cost };
  }
  return best;
}
// Un groupe plus grand remplit des balcons entiers qui se suivent, d'un côté puis de l'autre
function balconsEnSuite(ring, n, taken, ctx) {
  let best = null;
  // D'abord une suite de balcons voisins, sans trou
  for (const cote of ['D', 'G']) {
    const file = ring.filter((s) => s.side === cote).sort((a, b) => numero(a) - numero(b));
    for (let i = 0; i < file.length; i++) {
      const seats = [];
      let cost = 1;
      for (let j = i; j < file.length && seats.length < n; j++) {
        const s = file[j], x = numero(s), libres = s.seats.filter((q) => !taken.has(q.id));
        if (!libres.length || (j > i && x !== numero(file[j - 1]) + 1)) break;
        cost += 0.15 + (x <= 3 ? 4 : x <= 5 ? 6 : x > 13 ? 0.5 : 0) + (occupants(s, taken, ctx) ? 0.6 : 0) + (j === i ? Math.abs(x - 6) * 0.1 : 0);
        seats.push(...libres.sort((a, b) => a.no - b.no || a.row - b.row).slice(0, n - seats.length));
      }
      if (seats.length < n) continue;
      if (ctx.side && ctx.side !== cote) cost += 1.2;
      if (!best || cost < best.cost) best = { seats, cost };
    }
  }
  if (best && best.cost < 5) return best;
  // Sinon, le moins éparpillé possible, en gardant les 4 et 5 pour la fin
  for (const cote of ['D', 'G']) {
    const ordre = [...ring].sort((a, b) => {
      const face = (s) => (numero(s) <= 3 ? 1 : numero(s) <= 5 ? 2 : 0);
      return face(a) - face(b) || (a.side !== cote) - (b.side !== cote) || rangBalcon(a, 'groupe') - rangBalcon(b, 'groupe');
    });
    for (const videsSeuls of [true, false]) {
      const seats = [];
      let boites = 0, rang = 0;
      for (const s of ordre) {
        if (seats.length >= n) break;
        const libres = s.seats.filter((q) => !taken.has(q.id));
        if (!libres.length || (videsSeuls && occupants(s, taken, ctx))) continue;
        const reste = n - seats.length;
        // Balcon entamé : on se serre contre le précédent
        seats.push(...libres.sort((a, b) => a.no - b.no || a.row - b.row).slice(0, reste));
        boites++; rang += rangBalcon(s, 'groupe') + (s.side !== cote ? 6 : 0);
      }
      if (seats.length < n) continue;
      const cost = 4 + (rang / boites) * 0.1 + boites * 0.1 + (videsSeuls ? 0 : 2) + (ctx.side && ctx.side !== cote ? 1.2 : 0);
      if (!best || cost < best.cost) best = { seats, cost };
      break;
    }
  }
  return best;
}

function placeCost(seats, ctx) {
  const row = mean(seats.map((s) => s.row));
  const gradin = isGradin(seats[0].cat);
  let c = 0;
  if (ctx.target) {
    // Déplacement manuel ou ajout à côté : on reste près du point demandé
    c += mean(seats.map((s) => Math.hypot(s.x - ctx.target.x, s.y - ctx.target.y))) / 40;
  } else if (ctx.type === 'client') {
    c += mean(seats.map((s) => priorite(s.sector, 'client', ctx.source) + sens(s) * 0.8)) + (gradin ? Math.abs(row - 3) * 0.06 : (row - 1) * 0.1);
  } else {
    c += mean(seats.map((s) => priorite(s.sector, 'groupe') + sens(s) * 0.5)) + (gradin ? (6 - row) * 0.02 : 0);
  }
  if (ctx.side && !ctx.target) c += (seats.filter((s) => s.sector.side !== ctx.side).length / seats.length) * 1.2;
  return c;
}

// Suites de places libres côte à côte dans un rang.
function freeRuns(sector, row, isFree) {
  const runs = [];
  let cur = null;
  for (const s of sector.seats) {
    if (s.row !== row) continue;
    if (!isFree(s)) { cur = null; continue; }
    if (!cur) runs.push((cur = []));
    cur.push(s);
  }
  return runs;
}

// Groupe en gradins : rangs entiers qui se suivent, un seul rang entamé au plus.
function bestRows(sector, n, isFree, ctx, edge) {
  const total = sector.rows.length;
  const runs = sector.rows.map((_, i) => freeRuns(sector, i + 1, isFree));
  const free = runs.map((r) => r.reduce((t, x) => t + x.length, 0));
  const upper = free.reduce((t, k, i) => t + (i >= ctx.avoid ? k : 0), 0);
  // Dans cette section, le 1er rang ne sert que si le groupe n'y tient pas sans lui
  const floor = upper >= n && !ctx.lowOk && !(ctx.must && ctx.must.row <= ctx.avoid) ? ctx.avoid : 0;
  let best = null;
  for (let lo = floor; lo < total; lo++) {
    if (!free[lo]) continue;
    let sumFree = 0;
    for (let hi = lo; hi < total; hi++) {
      sumFree += free[hi];
      if (!free[hi] || sumFree < n) continue;
      const left = sumFree - n;
      const rows = [];
      for (let r = lo; r <= hi; r++) if (free[r]) rows.push(r);
      let splits = 0;
      for (const r of rows) splits += runs[r].length - 1;
      splits += (hi - lo + 1 - rows.length) * 5; // rangs d'un autre groupe au milieu
      let outside = 0; // rangs libres laissés de part et d'autre : le bloc coupe la section en deux
      const below = free.slice(ctx.avoid, lo).some((k) => k > 0), above = free.slice(hi + 1).some((k) => k > 0);
      if (below && above) outside = 0.4;
      for (const p of left ? rows : [rows[0]]) {
        const k = free[p] - left;
        if (k < 1) continue;
        const full = rows.filter((r) => r !== p).flatMap((r) => runs[r].flat());
        const options = !left ? [runs[p].flat()] : runs[p].filter((x) => x.length >= k).flatMap((x) => [x.slice(0, k), x.slice(-k)]);
        if (!options.length) options.push(runs[p].flat().slice(0, k));
        for (const part of options) {
          const seats = [...full, ...part];
          if (ctx.must && !seats.includes(ctx.must)) continue;
          let cost = 1 + placeCost(seats, ctx) + splits * 0.4 + outside;
          if (left) cost += 0.2 + 0.7 * Math.min(1, left / 8) + (p !== lo && p !== hi ? 0.3 : 0) + (k === 1 && n > 1 ? 0.6 : 0) + (left === 1 ? 0.15 : 0);
          const low = seats.filter((s) => s.row <= ctx.avoid).length;
          if (low) cost += low === n ? 3 : 0.8;
          if (edge !== null) cost += (Math.abs(mean(seats.map((s) => s.a)) - edge) / 40) * 0.8;
          const pick = cost - (ctx.lowOk && low && low < n ? 2.5 : 0);
          if (!best || pick < best.pick) best = { seats, cost, pick };
        }
      }
    }
  }
  return best;
}

// Meilleur bloc de n places dans un seul secteur.
function bestInSector(sector, n, isFree, ctx, edge = null) {
  const usable = sector.seats.filter(isFree);
  if (usable.length < n) return null;
  if (ctx.type !== 'client' && isGradin(sector.cat)) {
    const b = bestRows(sector, n, isFree, ctx, edge);
    if (b) return b;
  }
  const rowNums = sector.rows.map((_, i) => i + 1);
  let best = null;
  const seen = new Set();
  const consider = (seats, extra = 0) => {
    if (ctx.must && !seats.includes(ctx.must)) return;
    const key = seats.map((s) => s.idx).sort((p, q) => p - q).join();
    if (seen.has(key)) return;
    seen.add(key);
    let cost = shapeCost(sector, seats, isFree) + placeCost(seats, ctx) + extra;
    if (edge !== null) cost += (Math.abs(mean(seats.map((s) => s.a)) - edge) / 40) * 0.8;
    if (!best || cost < best.cost) best = { seats, cost };
  };
  if (usable.length === n) consider(usable);
  for (let lo = 0; lo < rowNums.length; lo++) {
    for (let hi = lo; hi < rowNums.length; hi++) {
      const pool = sector.seats.filter((s) => s.row > lo && s.row <= hi + 1);
      if (pool.filter(isFree).length < n) continue;
      for (const dir of [1, -1]) {
        const sorted = [...pool].sort((p, q) => dir * (p.a - q.a) || q.row - p.row);
        for (let i = 0; i + n <= sorted.length; i++) {
          if (!isFree(sorted[i])) continue;
          const open = {}; // rang -> 1 commencé, 2 fermé par une place prise
          const got = [];
          for (let j = i; j < sorted.length && got.length < n; j++) {
            const s = sorted[j];
            if (isFree(s)) {
              if (open[s.row] === 2) continue;
              open[s.row] = 1;
              got.push(s);
            } else if (open[s.row] === 1) open[s.row] = 2;
          }
          if (got.length === n) consider(got);
        }
      }
    }
  }
  if (!best) {
    // Plus de bloc d'un seul tenant : on resserre au maximum
    const c = ctx.must || usable[0];
    const near = [...usable].sort((p, q) => Math.hypot(p.x - c.x, p.y - c.y) - Math.hypot(q.x - c.x, q.y - c.y));
    consider(near.slice(0, n), 1.5);
  }
  return best;
}

function bestAcross(ring, n, isFree, ctx) {
  let best = null;
  const box = !isGradin(ring[0].cat);
  const splitCost = box ? 0.35 : ctx.type === 'client' ? 1.3 : 6; // un groupe ne change de section que s'il le faut
  const minPart = box ? 2 : 6;
  const freeIn = ring.map((s) => s.seats.filter(isFree));
  for (let i = 0; i < ring.length; i++) {
    if (!freeIn[i].length || freeIn[i].length >= n) continue;
    if (ctx.must && ring[i] !== ctx.must.sector) continue;
    for (const dir of [1, -1]) {
      const parts = [];
      let rem = n, skips = 0;
      for (let j = i; j >= 0 && j < ring.length && rem > 0; j += dir) {
        const f = freeIn[j];
        if (!f.length) { skips++; continue; }
        const edge = dir > 0 ? ring[j].a0 : ring[j].a1;
        const c2 = { ...ctx, must: null };
        if (rem >= f.length) {
          parts.push({ sector: ring[j], seats: f });
          rem -= f.length;
        } else {
          let k = rem;
          const last = parts[parts.length - 1];
          if (last && k < minPart && f.length >= minPart && last.seats.length >= minPart * 2) {
            // Ne jamais isoler une ou deux personnes de l'autre côté d'une allée
            const keep = bestInSector(last.sector, last.seats.length - (minPart - k), isFree, { ...c2, must: ctx.must?.sector === last.sector ? ctx.must : null }, dir > 0 ? last.sector.a1 : last.sector.a0);
            if (keep) { last.seats = keep.seats; k = minPart; }
          }
          const tail = bestInSector(ring[j], k, isFree, c2, edge);
          if (!tail) break;
          parts.push({ sector: ring[j], seats: tail.seats });
          rem = 0;
        }
      }
      if (rem > 0) continue;
      const seats = parts.flatMap((p) => p.seats);
      let gap = 0;
      for (let k = 1; k < parts.length; k++) {
        const [p, q] = [parts[k - 1].sector, parts[k].sector];
        gap += Math.max(0, Math.max(p.a0, q.a0) - Math.min(p.a1, q.a1)) / 20;
      }
      const cost = parts.reduce((t, p) => t + shapeCost(p.sector, p.seats, isFree) * p.seats.length, 0) / n + placeCost(seats, ctx)
        + (ctx.type !== 'client' && seats.some((s) => s.row <= ctx.avoid) ? 0.8 : 0)
        + (parts.length - 1) * splitCost + skips * 0.8 + gap * 0.5;
      if (!best || cost < best.cost) best = { seats, cost };
    }
  }
  return best;
}

// Un groupe de côté qui ne tient dans aucune section : plutôt que de le couper entre deux côtés du
// chapiteau, on le fait continuer dans le face côté voisin, en partant du haut de ce gradin.
function coteVersFace(venue, ring, n, taken, ctx) {
  const libres = (s) => s.seats.filter((q) => !taken.has(q.id));
  if (ring.some((s) => libres(s).length >= n)) return null;
  let best = null;
  for (const [gc, fc] of [['cote_droit', 'face_cote_droite'], ['cote_gauche', 'face_cote_gauche']]) {
    const s = ring.find((x) => x.id === gc), f = venue.sectors.find((x) => x.id === fc);
    if (!s) continue;
    const a = libres(s), b = libres(f);
    // Quelques places perdues au milieu d'autres groupes ne valent pas la peine de couper le groupe
    const debut = a.length >= Math.max(8, n * 0.3) || b.length < n ? a : [];
    if (debut.length + b.length < n) continue;
    const suite = b.sort((p, q) => q.row - p.row || q.no - p.no).slice(0, n - debut.length);
    const cost = 2 + (suite.length / n) * 1.5 + (ctx.side && s.side !== ctx.side ? 1.2 : 0);
    if (!best || cost < best.cost) best = { seats: [...debut, ...suite], cost };
  }
  return best;
}

// Quand les groupes occupent au moins la moitié des deux grands côtés, les réservations classiques de côté
// s'installent dans le face côté. On garde toujours RESERVE_FACE places de face libres, hors rangs à éviter :
// en dessous, elles retournent dans ce qui reste de côté.
export const SEUIL_COTE = 0.5;
export const RESERVE_FACE = 50;
const RELAIS = ['cote', 'GC'];
// Nombre de clients de côté que le face côté peut encore recevoir ; 0 si la règle ne s'applique pas.
// ctx.qui : place -> réservation ; ctx.types : réservation -> 'groupe' ou 'client'
export function relaisCote(venue, taken, ctx) {
  if (!ctx.types || !ctx.qui) return 0;
  let ouvertes = 0, groupes = 0;
  for (const s of venue.ring.cote) {
    if (!s.id.startsWith('cote')) continue;
    for (const q of s.seats) {
      const g = ctx.qui(q.id);
      if (g || !taken.has(q.id)) ouvertes++;
      if (g && ctx.types[g] === 'groupe') groupes++;
    }
  }
  if (!ouvertes || groupes < ouvertes * SEUIL_COTE) return 0;
  const libres = venue.ring.face.flatMap((s) => s.seats).filter((q) => q.row > (ctx.avoidRows ?? 1) && !taken.has(q.id));
  return Math.max(0, Math.min(libres.filter((q) => LINES.FC.in.includes(q.sector.id)).length, libres.length - RESERVE_FACE));
}
// Une réservation d'un seul tenant : même section, rangs qui se suivent, sans trou dans un rang
function dUnTenant(seats) {
  if (new Set(seats.map((s) => s.sector)).size > 1) return false;
  const rangs = {};
  for (const s of seats) (rangs[s.row] ||= []).push(s.no);
  const r = Object.keys(rangs).map(Number);
  return Math.max(...r) - Math.min(...r) + 1 === r.length && Object.values(rangs).every((l) => Math.max(...l) - Math.min(...l) + 1 === l.length);
}

// Place n personnes dans une catégorie. taken : Set d'identifiants indisponibles.
// key : une catégorie ou un code de section (voir LINES).
// Renvoie { seats, cost, missing }.
export function placePart(venue, key, n, taken, ctx0 = {}) {
  if (n <= 0) return { seats: [], cost: 0, missing: 0 };
  const line = LINES[key];
  const { cat } = line;
  const avoid = isGradin(cat) ? ctx0.avoidRows ?? 1 : 0;
  const ctx = { ...ctx0, avoid };
  let ring = venue.ring[cat];
  if (line.in) {
    ring = ring.filter((s) => line.in.includes(s.id));
    if (line.orCat && ring.flatMap((s) => s.seats).filter((s) => !taken.has(s.id)).length < n) ring = venue.ring[cat];
  }
  if (RELAIS.includes(key) && ctx.type === 'client' && !ctx.must && !ctx.target && relaisCote(venue, taken, ctx) >= n) {
    const fc = placePart(venue, 'FC', n, taken, ctx0);
    if (dUnTenant(fc.seats)) return fc;
    // Plus que des places éparpillées en face côté : le côté passe devant s'il fait mieux
    const gc = placePart(venue, key, n, taken, { ...ctx0, types: null });
    return gc.missing || !dUnTenant(gc.seats) ? fc : gc;
  }
  if (cat === 'balcon' && !ctx.must && !ctx.target) {
    const b = n <= 8 ? dansUnBalcon(ring, n, taken, ctx) : balconsEnSuite(ring, n, taken, ctx);
    if (b) return { ...b, missing: 0 };
    const suite = n <= 8 && balconsEnSuite(ring, n, taken, ctx);
    if (suite) return { ...suite, missing: 0 };
  }
  if (cat === 'cote' && ctx.type !== 'client' && !ctx.must && !ctx.target) {
    const b = coteVersFace(venue, ring, n, taken, ctx);
    if (b) return { ...b, missing: 0 };
  }
  const search = (minRow) => {
    const isFree = (s) => s.row > minRow && !taken.has(s.id);
    let best = null;
    for (const s of ring) {
      if (ctx.must && s !== ctx.must.sector) continue;
      const c = bestInSector(s, n, isFree, ctx);
      if (c && (!best || c.cost < best.cost)) best = c;
    }
    const multi = bestAcross(ring, n, isFree, ctx);
    if (multi && (!best || multi.cost < best.cost)) best = multi;
    return best;
  };
  // Groupes en gradins : le 1er rang est arbitré section par section, pas interdit d'avance
  const startRow = ctx.type !== 'client' && isGradin(cat) ? 0 : ctx.must ? Math.min(avoid, ctx.must.row - 1) : avoid;
  for (let r = startRow; r >= 0; r--) {
    const b = search(r);
    if (b) return { seats: b.seats, cost: b.cost, missing: 0 };
  }
  const free = ring.flatMap((s) => s.seats).filter((s) => !taken.has(s.id));
  if (free.length >= n) {
    // Dernier recours : places libres dispersées
    const c = ctx.must || ctx.target || free[0];
    free.sort((p, q) => q.row - p.row || Math.hypot(p.x - c.x, p.y - c.y) - Math.hypot(q.x - c.x, q.y - c.y));
    return { seats: free.slice(0, n), cost: 8, missing: 0 };
  }
  return { seats: free, cost: 50, missing: n - free.length };
}

const sideOf = (seats) => {
  if (!seats.length) return null;
  const g = seats.filter((s) => s.sector.side === 'G').length;
  return g * 2 >= seats.length ? 'G' : 'D';
};

export const centroid = (seats) => ({ x: mean(seats.map((s) => s.x)), y: mean(seats.map((s) => s.y)) });

// Replace tous les groupes donnés, en gardant fixe tout ce qui est dans `fixed` (seatId -> valeur).
// Essaie plusieurs ordres de passage et garde le meilleur plan.
export function optimizeAll(venue, groups, fixed, blocked, opts = {}, budgetMs = 700) {
  const base = groups.flatMap((g) => LINE_KEYS.filter((c) => g.n[c] > 0).map((c) => ({ g, c, n: g.n[c] })));
  // Les sections imposées passent d'abord, les clients en dernier
  // Les clients de côté passent après ceux de face : ils peuvent aller en face côté, une fois ceux-ci servis
  const types = { ...opts.types, ...Object.fromEntries(groups.map((g) => [g.id, g.type])) };
  const rank = (p) => (p.g.type === 'client' ? 2 : 0) + (LINES[p.c].in ? 0 : 1) + (p.g.type === 'client' && RELAIS.includes(p.c) ? 2 : 0);
  base.sort((p, q) => rank(p) - rank(q) || q.n - p.n);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const now = () => performance.now();
  const t0 = now();
  let best = null;
  for (let it = 0; it < 80; it++) {
    if (it && now() - t0 > budgetMs) break;
    const order = it === 0 ? base : base.map((p) => ({ p, k: rank(p) * 1e4 - p.n * (0.6 + rnd() * 0.8) })).sort((a, b) => a.k - b.k).map((o) => o.p);
    const taken = new Set([...Object.keys(fixed), ...blocked]);
    const out = {}, sides = {};
    let cost = 0;
    for (const { g, c, n } of order) {
      const r = placePart(venue, c, n, taken, {
        type: g.type, source: g.source, side: sides[g.id], avoidRows: opts.avoidRows, types, qui: (id) => (out[id] || fixed[id])?.split(':')[0],
        // Essai : ce groupe descend au 1er rang si cela évite d'en couper un autre dans la section
        lowOk: it > 0 && rnd() < 0.3,
      });
      for (const s of r.seats) { taken.add(s.id); out[s.id] = `${g.id}:${c}`; }
      sides[g.id] ||= sideOf(r.seats);
      cost += r.cost * Math.sqrt(n) + r.missing * 100;
    }
    if (!best || cost < best.cost - 1e-9) best = { seats: out, cost };
  }
  return best ? best.seats : {};
}

export { sideOf };
