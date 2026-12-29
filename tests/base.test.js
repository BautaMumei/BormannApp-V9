// Fait tourner le vrai script SQL dans un PostgreSQL embarqué, avec le même rôle « anon » que Supabase.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { Magasin, comparer, composer } from '../src/core/moteur.js';
import * as S from '../src/core/seance.js';
import { getVenue } from '../src/core/venue.js';

const V = getVenue();
const db = new PGlite({ extensions: { pgcrypto } });
const sql = fs.readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8');
await db.exec('create role anon nologin; create role authenticated nologin;');
await db.exec(sql);
await db.exec(sql); // relançable
await db.exec('grant usage on schema public to anon; set role anon;');
const rpc = async (nom, args) => {
  const k = Object.keys(args);
  const { rows } = await db.query(`select public.bormann_${nom}(${k.map((x, i) => `${x} => $${i + 1}`).join(', ')}) r`, Object.values(args));
  return rows[0].r;
};
let jeton;
const appareil = (extra = {}) => {
  const conflits = [];
  const m = new Magasin({ distant: { ecrire: (lot) => rpc('ecrire', { jeton, lot }), lire: (depuis) => rpc('lire', { jeton, depuis }), ...extra }, surConflit: (c) => conflits.push(c) });
  m.conflits = conflits;
  return m;
};

test('sans jeton, rien n’est lisible ; le code ouvre une session', async () => {
  for (const t of ['fiches', 'places', 'equipe', 'sessions']) await assert.rejects(db.query(`select * from bormann.${t}`), /permission denied/);
  await assert.rejects(rpc('lire', { jeton: 'x', depuis: 0 }), /session_expiree/);
  await assert.rejects(rpc('ecrire', { jeton: 'x', lot: [] }), /session_expiree/);
  await assert.rejects(db.query("select bormann.nouvelle_session('x')"), /permission denied/);
  assert.equal((await rpc('creer_equipe', { code: 'court', poste: '' })).erreur, 'code_court');
  jeton = (await rpc('creer_equipe', { code: 'chapiteau rouge', poste: 'Bureau' })).jeton;
  assert.match(jeton, /^[0-9a-f]{64}$/);
  assert.equal((await rpc('creer_equipe', { code: 'autre code long', poste: '' })).erreur, 'deja_cree');
  assert.equal((await rpc('entrer', { code: 'mauvais code', poste: '' })).erreur, 'code_faux');
  assert.ok((await rpc('entrer', { code: ' chapiteau rouge ', poste: 'Accueil' })).jeton);
});

test('deux appareils : synchronisation, place refusée en double, champs fusionnés', async () => {
  const a = appareil(), b = appareil();
  const s0 = S.newSeance({ date: '2027-01-02', time: '15:00' });
  a.agir(comparer(null, S.addReservations(s0, V, [{ name: 'Martin', source: 'site', n: { face: 4 } }]).doc));
  await a.synchroniser(); await b.synchroniser();
  const da = composer(a.vue, s0.id), dbx = composer(b.vue, s0.id);
  assert.deepEqual(da, dbx);
  assert.equal(Object.keys(da.seats).length, 4);
  // Les deux placent quelqu'un au même endroit sans s'être vus
  a.agir(comparer(da, S.addReservations(da, V, [{ name: 'Alice', source: 'caisse', n: { loge: 5 } }]).doc));
  b.agir(comparer(dbx, S.addReservations(dbx, V, [{ name: 'Bob', source: 'caisse', n: { loge: 5 } }]).doc));
  await Promise.all([a.synchroniser(), b.synchroniser()]);
  await a.synchroniser(); await b.synchroniser(); await a.synchroniser();
  assert.equal(a.conflits.length + b.conflits.length, 1);
  const fa = composer(a.vue, s0.id);
  assert.deepEqual(fa, composer(b.vue, s0.id));
  assert.equal(fa.groups.length, 2, 'le lot refusé ne laisse aucune trace');
  // Accueil et caisse modifient la même réservation, sur deux champs différents
  const m = fa.groups.find((g) => g.name === 'Martin');
  a.agir(comparer(fa, S.setHere(fa, m, 4)));
  b.agir(comparer(fa, S.setPay(fa, m, 'place')));
  await Promise.all([a.synchroniser(), b.synchroniser()]); await a.synchroniser(); await b.synchroniser();
  const g = composer(a.vue, s0.id).groups.find((x) => x.id === m.id);
  assert.deepEqual([g.here, g.pay], [4, 'place']);
  assert.deepEqual(composer(a.vue, s0.id), composer(b.vue, s0.id));
});

test('coupure réseau : la file attend, puis part une seule fois', async () => {
  let coupe = true, perdu = true;
  const a = appareil({ ecrire: async (lot) => {
    if (coupe) throw new Error('réseau');
    const r = await rpc('ecrire', { jeton, lot });
    if (perdu) { perdu = false; throw new Error('réponse perdue'); }
    return r;
  } });
  const s0 = S.newSeance({ date: '2027-01-03' });
  const plein = S.addReservations(s0, V, [{ name: 'Durand', source: 'site', n: { cote: 6 } }]).doc;
  a.agir(comparer(null, plein));
  await a.synchroniser();
  assert.equal(a.statut, 'hors_ligne');
  assert.equal(composer(a.vue, s0.id).groups.length, 1, 'visible tout de suite');
  coupe = false;
  await a.synchroniser(); // écrit, mais la réponse se perd
  assert.equal(a.file.length, 1);
  await a.synchroniser();
  assert.deepEqual([a.file.length, a.conflits.length, a.statut], [0, 0, 'en_ligne']);
  assert.equal(Object.keys(composer(a.vue, s0.id).seats).length, 6);
});

test('corbeille, rétablissement et effacement définitif', async () => {
  const a = appareil(), b = appareil();
  a.agir([{ op: 'poser', id: 'art1', type: 'article', patch: { nom: 'Popcorn' } }]);
  await a.synchroniser();
  a.agir([{ op: 'effacer', id: 'art1', type: 'article' }]);
  await a.synchroniser(); await b.synchroniser();
  assert.equal(b.vue.fiches.art1.supprimee, true);
  b.agir([{ op: 'poser', id: 'art1', type: 'article', patch: { nom: 'x' } }]);
  await b.synchroniser();
  assert.deepEqual(b.conflits, ['supprimee']);
  b.agir([{ op: 'poser', id: 'art1', type: 'article', patch: {}, retablir: true }]);
  await b.synchroniser(); await a.synchroniser();
  assert.deepEqual([a.vue.fiches.art1.supprimee, a.vue.fiches.art1.data.nom], [false, 'Popcorn']);
  a.agir([{ op: 'effacer', id: 'art1', type: 'article' }, { op: 'purger', id: 'art1', type: 'article' }]);
  await a.synchroniser(); await b.synchroniser();
  assert.equal(b.vue.fiches.art1, undefined);
  const j = await rpc('journal', { jeton, combien: 500 });
  assert.ok(j.length > 5 && !JSON.stringify(j).includes('Martin') && !JSON.stringify(j).includes('Popcorn'), 'le journal ne contient aucun nom');
});

test('gestion : invisible et refusée sans le deuxième code', async () => {
  const autre = (await rpc('entrer', { code: 'chapiteau rouge', poste: 'Caisse' })).jeton;
  assert.equal((await rpc('ouvrir_gestion', { jeton, code: 'chapiteau rouge' })).erreur, 'code_identique');
  assert.equal((await rpc('ouvrir_gestion', { jeton, code: 'coffre bleu 7' })).ok, true);
  const poser = (j, id, type, patch) => rpc('ecrire', { jeton: j, lot: [{ op: 'poser', id, type, patch }] });
  assert.ok((await poser(jeton, 'cl1', 'client', { titre: 'Client Secret', adresse: '1 rue X' })).ok);
  assert.equal((await poser(autre, 'cl2', 'client', { titre: 'x' })).erreur, 'gestion');
  assert.equal((await poser(autre, 'cl1', 'article', { titre: 'ruse' })).erreur, 'gestion', 'changer de type ne contourne rien');
  for (const op of ['effacer', 'purger']) assert.equal((await rpc('ecrire', { jeton: autre, lot: [{ op, id: 'cl1', type: 'article' }] })).erreur, 'gestion');
  const vu = await rpc('lire', { jeton: autre, depuis: 0 });
  assert.ok(!JSON.stringify(vu).includes('Secret') && vu.gestion === false && vu.gestion_prete);
  assert.equal((await rpc('ouvrir_gestion', { jeton: autre, code: 'faux faux faux' })).erreur, 'code_faux');
  // Sur l'appareil : tout arrive à l'ouverture, tout disparaît à la fermeture
  const m = appareil({ ecrire: (lot) => rpc('ecrire', { jeton: autre, lot }), lire: (depuis) => rpc('lire', { jeton: autre, depuis }) });
  await m.synchroniser(); assert.equal(m.vue.fiches.cl1, undefined);
  await rpc('ouvrir_gestion', { jeton: autre, code: 'coffre bleu 7' }); await m.gestion(true);
  assert.equal(m.vue.fiches.cl1.data.titre, 'Client Secret');
  await rpc('fermer_gestion', { jeton: autre }); await m.gestion(false);
  assert.deepEqual([m.vue.fiches.cl1, m.vue.gestion], [undefined, false]);
});

test('factures : numéros sans trou, figées, chaînées ; essai et réel séparés', async () => {
  const poser = (id, type, patch) => rpc('ecrire', { jeton, lot: [{ op: 'poser', id, type, patch }] });
  await poser('en1', 'entite', { titre: 'Cirque Test', adresse: '2 rue Y', siren: '123456789', mode: 'Réel', prefixe: 'F' });
  const f = { client: 'cl1', entite: 'en1', genre: 'facture', datePrestation: '2027-01-02', lignes: [{ t: 'Spectacle', q: 1, pu: 100, tva: 10 }] };
  for (const id of ['f1', 'f2', 'f3']) await poser(id, 'facture', f);
  await poser('f4', 'facture', { ...f, lignes: [] });
  assert.equal((await rpc('emettre', { jeton, facture: 'f4' })).erreur, 'incomplet');
  const n = [];
  for (const id of ['f2', 'f1', 'f1', 'f3']) n.push((await rpc('emettre', { jeton, facture: id })).numero);
  const an = new Date().getFullYear();
  assert.deepEqual(n, [`F${an}-0001`, `F${an}-0002`, `F${an}-0002`, `F${an}-0003`]);
  for (const lot of [[{ op: 'poser', id: 'f1', type: 'facture', patch: { lignes: [] } }], [{ op: 'effacer', id: 'f1', type: 'facture' }], [{ op: 'purger', id: 'f1', type: 'facture' }]]) assert.equal((await rpc('ecrire', { jeton, lot })).conflit, 'facture_emise');
  assert.equal((await poser('f9', 'facture', { ...f, numero: 'F-faux' })).erreur, 'lot_invalide');
  assert.equal((await poser('en1', 'entite', { titre: 'Nouveau nom' })).ok, true);
  const l = Object.fromEntries((await rpc('lire', { jeton, depuis: 0 })).fiches.map((x) => [x.id, x.data]));
  assert.equal(l.f1.vendeur.titre, 'Cirque Test', 'copie figée du vendeur');
  assert.deepEqual([l.f1.precedente, l.f3.precedente], [l.f2.empreinte, l.f1.empreinte]);
  await poser('en2', 'entite', { titre: 'Essai', adresse: 'z', siren: '1', mode: 'Essai' });
  await poser('f5', 'facture', { ...f, entite: 'en2' });
  assert.equal((await rpc('emettre', { jeton, facture: 'f5' })).numero, `ESSAI-F${an}-0001`);
  await poser('a1', 'facture', { ...f, genre: 'avoir', origine: 'f4' });
  assert.equal((await rpc('emettre', { jeton, facture: 'a1' })).erreur, 'origine');
});

test('lien client : seulement ce plan, sans noms, et rien n’est remplacé', async () => {
  const poser = (id, type, patch) => rpc('ecrire', { jeton, lot: [{ op: 'poser', id, type, patch }] });
  await poser('ev1', 'evenement', { titre: 'Gala', date: '2027-02-01', pax: 80, tarif: 9000, contact: 'Secret', plan: { objets: [{ id: 'o1', t: 'ronde', groupe: 'Famille Secret' }] } });
  const { cle } = await rpc('inviter', { jeton, evenement: 'ev1', jours: 14 });
  const r = await rpc('client_lire', { cle });
  assert.deepEqual([r.titre, r.pax, r.plan.objets[0].t], ['Gala', 80, 'ronde']);
  assert.ok(!/Secret|9000/.test(JSON.stringify(r)));
  assert.equal((await rpc('client_ecrire', { cle, plan: { objets: [] }, note: 'Merci' })).ok, true);
  assert.equal((await rpc('client_ecrire', { cle, plan: { x: 'a'.repeat(210000) }, note: '' })).erreur, 'plan_invalide');
  await assert.rejects(rpc('lire', { jeton: cle, depuis: 0 }), /session_expiree/);
  const d = (await rpc('lire', { jeton, depuis: 0 })).fiches.find((x) => x.id === 'ev1').data;
  assert.deepEqual([d.plan.objets.length, d.planClient.objets.length, d.noteClient], [1, 0, 'Merci']);
  await rpc('inviter', { jeton, evenement: 'ev1', jours: 0 });
  assert.equal((await rpc('client_lire', { cle })).erreur, 'lien_ferme');
});

test('trop d’essais bloque, changer le code déconnecte les autres', async () => {
  const autre = (await rpc('entrer', { code: 'chapiteau rouge', poste: 'Caisse' })).jeton;
  assert.equal((await rpc('changer_code', { jeton, ancien: 'non non non', nouveau: 'nouveau code' })).erreur, 'code_faux');
  assert.equal((await rpc('changer_code', { jeton, ancien: 'chapiteau rouge', nouveau: 'piste dorée 13' })).ok, true);
  await assert.rejects(rpc('lire', { jeton: autre, depuis: 0 }), /session_expiree/);
  assert.ok(await rpc('lire', { jeton, depuis: 0 }));
  let r;
  for (let i = 0; i < 16; i++) r = await rpc('entrer', { code: `essai numero ${i}`, poste: '' });
  assert.equal(r.erreur, 'patience');
  assert.equal((await rpc('entrer', { code: 'piste dorée 13', poste: '' })).erreur, 'patience');
});
