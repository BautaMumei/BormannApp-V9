// Aménagement libre du chapiteau pour un événement. Dimensions en mètres, piste au centre.
// Mesures données par le cirque : piste de 13 m, chapiteau de 32 m de diamètre.
export const PISTE_UNITES = 93; // rayon de la piste sur le plan
export const metre = () => PISTE_UNITES / 6.5;
export const BORD = 16 * metre();
// Le plan de spectacle écarte les rangs pour qu'on touche facilement les places. Ici, tout est ramené
// à l'échelle réelle. La profondeur de chaque zone reste une estimation, à vérifier sur place.
const PALIERS = [[93, 93], [108, 101], [139, 129], [145, 132], [294, 201], [302, 205], [333, BORD]];
export function echelle(r) {
  const i = Math.max(1, PALIERS.findIndex(([a]) => r <= a)), [a, x] = PALIERS[i - 1], [b, y] = PALIERS[i];
  return r <= a ? x : x + ((r - a) * (y - x)) / (b - a);
}
export const OBJETS = {
  ronde: { nom: 'Table ronde', w: 1.8, h: 1.8, places: 8, rond: true, table: true, couleur: '#fff3dc' },
  rect: { nom: 'Table rectangulaire', w: 2, h: 0.8, places: 6, table: true, couleur: '#fff3dc' },
  mange: { nom: 'Mange-debout', w: 0.7, h: 0.7, places: 0, rond: true, couleur: '#fff3dc' },
  chaise: { nom: 'Chaise', w: 0.5, h: 0.5, places: 1, couleur: '#e2414f' },
  scene: { nom: 'Scène', w: 6, h: 3, places: 0, couleur: '#8a5a2b' },
  danse: { nom: 'Piste de danse', w: 6, h: 6, places: 0, couleur: '#7f6ad8' },
  dj: { nom: 'Table DJ', w: 2, h: 0.8, places: 0, couleur: '#4aa3c7' },
  regie: { nom: 'Régie', w: 2.5, h: 1.2, places: 0, couleur: '#4aa3c7' },
  ecran: { nom: 'Écran', w: 4, h: 0.3, places: 0, couleur: '#dfe8ff' },
  enceinte: { nom: 'Enceinte', w: 0.6, h: 0.6, places: 0, couleur: '#333a55' },
  buffet: { nom: 'Buffet', w: 4, h: 0.8, places: 0, couleur: '#8fd694' },
  bar: { nom: 'Bar', w: 3, h: 1, places: 0, couleur: '#8fd694' },
  passage: { nom: 'Zone de circulation', w: 1.6, h: 6, places: 0, couleur: '#3c5', zone: true },
  secours: { nom: 'Sortie de secours', w: 1.6, h: 0.5, places: 0, couleur: '#2fbf71' },
  traiteur: { nom: 'Table traiteur', w: 2, h: 0.8, places: 0, couleur: '#8fd694' },
  vestiaire: { nom: 'Vestiaire', w: 3, h: 0.6, places: 0, couleur: '#f29ac0' },
  tvest: { nom: 'Table du vestiaire', w: 1.6, h: 0.7, places: 0, couleur: '#f29ac0' },
  tente: { nom: 'Tente ou barnum', w: 5, h: 5, places: 0, couleur: '#cfe3ff', zone: true },
  banc: { nom: 'Banc', w: 2, h: 0.4, places: 4, couleur: '#e2414f' },
  roulotte: { nom: 'Roulotte', w: 6, h: 2.5, places: 0, couleur: '#d98a5b' },
  manege: { nom: 'Manège', w: 4, h: 4, places: 0, rond: true, couleur: '#f0b84f' },
  caisse: { nom: 'Caisse', w: 3, h: 2, places: 0, couleur: '#f7a8d8' },
  meuble: { nom: 'Meuble ou stand', w: 2, h: 0.8, places: 0, couleur: '#c9a27a' },
  canape: { nom: 'Canapé', w: 2, h: 0.9, places: 0, couleur: '#b06ad8' },
  fauteuil: { nom: 'Fauteuil', w: 0.9, h: 0.9, places: 0, couleur: '#b06ad8' },
  tapis: { nom: 'Tapis d’entrée', w: 3, h: 2, places: 0, couleur: '#a3122b', zone: true },
  cordon: { nom: 'Poteaux et cordon', w: 3, h: 0.2, places: 0, couleur: '#ecb84f', muet: true },
  barriere: { nom: 'Barrière', w: 2, h: 0.2, places: 0, couleur: '#9aa3b5', muet: true },
  rideau: { nom: 'Rideau', w: 3, h: 0.2, places: 0, couleur: '#a3122b', muet: true },
  autre: { nom: 'Autre objet', w: 1, h: 1, places: 0, couleur: '#b7a6e8' },
};
let n = 0;
export const objet = (t, x, y, extra = {}) => ({ id: `o${Date.now().toString(36)}${(n++).toString(36)}`, t, x, y, w: OBJETS[t].w, h: OBJETS[t].h, r: 0, places: OBJETS[t].places, nom: '', groupe: '', ...extra });
// Espaces autour du chapiteau, en mètres depuis le centre de la piste (y vers la face).
// Relevées sur le plan dessiné par le cirque (28 décembre 2026), avec le chapiteau de 32 m comme échelle.
// Les places respectives sont justes ; les longueurs restent à mesurer, le dessin n'étant pas coté.
export const LIEU = {
  coursives: { nom: 'Coursives', largeur: 6 },
  sas: { nom: 'SAS d’entrée', x: 0, y: 28.2, w: 12, h: 13 },
  hall: { nom: 'Hall d’accueil', x: 0.5, y: 52, w: 68, h: 34.5 },
  annexe: { nom: 'Structure annexe', x: -48, y: 21, w: 20, h: 39.5 },
  terrain1: { nom: 'Petit terrain extérieur', x: 53.5, y: -22.5, w: 36, h: 10, dehors: true },
  terrain2: { nom: 'Grand terrain extérieur', x: 56.5, y: 4.5, w: 28.5, h: 33, dehors: true },
};
// Repères du site : dessinés pour se situer, on n'y installe rien. Points du plan du cirque ramenés en mètres.
const px = (x, y) => [+((x - 1012) / 14.4).toFixed(2), +((y - 402) / 14.4).toFixed(2)];
export const ABORDS = {
  batiments: [['Toilettes', 1887, 718, 2052, 1061], ['Bureau', 1895, 1097, 2050, 1388], ['Écuries', 2066, 230, 2321, 1383]].map(([nom, a, b, c, d]) => { const [x, y] = px(a, b), [x1, y1] = px(c, d); return { nom, x, y, w: x1 - x, h: y1 - y }; }),
  barrieres: [[1363, 432, 1600, 432], [1152, 701, 1271, 822, 1311, 844, 1407, 868, 1543, 918, 1590, 1019, 1593, 1284, 1553, 1372, 1493, 1433, 1366, 1458, 1096, 1462, 1096, 1560], [432, 1004, 410, 1038, 396, 1170, 398, 1281, 424, 1391, 493, 1464, 833, 1470, 833, 1560]].map((l) => l.reduce((o, v, i) => (i % 2 ? [...o, px(l[i - 1], v)] : o), [])),
  secours: px(2200, 185),
};
// Autour des coursives : cloisons, rideaux et accès, en degrés (0 = droite, 90 = face)
export const COURSIVES = {
  cloisons: [225, 317], rideaux: [138, 103, 79, 40],
  acces: [[221, 'Accès traiteurs'], [270, 'Sorties artistes (personnel)'], [319, 'Sortie (personnel)'], [135, 'Passage annexe'], [47, 'Toilettes, sortie de secours']],
};
// Mâts du hall, en part de sa longueur et de sa largeur depuis son centre
export const MATS = [[-0.265, -0.026], [0.225, -0.048]];

export const ESPACES = { chapiteau: 'Chapiteau', ...Object.fromEntries(Object.entries(LIEU).map(([k, e]) => [k, e.nom])), abords: 'Repères du site' };
const borne = (v, a, b, d) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.min(b, Math.max(a, +v)) : d);
export const lireLieu = (d) => Object.fromEntries(Object.entries(LIEU).map(([k, e]) => { const x = d?.[k] || {}; return [k, k === 'coursives' ? { ...e, largeur: borne(x.largeur, 1, 10, e.largeur) } : { ...e, x: borne(x.x, -100, 100, e.x), y: borne(x.y, -100, 100, e.y), w: borne(x.w, 2, 80, e.w), h: borne(x.h, 2, 80, e.h) }]; }));
export const espacesDe = (plan) => plan.espaces || ['chapiteau'];
// Dans quel espace se trouve un objet
export function espaceDe(o, lieu) {
  for (const k of Object.keys(LIEU)) if (k !== 'coursives' && Math.abs(o.x - lieu[k].x) <= lieu[k].w / 2 && Math.abs(o.y - lieu[k].y) <= lieu[k].h / 2) return k;
  const r = Math.hypot(o.x, o.y);
  return r <= 16 ? 'chapiteau' : r <= 16 + lieu.coursives.largeur ? 'coursives' : null;
}
export const visibles = (plan, lieu) => plan.objets.filter((o) => { const e = espaceDe(o, lieu); return !e || espacesDe(plan).includes(e); });
// Cadre à montrer, en unités du plan
export function cadre(cles, lieu) {
  const u = metre(), b = [Infinity, Infinity, -Infinity, -Infinity];
  const inclure = (x0, y0, x1, y1) => { b[0] = Math.min(b[0], x0); b[1] = Math.min(b[1], y0); b[2] = Math.max(b[2], x1); b[3] = Math.max(b[3], y1); };
  for (const k of cles.length ? cles : ['chapiteau']) {
    if (k === 'abords') inclure(-43, -17, 91, 81);
    else if (k === 'chapiteau' || k === 'coursives') { const r = k === 'chapiteau' ? 16 : 19.5 + lieu.coursives.largeur; inclure(-r, -r, r, r); } else { const e = lieu[k]; inclure(e.x - e.w / 2, e.y - e.h / 2, e.x + e.w / 2, e.y + e.h / 2); }
  }
  const x = (b[0] - 1.2) * u, y = (b[1] - 1.2) * u, w = (b[2] - b[0] + 2.4) * u, h = (b[3] - b[1] + 2.4) * u;
  return { x, y, w, h };
}
// Installation habituelle : traiteurs dans les coursives à gauche, vestiaire à droite
export function coursivesHabituelles(lieu) {
  const r = 16 + lieu.coursives.largeur / 2, mettre = (t, deg) => { const a = (deg * Math.PI) / 180; return objet(t, +(Math.cos(a) * r).toFixed(2), +(Math.sin(a) * r).toFixed(2), { r: (((Math.round(deg / 15) * 15 + 90) % 180) + 180) % 180 }); };
  return [mettre('traiteur', 150), mettre('traiteur', 165), mettre('traiteur', 180), mettre('vestiaire', 15), mettre('tvest', 30)];
}
// Mobilier habituel du hall, relevé sur le plan du cirque. Tout suit la taille réglée pour le hall.
export function hallHabituel(lieu) {
  const kx = lieu.hall.w / 983, ky = lieu.hall.h / 496, X = (x) => +(lieu.hall.x + (x - 1019.5) * kx).toFixed(2), Y = (y) => +(lieu.hall.y + (y - 1153) * ky).toFixed(2);
  const boite = (t, x0, y0, x1, y1, nom = '') => objet(t, X((x0 + x1) / 2), Y((y0 + y1) / 2), { w: +((x1 - x0) * kx).toFixed(2), h: +((y1 - y0) * ky).toFixed(2), nom });
  const cordon = (...p) => p.slice(1).map(([x, y], i) => { const [a, b] = p[i], dx = (x - a) * kx, dy = (y - b) * ky; return objet('cordon', X((a + x) / 2), Y((b + y) / 2), { w: +Math.hypot(dx, dy).toFixed(2), r: Math.round(((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 180) }); });
  return [
    boite('meuble', 538, 982, 566, 1266, 'Orgue, régie son'), boite('scene', 576, 934, 619, 1022, 'Petite scène'), boite('roulotte', 632, 919, 746, 981, 'Petite roulotte'), boite('meuble', 657, 989, 723, 1019, 'Malle jonglage'),
    boite('manege', 765, 915, 864, 1017), boite('meuble', 864, 916, 913, 1014, 'Contrôle manège'), boite('bar', 1112, 917, 1344, 1020, 'Point de vente F&B'), boite('fauteuil', 1364, 934, 1397, 966), boite('fauteuil', 1407, 932, 1440, 963),
    boite('canape', 1450, 949, 1481, 1037), boite('canape', 1342, 1135, 1443, 1161), boite('bar', 1457, 1050, 1499, 1150, 'Bar'), boite('caisse', 1404, 1167, 1501, 1347), boite('roulotte', 555, 1271, 765, 1356, 'Grande roulotte'), boite('tapis', 892, 1322, 1054, 1375),
    ...[[1403, 998], [1370, 1040], [1414, 1078], [1371, 1096]].map(([x, y]) => boite('mange', x - 10, y - 10, x + 10, y + 10)),
    ...cordon([1317, 1028], [1289, 1090], [1302, 1148], [1321, 1175], [1395, 1176]), ...cordon([849, 1382], [852, 1303], [1278, 1307], [1282, 1382]),
  ];
}
export const LOGES_PONT = ['loge-6', 'loge-7'];
// Ce plan peut venir d'un client : on ne garde que ce qu'on connaît, avec des valeurs plausibles
export function nettoyer(p) {
  const x = p && typeof p === 'object' ? p : {}, txt = (s) => String(s ?? '').slice(0, 60);
  const zones = Object.fromEntries(Object.entries(x.zones || {}).slice(0, 80).filter(([k, v]) => /^[a-z0-9_-]{1,30}$/i.test(k) && (v === 'sieges' || v === 'tables' || v === 'retire' || (Array.isArray(v) && v.every((r) => RANGS_TABLE.includes(r))))));
  const objets = (Array.isArray(x.objets) ? x.objets : []).slice(0, 600).filter((o) => o && Object.hasOwn(OBJETS, o.t)).map((o, i) => ({ id: /^[a-z0-9]{1,24}$/i.test(o.id) ? o.id : `c${i}`, t: o.t, x: borne(o.x, -150, 150, 0), y: borne(o.y, -150, 150, 0), w: borne(o.w, 0.1, 60, 1), h: borne(o.h, 0.1, 60, 1), r: borne(o.r, 0, 360, 0), places: Math.round(borne(o.places, 0, 40, 0)), nom: txt(o.nom), groupe: txt(o.groupe) }));
  return { loge: Math.round(borne(x.loge, 0, 12, 6)), zones, objets, espaces: Array.isArray(x.espaces) ? x.espaces.filter((k) => Object.hasOwn(ESPACES, k)) : ['chapiteau'], pont: x.pont ? { largeur: borne(x.pont.largeur, 0.8, 4, 2) } : null };
}
export const planVide = () => ({ espaces: ['chapiteau'], pont: null, loge: 6, zones: {}, objets: [] });
// Ce que devient une zone de gradins, loges ou balcons
export const ETATS_ZONE = { sieges: 'Sièges', tables: 'Tables', retire: 'Retiré' };

// Rangs où l'on peut poser une table nappée. Les convives s'assoient au rang de derrière, face à la piste.
export const RANGS_TABLE = [1, 3, 5];
export const enTables = (s) => (s.cat === 'face' || s.cat === 'cote' ? RANGS_TABLE : 'tables');
// Rangs en tables d'une section de gradins ; tableau vide si elle reste en sièges
export const rangsTable = (etat) => (Array.isArray(etat) ? etat : etat === 'tables' ? RANGS_TABLE : []);
export const etatDe = (etat) => (Array.isArray(etat) ? (etat.length ? 'tables' : 'sieges') : etat || 'sieges');

export function detailZone(s, etat, plan) {
  if (etat === 'retire') return { couverts: 0, sieges: 0 };
  if (etatDe(etat) !== 'tables') return { couverts: 0, sieges: s.seats.length };
  if (s.cat === 'loge') return { couverts: plan.loge, sieges: 0 };
  const t = s.cat === 'balcon' ? [1] : rangsTable(etat);
  let couverts = 0, sieges = 0;
  s.rows.forEach((k, i) => { if (t.includes(i)) couverts += k; else if (!t.includes(i + 1)) sieges += k; });
  return { couverts, sieges };
}
export const capaciteZone = (s, etat, plan) => { const d = detailZone(s, etat, plan); return d.couverts + d.sieges; };
export const capacite = (venue, plan, lieu = LIEU) => {
  let couverts = 0, sieges = 0;
  if (espacesDe(plan).includes('chapiteau')) {
    for (const s of venue.sectors) {
      if (plan.pont && LOGES_PONT.includes(s.id)) continue;
      const d = detailZone(s, plan.zones[s.id], plan); couverts += d.couverts; sieges += d.sieges;
    }
  }
  const zones = couverts + sieges, objets = visibles(plan, lieu).reduce((t, o) => t + (+o.places || 0), 0);
  return { couverts, sieges, zones, objets, total: zones + objets };
};
export function numeroter(plan) {
  let i = 0;
  const ordre = plan.objets.filter((o) => OBJETS[o.t].table).sort((a, b) => a.y - b.y || a.x - b.x).map((o) => o.id);
  const nums = Object.fromEntries(ordre.map((id) => [id, `Table ${++i}`]));
  return { ...plan, objets: plan.objets.map((o) => (nums[o.id] ? { ...o, nom: nums[o.id] } : o)) };
}
const tout = (venue, f) => Object.fromEntries(venue.sectors.map((s) => [s.id, f(s)]).filter(([, v]) => v && v !== 'sieges'));
export const MODELES = {
  'Spectacle classique': () => planVide(),
  'Dîner-spectacle': (v) => ({ ...planVide(), zones: tout(v, (s) => (s.cat === 'balcon' ? 'retire' : enTables(s))), objets: [objet('ecran', 0, -7.4)] }),
  Cocktail: (v) => ({ ...planVide(), zones: tout(v, (s) => (s.cat === 'balcon' ? 'retire' : 'sieges')), objets: [...[0, 1, 2, 3, 4, 5].map((i) => objet('mange', +(3.6 * Math.cos((i * Math.PI) / 3)).toFixed(2), +(3.6 * Math.sin((i * Math.PI) / 3)).toFixed(2))), objet('bar', 0, -5.4), objet('buffet', 0, 5.4)] }),
  Conférence: (v) => ({ ...planVide(), zones: tout(v, (s) => (s.id.startsWith('arriere') || s.cat === 'balcon' ? 'retire' : 'sieges')), objets: [objet('scene', 0, -3.5), objet('ecran', 0, -5.4), objet('enceinte', -4, -4), objet('enceinte', 4, -4)] }),
  'Soirée dansante': (v) => ({ ...planVide(), zones: tout(v, (s) => (s.cat === 'loge' ? 'tables' : s.cat === 'balcon' ? 'retire' : 'sieges')), objets: [objet('danse', 0, 0.6), objet('dj', 0, -4.6), objet('enceinte', -2.2, -4.6), objet('enceinte', 2.2, -4.6)] }),
};
export const caler = (v) => Math.round(v * 4) / 4; // grille de 25 cm
