// Lit une liste écrite librement, une ligne par groupe :
//   Groupe 1 : 65 personnes en gradin de côté ; 30 personnes en balcon ; 66 en face ; 35 en loges
//   Club : 24 B, 5 L, 30 GFC                 (B = balcons, L = loges, GF = F, GFC = FC)
//   École Jean Moulin : 48 FCD, 6 GCCG        (codes de section : voir LINES dans venue.js)
import { ZONE_KEYS } from './venue.js';

const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const FILL = "(?:\\s|personnes?\\b|pers\\b\\.?|places?\\b|pl\\b\\.?|enfants?\\b|adultes?\\b|x\\b|en\\b|au\\b|aux\\b|a\\b|de\\b|des\\b|du\\b|dans\\b|les\\b|la\\b|le\\b|sur\\b|gradins?\\b|tribunes?\\b|=|-)*";
// Du plus long au plus court : « face côté droite » avant « face »
const SIDE = '(?:\\s+(?:gauche|droite?))?';
const WORDS = `cotes?\\s+arrieres?${SIDE}|arrieres?${SIDE}|(?:pleine?\\s+)?faces?\\s+(?:de\\s+)?cotes?${SIDE}|pleine?\\s+faces?${SIDE}|faces?${SIDE}|cotes?${SIDE}|loges?|balcons?`;
// GF… s'écrit aussi pour F…, et GFC… pour FC…
const AUTRES = Object.fromEntries(ZONE_KEYS.filter((k) => k[0] === 'F').map((k) => [`G${k}`, k]));
const CODES = [...ZONE_KEYS, ...Object.keys(AUTRES)].map(norm).sort((a, b) => b.length - a.length).join('|');
const ZONE = `(${WORDS}|${CODES}|[bl](?!['’]))\\b`;

function keyOf(w) {
  const code = AUTRES[w.toUpperCase()] || w.toUpperCase();
  if (code === 'B') return 'balcon';
  if (code === 'L') return 'loge';
  if (ZONE_KEYS.includes(code)) return code;
  if (/^log/.test(w)) return 'loge';
  if (/^bal/.test(w)) return 'balcon';
  const side = /gauche/.test(w) ? 'G' : /droit/.test(w) ? 'D' : '';
  if (/arriere/.test(w)) return `GCC${side}`;
  if (/face/.test(w)) return /cote/.test(w) ? `FC${side}` : side || /plein/.test(w) ? `F${side}` : 'face';
  return side ? `GC${side}` : 'cote';
}

export function parseList(text) {
  const groups = [];
  const errors = [];
  for (const raw of text.split(/\n+/)) {
    const line = raw.trim().replace(/^[-•*]\s+/, '').normalize('NFC');
    if (!line) continue;
    const colon = line.indexOf(':');
    const head = norm(line.slice(0, Math.max(0, colon))).trim();
    const headIsName = colon > 0 && !new RegExp(`^${ZONE}$`).test(head) && !/(loges?|balcons?)$/.test(head);
    let name = headIsName ? line.slice(0, colon).trim() : '';
    const body = headIsName ? line.slice(colon + 1) : line;
    // Même longueur que l'original : accents retirés caractère par caractère, prix effacés
    const nb = [...body].map((c) => norm(c)[0] || ' ').join('').replace(/\d+\s*(?:€|euros?\b|e\b)/g, (m) => ' '.repeat(m.length));
    let ms = [...nb.matchAll(new RegExp(`(?<![a-z\\d])(\\d+)${FILL}${ZONE}`, 'g'))].map((m) => [m.index, +m[1], m[2]]);
    if (!ms.length) ms = [...nb.matchAll(new RegExp(`\\b${ZONE}\\s*[:=]?\\s*(\\d+)`, 'g'))].map((m) => [m.index, +m[2], m[1]]);
    const n = {};
    for (const [, k, w] of ms) { const key = keyOf(w.trim()); n[key] = (n[key] || 0) + k; }
    if (!ms.length) {
      if (/\d/.test(nb) && (headIsName || /\d\s*$/.test(nb) === false)) { errors.push(line); continue; }
      groups.push({ name: name || line, n });
      continue;
    }
    const first = ms[0][0];
    if (!name) name = [...body].slice(0, first).join('').replace(/[\s,;:–—-]+$/, '').trim();
    // Un nombre non reconnu après le premier compte : à signaler
    if ((nb.slice(headIsName ? 0 : first).match(/\d+/g) || []).length > ms.length) errors.push(line);
    const prev = groups[groups.length - 1];
    if (!name && prev) { for (const c in n) prev.n[c] = (prev.n[c] || 0) + n[c]; } else groups.push({ name, n });
  }
  return { groups: groups.filter((g) => Object.values(g.n).some(Boolean)), errors };
}
