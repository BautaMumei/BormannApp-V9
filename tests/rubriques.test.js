import test from 'node:test';
import assert from 'node:assert/strict';
import { getVenue } from '../src/core/venue.js';
import * as S from '../src/core/seance.js';
import { agenda, aCommander, conflits, grilleMois, lundi } from '../src/core/activites.js';
import { estimer, frequentation, lireTarifs, mouvements, semaineDe, totaliser } from '../src/core/finances.js';
import { enLignes, importer, interpreter, rapprocher } from '../src/core/importpdf.js';
import { ABORDS, LIEU, hallHabituel, cadre, coursivesHabituelles, espaceDe, nettoyer, MODELES, capacite, detailZone, echelle, metre, numeroter, objet, planVide } from '../src/core/amenagement.js';
import { CONDAMNEES, dates, materialiser, prevu, programme, reglagesSpectacle } from '../src/core/programme.js';
import * as C from '../src/core/commerce.js';
import * as P from '../src/core/personnel.js';
import * as T from '../src/core/technique.js';
import { demo } from '../src/core/demo.js';
import { appliquer, comparer, composerTout, vide } from '../src/core/moteur.js';

const V = getVenue();
const liste = (o) => (t) => o[t] || [];
const page = (rows, xs) => enLignes(rows.flatMap((r, i) => r.map((t, j) => ({ t, x: xs[j], y: 700 - i * 14, w: t.length * 5 }))).filter((m) => m.t));

test('PDF en tableau : revendeur, date, une ligne par billet, annulation, total ignoré', () => {
  const l = [...page([['FNAC SPECTACLES - Cirque', 'Dimanche 3 janvier 2027 à 15h00']], [40, 300]),
    ...page([['Commande', 'Nom', 'Prénom', 'Catégorie', 'Qté', 'Montant'], ['A100', 'FICTIF', 'Anne', 'Tribune de face', '1', '35,00 €'], ['A100', 'FICTIF', 'Anne', 'Tribune de face', '1', '35,00 €'],
      ['A101', 'INVENTE', 'Paul', 'Loge', '4', '180,00 €'], ['A102', 'TEST', 'Léa', 'Balcon ANNULÉ', '2', '30,00 €'], ['Total', '', '', '', '8', '280,00 €']], [40, 100, 180, 250, 380, 430]).map((x) => x)];
  const r = interpreter(l);
  assert.deepEqual([r.source, r.date, r.heure], ['fnac', '2027-01-03', '15:00']);
  assert.deepEqual(r.rows.map((x) => [x.ref, x.nom, x.n, x.cat, x.montant, x.annule]), [['A100', 'Anne FICTIF', 2, 'face', 70, false], ['A101', 'Paul INVENTE', 4, 'loge', 180, false], ['A102', 'Léa TEST', 2, 'balcon', 30, true]]);
});

test('réimport : pas de doublon, arrivées et places gardées, rien de supprimé', () => {
  const rows = [{ nom: 'A', ref: '1', n: 2, cat: 'face', montant: null, note: '' }, { nom: 'B', ref: '2', n: 4, cat: 'loge', montant: null, note: '' }, { nom: 'C', ref: '3', n: 3, cat: 'cote', montant: null, note: '' }];
  let d = S.newSeance({ date: '2027-01-03' });
  d = importer(d, V, rapprocher(d, rows, 'fnac').lignes, 'fnac').doc;
  assert.equal(d.groups.length, 3);
  d = S.setHere(d, d.groups[0], 2);
  const places = S.whereText(S.seatsOf(d, V, d.groups[0].id), V);
  const r = rapprocher(d, [rows[0], { ...rows[1], n: 5 }, { nom: 'D', ref: '4', n: 1, cat: 'face', montant: null, note: '' }], 'fnac');
  assert.deepEqual(r.lignes.map((x) => x.etat), ['identique', 'modifie', 'nouveau']);
  assert.deepEqual(r.disparues.map((g) => g.name), ['C']);
  d = importer(d, V, r.lignes, 'fnac').doc;
  assert.equal(d.groups.length, 4);
  assert.equal(d.groups[0].here, 2);
  assert.equal(S.whereText(S.seatsOf(d, V, d.groups[0].id), V), places);
  assert.equal(S.sum(d.groups[1].n), 5);
});

test('recettes : non payé jamais compté comme encaissé, commissions et absents', () => {
  let d = S.addReservations(S.newSeance({ date: '2027-01-03' }), V, [{ name: 'A', source: 'fnac', n: { face: 2 } }, { name: 'B', source: 'site', n: { loge: 2 } }, { name: 'C', source: 'caisse', n: { balcon: 1 }, montant: 10 }]).doc;
  d = S.release({ ...S.setHere(d, d.groups[1], 1), etat: 'en_cours' }, V, S.setHere(d, d.groups[1], 1).groups[1]).doc;
  const t = totaliser(mouvements([d], liste({ atelier: [{ date: '2027-01-03', statut: 'Confirmé', tarif: 100, acompte: 30, paiement: 'Acompte versé' }, { date: '2027-01-03', statut: 'Annulé', tarif: 500, paiement: 'Payé' }], vente: [{ date: '2027-01-03', genre: 'Popcorn', tarif: 5 }] }), lireTarifs({ tarifs: { data: { commissions: { fnac: 10 } } } })));
  assert.deepEqual(t, { brut: 70 + 45 + 10 + 100 + 5, rembourse: 0, commission: 7, encaisse: 63 + 10 + 30 + 5, reste: 45 + 70 });
  assert.equal(semaineDe('2027-01-03'), '2026, semaine 53');
});

test('calendrier : conflits de personnes et de matériel, grille', () => {
  const e = agenda(liste({ atelier: [{ id: 'a', titre: 'A', date: '2027-01-04', debut: '10:00', fin: '12:00', personnes: ['Zoé'] }, { id: 'c', titre: 'C', date: '2027-01-04', debut: '12:00', personnes: ['zoe'] }], silvanout: [{ id: 'b', titre: 'B', date: '2027-01-04', debut: '11:00', personnes: ['zoe '], materiel: ['Sono'] }], animal: [{ id: 'x', titre: 'Cheval' }], soin: [{ id: 's', animal: 'x', titre: 'Vaccin', date: '2026-01-04', rappel: '2027-01-04' }] }), []);
  assert.deepEqual(conflits(e).map((c) => [c.a.titre, c.b.titre]), [['A', 'B'], ['B', 'C']]);
  assert.ok(e.some((x) => x.titre === 'Rappel, Cheval : Vaccin'));
  assert.equal(lundi('2027-01-03'), '2026-12-28');
  assert.ok(grilleMois('2027-01-15').includes('2027-01-31'));
  assert.equal(aCommander([{ quantite: 2, seuil: 2 }, { quantite: 3, seuil: 2 }, { quantite: 0 }]).length, 1);
});

test('aménagement : capacités et numérotation', () => {
  assert.equal(capacite(V, planVide()).total, 906);
  const d = capacite(V, MODELES['Dîner-spectacle'](V));
  assert.ok(d.total > 200 && d.total < 450, String(d.total));
  const g = V.parCode.FDA1.sector, z = (l) => detailZone(g, l, planVide());
  assert.deepEqual(z([1, 3, 5]), { couverts: 12 + 10 + 12, sieges: 0 });
  assert.deepEqual(z([5]), { couverts: 12, sieges: 10 + 12 + 12 + 10 }, 'tables au rang E seulement');
  assert.deepEqual(z([1]), { couverts: 12, sieges: 12 + 10 + 10 + 12 });
  assert.deepEqual(z('sieges'), { couverts: 0, sieges: 66 });
  assert.ok(Math.abs(echelle(333) / metre() - 16) < 0.05, 'chapiteau de 32 m');
  const p = numeroter({ ...planVide(), objets: [objet('ronde', 0, 2), objet('bar', 0, 0), objet('rect', 0, -2)] });
  assert.deepEqual(p.objets.map((o) => o.nom), ['Table 2', '', 'Table 1']);
  assert.equal(new Set(p.objets.map((o) => o.id)).size, 3);
});

test('démonstration : cohérente, estimation seulement avec assez d’historique', () => {
  const docs = composerTout(appliquer(vide(), demo(V)));
  assert.equal(docs.length, 6);
  const f = frequentation(docs, 896);
  assert.equal(f.seances.length, 4);
  assert.ok(f.total.presence > 0.5 && f.total.presence < 1);
  const jour = docs.find((d) => d.date === S.today());
  assert.ok(estimer(jour, docs).venus > 0);
  assert.equal(estimer(jour, [jour]), null);
  assert.deepEqual(comparer(jour, jour), []);
});

test('programme ARBRE : dates du site, règle ensuite, création à la première modification', () => {
  const l = dates(), iso = l.map((x) => x.date);
  assert.equal(new Set(iso).size, iso.length);
  assert.ok(iso.includes('2026-12-30') && !iso.includes('2027-01-20'), 'le site fait foi');
  assert.ok(iso.every((d) => new Date(`${d}T12:00`).getDay() !== 1), 'jamais le lundi');
  assert.ok(prevu('2027-10-26') && !prevu('2027-10-12') && prevu('2027-11-11') && iso.at(-1) <= '2028-07-31' && iso.at(-1) > '2028-07-25');
  const etat = vide(), p = programme(reglagesSpectacle(etat));
  const d = composerTout(etat, p).find((x) => x.date === '2027-01-03');
  assert.equal(S.stats(d, V).cap, 115 + 458 + 192);
  const n = S.addReservations(d, V, [{ name: 'A', source: 'site', n: { loge: 2 } }]).doc;
  const e2 = appliquer(etat, materialiser(etat, comparer(d, n))), tous = composerTout(e2, p);
  assert.equal(tous.length, p.length, 'pas de doublon');
  assert.equal(tous.find((x) => x.id === d.id).groups.length, 1);
  assert.equal(tous.find((x) => x.id === d.id).blocked.length, CONDAMNEES.length);
  assert.deepEqual(e2.fiches[d.id].data, { programme: true }, 'seul le changement est enregistré');
  // Une nouvelle condamnation par défaut ne ferme pas une place occupée
  const pris = Object.keys(n.seats)[0], e3 = appliquer(e2, [{ op: 'poser', id: 'spectacle', type: 'reglages', patch: { blocked: [...CONDAMNEES, pris, 'balcon-2G-1-1'] } }]);
  const b3 = composerTout(e3, programme(reglagesSpectacle(e3))).find((x) => x.id === d.id).blocked;
  assert.ok(!b3.includes(pris) && b3.includes('balcon-2G-1-1'));
  assert.equal(composerTout(appliquer(e2, [{ op: 'poser', id: d.id, type: 'seance', patch: { annulee: true } }]), p).length, p.length - 1);
});

test('condamner une place, un rang ou une zone', () => {
  let d = S.newSeance();
  const s = V.parCode.FDB3;
  d = S.toggleBlocked(d, s, 'rang').doc; assert.equal(d.blocked.length, 12);
  d = S.toggleBlocked(d, s, 'zone').doc; assert.equal(d.blocked.length, 66);
  d = S.toggleBlocked(d, s, 'zone').doc; assert.equal(d.blocked.length, 0);
});

test('une grosse réservation de revendeur se place comme un groupe', () => {
  const d = S.addReservations(S.newSeance(), V, [{ name: 'CE', source: 'fnac', n: { cote: 29 } }, { name: 'B', source: 'fnac', n: { cote: 3 } }]).doc;
  assert.deepEqual(d.groups.map((g) => g.type), ['groupe', 'client']);
});

test('événement : pont, espaces choisis, plan reçu d’un client nettoyé', () => {
  const p = planVide(), base = capacite(V, p).total;
  assert.equal(capacite(V, { ...p, pont: { largeur: 2 } }).total, base - 20, 'loges 6 et 7 retirées');
  const o = coursivesHabituelles(LIEU);
  assert.ok(o.every((x) => espaceDe(x, LIEU) === 'coursives'));
  assert.ok(o.filter((x) => x.t === 'traiteur').every((x) => x.x < 0) && o.filter((x) => x.t !== 'traiteur').every((x) => x.x > 0), 'traiteurs à gauche, vestiaire à droite');
  const q = { ...p, objets: [objet('ronde', LIEU.hall.x, LIEU.hall.y)] };
  assert.equal(capacite(V, q).objets, 0, 'le hall n’est pas utilisé');
  assert.equal(capacite(V, { ...q, espaces: ['chapiteau', 'hall'] }).objets, 8);
  assert.equal(capacite(V, { ...q, espaces: ['hall'] }).total, 8, 'chapiteau non utilisé');
  assert.ok(cadre(['chapiteau', 'hall', 'terrain2'], LIEU).w > cadre(['chapiteau'], LIEU).w);
  const s = nettoyer({ loge: 1e9, espaces: ['hall', 'cave'], zones: { 'loge-1': 'tables', face_gauche: [1, 9], x: { a: 1 } }, objets: [{ t: 'ronde', x: 'NaN', w: -5, nom: 'a'.repeat(500) }, { t: 'constructor' }, null, 5] });
  assert.deepEqual([s.loge, s.espaces, s.zones, s.objets.length, s.objets[0].x, s.objets[0].nom.length], [12, ['hall'], { 'loge-1': 'tables' }, 1, 0, 60]);
  assert.deepEqual(nettoyer(null).objets, []);
});

test('plan du site : hall meublé, SAS, coursives, rien ne se chevauche', () => {
  const m = hallHabituel(LIEU);
  assert.ok(m.length > 20 && m.every((o) => espaceDe(o, LIEU) === 'hall'));
  const petit = { ...LIEU, hall: { ...LIEU.hall, w: 34, h: 17 } };
  assert.ok(Math.abs(hallHabituel(petit)[0].h - m[0].h * (17 / 34.5)) < 0.02, 'le mobilier suit la taille du hall');
  const r = ['sas', 'hall', 'annexe', 'terrain1', 'terrain2'].map((k) => LIEU[k]).concat(ABORDS.batiments.map((b) => ({ ...b, x: b.x + b.w / 2, y: b.y + b.h / 2 })));
  for (const a of r) for (const b of r) if (a !== b) assert.ok(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 - 0.3 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2 - 0.3, `${a.nom} et ${b.nom}`);
  assert.equal(nettoyer({ objets: m }).objets.length, m.length);
  assert.equal(capacite(V, { ...planVide(), espaces: ['abords'] }).total, 0);
});

test('commerce : TVA par taux, acompte, solde, avoir, jamais compté deux fois', () => {
  const ent = { id: 'e', titre: 'X', mode: 'Réel' };
  const devis = { id: 'dv', numero: 'D1', client: 'c', entite: 'e', statut: 'Accepté', source: { type: 'evenement', id: 'ev' }, remise: 10, lignes: [{ t: 'a', q: 3, pu: 33.33, tva: 20, r: 0 }, { t: 'b', q: 80, pu: 45.5, tva: 10, r: 5 }, { t: 'c', q: 1, pu: 0.05, tva: 5.5 }] };
  const c = C.calcul(devis);
  assert.equal(c.ttc, C.r2(c.ht + c.tva)); assert.equal(c.taux.length, 3);
  const ac = { ...C.factureAcompte(devis, 30), id: 'f1', numero: 'F2027-0001', emise: '2027-01-02', echeance: '2027-01-01' };
  assert.ok(Math.abs(C.calcul(ac).ttc - c.ttc * 0.3) < 0.03);
  const fin = { ...C.factureFinale(devis, [ac]), id: 'f2', numero: 'F2027-0002', emise: '2027-02-02', echeance: '2099-01-01' };
  assert.ok(Math.abs(C.calcul(ac).ttc + C.calcul(fin).ttc - c.ttc) < 0.03, 'acompte + solde = devis');
  const regl = [{ id: 'r', facture: 'f1', date: '2027-01-05', montant: 500 }];
  const L = (x) => liste({ entite: [ent], devis: [devis], facture: x, reglement: regl, evenement: [{ id: 'ev', date: '2027-02-01', statut: 'Confirmé', tarif: 9999, acompte: 1000, paiement: 'Acompte versé' }] });
  const m = totaliser(mouvements([], L([ac, fin]), lireTarifs({})));
  assert.ok(Math.abs(m.brut - c.ttc) < 0.03, 'le tarif de la fiche n’est pas ajouté'); assert.equal(m.encaisse, 500);
  assert.ok(Math.abs(totaliser(mouvements([], L([]), lireTarifs({}))).brut - c.ttc) < 0.01, 'devis accepté, rien de facturé');
  const y = C.synthese(L([ac, fin]), () => true);
  assert.ok(Math.abs(y.factureTTC - c.ttc) < 0.03 && y.prevision < 0.03 && Math.abs(y.reste - (c.ttc - 500)) < 0.03);
  const av = { ...C.avoirDe(fin), id: 'f3', numero: 'F2027-0003', emise: '2027-02-03' };
  assert.equal(C.soldeDe(fin, [ac, fin, av], regl).statut, 'Annulée');
  assert.equal(C.soldeDe(ac, [ac, fin, av], regl).statut, S.today() > '2027-01-01' ? 'En retard' : 'En partie');
  assert.ok(Math.abs(C.synthese(L([ac, fin, av]), () => true).factureTTC - C.calcul(ac).ttc) < 0.01);
  const essai = { ...fin, id: 'f9', numero: 'ESSAI-F2027-0001' };
  assert.equal(C.synthese(L([ac, essai]), () => true).factureTTC, C.calcul(ac).ttc, 'essais hors des totaux');
});

test('personnel et matériel : absences, heures, entretiens', () => {
  const e = { id: 'x', date: '2027-03-03', debut: '14:00', fin: '16:30', titre: 'A', personnes: ['Léa Test'] };
  assert.equal(P.heures([e, { ...e, montage: '12:00' }]), 7);
  const i = { personne: 'lea test', date: '2027-03-01', jusquau: '2027-03-05' };
  assert.equal(P.absences([e], [i]).length, 1);
  assert.equal(P.absences([e], [{ ...i, debut: '17:00', fin: '18:00' }]).length, 0);
  assert.deepEqual(P.libres([{ titre: 'Léa Test' }, { titre: 'Bob' }], [e], [], { ...e, id: 'y', debut: '15:00' }).map((p) => p.titre), ['Bob']);
  assert.deepEqual(P.changements([{ ...e, fin: '17:00' }], P.trace([e])).modifie, ['x']);
  const q = { id: 'q', titre: 'Groupe', tousLes: 6, dernier: '2026-08-31' };
  assert.equal(T.prochain(q, []), '2027-02-28');
  assert.equal(T.prochain(q, [{ equipement: 'q', genre: 'Entretien', statut: 'Terminée', date: '2027-01-10' }]), '2027-07-10');
  assert.ok(agenda(liste({ equipement: [q] }), []).some((x) => x.type === 'entretien'));
});
