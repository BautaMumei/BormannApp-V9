// Fabrique de vrais fichiers PDF sur l'appareil. Rien n'est envoyé ailleurs.
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { jsPDF } from 'jspdf';
import Dessin from '../ui/Dessin.jsx';
import { ESPACES, OBJETS, cadre, espaceDe, espacesDe, visibles } from './amenagement.js';
import { GENRES, calcul, ligneHT } from './commerce.js';
import { euro, jourTexte } from './types.js';

// Les polices de base du PDF ne connaissent pas les espaces fines
const net = (s) => String(s ?? '').replace(/[\u202f\u00a0\u2009]/g, ' ').replace(/[\u2010\u2011\u2212]/g, '-').replace(/[^\u0000-\u00ff\u2013\u2014\u2018\u2019\u201c\u201d\u2026\u20ac\u0152\u0153]/g, '');
const nomFichier = (s) => net(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
const charger = (src) => new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = non; i.src = src; });
const logo = async (doc, x, y, t) => { try { const i = await charger('./logo.png'), c = document.createElement('canvas'); c.width = c.height = 300; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 300, 300); g.drawImage(i, 0, 0, 300, 300); doc.addImage(c.toDataURL('image/jpeg', 0.9), 'JPEG', x, y, t, t); } catch { /* sans logo */ } };
// Sur téléphone, le menu de partage ; ailleurs, un téléchargement
async function livrer(doc, nom) {
  const f = new File([doc.output('blob')], `${nomFichier(nom)}.pdf`, { type: 'application/pdf' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

const CLAIR = `text{font-family:Arial,Helvetica,sans-serif;text-anchor:middle;fill:#222}
.piste{fill:#f3dfb4;stroke:#a5813c;stroke-width:1.5}.am-toile{fill:none;stroke:#a3122b;stroke-width:2}.am-zone>path:first-child{fill:#fbeef0;stroke:#b98a94;stroke-width:1}.am-zone.tables>path:first-child{fill:#f4eefb}.am-zone.retire>path:first-child{fill:none;stroke:#ccc;stroke-dasharray:4 4}
.am-siege{fill:#c42b3d}.am-nappe{fill:none;stroke:#8d7a5c;stroke-width:8}.am-ronde{fill:#fff;stroke:#8d7a5c}.am-code{font-size:5.5px;font-weight:700;fill:#7a5a12}.regie rect{fill:#e3f1f7;stroke:#3b86a5}.regie text{font-size:6.5px;font-weight:700}
.am-espace rect{fill:#f5f5f8;stroke:#888;stroke-width:1.2}.am-espace.dehors rect{fill:#edf6e8;stroke:#7fa06d}.am-espace text{font-weight:700}.coursives text{font-size:10px}.am-mat rect{fill:#999}.am-mat text{font-size:8px}.am-cloison{stroke:#444;stroke-width:2.5}.am-rideau{stroke:#a3122b;stroke-width:2.5;stroke-dasharray:6 5}.am-abords rect{fill:#fafafa;stroke:#aaa}.am-abords path{fill:none;stroke:#777;stroke-width:3;stroke-dasharray:26 12}.am-abords text{fill:#666}.coursives circle{fill:none;stroke:#eeeaf6}.am-pont rect{fill:#d8b483;stroke:#7b5527}.am-pont path{stroke:#a87f4d}.am-pont text{font-size:9px;font-weight:700}
.am-objet ellipse,.am-objet rect:not(.prise){stroke:#444;stroke-width:.8}.am-objet.zone{opacity:.6}.am-objet text{font-size:9px;font-weight:700;paint-order:stroke;stroke:#fff;stroke-width:2.4px}.am-objet .gr{font-size:7.5px;font-weight:400}`;
async function image(x, vue) {
  const boite = document.createElement('div'), racine = createRoot(boite);
  flushSync(() => racine.render(createElement('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: `${vue.x} ${vue.y} ${vue.w} ${vue.h}` }, createElement('style', null, CLAIR), createElement(Dessin, x))));
  const svg = boite.firstChild, k = 2400 / Math.max(vue.w, vue.h), l = Math.round(vue.w * k), h = Math.round(vue.h * k);
  svg.setAttribute('width', l); svg.setAttribute('height', h);
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }));
  racine.unmount();
  try {
    const i = await charger(url), c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = l; c.height = h; g.fillStyle = '#fff'; g.fillRect(0, 0, l, h); g.drawImage(i, 0, 0, l, h);
    return c.toDataURL('image/jpeg', 0.88);
  } finally { URL.revokeObjectURL(url); }
}
export async function planPdf({ plan, cap, lieu, venue, titre, date, pax }) {
  const vue = cadre(espacesDe(plan), lieu), paysage = vue.w > vue.h * 1.05;
  const doc = new jsPDF({ orientation: paysage ? 'l' : 'p', format: 'a4' }), L = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  await logo(doc, 10, 8, 18);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.text(doc.splitTextToSize(net(titre), L - 45)[0], 32, 15);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
  doc.text(net([date && jourTexte(date, true), `${cap.total} places : ${cap.couverts} à table et ${cap.sieges} sièges autour de la piste, ${cap.objets} aux autres tables`, pax && `${pax} participants prévus`].filter(Boolean).join('. ')), 32, 21, { maxWidth: L - 42 });
  const w0 = L - 20, h0 = H - 48, k = Math.min(w0 / vue.w, h0 / vue.h);
  doc.addImage(await image({ venue, plan, lieu }, vue), 'JPEG', (L - vue.w * k) / 2, 30, vue.w * k, vue.h * k);
  doc.setFontSize(8); doc.setTextColor(90);
  const pied = () => doc.text(net('Cirque Bormann. Document de préparation, sans valeur de validation de sécurité.'), 10, H - 8);
  const m = 5 * (93 / 6.5) * k; doc.setDrawColor(60); doc.line(L - 12 - m, H - 10, L - 12, H - 10); doc.text('5 m', L - 12, H - 6, { align: 'right' });
  pied();
  const l = visibles(plan, lieu), tables = l.filter((o) => o.nom || o.groupe || OBJETS[o.t].table);
  if (tables.length || l.length) {
    doc.addPage(); let y = 18;
    const ligne = (a, gras) => { if (y > H - 16) { pied(); doc.addPage(); y = 18; } doc.setFont('helvetica', gras ? 'bold' : 'normal'); a.forEach((t, i) => doc.text(doc.splitTextToSize(net(t), (L - 24) / 4 - 3)[0] || '', 12 + (i * (L - 24)) / 4, y)); y += 6; };
    doc.setTextColor(20); doc.setFontSize(13); doc.setFont('helvetica', 'bold'); doc.text('Ce qui est installé', 12, y); y += 9; doc.setFontSize(10);
    ligne(['Objet', 'Espace', 'Pour', 'Personnes'], true);
    const autres = {};
    for (const o of l) { const ou = ESPACES[espaceDe(o, lieu)] || 'Ailleurs'; if (tables.includes(o)) continue; const c = `${OBJETS[o.t].nom}|${ou}`; autres[c] = (autres[c] || 0) + 1; }
    for (const o of tables.sort((a, b) => (a.nom || 'zz').localeCompare(b.nom || 'zz', 'fr', { numeric: true }))) ligne([o.nom || OBJETS[o.t].nom, ESPACES[espaceDe(o, lieu)] || 'Ailleurs', o.groupe, o.places ? String(o.places) : '']);
    for (const [c, n] of Object.entries(autres)) { const [a, b] = c.split('|'); ligne([n > 1 ? `${a} (${n})` : a, b, '', '']); }
    if (plan.pont) ligne(['Pont vers la piste', 'Chapiteau', '', '']);
    doc.setFontSize(8); doc.setTextColor(90); pied();
  }
  await livrer(doc, `plan-${titre}`);
}

export async function commercePdf(d, { type, vendeur, acheteur, origine }) {
  const doc = new jsPDF({ format: 'a4' }), D = 195, t = calcul(d), devis = type === 'devis', brouillon = !devis && !d.numero;
  const v = vendeur || {}, a = acheteur || {}, nom = devis ? 'Devis' : GENRES[d.genre];
  let y = 18;
  const txt = (s, x, yy, o) => doc.text(net(s), x, yy, o), gras = (b) => doc.setFont('helvetica', b ? 'bold' : 'normal');
  const bloc = (lignes, x, yy, w) => { let z = yy; for (const l of lignes.filter(Boolean)) for (const s of String(l).split('\n')) for (const q of doc.splitTextToSize(net(s), w)) { doc.text(q, x, z); z += 4.4; } return z; };
  const filigrane = () => { const m = brouillon ? 'BROUILLON' : (devis ? v.mode !== 'Réel' : d.numero.startsWith('ESSAI-')) ? 'ESSAI, SANS VALEUR' : ''; if (!m) return; doc.setTextColor(225); doc.setFontSize(46); gras(true); doc.text(m, 105, 165, { align: 'center', angle: 35 }); doc.setTextColor(20); doc.setFontSize(9.5); };
  filigrane();
  await logo(doc, 15, 10, 26);
  doc.setFontSize(20); gras(true); txt(nom, D, y, { align: 'right' }); doc.setFontSize(10); gras(false);
  const infos = [d.numero && `N° ${d.numero}`, `Date : ${jourTexte(devis ? d.date : d.emise) || 'à l’émission'}`, d.datePrestation && `Prestation : ${jourTexte(d.datePrestation)}`, devis ? d.validite && `Valable jusqu’au ${jourTexte(d.validite)}` : d.genre !== 'avoir' && d.echeance && `À payer avant le ${jourTexte(d.echeance)}`, d.genre === 'avoir' && origine && `Corrige la facture ${origine.numero} du ${jourTexte(origine.emise)}`, d.commande && `Votre commande : ${d.commande}`].filter(Boolean);
  infos.forEach((i, k) => txt(i, D, y + 7 + k * 4.8, { align: 'right' }));
  doc.setFontSize(9.5); gras(true); txt(v.titre || '', 15, 44); gras(false);
  const y1 = bloc([v.forme, v.adresse, v.siren && `SIREN ${v.siren}`, v.rcs, v.tvaIntra && `TVA ${v.tvaIntra}`, v.contact], 15, 49, 80);
  doc.setDrawColor(200); doc.roundedRect(110, 50, 85, 36, 2, 2); gras(true); txt(a.titre || 'Client à choisir', 114, 57); gras(false);
  const y2 = bloc([a.contact, a.livraison || a.adresse, a.siren && `SIREN ${a.siren}`, a.tvaIntra && `TVA ${a.tvaIntra}`], 114, 62, 77);
  y = Math.max(y1, y2, 90) + 6;
  doc.setFontSize(11); gras(true); for (const q of doc.splitTextToSize(net(d.titre || ''), 180)) { doc.text(q, 15, y); y += 5; } y += 2; doc.setFontSize(9.5);
  const X = [15, 118, 144, 160, D];
  const entete = () => { doc.setFillColor(120, 18, 40); doc.rect(13, y - 5, 184, 7.5, 'F'); doc.setTextColor(255); gras(true); txt('Prestation', X[0], y); txt('Quantité', X[1], y, { align: 'right' }); txt('Prix HT', X[2], y, { align: 'right' }); txt('TVA', X[3], y, { align: 'right' }); txt('Total HT', X[4], y, { align: 'right' }); doc.setTextColor(20); gras(false); y += 8; };
  const place = (h) => { if (y + h > 278) { doc.addPage(); filigrane(); y = 20; return true; } return false; };
  entete();
  for (const l of d.lignes || []) {
    const q = doc.splitTextToSize(net(l.t + (+l.r ? ` (remise ${l.r} %)` : '')), 82), h = q.length * 4.4 + 2.5;
    if (place(h)) entete();
    q.forEach((s, i) => doc.text(s, X[0], y + i * 4.4)); txt(String(l.q).replace('.', ','), X[1], y, { align: 'right' }); txt(euro(l.pu), X[2], y, { align: 'right' }); txt(`${String(l.tva).replace('.', ',')} %`, X[3], y, { align: 'right' }); txt(euro(ligneHT(l)), X[4], y, { align: 'right' });
    y += h; doc.setDrawColor(230); doc.line(13, y - 4, 197, y - 4);
  }
  place(20 + t.taux.length * 5); y += 3;
  const tot = (n, val, b) => { gras(b); txt(n, 150, y, { align: 'right' }); txt(euro(val), D, y, { align: 'right' }); y += 5.2; };
  if (t.remise) { tot('Total avant remise', t.brut); tot(`Remise ${d.remise} %`, -t.remise); }
  tot('Total HT', t.ht); for (const x of t.taux) tot(`TVA ${String(x.taux).replace('.', ',')} % sur ${euro(x.ht)}`, x.tva);
  doc.setFontSize(12); tot('Total TTC', t.ttc, true); doc.setFontSize(9); gras(false); y += 4;
  const pro = a.genre !== 'Particulier';
  const bas = [d.remarques, t.taux.some((x) => x.taux === 0) && v.mentionTva, ...(devis ? [v.conditions, 'Bon pour accord : date, nom et signature du client'] : d.genre === 'avoir' ? [] : [v.iban && `Paiement par virement : IBAN ${v.iban}`, v.escompte, pro && `Retard de paiement : pénalités ${v.penalites ? `au taux de ${v.penalites}` : 'au taux légal applicable'} et indemnité forfaitaire de 40 € pour frais de recouvrement.`])].filter(Boolean);
  for (const s of bas) { const h = doc.splitTextToSize(net(s), 180).length * 4.4 + 2; place(h); y = bloc([s], 15, y, 180) + 2; }
  if (devis) { place(28); doc.setDrawColor(180); doc.rect(15, y, 85, 24); }
  const n = doc.getNumberOfPages(); for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFontSize(8); doc.setTextColor(110); txt([v.titre, d.numero, `page ${i} sur ${n}`].filter(Boolean).join(', '), 105, 290, { align: 'center' }); }
  await livrer(doc, `${nom}-${d.numero || 'brouillon'}-${a.titre || ''}`);
}
