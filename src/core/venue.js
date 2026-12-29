// Le chapiteau : catégories, secteurs et coordonnées de chaque place.
// "d" = écart en degrés par rapport au plein centre face (0 = face, 180 = entrée des artistes).

export const CATS = {
  loge: { label: 'Loges', price: 45, color: '#e6348f' },
  face: { label: 'Face', price: 35, color: '#f0918e' },
  cote: { label: 'Côté', price: 25, color: '#c3a2b5' },
  balcon: { label: 'Balcons', price: 15, color: '#9a63e8' },
};
export const CAT_KEYS = Object.keys(CATS);
// Ce qu'on peut demander pour un groupe : une catégorie entière, ou une section précise par son code.
export const LINES = {
  loge: { cat: 'loge', label: 'Loges' },
  face: { cat: 'face', label: 'Face' },
  cote: { cat: 'cote', label: 'Côté' },
  balcon: { cat: 'balcon', label: 'Balcons' },
  F: { cat: 'face', label: 'Plein face', in: ['face_gauche', 'face_droite'] },
  FG: { cat: 'face', label: 'Plein face gauche', in: ['face_gauche'] },
  FD: { cat: 'face', label: 'Plein face droite', in: ['face_droite'] },
  FC: { cat: 'face', label: 'Face côté', in: ['face_cote_gauche', 'face_cote_droite'] },
  FCG: { cat: 'face', label: 'Face côté gauche', in: ['face_cote_gauche'] },
  FCD: { cat: 'face', label: 'Face côté droite', in: ['face_cote_droite'] },
  // GC : les deux grands côtés d'abord, l'arrière seulement s'ils sont pleins
  GC: { cat: 'cote', label: 'Gradin de côté', in: ['cote_gauche', 'cote_droit'], orCat: true },
  GCG: { cat: 'cote', label: 'Côté gauche', in: ['cote_gauche'] },
  GCD: { cat: 'cote', label: 'Côté droit', in: ['cote_droit'] },
  GCC: { cat: 'cote', label: 'Côté arrière', in: ['arriere_gauche', 'arriere_droit'] },
  GCCG: { cat: 'cote', label: 'Côté arrière gauche', in: ['arriere_gauche'] },
  GCCD: { cat: 'cote', label: 'Côté arrière droit', in: ['arriere_droit'] },
};
export const LINE_KEYS = Object.keys(LINES);
export const ZONE_KEYS = LINE_KEYS.filter((k) => LINES[k].in);
// Rang A = 1er rang, au bord de la piste
export const RANGS = 'ABCDEF';
const CODES = { face_gauche: 'FG', face_droite: 'FD', face_cote_gauche: 'FCG', face_cote_droite: 'FCD', cote_gauche: 'GCG', cote_droit: 'GCD', arriere_gauche: 'GCCG', arriere_droit: 'GCCD' };
export const isGradin = (cat) => cat === 'face' || cat === 'cote';

const GRADINS = [
  // nom, id gauche, id droite, catégorie, d0, d1, places du rang 1 au rang 6
  ['Face', 'face_gauche', 'face_droite', 'face', 3, 41, [10, 12, 12, 10, 10, 12]],
  ['Face côté', 'face_cote_gauche', 'face_cote_droite', 'face', 46, 89, [10, 12, 12, 11, 11, 18]],
  ['Côté', 'cote_gauche', 'cote_droit', 'cote', 91, 131, [13, 15, 15, 14, 14, 18]],
  ['Côté arrière', 'arriere_gauche', 'arriere_droit', 'cote', 137, 159, [5, 6, 6, 3, 3, 8]],
];
const LOGE_R = [116, 131];
const GRADIN_R = [157, 182, 207, 232, 257, 282];
const BALCON_R = [310, 325];

function build(balconsMiroir) {
  const sectors = [];
  const add = (s) => sectors.push(s);

  for (const [name, idG, idD, cat, d0, d1, rows] of GRADINS) {
    const masc = name.startsWith('Côté');
    add({ id: idG, side: 'G', label: `${name} gauche`, cat, d0, d1, rows, radii: GRADIN_R, r0: 145, r1: 294 });
    add({ id: idD, side: 'D', label: `${name} ${masc ? 'droit' : 'droite'}`, cat, d0, d1, rows, radii: GRADIN_R, r0: 145, r1: 294 });
  }

  const loge = (id, name, side, d0, d1, rows) =>
    add({ id, side, label: `Loge ${name}`, short: name, cat: 'loge', d0, d1, rows, radii: LOGE_R, r0: 108, r1: 139 });
  for (let k = 0; k < 4; k++) {
    // Loges 1 à 4 à droite, de l'arrière vers la face ; 9 à 12 à gauche, de la face vers l'arrière
    loge(`loge-${4 - k}`, `${4 - k}`, 'D', 45 + k * 20.5, 65 + k * 20.5, [5, 5]);
    loge(`loge-${9 + k}`, `${9 + k}`, 'G', 45 + k * 20.5, 65 + k * 20.5, [5, 5]);
  }
  for (let k = 0; k < 2; k++) {
    loge(`loge-${6 - k}`, `${6 - k}`, 'D', 1 + k * 20, 20.5 + k * 20, [5, 5]);
    loge(`loge-${7 + k}`, `${7 + k}`, 'G', 1 + k * 20, 20.5 + k * 20, [5, 5]);
  }
  loge('loge-0g', '0G', 'G', 139, 157, [3, 2]);
  loge('loge-0d', '0D', 'D', 139, 157, [3, 2]);

  const slots = [];
  for (let k = 0; k < 3; k++) slots.push([3 + k * 12.7, 3 + (k + 1) * 12.7 - 0.6]);
  for (let k = 0; k < 10; k++) slots.push([46 + k * 8.5, 46 + (k + 1) * 8.5 - 0.6]);
  for (let k = 0; k < 3; k++) slots.push([137 + k * 7.5, 137 + (k + 1) * 7.5 - 0.6]);
  // Numérotation de la V2 à droite : ordre inversé à l'intérieur de chaque bloc
  const v2 = [2, 1, 0, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 15, 14, 13];
  for (let n = 1; n <= 16; n++) {
    for (const side of ['G', 'D']) {
      const [d0, d1] = slots[side === 'D' && !balconsMiroir ? v2[n - 1] : n - 1];
      add({ id: `balcon-${n}${side}`, side, label: `Balcon ${n}${side}`, short: `${n}${side}`, cat: 'balcon', d0, d1, rows: [4, 4], radii: BALCON_R, r0: 302, r1: 333 });
    }
  }

  const seats = [];
  const byId = {};
  for (const s of sectors) {
    // Angle à l'écran : 90° = en bas (face), 0° = à droite. La place 1 est à l'angle le plus petit, comme en V2.
    s.a0 = s.side === 'G' ? 90 + s.d0 : 90 - s.d1;
    s.a1 = s.side === 'G' ? 90 + s.d1 : 90 - s.d0;
    s.seats = [];
    // Code court : FD, FCG… pour les gradins, L5 pour une loge, B4G pour un balcon
    s.code = CODES[s.id] || (s.cat === 'loge' ? `L${s.short}` : `B${s.short}`);
    s.rows.forEach((n, ri) => {
      for (let i = 0; i < n; i++) {
        const a = s.a0 + ((i + 0.5) * (s.a1 - s.a0)) / n;
        const rad = (a * Math.PI) / 180;
        const seat = {
          id: `${s.id}-${ri + 1}-${i + 1}`, idx: 0, sector: s, cat: s.cat, row: ri + 1, num: i + 1, a, d: Math.abs(a - 90),
          x: Math.cos(rad) * s.radii[ri], y: Math.sin(rad) * s.radii[ri],
        };
        // Numéro affiché : la place 1 est la plus en face. L'identifiant interne ne change pas.
        seat.no = s.side === 'G' ? i + 1 : n - i;
        seat.rang = RANGS[ri];
        seat.code = `${s.code}${seat.rang}${seat.no}`;
        s.seats.push(seat);
        seats.push(seat);
        byId[seat.id] = seat;
      }
    });
  }
  // Index stable (indépendant de la numérotation des balcons) pour les liens de partage
  [...seats].sort((p, q) => (p.id < q.id ? -1 : 1)).forEach((s, i) => { s.idx = i; });
  const byIdx = [];
  seats.forEach((s) => { byIdx[s.idx] = s; });
  const ring = {};
  for (const c of CAT_KEYS) ring[c] = sectors.filter((s) => s.cat === c).sort((p, q) => p.a0 - q.a0);
  const parCode = Object.fromEntries(seats.map((s) => [s.code, s]));
  return { sectors, seats, byId, byIdx, parCode, ring };
}

const cache = {};
export function getVenue(balconsMiroir = true) {
  const k = balconsMiroir ? 'm' : 'v2';
  return (cache[k] ||= build(balconsMiroir));
}
