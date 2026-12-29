import test from 'node:test';
import assert from 'node:assert/strict';
import { getVenue, CAT_KEYS } from '../src/core/venue.js';
import { optimizeAll, placePart } from '../src/core/placement.js';
import { CONDAMNEES } from '../src/core/programme.js';
import * as S from '../src/core/seance.js';
import { morceaux } from '../src/core/cote.js';
import { parseList } from '../src/core/parse.js';

const V = getVenue();
const G = (id, n, type = 'groupe') => ({ id, type, n: { loge: 0, face: 0, cote: 0, balcon: 0, ...n } });
const seatsOf = (plan, key) => Object.entries(plan).filter(([, v]) => v === key).map(([k]) => V.byId[k]);
const sectors = (s) => [...new Set(s.map((x) => x.sector.id))];

test('le chapiteau compte 906 places, identifiants identiques à la V2', () => {
  const t = {};
  V.seats.forEach((s) => { t[s.cat] = (t[s.cat] || 0) + 1; });
  assert.deepEqual(t, { face: 280, cote: 240, loge: 130, balcon: 256 });
  assert.ok(V.byId['face_gauche-6-12'] && V.byId['balcon-16D-2-4'] && V.byId['loge-0g-2-2']);
});

test('totaux donnés par le cirque', () => {
  const n = (f) => V.seats.filter(f).length, zone = (id) => (s) => s.sector.id === id;
  assert.deepEqual(['arriere_gauche', 'cote_gauche', 'face_cote_gauche', 'face_gauche', 'face_droite', 'face_cote_droite', 'cote_droit', 'arriere_droit'].map((id) => n(zone(id))), [31, 89, 74, 66, 66, 74, 89, 31]);
  const libre = (s) => !CONDAMNEES.includes(s.id);
  assert.equal(n((s) => s.cat === 'loge' && libre(s)), 115);
  assert.equal(n((s) => (s.cat === 'face' || s.cat === 'cote') && libre(s)), 458);
  assert.equal(n((s) => (s.cat === 'face' || s.cat === 'cote') && s.row > 1), 444);
  assert.equal(n((s) => s.cat === 'balcon' && libre(s)), 192);
});

test('numérotation : la place 1 est la plus en face, codes uniques', () => {
  assert.equal(Object.keys(V.parCode).length, V.seats.length);
  for (const s of V.sectors) for (let r = 1; r <= s.rows.length; r++) {
    const l = s.seats.filter((q) => q.row === r).sort((a, b) => a.no - b.no);
    assert.deepEqual(l.map((q) => q.no), l.map((_, i) => i + 1));
    assert.ok(l.every((q, i) => !i || q.d > l[i - 1].d), s.id);
  }
  assert.equal(V.parCode.FDA1.sector.id, 'face_droite');
  assert.equal(V.parCode.GCCGF8.row, 6);
  assert.ok(V.parCode.L5B1 && V.parCode.B13DA4);
});

const ferme = (l) => new Set(l);
const remplir = (cat, tailles, type = 'client') => {
  const out = {}, gs = tailles.map((n, i) => G(`r${i}`, { [cat]: n }, type));
  const plan = optimizeAll(V, gs, {}, CONDAMNEES);
  gs.forEach((g) => { out[g.id] = seatsOf(plan, `${g.id}:${cat}`); });
  return out;
};
const boites = (o) => Object.values(o).map((s) => s[0].sector.short);

test('balcons : face d’abord, un par réservation, 4 et 5 évités, puis deux par balcon', () => {
  const peu = remplir('balcon', Array(5).fill(3));
  assert.deepEqual(boites(peu).sort(), ['1D', '2D', '2G', '3D', '3G']);
  const moyen = remplir('balcon', Array(20).fill(3));
  assert.equal(new Set(boites(moyen)).size, 20, 'un balcon entier chacun');
  assert.ok(boites(moyen).every((b) => !/^[45]/.test(b)));
  const beaucoup = remplir('balcon', Array(34).fill(4));
  const m = {};
  boites(beaucoup).forEach((b) => { m[b] = (m[b] || 0) + 1; });
  assert.ok(Object.values(m).every((k) => k <= 2) && !Object.keys(m).some((b) => /^[45]/.test(b)), JSON.stringify(m));
  // Deux familles côte à côte, chacune avec des places devant et derrière
  for (const s of Object.values(beaucoup)) assert.equal(s.filter((x) => x.row === 1).length, 2);
});

test('balcons, groupe : à partir du 6, les balcons de face restent aux clients', () => {
  const r = remplir('balcon', [30], 'groupe').r0;
  const nums = [...new Set(r.map((s) => s.sector.short))];
  assert.deepEqual(nums.map((x) => parseInt(x, 10)).sort((a, b) => a - b), [6, 7, 8, 9]);
  assert.equal(new Set(nums.map((x) => x.at(-1))).size, 1);
  const grand = remplir('balcon', [130], 'groupe').r0;
  assert.ok(grand.length === 130 && grand.every((s) => !/^[45]/.test(s.sector.short)));
});

test('loges : clients sur 5 à 8, devant de la loge 5 fermé ; groupes et revendeurs dès 9 et 4', () => {
  assert.deepEqual([...new Set(boites(remplir('loge', Array(7).fill(5))))].sort(), ['5', '6', '7', '8']);
  assert.ok(Object.values(remplir('loge', Array(23).fill(5))).flat().every((s) => !/^(L5A|L0)/.test(s.code)));
  assert.match(boites(remplir('loge', [10], 'groupe'))[0], /^(4|9)$/);
  const nums = (s) => [...new Set(s.map((x) => +x.sector.short))].sort((a, b) => a - b).join();
  assert.match(nums(remplir('loge', [35], 'groupe').r0), /^(1,2,3,4|9,10,11,12)$/);
  const fnac = Array.from({ length: 6 }, (_, i) => ({ ...G(`f${i}`, { loge: 5 }, 'client'), source: 'fnac' })), site = { ...G('s', { loge: 5 }, 'client'), source: 'site' };
  const plan = optimizeAll(V, [...fnac, site], {}, CONDAMNEES);
  assert.ok(fnac.every((g) => /^(9|4|10|3)$/.test(seatsOf(plan, `${g.id}:loge`)[0].sector.short)));
  assert.match(seatsOf(plan, 's:loge')[0].sector.short, /^[5-8]$/);
});

test('sens de remplissage des gradins', () => {
  const taken = ferme(CONDAMNEES);
  const f = placePart(V, 'face', 2, taken, { type: 'client' }).seats;
  assert.ok(f.every((s) => /^F[DG]/.test(s.code) && !/^FC/.test(s.code) && s.no <= 2), 'plein face : par le centre');
  const c = placePart(V, 'FCD', 2, taken, { type: 'client' }).seats;
  assert.ok(c.every((s) => s.no >= s.sector.rows[s.row - 1] - 1), 'face côté : par le bout');
  const g = placePart(V, 'cote', 2, taken, { type: 'client' }).seats;
  assert.ok(g.every((s) => s.sector.id.startsWith('cote') && s.no >= s.sector.rows[s.row - 1] - 1), 'côté : par le bout');
});

test('groupe de l’exemple : chaque partie dans une seule section, même côté', () => {
  const plan = optimizeAll(V, [G('a', { cote: 65, balcon: 30, face: 66, loge: 35 })], {}, CONDAMNEES);
  for (const [c, n] of [['cote', 65], ['balcon', 30], ['face', 66], ['loge', 35]]) assert.equal(seatsOf(plan, `a:${c}`).length, n);
  assert.equal(sectors(seatsOf(plan, 'a:cote')).length, 1);
  assert.equal(sectors(seatsOf(plan, 'a:face')).length, 1, '66 en face : une section grâce au 1er rang');
  assert.match(sectors(seatsOf(plan, 'a:face'))[0], /face_cote/);
  assert.equal(new Set(Object.keys(plan).map((k) => V.byId[k].sector.side)).size, 1, 'groupe du même côté');
});

// Nombre de rangs entamés mais pas remplis par un groupe
const partial = (plan, key) => {
  const m = {};
  seatsOf(plan, key).forEach((s) => { const k = `${s.sector.id}|${s.row}`; m[k] = (m[k] || 0) + 1; });
  return Object.entries(m).filter(([k, n]) => { const [id, r] = k.split('|'); return V.sectors.find((s) => s.id === id).rows[r - 1] !== n; }).length;
};

test('capture d’écran : 60 côté et 45 face occupent des rangs entiers', () => {
  const plan = optimizeAll(V, [G('a', { cote: 60 }), G('b', { face: 45 }), G('c', { loge: 10 })], {}, []);
  for (const k of ['a:cote', 'b:face']) {
    assert.equal(sectors(seatsOf(plan, k)).length, 1);
    assert.ok(partial(plan, k) <= 1);
    assert.ok(seatsOf(plan, k).every((s) => s.row > 1));
    const rows = [...new Set(seatsOf(plan, k).map((s) => s.row))].sort();
    assert.equal(rows.at(-1) - rows[0] + 1, rows.length, 'rangs qui se suivent');
  }
});

test('deux groupes partagent une section l’un au-dessus de l’autre', () => {
  const plan = optimizeAll(V, [G('a', { FCD: 29 }), G('b', { FCD: 35 })], {}, []);
  assert.ok(partial(plan, 'a:FCD') <= 1 && partial(plan, 'b:FCD') <= 1);
  assert.equal(Object.keys(plan).length, 64);
  assert.ok(Object.keys(plan).every((k) => V.byId[k].row > 1 && V.byId[k].sector.id === 'face_cote_droite'));
});

test('un groupe n’est pas traversé par un autre', () => {
  const plan = optimizeAll(V, [G('1', { cote: 60 }), G('2', { face: 45 }), G('h', { FCD: 20, GCCG: 12 }), G('l', { FCG: 70 })], {}, []);
  for (const k of ['1:cote', '2:face', 'h:FCD', 'l:FCG']) {
    const rows = [...new Set(seatsOf(plan, k).map((s) => s.row))].sort();
    assert.equal(sectors(seatsOf(plan, k)).length, 1, k);
    assert.equal(rows.at(-1) - rows[0] + 1, rows.length, k);
  }
  assert.ok(Object.keys(plan).every((k) => !/^face_(gauche|droite)-/.test(k)), 'plein centre laissé aux clients');
});

test('codes de section respectés ; GC déborde vers l’arrière seulement si plein', () => {
  const want = { F: /^face_(gauche|droite)$/, FD: /^face_droite$/, FG: /^face_gauche$/, FC: /^face_cote/, FCD: /^face_cote_droite$/, FCG: /^face_cote_gauche$/, GC: /^cote_/, GCD: /^cote_droit$/, GCG: /^cote_gauche$/, GCC: /^arriere/, GCCG: /^arriere_gauche$/, GCCD: /^arriere_droit$/ };
  for (const [k, re] of Object.entries(want)) {
    const s = seatsOf(optimizeAll(V, [G('a', { [k]: 20 })], {}, []), `a:${k}`);
    assert.equal(s.length, 20, k);
    assert.ok(s.every((x) => re.test(x.sector.id)), k);
  }
  assert.equal(placePart(V, 'GCCD', 40, new Set()).missing, 9);
  assert.equal(placePart(V, 'GC', 190, new Set()).missing, 0);
});

test('clients : centre face, même rang, 1er rang seulement en dernier recours', () => {
  const plan = optimizeAll(V, [G('a', { face: 40 }), G('c', { face: 4 }, 'client')], {}, []);
  assert.match(sectors(seatsOf(plan, 'a:face'))[0], /face_cote/);
  assert.match(sectors(seatsOf(plan, 'c:face'))[0], /^face_(gauche|droite)$/);
  assert.equal(new Set(seatsOf(plan, 'c:face').map((s) => s.row)).size, 1);
  const taken = new Set();
  let count = 0, front = 0;
  for (let i = 0; i < 70; i++) {
    const r = placePart(V, 'face', 4, taken, { type: 'client' });
    r.seats.forEach((s) => { taken.add(s.id); count++; if (s.row === 1) front++; });
    if (count <= 236) assert.equal(front, 0);
  }
  assert.equal(count, 280);
  assert.equal(placePart(V, 'face', 300, new Set()).missing, 20);
});

test('places fixes et condamnées jamais réutilisées ; remplissage aléatoire sans perte', () => {
  let s = 3;
  const r = (k) => ((s = (s * 48271) % 2147483647) % k);
  for (let t = 0; t < 12; t++) {
    const cap = { loge: 115, face: 275, cote: 235, balcon: 250 };
    const gs = [];
    for (let i = 0; i < 45; i++) {
      const c = CAT_KEYS[r(4)];
      const n = Math.min(cap[c], i < 6 ? 15 + r(50) : 1 + r(7));
      cap[c] -= n;
      if (n) gs.push(G(`g${i}`, { [c]: n }, i < 6 ? 'groupe' : 'client'));
    }
    const fixed = { 'face_gauche-3-4': 'x:face' };
    const blocked = ['cote_gauche-4-2'];
    const plan = optimizeAll(V, gs, fixed, blocked, {}, 50);
    assert.ok(!plan['face_gauche-3-4'] && !plan['cote_gauche-4-2']);
    for (const g of gs) for (const c of CAT_KEYS) assert.equal(seatsOf(plan, `${g.id}:${c}`).length, g.n[c]);
  }
});

test('lecture d’une liste libre et des codes', () => {
  const p = parseList(`groupe 1 : 65 personnes en gradin de côté ; 30 personnes en balcon ; 66 en face ; 35 en loges
École Jean Moulin 48 FCD, 6 gccg
Martin 4 loges 45€
CSE Airbus : loges 12, balcons 20
Collège Hugo
30 pers. en tribunes de côté
FC Nantes : 20 F, 12 FC + 5 fg
Lycée 2 : FD 10, GC 14
Mairie : 8 face côté gauche, 9 plein face droite, 7 côté arrière droit, 6 côté droit, 5 côté arrière
Mystère : 12 personnes
Oups : 10 FCD, 15`);
  assert.deepEqual(p.groups, [
    { name: 'groupe 1', n: { cote: 65, balcon: 30, face: 66, loge: 35 } },
    { name: 'École Jean Moulin', n: { FCD: 48, GCCG: 6 } },
    { name: 'Martin', n: { loge: 4 } },
    { name: 'CSE Airbus', n: { loge: 12, balcon: 20 } },
    { name: 'Collège Hugo', n: { cote: 30 } },
    { name: 'FC Nantes', n: { F: 20, FC: 12, FG: 5 } },
    { name: 'Lycée 2', n: { FD: 10, GC: 14 } },
    { name: 'Mairie', n: { FCG: 8, FD: 9, GCCD: 7, GCD: 6, GCC: 5 } },
    { name: 'Oups', n: { FCD: 10 } },
  ]);
  assert.deepEqual(p.errors, ['Mystère : 12 personnes', 'Oups : 10 FCD, 15']);
});

test('mots-clés : B, L, GF, GFC et leurs côtés', () => {
  const lu = (x) => parseList(x).groups[0];
  assert.deepEqual(lu('Club : 24 B, 5 L, 30 GFC, 12 GF').n, { balcon: 24, loge: 5, FC: 30, F: 12 });
  assert.deepEqual(lu('École 40 GFCD 6 gfg').n, { FCD: 40, FG: 6 });
  assert.deepEqual(lu('CM1 B 25 F'), { name: 'CM1 B', n: { F: 25 } });
  assert.deepEqual(lu("Centre : 12 b et 3 l").n, { balcon: 12, loge: 3 });
  assert.deepEqual(lu("Amis de l’école 24 B").n, { balcon: 24 });
  assert.deepEqual(parseList('Club 24 balcon\nX 65 personnes en gradin de côté').errors, []);
});

test('groupe de côté trop nombreux : il continue dans le face côté voisin, par le haut', () => {
  const gs = [G('a', { cote: 60 }), G('b', { cote: 60 }), G('c', { cote: 50 })];
  const plan = optimizeAll(V, gs, {}, CONDAMNEES);
  for (const g of gs) {
    const s = seatsOf(plan, `${g.id}:cote`);
    assert.equal(s.length, g.n.cote);
    assert.equal(new Set(s.map((x) => x.sector.side)).size, 1, 'jamais coupé entre deux côtés du chapiteau');
    const hauts = s.filter((x) => x.sector.id.startsWith('face_cote'));
    if (!hauts.length) continue;
    // Les rangs du haut sont pleins avant de descendre
    const bas = Math.min(...hauts.map((x) => x.row));
    for (let r = bas + 1; r <= 6; r++) assert.equal(hauts.filter((x) => x.row === r).length, hauts[0].sector.rows[r - 1]);
  }
  assert.ok(gs.some((g) => seatsOf(plan, `${g.id}:cote`).some((x) => x.sector.id.startsWith('face_cote'))));
  const seul = seatsOf(optimizeAll(V, [G('z', { cote: 100 })], {}, CONDAMNEES), 'z:cote');
  assert.deepEqual([seul.length, seul.filter((x) => x.cat === 'cote').length], [100, 89]);
  assert.ok(seul.filter((x) => x.cat === 'face').every((x) => x.row === 6 && x.no > 18 - 11));
});

test('balcons, groupes et anniversaires : dès le 6, balcons voisins, 4 et 5 ouverts en dernier', () => {
  const nums = (s) => [...new Set(s.map((x) => parseInt(x.sector.short, 10)))].sort((a, b) => a - b);
  const o = remplir('balcon', [20, 20, 14, 8], 'groupe');
  for (const s of Object.values(o)) {
    const l = nums(s);
    assert.equal(new Set(s.map((x) => x.sector.side)).size, 1);
    assert.equal(l.at(-1) - l[0], l.length - 1, 'balcons voisins');
    assert.ok(l[0] >= 6);
  }
  assert.ok(Object.values(o).filter((s) => nums(s)[0] === 6).length >= 1);
  const plein = remplir('balcon', [100, 92], 'groupe');
  assert.equal(Object.values(plein).flat().length, 192, 'tout le monde entre, 4 et 5 compris');
});

// Cas montré par le cirque : trois groupes remplissent le côté gauche et il manque quelques places
test('côté : chaque groupe reste d’un seul tenant, seul celui du haut déborde sur FC', () => {
  for (const tailles of [[28, 29, 33, 89], [30, 30, 30, 30, 30, 28], [25, 31, 40, 45, 38], [60, 60, 55], [22, 24, 26, 28, 30, 20, 18]]) {
    const d = S.addReservations(S.newSeance({ blocked: CONDAMNEES }), V, tailles.map((n, i) => ({ name: `g${i}`, source: 'groupe', n: { cote: n } }))).doc;
    const l = d.groups.map((g) => S.seatsOf(d, V, g.id));
    assert.deepEqual(l.map((x) => x.length), tailles);
    assert.deepEqual(l.map((x) => morceaux(x).length), tailles.map(() => 1), JSON.stringify(tailles) + d.groups.map((g) => S.whereText(S.seatsOf(d, V, g.id), V)).join(' / '));
    const fc = l.flat().filter((s) => s.cat === 'face');
    if (tailles.length === 4) assert.ok(fc.length <= Math.max(0, tailles.reduce((a, b) => a + b) - 178) + 6, `${fc.length} en FC`);
    assert.ok(fc.every((s) => s.row >= 5));
  }
});

test('côté : un ajout resserre les groupes déjà placés, sauf ceux qui sont arrivés', () => {
  let d = S.newSeance({ blocked: CONDAMNEES });
  for (const n of [89, 28, 29, 33]) d = S.addReservations(d, V, [{ name: `g${n}`, source: 'groupe', n: { cote: n } }]).doc;
  for (const g of d.groups) assert.equal(morceaux(S.seatsOf(d, V, g.id)).length, 1, S.whereText(S.seatsOf(d, V, g.id), V));
  let e = S.newSeance({ blocked: CONDAMNEES });
  for (const n of [28, 29]) e = S.addReservations(e, V, [{ name: `g${n}`, source: 'groupe', n: { cote: n } }]).doc;
  e = S.setHere(e, e.groups[0], 28);
  const avant = S.seatsOf(e, V, e.groups[0].id).map((s) => s.id).sort();
  for (const n of [89, 33]) e = S.addReservations(e, V, [{ name: `g${n}`, source: 'groupe', n: { cote: n } }]).doc;
  assert.deepEqual(S.seatsOf(e, V, e.groups[0].id).map((s) => s.id).sort(), avant);
});

test('côtés pris par les groupes : les clients de côté vont en face côté, d’un seul tenant', () => {
  const debut = (tailles) => S.addReservations(S.newSeance({ blocked: CONDAMNEES }), V, tailles.map((n, i) => ({ name: `g${i}`, source: 'groupe', n: { cote: n } }))).doc;
  const client = (d, n, line = 'cote', source = 'caisse') => { const r = S.addReservations(d, V, [{ name: 'c', source, n: { [line]: n } }]); return { d: r.doc, s: S.seatsOf(r.doc, V, r.groups[0].id) }; };
  // Peu de groupes : rien ne change
  assert.ok(client(debut([60]), 4).s.every((s) => s.cat === 'cote'));
  // Le cas du 29 décembre : 60 et 73 de côté, 45 places restantes
  let d = debut([60, 73]);
  assert.ok(S.stats(d, V).cats.cote.relais > 0);
  for (const [n, src] of [[4, 'caisse'], [2, 'fnac'], [5, 'site'], [11, 'caisse']]) {
    const r = client(d, n, 'cote', src); d = r.d;
    assert.ok(r.s.length === n && r.s.every((s) => s.sector.id.startsWith('face_cote') && s.row > 1), S.whereText(r.s, V));
    assert.equal(morceaux(r.s).length, 1);
  }
  // Un groupe, ou une section demandée par son code, reste de côté
  assert.ok(client(d, 3, 'GCG').s.concat(client(d, 3, 'GCD').s).every((s) => s.cat === 'cote'));
  assert.ok(client(d, 14, 'cote', 'groupe').s.every((s) => s.cat === 'cote'));
  // Réoptimiser garde la règle, même si les groupes sont déjà arrivés
  let e = d;
  for (const g of d.groups.slice(0, 2)) e = S.setHere(e, e.groups.find((x) => x.id === g.id), 5);
  for (const x of [d, e]) {
    const o = S.optimize(x, V).doc;
    for (const g of o.groups.slice(2)) assert.ok(S.seatsOf(o, V, g.id).every((s) => s.sector.id.startsWith('face_cote')), S.whereText(S.seatsOf(o, V, g.id), V));
  }
});

test('face presque pleine : les clients de côté restent de côté, et 50 places de face sont gardées', () => {
  let d = S.addReservations(S.newSeance({ blocked: CONDAMNEES }), V, [{ name: 'a', source: 'groupe', n: { cote: 60 } }, { name: 'b', source: 'groupe', n: { cote: 60 } }]).doc;
  const libres = () => V.seats.filter((s) => s.cat === 'face' && s.row > 1 && !d.seats[s.id] && !d.blocked.includes(s.id)).length;
  let enFace = 0, deCote = 0;
  d = S.addReservations(d, V, [{ name: 'f', source: 'groupe', n: { F: 100 } }]).doc;
  for (let i = 0; i < 28; i++) {
    const r = S.addReservations(d, V, [{ name: `c${i}`, source: 'caisse', n: { cote: 4 } }]);
    d = r.doc; r.lost && assert.equal(S.stats(d, V).cats.cote.free < 4, true);
    const s = S.seatsOf(d, V, r.groups[0].id);
    if (s.length && s[0].cat === 'face') enFace++; else if (s.length) deCote++;
  }
  assert.ok(enFace > 0 && deCote > 0 && libres() >= 50, `${enFace} ${deCote} ${libres()}`);
  assert.equal(S.stats(d, V).cats.cote.relais < 4, true);
});
