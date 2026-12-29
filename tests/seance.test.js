import test from 'node:test';
import assert from 'node:assert/strict';
import { getVenue } from '../src/core/venue.js';
import * as S from '../src/core/seance.js';
import { appliquer, comparer, composer, vide } from '../src/core/moteur.js';
import { backup, cleanSeance, decodeDoc, encodeDoc, restaurer } from '../src/core/stockage.js';

const V = getVenue();
const base = () => S.addReservations(S.newSeance({ date: '2026-12-27', time: '15:00' }), V, [
  { name: 'École', source: 'groupe', n: { FCD: 40 } },
  { name: 'Martin', source: 'fnac', n: { face: 4 } },
  { name: 'Durand', source: 'site', n: { loge: 3 } },
  { name: 'Petit', source: 'site', n: { cote: 5 } },
]).doc;
const by = (d, name) => d.groups.find((g) => g.name === name);

test('réservé, payé, attribué, arrivé et installé sont comptés séparément', () => {
  let d = base();
  d = S.setHere(d, by(d, 'Martin'), 3);
  d = S.setHere(d, by(d, 'Durand'), 3);
  d = S.setSeated(d, by(d, 'Durand'), true);
  d = S.setPay(d, by(d, 'Durand'), 'place');
  d = S.addReservations(d, V, [{ name: 'Sans place', source: 'site', n: { balcon: 2 } }], { place: false }).doc;
  const s = S.stats(d, V);
  assert.deepEqual([s.reserved, s.revendeur, s.site, s.groupe, s.caisse], [54, 4, 10, 40, 0]);
  assert.deepEqual([s.avance, s.place, s.non], [4, 3, 47]);
  assert.deepEqual([s.assigned, s.missing, s.here, s.seated, s.expected], [52, 2, 6, 3, 48]);
  assert.equal(s.free, 906 - 52);
  assert.equal(S.stats(S.placeMissing(d, V), V).missing, 0);
});

test('aucune place libérée avant le début ; arrivée partielle et rétablissement ensuite', () => {
  let d = base();
  d = S.setHere(d, by(d, 'Petit'), 2);
  assert.ok(S.release(d, V, by(d, 'Durand')).error);
  d = { ...d, etat: 'en_cours' };
  const a = S.release(d, V, by(d, 'Petit'));
  assert.equal(a.freed, 3);
  assert.equal(S.seatsOf(a.doc, V, by(d, 'Petit').id).length, 2);
  const s = S.stats(a.doc, V);
  assert.deepEqual([s.absent, s.missing], [3, 0]);
  const back = S.restore(a.doc, V, by(a.doc, 'Petit'));
  assert.equal(S.seatsOf(back, V, by(d, 'Petit').id).length, 5);
});

test('réoptimiser ne bouge ni les arrivés ni les verrouillés', () => {
  let d = base();
  d = S.setHere(d, by(d, 'Martin'), 1);
  const before = S.whereText(S.seatsOf(d, V, by(d, 'Martin').id), V);
  const r = S.optimize(d, V);
  assert.equal(r.kept, 1);
  assert.equal(S.whereText(S.seatsOf(r.doc, V, by(d, 'Martin').id), V), before);
});

test('lien et sauvegarde rendent la même séance ; les séances V4 sont reprises', () => {
  let d = base();
  d = S.setHere({ ...d, etat: 'en_cours' }, by(d, 'Martin'), 2);
  d = S.release(d, V, by(d, 'Petit')).doc;
  const e = decodeDoc(encodeDoc(d));
  assert.deepEqual(S.stats(e, V), S.stats(d, V));
  assert.deepEqual([e.date, e.time, e.etat], ['2026-12-27', '15:00', 'en_cours']);
  const etat = appliquer(vide(), comparer(null, d));
  const neuf = appliquer(vide(), restaurer(vide(), backup(etat)));
  assert.deepEqual(composer(neuf, d.id), composer(etat, d.id));
  assert.equal(restaurer(etat, backup(etat)).length, 0, 'rien n’est écrasé');
  assert.throws(() => restaurer(etat, '{"a":1}'));
  const old = cleanSeance({ id: 'x', title: 'V4', updated: 1, opts: { avoidRows: 1, miroir: true }, blocked: [], seats: { 'loge-1-1-1': 'g:loge', inconnue: 'g:loge' }, groups: [{ id: 'g', num: 1, name: 'A', type: 'groupe', n: { loge: 1 }, arrived: true, locked: false }] });
  assert.equal(old.groups[0].here, 1);
  assert.deepEqual(Object.keys(old.seats), ['loge-1-1-1']);
});

test('changer le nombre de personnes garde un groupe arrivé en place', () => {
  let d = base();
  d = S.setHere(d, by(d, 'École'), 40);
  const before = new Set(S.seatsOf(d, V, by(d, 'École').id).map((s) => s.id));
  d = S.editReservation(d, V, by(d, 'École'), { n: { FCD: 36 } });
  const after = S.seatsOf(d, V, by(d, 'École').id);
  assert.equal(after.length, 36);
  assert.ok(after.every((s) => before.has(s.id)));
  assert.equal(by(d, 'École').here, 36);
});
