// La tour : 10 thèmes de 300 m. Tout le parcours est tiré au sort à partir d'une graine : même graine, même tour partout,
// découpé en étapes de 25 m. Chaque étape commence par un palier et contient une épreuve à passer ensemble.
import { Calcul as Math } from './calcul.js'; // même tour sur le serveur et dans tous les navigateurs
import { LARGE, VOIES, piste } from './engins.js';
import { dur } from './dur.js';
export { dur };
import { NOUVEAUX } from './nouveaux.js';
import { TAILLES, NEUVES, epreuves, place } from './epreuves.js';
const mat = (yaw = 0, pitch = 0) => { const c = Math.cos(yaw), s = Math.sin(yaw), a = Math.cos(pitch), b = Math.sin(pitch); return [c * a, -c * b, s, b, a, 0, -s * a, s * b, c]; };
// plus : l'élément propre au thème. glisse : adhérence. grav : pesanteur.
export const ZONES = [
  { id: 'chantier', nom: 'Chantier', plus: 'tapis' }, { id: 'egypte', nom: 'Égypte' }, { id: 'rome', nom: 'Rome' }, { id: 'japon', nom: 'Japon', plus: 'roue' },
  { id: 'amerique', nom: 'Amérique', plus: 'asc' }, { id: 'informatique', nom: 'Informatique', plus: 'tapis' }, { id: 'glace', nom: 'Glace', glisse: .6 },
  { id: 'enfer', nom: 'Enfer', plus: 'asc' }, { id: 'espace', nom: 'Espace', plus: 'roue', grav: .75 }, { id: 'paradis', nom: 'Paradis', plus: 'roue' }
];
export const PAS = 300, ETAPE = 25, RAYON = 20; // RAYON : demi-largeur du terrain de jeu
const D = { geante: [3.8, 3.8, 4.4], big: [5.4, 1.4, 3], small: [2.1, 1.3, 2.1], beam: [6.4, .5, .9], round: [2.3, 1.6, 2.3], ramp: [5.4, .4, 2.4], mover: [3.6, .5, 3], asc: [3.4, .5, 3], tapis: [5.2, .5, 2.4], roue: [3.6, .5, 3.6], long: [8, 1.1, 3.8], grue: [3.8, .6, 3], navette: [6.4, .6, 3.4], drone: [6, .4, 2.6], tyro: [6.6, .3, .5], tremplin: [2.8, .6, 2.8], pente: [7, .4, 4.4], pad: [9, 1, 6.4],
  couloir: [11, 1.1, 4.6], os: [3.9, .24, .4], catapulte: [6.4, .8, 6.4], canon: [6.4, .8, 6.4], disque: [7, .7, 7], souffle: [5.4, .7, 5.4], bloc: [2.7, .9, 2], gare: [7.6, 1, 5], ...TAILLES };
const GROS = { chantier: 2.5, egypte: 1.5, rome: 1.1, japon: 1.1, amerique: 1.35, informatique: .7, glace: 1.5, enfer: 1.8, espace: 1, paradis: 1.1 };
// Les épreuves tournent d'une étape à l'autre.
export const DEFIS = ['laser', 'geante', 'os', 'souffle', 'surgit', 'anneaux', 'pluie', 'helice', 'chicane', 'vallons', 'pistons', 'tyro', 'boules', 'tyro', 'pendule', 'tremplins', 'grues', 'paroi', ...NOUVEAUX]; // les nouveaux passent dans les deux paquets : on les croise plus souvent que les poings et les lasers
// Par groupe de trois étapes : une étape à épreuves, puis une grande montée de 50 m d'un coup, qui occupe les deux suivantes.
export const MONTEES = ['voiture', 'canon', 'train', 'catapulte', 'drone', 'granderoue', 'navette', 'godets'];
// Tout ce qui bouge va plus vite avec la hauteur.
function presser(cols) {
  for (const c of cols) { const d = dur(c.e ?? 0), m = c.mv; if (!d) continue; if (c.om) c.om *= 1 + d;
    if (c.course) { for (const o of c.course.obst) if (o.om) o.om *= 1 + .4 * d; continue; }
    if (c.tx != null && c.sens) { const v = 1 + d * (c.rouage || c.pistons ? .45 : c.tronc ? .4 : .8); c.tx *= v; c.tz *= v; c.sens *= v; }
    if (!m || ['port', 'duo', 'danse', 'tombe', 'bascule', 'levis', 'vole'].includes(m.f)) continue;
    if (m.f === 'tourne') m.om *= 1 + .3 * d; else if (m.f === 'orbite') m.om *= 1 + d * .45; else if (m.f === 'nav' || m.f === 'fleche') { const v = 1 + .5 * d; m.A /= v; m.V /= v; } else if (m.f === 'boucle') m.V *= 1 + d * .15; else if (m.f === 'pend') m.T /= 1 + d * (c.swing ? .15 : .28);
    else if (m.f === 'suite') { const v = 1 + .5 * d; m.T /= v; m.ph /= v; m.pts = m.pts.map(q => q.length > 4 ? [q[0] / v, q[1], q[2], q[3], q[4] * v, q[5] * v * v] : [q[0] / v, q[1], q[2], q[3]]); } else if (!m.f) m.T /= 1 + d * (c.kind === 'suspendu' ? .25 : .5); }
}
export function hasard(g) { let s = (g * 48271 + 11) % 2147483647 || 7; for (let i = 0; i < 4; i++) s = s * 16807 % 2147483647; return () => (s = s * 16807 % 2147483647) / 2147483647; }
const RONDS = new Set(['round', 'roue', 'tremplin', 'catapulte', 'canon', 'disque', 'souffle', 'ventilo']);
const BOUGE = new Set(['mover', 'asc', 'tapis', 'roue']);
// Mélange une liste, sans remettre deux fois de suite la même chose d'un paquet à l'autre.
const melange = (L, R) => { const a = L.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
const pioche = (L, R, n) => { const S = []; while (S.length < n) { const m = melange(L, R); while (S.length && S.slice(-2).includes(m[0])) m.push(m.shift()); S.push(...m); } return S; };
// Les obstacles de la route. v : le côté par où passer, lu par le pilote automatique.
function parcours(N, R, hw) {
  const obst = [], T = pioche(['trou', 'slalom', 'glisse', 'mur', 'saut', 'demi', 'eol', 'chicane', 'saut', 'pont', 'duo', 'trou', 'mur', 'ilots'], R, 60); let s = 24, m = 0;
  const bloc = (s, u, r, v) => obst.push({ t: 'bloc', s, u, r, v, d: Math.floor(R() * 3) }), trou = (s, l, u0, u1, v) => obst.push({ t: 'trou', s, l, u0, u1, v }), moitie = (s, l, c) => trou(s, l, c < 0 ? -9 : -.9, c < 0 ? .9 : 9, -c * 2.45), milieu = (s, l, c) => trou(s, l, c < 0 ? -2.6 : -1.7, c < 0 ? 1.7 : 2.6, c < 0 ? 2.85 : -2.85);
  while (s < N - 34) { const o = T[m++], c = R() < .5 ? -1 : 1;
    if (o === 'trou') { const l = 10 + Math.floor(R() * 5); milieu(s, l, c); s += l + 14; } // un trou en plein milieu, à contourner
    else if (o === 'demi') { const l = 12 + Math.floor(R() * 6); moitie(s, l, c); s += l + 14; } // la moitié de la route manque
    else if (o === 'chicane') { for (let j = 0; j < 3; j++) moitie(s + j * 22, 8, j % 2 ? -c : c); s += 66; }
    else if (o === 'ilots') { milieu(s, 8, c); bloc(s + 21, -c * 2.4, 1, c * 2.1); milieu(s + 36, 8, -c); s += 58; }
    else if (o === 'pont') { const l = 18; trou(s, l, -9, -1.6, 0); trou(s, l, 1.6, 9, 0); s += l + 13; } // un pont étroit
    else if (o === 'mur') { const n = R() < .35 ? 0 : c; if (n) for (const u of [-3, -.8]) bloc(s, u * n, .95, 2.4 * n); else for (const u of [-3.1, 3.1]) bloc(s, u, .95, 0); s += 15; }
    else if (o === 'slalom') { for (let j = 0; j < 4; j++) bloc(s + j * 14, (j % 2 ? -c : c) * hw * .4, 1.15, (j % 2 ? c : -c) * 1.7); s += 57; }
    else if (o === 'glisse' || o === 'duo') { const n = o === 'duo' ? 5 : 4, pas = 9.5, om = 1.25 + R() * .3, f = R() * 6; for (let j = 0; j < n; j++) obst.push({ t: 'glisse', s: s + j * pas, u: 0, r: 1, a: hw - 1.1, om: om * (j % 2 ? -1 : 1) * (1 + (j % 3) * .18), ph: f + j * 1.9, suite: (n - 1 - j) * pas }); s += (n - 1) * pas + 16; } // une rangée de blocs, chacun à son allure et à contresens du précédent
    else if (o === 'saut') { s += 8; const w = R() < .4, l = 5 + Math.floor(R() * 2); obst.push({ t: 'rampe', s, l: 3.2, k: .36, u: c * (w ? .9 : 1.6), d: w ? 6 : 3.4 }, { t: 'trou', s: s + 3.2, l, u0: -9, u1: 9, pu: -c * (hw - .55) }); s += 25; } // pu : une planche, pour ceux qui passent à pied
    else if (o === 'eol') { obst.push({ t: 'eol', s, c, om: -.95 * c, ph: R() * 6 }); s += 16; }
    else s += 1; }
  return { obst };
}
// Les quatre voies : à chaque rang, une voie reste libre (f). Les autres se bouchent, se cassent, ou portent un wagon arrêté.
function voies4(N, R) {
  const obst = []; let s = 34, f = 1, m = 0;
  while (s < N - 34) { const dur = Math.min(1, m / 14); m++;
    if (m % 5 === 0) { obst.push({ t: 'barre', s, f }); s += 17; continue; }
    let g = f; if (m % 5 !== 1) { const q = R(); g = f + (q < .42 ? -1 : q < .84 ? 1 : 0); if (g < 0) g = 1; if (g > 3) g = 2; } const wagon = R() < .3, L = wagon ? 9 + Math.floor(R() * 5) : 0; let mis = 0, creux = 0;
    for (let v = 0; v < 4; v++) { if (v === g) continue; const q = R(); if (q > .62 + dur * .3 && !(v === f && !mis)) continue; mis++;
      if (wagon && q < .5) obst.push({ t: 'wagon', s: s + L / 2, l: L, u: VOIES[v], v }); else if (q < .22) creux = 7, obst.push({ t: 'trou', s: s - 1, l: 11, u0: VOIES[v] - 1.15, u1: VOIES[v] + 1.15, v }); else obst.push({ t: 'bloc', s, u: VOIES[v], r: .8, v }); }
    const fin = Math.max(wagon ? L + 1 : 4.5, creux && creux + 3.5); obst.push({ t: 'rang', s: s + fin, f: g }); f = g; s += Math.max(wagon ? L + 1 : 0, creux) + 18 - dur * 3; }
  return { obst };
}
// De quoi marcher sur les routes et les rails : des dalles de 3 m entre les trous, et les obstacles en dur.
function dalles(cols, c) {
  const { P, L, obst } = c.course, hw = LARGE[c.kind], o = {}, T = obst.filter(q => q.t === 'trou');
  const boite = (s, u, l, h, d, y, k, plus) => { piste(P, s, u, 0, o); const yaw = Math.atan2(-o.tz, o.tx), p = Math.atan2(o.p + k, 1); cols.push({ t: 'b', x: o.x, y: o.y + y, z: o.z, hx: l / 2, hy: h / 2, hz: d / 2, w: l, h, d, r: l / 2, m: mat(yaw, p), yaw, kind: 'dalle', dalle: 1, zone: c.zone, e: c.e, gl: 1, g: c.g || 1, vi: 0, route: c.route, s0: s, ...plus }); };
  const S = new Set(); for (let s = 0; s <= L; s += 3) S.add(Math.min(s, L)); S.add(L); for (const q of T) { S.add(q.s); S.add(q.s + q.l); } const A = [...S].filter(s => s >= 0 && s <= L).sort((a, b) => a - b);
  for (let i = 0; i < A.length - 1; i++) { const a = A[i], b = A[i + 1], m = (a + b) / 2; let l = [[-hw, hw]]; if (b - a < .05) continue;
    for (const q of T) if (m > q.s && m < q.s + q.l) l = l.flatMap(([x, y]) => q.u1 <= x || q.u0 >= y ? [[x, y]] : [[x, Math.max(x, q.u0)], [Math.min(y, q.u1), y]].filter(e => e[1] - e[0] > .2));
    for (const [x, y] of l) boite(m, (x + y) / 2, b - a + .06, .4, y - x, -.2, 0); }
  // Un mur pend sous le bout de chaque trou, et le long de la route là où l'éolienne peut nous jeter. On s'y accroche tout en bas, et la remontée est dure :
  // trois panneaux séparés par du vide, qu'on franchit d'un bond, et des lasers qui clignotent sur les deux du haut.
  const mur = (s, u, large, cote, n) => { piste(P, s, u, 0, o); const yaw = Math.atan2(-o.tz, o.tx) + (cote ? 1.5708 : 0), M = mat(yaw), base = { zone: c.zone, e: c.e, gl: 1, g: c.g || 1, vi: 0, yaw, m: M, vx: 0, vy: 0, vz: 0 }, [ox, oy, oz] = [o.x, o.y, o.z];
    const court = c.kind === 'voiture' && !cote; // sous un trou de la route : un grand panneau tout en bas, puis trois petits, loin les uns des autres
    (court ? [[-1.8, -.3], [-4.8, -3.3], [-7.8, -6.3], [-18.5, -9.3]] : [[-4.6, -.3], [-10.2, -5.8], [-19, -11.4]]).forEach(([a, b], j, L) => { const h = b - a, y = oy + (a + b) / 2, g = { ...base, t: 'b', x: ox, y, z: oz, hx: .07, hy: h / 2, hz: large / 2, w: .14, h, d: large, r: large / 2, kind: 'grillage', grimpe: 1, mur: 1, chute: 1, etage: j, route: c.route, rayons: [] }; cols.push(g); if (j === L.length - 1) return;
      const ray = (dz, dy, hz, ph) => { const q = { ...base, t: 'b', x: ox + M[2] * dz, y: y + dy, z: oz + M[8] * dz, hx: .05, hy: .06, hz, dz, dy, kind: 'rayon', chute: 1, fant: 1, eclat: { P: 3.4, on: 1.2, ph } }; cols.push(q); g.rayons.push(q); }; if (court) ray(0, 0, large / 2, n * .7 + j * 1.1); else if (j) ray(0, .3, large / 2, n * .7); else for (const z of [-1, 1]) ray(z * large / 4, z * .7, large / 4, n * .7 + (z > 0 ? 1.5 : .4)); }); };
  T.forEach((q, n) => { const a = Math.max(-hw, q.u0), b = Math.min(hw, q.u1); mur(q.s + q.l + .1, (a + b) / 2, b - a, 0, n); }); if (c.kind === 'voiture') { for (const q of obst) if (q.t === 'eol') for (let j = 0; j < 4; j++) mur(q.s + j * 3 - 1.5, -q.c * (hw + .02), 3, 1, j); }
  for (const q of obst) { if (q.pu != null) boite(q.s + q.l / 2, q.pu, q.l + .8, .3, 1.1, -.15, 0);
    if (q.t === 'bloc') boite(q.s, q.u, q.r * 1.7, 1.3, q.r * 1.7, .65, 0, { mur: 1 }); else if (q.t === 'barre') boite(q.s, 0, .2, .55, hw * 2, .28, 0, { mur: 1 }); else if (q.t === 'rampe') boite(q.s + q.l / 2, q.u, q.l * 1.06, .3, q.d, q.l * q.k / 2 - .15, q.k);
    else if (q.t === 'wagon') { const n = Math.max(1, Math.round(q.l / 4.6)); for (let j = 0; j < n; j++) boite(q.s - q.l / 2 + (j + .5) * q.l / n, q.u, q.l / n - .2, 2.35, 1.8, 1.17, 0, { mur: 1 }); } }
}
// graine : le numéro de la tour. Il en existe un million, chacune se plie en moins d'une seconde.
export const nouvelle = () => 1 + Math.floor(globalThis.Math.random() * 999999);
export function build(graine = 0) { for (let q = 0; ; q++) { const l = plier(graine, q); if (l) { for (const c of l.cols.filter(c => c.course)) dalles(l.cols, c); return l; } } } // une tour qui se coince est retirée aussitôt, et tout le monde retombe sur la même
function plier(graine, reprise) {
  const G0 = (graine * 104729 + reprise * 15485863) % 2147483647, RG = hasard(G0 + 77), ordre = [0, ...melange([1, 2, 3, 4, 5, 6, 7, 8], RG), 9].map(i => ZONES[i]); // on part du chantier, on finit au paradis, le reste change
  const VE = pioche(DEFIS, RG, 60), NE = pioche(NEUVES, RG, 60), LISTE = VE.flatMap((v, i) => [NE[i], v]), GRANDES = pioche(MONTEES, RG, 64);
  const cols = [], route = [], zones = [], etapes = [], voies = [], vols = []; let y = 0, vi = 0, ne = 0, cap = 0, av = null; // cap : direction de marche, av : plateforme précédente
  const plus = o => { const c = { m: mat(0), zone: 'chantier', vi: vi++, gl: 1, g: 1, yaw: 0, ...o }; cols.push(c); return c; };
  // Volume occupé par une plateforme : son bloc, plus la hauteur libre qu'il faut au-dessus pour sauter.
  const reserve = (c, dx, dz, bas, solide, haut, k) => vols.push({ x: c.x, z: c.z, ux: Math.cos(c.yaw), uz: -Math.sin(c.yaw), a: dx, b: dz, y0: bas, y1: solide, y2: haut, k, r: Math.hypot(dx, dz) });
  const RATES = { n: 0 };
  const touche = (A, B, e) => { const x = B.x - A.x, z = B.z - A.z; const l = A.r + B.r + e; if (x * x + z * z > l * l) return false; for (const [u, w] of [[A.ux, A.uz], [-A.uz, A.ux], [B.ux, B.uz], [-B.uz, B.ux]]) if (Math.abs(x * u + z * w) > e + A.a * Math.abs(A.ux * u + A.uz * w) + A.b * Math.abs(-A.uz * u + A.ux * w) + B.a * Math.abs(B.ux * u + B.uz * w) + B.b * Math.abs(-B.uz * u + B.ux * w)) return false; return true; };
  const libre = n0 => { for (let i = n0; i < vols.length; i++) { const A = vols[i]; if (!A.ext && Math.hypot(A.x, A.z) > (A.lim || RAYON)) return false; for (let j = Math.max(0, i - 220); j < i; j++) { const B = vols[j]; if (A.f && A.f === B.f && A.f[0] === 'd' || A.k - B.k < 2 && A.k >= B.k || A.f && A.f === B.f && Math.abs(A.k - B.k) < 2) continue; if ((A.y0 < B.y2 && A.y1 > B.y0 || B.y0 < A.y2 && B.y1 > A.y0) && touche(A, B, A.f && A.f === B.f ? .05 : .8)) { return false; } } } return true; };
  const poser = (kind, Z, x, z, h, top, e, o = {}) => {
    let [w, hh, d] = D[kind]; if (kind === 'big') hh = GROS[Z.id]; w = o.w || w; hh = o.h || hh; d = o.d || d;
    const yaw = -h, pitch = kind === 'ramp' || kind === 'pente' ? .3 : 0, rond = RONDS.has(kind), m = mat(yaw, pitch), yy = pitch ? top + Math.sin(.3) * w / 2 : top;
    const c = { t: rond ? 'c' : 'b', x, y: yy - hh / 2, z, hx: w / 2, hy: hh / 2, hz: (rond ? w : d) / 2, r: w / 2, m, yaw, pitch, kind, zone: Z.id, w, h: hh, d, route: route.length, e, vi: vi++, gl: Z.glisse || 1, g: Z.grav || 1 };
    const la = 1.3 + .4 * dur(e); if (kind === 'mover') c.mv = { x: m[2] * la, y: 0, z: m[8] * la, T: [7, 5, 8.5][ne % 3], ph: ne * 1.7 };
    if (kind === 'asc') c.mv = { x: 0, y: .9, z: 0, T: 6, ph: ne };
    if (kind === 'tapis') { const s = ne % 3 ? -1.5 : 1.5; c.tx = m[0] * s; c.tz = m[6] * s; c.sens = s; }
    if (kind === 'roue') c.om = ne % 2 ? .8 : -.8;
    ne++; cols.push(c); const lat = kind === 'mover' ? la : kind === 'grue' ? 2.1 : 0, v = kind === 'asc' ? .9 : 0, mont = pitch ? Math.sin(.3) * w : 0;
    reserve(c, w / 2, c.hz + lat, top - hh - v, top + mont + v, top + mont + v + 4.2 + (kind === 'tremplin' ? 3 : 0), route.length); return c;
  };
  // Un coin tourné de travers ne doit pas venir toucher la plateforme d'avant.
  const proche = (A, x, z, a, b, e) => touche({ x: A.x, z: A.z, ux: Math.cos(A.yaw), uz: -Math.sin(A.yaw), a: A.hx, b: A.hz, r: Math.hypot(A.hx, A.hz) }, { x, z, ux: Math.cos(cap), uz: Math.sin(cap), a, b, r: Math.hypot(a, b) }, e);
  // Pose la suite du chemin devant la plateforme précédente, dans la direction du cap.
  const put = (kind, Z, gap, dy, e, o = {}) => {
    const du = dur(e); if (gap >= 1.1 && gap <= 1.6 && dy < 2 && kind !== 'mur') gap += du * (kind === 'suspendu' || kind === 'grue' ? .8 : 1.1); if (du && !o.w && ['small', 'round', 'suspendu', 'grue'].includes(kind)) o = { ...o, w: D[kind][0] * (1 - .28 * du), d: D[kind][2] * (1 - .28 * du) };
    const w = o.w || D[kind][0]; let x = 0, z = 0; const C = Math.cos(cap), S = Math.sin(cap); y += dy;
    if (av) { const q = Math.abs(C * Math.cos(av.yaw) - S * Math.sin(av.yaw)), r = Math.abs(C * Math.sin(av.yaw) + S * Math.cos(av.yaw)), t = av.t === 'c' ? av.r : Math.min(q > 1e-6 ? av.hx / q : 1e9, r > 1e-6 ? av.hz / r : 1e9); let l = t + gap + w / 2; for (let k = 0; k < 9; k++) { x = av.x + C * l; z = av.z + S * l; if (!proche(av, x, z, w / 2, (RONDS.has(kind) ? w : o.d || D[kind][2]) / 2, gap * .8)) break; l += .15; } } else { x = -7; z = -9; }
    const c = poser(kind, Z, x, z, cap, y, e, o); route.push({ c, top: c.pitch ? y + Math.sin(.3) * w / 2 : y }); av = c; if (c.pitch) y += Math.sin(.3) * w; return c;
  };
  const photo = () => [cols.length, route.length, vols.length, y, vi, ne, cap, av, voies.length], revenir = p => { cols.length = p[0]; route.length = p[1]; vols.length = p[2];[, , , y, vi, ne, cap, av] = p; voies.length = p[8]; };
  // Essaie plusieurs directions, de la plus proche du cap voulu à la plus éloignée, et garde la première qui passe.
  const tourner = (voulu, max, f) => { const p = photo(), d0 = Math.atan2(Math.sin(voulu - cap), Math.cos(voulu - cap)), d = Math.max(-max, Math.min(max, d0)), sg = d0 < 0 ? -1 : 1; for (const o of [0, .25, -.25, .5, -.5, .8, -.8, 1.15, -1.15, 1.6, -1.6]) { const q = d + o * sg; if (Math.abs(q) > max + .3) continue; cap = p[6] + q; f(); if (libre(p[2])) return true; revenir(p); } return false; };
  const bout = (c, u, r = 0) => { const s = u * (c.hx - r); return [c.x + c.m[0] * s, c.y + c.hy, c.z + c.m[6] * s]; };
  const boule = (c, r, pts, T, ph, e) => { const p0 = pts[0]; return plus({ t: 's', r, hx: r, hy: r, hz: r, x: c.x, y: c.y, z: c.z, kind: 'boule', boule: 1, e, zone: c.zone, mv: { f: 'suite', T, ph, pts, x: 0, y: 0, z: 0, bas: Math.min(...pts.map(q => q[2])) - 4, haut: Math.max(...pts.map(q => q[2])) } }); };
  const port = (kind, Z, A, e) => { const [w, h, d] = D[kind], c = plus({ t: 'b', x: A.x, y: A.y + A.hy + 2.6 - h / 2, z: A.z, hx: w / 2, hy: h / 2, hz: d / 2, w, h, d, r: w / 2, m: A.m, yaw: A.yaw, kind, zone: Z.id, e, prise: 1, route: route.length }); route.push({ c, top: c.y + c.hy }); return c; };
  const vers = (c, B, V, haut) => { const tour = Math.atan2(Math.sin(B.yaw - c.yaw), Math.cos(B.yaw - c.yaw)); c.mv = { f: 'port', tour, x: B.x - c.x, y: B.y + B.hy + 2.9 - c.hy - c.y, z: B.z - c.z, V, haut1: haut, b: haut ? 0 : -.5, bas: -3, haut: Math.max(10, B.y - c.y + 8) }; };
  const X = { put, poser, plus, reserve, route, vols, mat, de: n => hasard(G0 + n), get cap() { return cap; }, set cap(v) { cap = v; }, get y() { return y; }, set y(v) { y = v; }, get av() { return av; }, set av(v) { av = v; },
    // Un tuyau fin qui part du point (x, z) dans la direction h.
    fil(Z, x, z, h, top, L, e) { const r = .22, a = Math.cos(h), b = Math.sin(h), c = plus({ t: 'c', couche: 1, fil: 1, ax: a, az: b, x: x + a * L / 2, y: top - r, z: z + b * L / 2, r, hx: r, hz: r, hy: L / 2, w: L, h: r * 2, d: r * 2, m: [b, a, 0, 0, 0, -1, -a, b, 0], yaw: -h, kind: 'fil', zone: Z.id, e, route: route.length, gl: 1, g: Z.grav || 1 }); vols.push({ x: c.x, z: c.z, ux: a, uz: b, a: L / 2, b: .45, y0: top - .6, y1: top, y2: top + 3, k: route.length, r: L / 2 + .3 }); return c; },
    // Un rayon devant un grillage c, à dz sur le côté et dy en hauteur. P : période, on : durée allumée, P = 0 : toujours allumé.
    rayon(c, dz, dy, hx, hy, hz, P, on, ph) { const o = plus({ t: 'b', x: c.x + c.m[2] * dz, y: c.y + dy, z: c.z + c.m[8] * dz, hx: .05, hy, hz, dz, dy, m: c.m, yaw: c.yaw, kind: 'rayon', fant: 1, eclat: { P, on, ph }, e: c.e, zone: c.zone }); c.rayons.push(o); return o; },
    // Des pics derrière un grillage : ils reculent, tremblent, puis sortent et poussent tout le monde dans le vide.
    pics(c, dz, dy, ph) { const o = X.rayon(c, dz, dy, 0, .62, .8, 3.6, 1, ph); o.kind = 'pics'; o.pics = 1; return o; },
    // Les notes : d'abord deux temps larges pour prendre le rythme, puis des temps, des silences et des contretemps.
    danser(c, H, n, b, e, fleches) { const R = hasard(G0 + 500 + e), pas = fleches ? .74 - .12 * dur(e) : .68 - .14 * dur(e), t0 = 3.4, T = [t0]; let q = 0; while (T.length < n) { const r = R(), S = T.length < 3 ? [2] : r < .55 ? [1] : r < .75 ? [2] : [1.5, 1.5]; for (const d of S) if (T.length < n) T.push(t0 + pas * (q += d)); } c.danse = { T, t0, pas, n: Math.round(q) + 1, H, arr: { x: b.x, y: b.y, z: b.z, hy: b.hy, w: b.w, m: b.m } }; if (fleches) { let d = -1; c.danse.F = T.map(() => d = (d + 1 + Math.floor(R() * (d < 0 ? 4 : 3))) % 4); c.danse.vies = 5; c.danse.tol = .16; } c.mv = { f: 'danse', x: 0, y: H, z: 0, bas: 0, haut: H }; } };
  const DEFI = {
    ...epreuves(X),
    // Un rayon, et le bélier qu'il déclenche. h : hauteur, bouge : le rayon monte et descend.
    _laser(c, lx, cote, bouge, ph) { const P = (l, z) => [c.x + c.m[0] * l + c.m[2] * z, c.z + c.m[6] * l + c.m[8] * z], top = c.y + c.hy, a = P(lx, 0), z0 = cote * (c.hz + 1.35), b = P(lx, z0), D = -cote * (c.hz * 2 + .1);
      plus({ t: 'b', x: a[0], y: top + (bouge ? 1.3 : .5), z: a[1], hx: .05, hy: .05, hz: c.hz + .35, m: c.m, yaw: c.yaw, kind: 'laser', laser: 1, fant: 1, e: c.e, zone: c.zone, mv: { x: 0, y: bouge ? .85 : 0, z: 0, T: 4.4, ph } });
      plus({ t: 'b', x: b[0], y: top + .85, z: b[1], hx: 1, hy: .75, hz: .95, w: 2, h: 1.5, d: 1.9, m: c.m, yaw: c.yaw, kind: 'belier', belier: 1, e: c.e, zone: c.zone, cote, bx: c.m[2] * D, bz: c.m[8] * D }); (c.lasers ||= []).push([lx, bouge]); },
    laser(Z, e) { const c = put('couloir', Z, 1.4, .9, e); c.defile = 1; [-2.9, .1, 3.1].forEach((l, j) => DEFI._laser(c, l, j % 2 ? 1 : -1, j > 0, j * 2.1 + e)); },
    surgit(Z, e) { const c = put('couloir', Z, 1.4, .9, e); c.defile = 1; c.surgis = []; [-3, -.5, 2, 4.3].slice(0, 3).forEach((l, j) => { for (const s of [-1, 1]) { const b = plus({ t: 'b', x: c.x + c.m[0] * l + c.m[2] * s * 1.15, y: c.y + c.hy - 2.36, z: c.z + c.m[6] * l + c.m[8] * s * 1.15, hx: .8, hy: 2.3, hz: 1.12, w: 1.6, h: 4.6, d: 2.24, punch: 9, cote: s, m: c.m, yaw: c.yaw, kind: 'surgi', e, zone: Z.id, mv: { f: 'nav', x: 0, y: 4.6, z: 0, A: 1.6, V: .32, ph: j * 1.1 + (s > 0 ? 2 : 0) } }); c.surgis.push([l, s * 1.15, b.mv]); } }); },
    // Cinq cloisons à contourner. Chaque passage est barré par une porte laser qui clignote, et des blocs balaient les cases.
    chicane(Z, e) { const c = put('couloir', Z, 1.4, .9, e, { w: 16, d: 5.6 }), s0 = e % 4 < 2 ? 1 : -1, L = (l, z) => [c.x + c.m[0] * l + c.m[2] * z, c.z + c.m[6] * l + c.m[8] * z], h = 5.2, P = c.hz * 2 - 1.8; c.defile = 1; c.jalons = []; c.portes = [];
      [-5.4, -2.7, 0, 2.7, 5.4].forEach((l, j) => { const s = j % 2 ? -s0 : s0, q = L(l, -s * .9), g = L(l, s * (c.hz - .9)); plus({ t: 'b', x: q[0], y: c.y + c.hy + h / 2, z: q[1], hx: .07, hy: h / 2, hz: P / 2, m: c.m, yaw: c.yaw, kind: 'grillage', cloison: 1, lisse: 1, e, zone: Z.id }); c.jalons.push([l - .75, s * (c.hz - .85)], [l + .75, s * (c.hz - .85)]);
        c.portes.push([l, plus({ t: 'b', x: g[0], y: c.y + c.hy + 2.6, z: g[1], hx: .05, hy: 2.55, hz: .85, w: .1, h: 5.1, d: 1.7, fort: 1.7, m: c.m, yaw: c.yaw, kind: 'porte', barrage: 1, vers: [c.m[2] * s, c.m[8] * s], fant: 1, eclat: { P: 2.5, on: 1.25, ph: j * 1.7 + e }, e, zone: Z.id })]);
        if (j < 4) { const w = L(l + 1.35, 0); plus({ t: 'b', x: w[0], y: c.y + c.hy + 1.55, z: w[1], hx: .3, hy: 1.5, hz: .8, w: .6, h: 3, d: 1.6, lisse: 1, m: c.m, yaw: c.yaw, kind: 'surgi', e, zone: Z.id, mv: { x: c.m[2] * 1.7, y: 0, z: c.m[8] * 1.7, T: 5.4, ph: j * 2 + e } }); } }); put('big', Z, 1.3, .7, e); },
    // Treillis d'os : cinq couloirs d'os qui montent ensemble en tournant. Un seul chemin va jusqu'en haut ; les autres s'en écartent, puis finissent dans le vide sur un os pourri qui lâche.
    // On peut sauter d'un chemin à l'autre à tout moment.
    os(Z, e) { put('big', Z, 1.3, .9, e); const c0 = av, C = Math.cos(cap), S = Math.sin(cap), R = hasard(G0 + 900 + e), u0 = c0.hx + .7, dl = 3, pas = 2.5, n = 7, dy = 1.15, y0 = y, k0 = route.length, sg = C * -c0.z - S * -c0.x > 0 ? 1 : -1, K = 13, P = (l, z) => { const a = Math.max(0, l - u0) / K, r = K - sg * z, x = Math.min(l, u0) + Math.sin(a) * r, w = sg * (K - Math.cos(a) * r); return [c0.x + C * x - S * w, c0.z + S * x + C * w]; }, de = L => L[Math.floor(R() * L.length)], couloir = v => Math.abs(v) < 3;
      const bon = [de([-1, 0, 1])]; for (let j = 0; j < n; j++) bon.push(de([-1, -1, 0, 1, 1].map(q => bon[j] + q).filter(v => couloir(v) && (j < n - 1 || Math.abs(v) < 2))));
      const un = (j, a, b, faux) => { const p = P(u0 + dl * j, a * pas), q = P(u0 + dl * (j + 1), b * pas), top = y0 + .7 + dy * j, c = poser('os', Z, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.atan2(q[1] - p[1], q[0] - p[0]), top, e, { w: Math.hypot(q[0] - p[0], q[1] - p[1]) - .6 }); c.crane = [p, q]; c.route = faux ? null : k0 + j; vols.at(-1).k = k0 + j; if (!faux) route.push({ c, top }); return c; };
      const lache = c => { c.fragile = c.pourri = 1; c.mv = { f: 'tombe', x: 0, y: 0, z: 0, bas: -15, haut: 0 }; };
      let faux = [-2, -1, 0, 1, 2].filter(v => v !== bon[0] && Math.abs(v) < 2).map(v => ({ v, n: 0 }));
      for (let j = 0; j < n; j++) { un(j, bon[j], bon[j + 1]); const pris = [[bon[j], bon[j + 1]]], suite = [], place = (a, b) => couloir(b) && pris.every(([x, y]) => (a === x ? b !== y : (a - x) * (b - y) > 0)); if (j > n - 3) { faux = []; continue; }
        if (faux.length < 3) for (const d of R() < .5 ? [-1, 1] : [1, -1]) if (faux.length < 3) faux.push({ v: bon[j], n: 0, d }); // un faux chemin naît du bon
        for (const f of faux) { const V = (f.d ? [bon[j + 1] > f.v ? -1 : 1, 0, -f.d, f.d] : R() < .5 ? [-1, 0, 1] : [1, 0, -1]).map(q => f.v + q), b = V.find(v => place(f.v, v)); if (b == null) { if (f.c) lache(f.c); continue; } pris.push([f.v, b]); const c = un(j, f.v, b, 1), fin = j === n - 3 || f.n > 1 && R() < .5; if (fin) lache(c); else suite.push({ v: b, n: f.n + 1, c }); } faux = suite; }
      y = y0 + .7 + dy * (n - 1); cap += sg * dl * n / K; const q = P(u0 + dl * n, bon[n] * pas), c = poser('big', Z, q[0] + Math.cos(cap) * 2.8, q[1] + Math.sin(cap) * 2.8, cap, y += 1, e); route.push({ c, top: y }); av = c; },
    vallons(Z, e) { [-1.1, -1.1, -.8, 1.7, 1.8, 1.9, 1.8].forEach((dy, j) => { const c = put(j % 3 === 2 ? 'round' : 'small', Z, 1.5, dy, e, { w: j % 3 === 2 ? 2.4 : 2 }); c.pilier = 1; cap += (j % 2 ? 1 : -1) * .3; }); },
    // Un manège à quatre étages : une couronne large, une couronne serrée autour du mât, et ainsi de suite, chacune dans l'autre sens.
    anneaux(Z, e) { const A = put('big', Z, 1.3, .8, e), R0 = 6.1, R1 = 2.75, C = Math.cos(cap), S = Math.sin(cap), D = A.hx + 1.4 + R0 + .95, cx = A.x + C * D, cz = A.z + S * D, sens = e % 4 < 2 ? 1 : -1, y0 = y, k0 = route.length;
      const anneau = (top, om, n, R, w, d) => { const G = [], k = route.length; for (let j = 0; j < n; j++) { const a = j * 6.2832 / n, c = plus({ t: 'b', x: cx + Math.sin(a) * R, y: top - .3, z: cz + Math.cos(a) * R, hx: w / 2, hy: .3, hz: d / 2, w, h: .6, d, r: w / 2, m: mat(a), yaw: a, kind: 'bloc', bras: R, zone: Z.id, e, gl: Z.glisse || 1, g: Z.grav || 1, route: k, ph: j, mv: { f: 'orbite', x: Math.sin(a) * R, y: 0, z: Math.cos(a) * R, R, ph: a, om } }); G.push(c); } route.push({ c: G[0], top, groupe: G }); };
      const ht = 3.3; anneau(y0 + 1.2, .26 * sens, 4, R0, 3.2, 1.9); anneau(y0 + 1.2 + ht, -.38 * sens, 2, R1, 2.9, 1.8); anneau(y0 + 1.2 + ht * 2, .3 * sens, 4, R0, 3.2, 1.9); anneau(y0 + 1.2 + ht * 3, -.44 * sens, 2, R1, 2.9, 1.8); // on ne saute plus d'un étage à l'autre : il faut s'accrocher au bord
      plus({ t: 'c', x: cx, y: y0 + 5.7, z: cz, r: .7, hx: .7, hy: 7.7, hz: .7, w: 1.4, h: 15.4, d: 1.4, kind: 'moyeu', lisse: 1, e, zone: Z.id }); const l = R1 + .9 + 1.5 + 2.7; y = y0 + 1.2 + ht * 3 + 1.4; const c = poser('big', Z, cx + C * l, cz + S * l, cap, y, e, { h: .6 }); route.push({ c, top: y }); av = c;
      reserve({ x: cx, z: cz, yaw: 0 }, R0 + 1, R0 + 1, y0 - 2.2, y0 + 12.4, y0 + 13.4, k0 + 1); },
    helice(Z, e) { for (let j = 0; j < 3; j++) { const c = put('disque', Z, 1.4, 1.1, e); const a = j * .8, R = 1.42; c.helice = plus({ t: 'b', x: c.x + Math.sin(a) * R, y: c.y + c.hy + .45, z: c.z + Math.cos(a) * R, hx: 1.38, hy: .16, hz: .17, punch: 21, m: mat(a - 1.5708), yaw: a - 1.5708, kind: 'helice', e, zone: Z.id, mv: { f: 'orbite', x: Math.sin(a) * R, y: 0, z: Math.cos(a) * R, R, ph: a, om: (j % 2 ? -1 : 1) * (3.3 + j * .15) } }).i0 = 1; /* une seule pale, deux fois plus rapide */ c.bras = cols.length - 1; } },
    pistons(Z, e) { const c = put('couloir', Z, 1.4, .9, e, { d: 3 }); c.defile = 1; c.pistons = []; [-2.8, 0, 2.8].forEach((l, j) => { const s = j % 2 ? 1 : -1, z = s * (c.hz + 1.45); const b = plus({ t: 'b', x: c.x + c.m[0] * l + c.m[2] * z, y: c.y + c.hy + 1.65, z: c.z + c.m[6] * l + c.m[8] * z, hx: .85, hy: 1.6, hz: 1.4, w: 1.7, h: 3.2, d: 2.8, punch: 11, m: c.m, yaw: c.yaw, kind: 'piston', cote: s, e, zone: Z.id, mv: { f: 'nav', x: -c.m[2] * s * 2.7, y: 0, z: -c.m[8] * s * 2.7, A: 1.35, V: .22, ph: j * 1.3, sec: 1 } }); c.pistons.push([l, b.mv]); }); },
    souffle(Z, e) { const c = put('souffle', Z, 1.3, .6, e); c.souffle = 8.6; put('big', Z, 1.3, 7.4, e); },
    grillage(Z, e) { const c = put('long', Z, 1.4, .9, e), h = 3.5; c.cloture = 1; plus({ t: 'b', x: c.x, y: c.y + c.hy + h / 2, z: c.z, hx: .07, hy: h / 2, hz: 1.9, m: c.m, yaw: c.yaw, kind: 'grillage', grimpe: 1, e, zone: Z.id }); },
    // Une cheminée grillagée : on ne peut ni la contourner, ni passer par-dessus. Ses panneaux coulissent, chacun à contretemps, et on bondit de l'un à l'autre.
    paroi(Z, e) { const A = put('big', Z, 1.4, .8, e), C = Math.cos(cap), S = Math.sin(cap), M = mat(-cap), l = A.hx + 1.05, at = (u, z) => [A.x + C * u - S * z, A.z + S * u + C * z], y0 = y, n = 4, h = 2, pas = 2.5, W = 3.1, s = e % 4 < 2 ? 1 : -1, k0 = route.length; let top = 0;
      for (let j = 0; j < n; j++) { const fixe = j === n - 1, p = at(l, 0), yy = y0 + 1.7 + j * pas, c = plus({ t: 'b', x: p[0], y: yy, z: p[1], hx: .07, hy: h / 2, hz: fixe ? 2.9 : 1.35, m: M, yaw: -cap, kind: 'grillage', grimpe: 1, mur: 1, coul: 1, sommet: fixe ? 1 : 0, e, zone: Z.id, route: route.length, g: Z.grav || 1 }); if (!fixe) c.mv = { x: M[2] * 1.6, y: 0, z: M[8] * 1.6, T: 5.6, ph: j * s * 2.1 + e }; top = yy + h / 2; route.push({ c, top }); }
      const haie = (u, z, hx, hz, a, b) => { const p = at(u, z); plus({ t: 'b', x: p[0], y: (a + b) / 2, z: p[1], hx, hy: (b - a) / 2, hz, w: hx * 2, h: b - a, d: hz * 2, m: M, yaw: -cap, kind: 'cloture', lisse: 1, e, zone: Z.id }); };
      for (const t of [-1, 1]) haie(l - .85, t * W, .95, .04, y0 + .1, top + 1.6); haie(l - 1.8, 0, .04, W, y0 + 2.5, top + 1.6); const p = at(l - .85, 0); reserve({ x: p[0], z: p[1], yaw: -cap }, 1.1, W + .1, y0 - .3, top + 1.8, top + 2.4, k0);
      y = top + .1; const b = at(l + .12 + 4, 0), c = poser('long', Z, b[0], b[1], cap, y, e, { d: 6 }); route.push({ c, top: y }); av = c; },
    grues(Z, e) { for (let j = 0; j < 3; j++) { const c = put('grue', Z, 1.5, .8, e), s = j % 2 ? 1 : -1; c.mv = { x: c.m[2] * 2.1, y: 0, z: c.m[8] * 2.1, T: 8, ph: s * 1.571 + ne }; } },
    // La tyrolienne, comme le grand drone, part quand toute la cordée est accrochée (voir ports() dans sim.js).
    // Elle file sur 50 m en contournant la tour, avec cinq haies à sauter.
    tyro(Z, e) { const A = put('long', Z, 1.3, .9, e), d = port('tyro', Z, A, e), L = 50, C = Math.cos(cap), S = Math.sin(cap), sg = C * A.z - S * A.x > 0 ? -1 : 1, P = [[d.x, d.y, d.z]]; let h = cap, x = d.x, z = d.z; for (let j = 1; j <= L; j++) { if (j > 5 && j < L - 5) h += sg / 14.5; x += Math.cos(h); z += Math.sin(h); P.push([x, 0, z]); }
      cap = h; y += 1.8; const c = poser('long', Z, x, z, h, y, e); route.push({ c, top: y }); av = c; vers(d, c, 7.4, 0); const y1 = c.y + c.hy + 2.9 - d.hy, y0 = P[0][1]; P.forEach((p, j) => { const f = j / L; p[1] = y0 + (y1 - y0) * f - 1.2 * 4 * f * (1 - f); }); d.mv.pts = P; d.haies = [];
      for (let j = 0; j < 5; j++) { const i = 8 + Math.round(j * 8.6), q = P[i], a = -Math.atan2(P[i + 1][2] - P[i - 1][2], P[i + 1][0] - P[i - 1][0]); d.haies.push(plus({ t: 'b', x: q[0], y: q[1] - 1.35, z: q[2], hx: .16, hy: .62, hz: 1.25, w: .32, h: 1.24, d: 2.5, m: mat(a), yaw: a, kind: 'haie', haie: 1, fant: 1, rg: j, e, zone: Z.id })); }
      for (let j = 6; j < L - 4; j += 4) { const q = P[j], n = P[j + 1]; reserve({ x: q[0], z: q[2], yaw: -Math.atan2(n[2] - q[2], n[0] - q[0]) }, 2.2, 1.7, q[1] - 2.7, q[1] + 2.4, q[1] + 2.4, A.route + 1); } for (const v of vols.slice(-13)) v.lim = 27; },
    tremplins(Z, e) { for (let j = 0; j < 2; j++) { const c = put('tremplin', Z, 1.3, .4, e); c.tremp = 14 * Math.sqrt(Z.grav || 1); put('big', Z, 1.1, 3.5, e); } },
    // Le rouleau qu'on fait avancer en marchant : 16 m de rampe à remonter sans en tomber.
    geante(Z, e) { put('big', Z, 1.3, .8, e); const R1 = 2.6, L = 16, monte = 4.6, A = cols[cols.length - 1], g = put('geante', Z, .5, .4, e), B = put('long', Z, L + .5, .7 + monte, e), b = bout(B, -1), q = bout(A, 1), l = Math.hypot(b[0] - q[0], b[2] - q[2]), ux = (b[0] - q[0]) / l, uz = (b[2] - q[2]) / l;
      Object.assign(g, { t: 'c', r: R1, hy: 3.3, hx: R1, hz: 3.3, couche: 1, geante: 1, ux, uz, uy: monte / (l - 2 * (R1 + .45)), L: l - 2 * (R1 + .45), x: q[0] + ux * (R1 + .45), y: q[1] + .4 - R1, z: q[2] + uz * (R1 + .45), m: [ux, -uz, 0, 0, 0, 1, uz, ux, 0], yaw: Math.atan2(-uz, ux) }); },
    // Une longue pente. Les boules changent de couloir sans prévenir, et de temps en temps une énorme en bouche la moitié : tous du même côté !
    boules(Z, e) { const sg = e % 4 < 2 ? 1 : -1; for (let q = 0; q < 2; q++) { const c = put('pente', Z, .9, .3, e, { w: 20, d: 5.6 }), m = c.m, n = 9, dt = 1.15, T = n * dt, v = 5.2 + dur(e), R = hasard(G0 + 700 + e + q * 9), gros = 2 + Math.floor(R() * 4); c.balles = [];
      for (let j = 0; j < n; j++) { if (j === gros + 1) continue; const G = j === gros, r = G ? 1.55 : .55; let z = G ? (R() < .5 ? -1.2 : 1.2) : (Math.floor(R() * 5) - 2) * .98, z2 = G ? z : Math.max(-2, Math.min(2, z + (Math.floor(R() * 3) - 1) * .98));
        const P = (u, z) => [m[0] * u * c.hx + m[1] * (r + c.hy) + m[2] * z, m[3] * u * c.hx + m[4] * (r + c.hy), m[6] * u * c.hx + m[7] * (r + c.hy) + m[8] * z], h = P(.96, z), f = P(-1.01, z2), tr = c.w / v; const b = boule(c, r, [[0, h[0], h[1] + 6, h[2], -.01, 14], [.92, ...h], [.92 + tr, ...f, -.5, 20], [2.6 + tr, f[0] - m[0] * .9, f[1] - 29, f[2] - m[6] * .9]], T, j * dt, e); b.pente = c; c.balles.push(b); }
      if (!q) { put('big', Z, .9, .5, e, { w: 5.4, d: 4.4 }); cap += sg * 1.9; } } put('long', Z, .9, .7, e); },
    pluie(Z, e) { for (let j = 0; j < 6; j++) { const c = put('long', Z, 1.3, .7, e, { w: 4.8, d: 3.4 }), r = .6; if (j) cap += (e % 4 < 2 ? .45 : -.45); for (const s of [j % 2 ? 1 : -1]) { const w = (l, z, yy) => [c.m[0] * l + c.m[2] * z, yy, c.m[6] * l + c.m[8] * z], l = s * 1.05, o = c.hy + r; c.pluie = l; const A1 = w(l, 0, o + 8), B1 = w(l, 0, o), C1 = w(l, -1.0, o), D1 = w(l, -2.5, o), F1 = w(l, -4.5, o - 26); boule(c, r, [[0, ...A1, -.01, 16], [1, ...B1, 4, 16], [1.5, ...C1], [2.4, ...D1, -.2, 18], [4.1, ...F1]], Z.glisse ? 6.6 : 5.4, j * 1.3 + s * 1.3 + 2, e); c.bal = cols.at(-1).mv; } } put('big', Z, 1.3, .7, e); },
    // Cinq pendules d'affilée, chacun à sa vitesse.
    pendule(Z, e) { const sg = e % 4 < 2 ? 1 : -1; for (let j = 0; j < 5; j++) { const c = put('long', Z, 1.3, .8, e, { w: 6.2 }), r = .85, L = 6; c.etroit = 1; c.hz = 1; c.d = 2; c.pend = plus({ t: 's', r, hx: r, hy: r, hz: r, x: c.x, y: c.y + c.hy + .25 + r, z: c.z, kind: 'pendule', boule: 1, e, zone: Z.id, yaw: c.yaw, m: c.m, mv: { f: 'pend', T: [4.6, 3.3, 5.6, 2.9, 3.9][(j + e) % 5], ph: j * 1.8, L, amp: .85, ux: c.m[2], uz: c.m[8], x: 0, y: 0, z: 0, bas: 0, haut: 3 } }); cap += sg * .55; } put('big', Z, 1.3, .8, e); }
  };
  // Volumes que balaient les engins, à garder vides.
  const balaye = (c, dl, dz, b, h) => reserve(c, c.hx + dl, c.hz + dz, c.y + c.hy + b, c.y + c.hy + h, c.y + c.hy + h, c.route ?? route.length);
  const bras = (c, b, h, l = 3.9) => reserve(c, .6, l, c.y + c.hy + b, c.y + c.hy + h, c.y + c.hy + h, c.route); // la poutre qui tient un plateau
  const espace = { ...place(reserve, 0), grues: L => { for (const c of L) if (c.kind === 'grue') bras(c, 5.3, 7); }, helice: L => { for (const c of L) balaye(c, .1, .1, 0, 4.4); }, laser: L => balaye(L[0], 0, 2.4, 0, 3), pistons: L => balaye(L[0], 0, 3, 0, 4.4), chicane: L => balaye(L[0], 0, 2.4, 0, 5.6), surgit: L => { balaye(L[0], 0, 0, -5.8, 6.6); }, souffle: L => balaye(L[0], 0, 0, 0, 12), grillage: L => balaye(L[0], 0, 0, 0, 7), geante: L => { const g = L.find(c => c.geante); for (let s = 1.5; s < g.L + 3; s += 3) { const y = g.y + g.r + g.uy * Math.min(s, g.L); reserve({ x: g.x + g.ux * s, z: g.z + g.uz * s, yaw: Math.atan2(-g.uz, g.ux) }, 1.6, 3.4, y - 5.8, y, y + 3.4, g.route); } }, pendule: L => { for (const c of L) if (c.pend) balaye(c, -3, 4.8, .2, 7.6); }, pluie: L => { for (const c of L) balaye(c, 0, 0, 0, 7); } };
  const epreuve = (d, Z, n, r0) => { const v0 = vols.length; DEFI[d](Z, n); espace[d]?.(route.slice(r0).map(r => r.c)); for (let i = v0; i < vols.length; i++) vols[i].f = 'd' + n + '.' + v0; }; // deux épreuves de la même étape ne se mélangent pas
  // Grande montée : trampoline géant ou canon vers un palier très haut, ou route en spirale autour de la tour.
  const montee = (type, Z, n, haut, R) => {
    const v0 = vols.length, marque = () => { for (let i = v0; i < vols.length; i++) vols[i].f = 'd' + n; }, g = Z.grav || 1;
    if (type === 'catapulte' || type === 'canon') {
      const c = put(type, Z, 1.2, .5, n), D = 13 + R() * 2, mg = 7, C = Math.cos(cap), S = Math.sin(cap), y0 = y, k = route.length; const A = poser('pad', Z, c.x + C * D, c.z + S * D, cap, haut, n); A.arrivee = 1; route.push({ c: A, top: haut }); av = A; y = haut;
      const H = haut - y0, G = 20 * g, v = Math.sqrt(2 * G * (H + mg)), T = (v + Math.sqrt(v * v - 2 * G * H)) / G; c.lance = { arr: { x: A.x, y: A.y, z: A.z, hy: A.hy, w: A.w, m: A.m }, att: .45, mg, R: D * 1.5 };
      for (let q = 0; q < 14; q++) { const t = T * (q + .5) / 14, yy = y0 + v * t - G * t * t / 2; reserve({ x: c.x + C * D * t / T, z: c.z + S * D * t / T, yaw: -cap }, 2.4, 3, yy - 1.5, yy + 3, yy + 3, k); } marque(); return; }
    if (type === 'granderoue' || type === 'godets') { DEFI.granderoue(Z, n, haut, type === 'godets'); marque(); return; }
    if (type === 'navette') { DEFI.navette(Z, n, haut); marque(); return; }
    if (type === 'drone') { // tout droit vers le haut, puis de côté jusqu'au palier
      const c = put('long', Z, 1.2, .5, n), k = route.length, d = port('drone', Z, c, n), D = 11 + R() * 2, C = Math.cos(cap), S = Math.sin(cap), A = poser('pad', Z, c.x + C * D, c.z + S * D, cap, haut, n); A.arrivee = 1; route.push({ c: A, top: haut }); vers(d, A, 9.5, 1); av = A; const y0 = y; y = haut;
      reserve({ x: c.x, z: c.z, yaw: c.yaw }, 3.6, 2, y0 + 1, haut + 5, haut + 5, k); reserve({ x: c.x + C * D / 2, z: c.z + S * D / 2, yaw: -cap }, D / 2, 2, haut, haut + 5, haut + 5, k); marque(); return; }
    cap = Math.atan2(av.z, av.x) + (R() - .5) * 1.2; const A = put('gare', Z, 1.5, .7, n); vols[vols.length - 1].ext = Math.hypot(A.x, A.z) < 24.5; const sg = R() < .5 ? 1 : -1, C = Math.cos(cap), S = Math.sin(cap), a = [A.x + C * (A.hx + .1), A.z + S * (A.hx + .1)], ta = Math.atan2(a[1], a[0]), y0 = y, tour = 9.2 + R() * 2.2, tb = ta + sg * tour, rb = 9 + R() * 4, k = route.length, on = 2 + Math.floor(R() * 3), of = R() * 6, R1 = t => 37 + 2.6 * Math.sin(t * on + of); // la route fait une fois et demie le tour, en serpentant
    // arrivée : un palier dans l'alignement de la route, tourné vers l'intérieur
    const hb = tb + 3.1416 - sg * .55, B = poser('pad', Z, Math.cos(tb) * rb, Math.sin(tb) * rb, hb, haut, n), b = [B.x - Math.cos(hb) * (B.hx + 1), B.z - Math.sin(hb) * (B.hx + 1)]; B.arrivee = 1; const vb = vols.pop();
    const X = [], ZZ = [], her = (p, u, q, w, m) => { for (let j = 0; j < m; j++) { const t = j / m, t2 = t * t, t3 = t2 * t, f = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, -2 * t3 + 3 * t2, t3 - t2]; X.push(f[0] * p[0] + f[1] * u[0] + f[2] * q[0] + f[3] * w[0]); ZZ.push(f[0] * p[1] + f[1] * u[1] + f[2] * q[1] + f[3] * w[1]); } };
    const cer = t => [Math.cos(t) * R1(t), Math.sin(t) * R1(t)], tan = (t, l) => { const p = cer(t - sg * .01), q = cer(t + sg * .01), d = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / d * l, (q[1] - p[1]) / d * l]; }, t1 = ta + sg * .85, t2 = tb - sg * .8; her(a, [C * 34, S * 34], cer(t1), tan(t1, 34), 60); for (let j = 0; j < 480; j++) { const p = cer(t1 + (t2 - t1) * j / 480); X.push(p[0]); ZZ.push(p[1]); } her(cer(t2), tan(t2, 34), b, [Math.cos(hb) * 34, Math.sin(hb) * 34], 60); X.push(b[0]); ZZ.push(b[1]);
    const P = { X: [], Y: [], Z: [] }; let long = 0; const cum = [0]; for (let j = 1; j < X.length; j++) cum.push(long += Math.hypot(X[j] - X[j - 1], ZZ[j] - ZZ[j - 1])); const N = Math.floor(long); let j = 1; for (let s = 0; s <= N; s++) { const d = s * long / N; while (j < X.length - 1 && cum[j] < d) j++; const f = (d - cum[j - 1]) / (cum[j] - cum[j - 1] || 1); P.X.push(X[j - 1] + (X[j] - X[j - 1]) * f); P.Z.push(ZZ[j - 1] + (ZZ[j] - ZZ[j - 1]) * f); }
    const train = type === 'train', sm = t => t * t * (3 - 2 * t), HY = haut - y0, e0 = 12 / N, bo = Math.floor(3 + R() * 3); for (let s = 0; s <= N; s++) { const t = s / N, u = Math.max(0, Math.min(1, (t - e0) / (1 - 2 * e0))), l = u * .8 + sm(u) * .2; P.Y.push(y0 + HY * l + (train ? 1.3 : .9) * Math.sin(u * 3.1416) * Math.sin(u * 6.283 * bo)); }
    const hw = LARGE[type], { obst, nu } = train ? voies4(N, R) : parcours(N, R, hw);
    const v = plus({ t: 'b', x: P.X[3], y: P.Y[3], z: P.Z[3], hx: 1.6, hy: .8, hz: 1, w: 3.2, h: 1.6, d: 2, r: 1.6, m: mat(0), yaw: 0, kind: type, fant: 1, e: n, zone: Z.id, g, route: k, course: { P, L: N, obst, pentes: .36, arr: { x: B.x, y: B.y, z: B.z, hy: B.hy, w: B.w, d: B.d, m: B.m } } }); route.push({ c: v, top: y0 });
    B.route = k + 1; vb.k = k + 1; vols.push(vb); route.push({ c: B, top: haut }); av = B; y = haut; cap = hb;
    for (let s = 4; s < N; s += 6) { const x = P.X[s], z = P.Z[s]; if (Math.hypot(x, z) < 31) vols.push({ x, z, ux: 1, uz: 0, a: hw * .8, b: hw * .8, y0: P.Y[s] - 1, y1: P.Y[s] + .2, y2: P.Y[s] + 3.4, k, r: hw * 1.13, ext: 1 }); } marque(); A.gare = 1;
  };
  const deps = [], sel = [], rate = [], parZone = PAS / ETAPE; let recul = 0;
  { for (let n = 0; n < parZone * ZONES.length; n++) {
      const t = Math.floor(n / parZone), Z = ordre[t], du = dur(n), dep = photo(); deps[n] = dep; const type0 = Math.floor(n / 3), nd = type0 * 2, vide = n % 3 === 2, tire = q => { grande = n % 3 === 1 ? GRANDES[(type0 + (q >> 4) * 7) % 64] : null; const j = nd + (q >> 3) * 5; LD = grande || vide ? [] : [LISTE[j % 120], LISTE[(j + 1) % 120]]; }; let E, ok = false, grande, LD; // une épreuve qui ne rentre pas laisse vite sa place à une autre
      for (let essai = 0; essai < 60 && !ok; essai++) { revenir(dep); tire(essai); ok = true; if (essai) RATES.n++, RATES.e = RATES.e || {}, RATES.e[n] = (RATES.e[n] || 0) + 1;
        const R = hasard(G0 + 1000 + n * 37 + essai * 100003 + (sel[n] || 0) * 1299709), pt = () => { const q = R() * 6.283, r = (.45 + .55 * R()) * (RAYON - 3); return [Math.cos(q) * r, Math.sin(q) * r]; };
        // Le chemin vise un point du terrain, tout droit, puis un autre à l'opposé : on traverse le milieu, on part à gauche ou à droite.
        let but2 = pt(); const vise = () => { for (let q = 0; q < 20 && Math.hypot(but2[0] - av.x, but2[1] - av.z) < 7; q++) { for (let k = 0; k < 9; k++) { const b = pt(); if (k === 0 || Math.hypot(b[0] - av.x, b[1] - av.z) > Math.hypot(but2[0] - av.x, but2[1] - av.z)) but2 = b; if (Math.hypot(but2[0] - av.x, but2[1] - av.z) > 15) break; } } return Math.atan2(but2[1] - av.z, but2[0] - av.x); };
        let pad; ne = 0; if (av?.arrivee) pad = av; else if (av) { if (!tourner(vise(), 1.2, () => { pad = put('pad', Z, 1.5, n * ETAPE - y, n); })) { ok = false; RATES.pad = (RATES.pad || 0) + 1; continue; } } else { cap = .9; pad = put('pad', Z, 0, 0, n); }
        let der = 'pad', fait = !LD.length, id = 0; let quand = 1 + Math.floor(R() * 2); const defi = grande || LD.join('+'), but = (n + 1) * ETAPE - 1.3; E = { base: y, route: route.length - 1, pad, zone: t, n, defi }; ne = 0;
        const large = () => av.kind === 'long' ? .45 : der === 'big' || der === 'pad' || der === 'small' || der === 'round' ? 1.6 : .45;
        if (grande) { if (!tourner(vise(), 1.2, () => montee(grande, Z, n, (n + 2) * ETAPE, R))) { ok = false; RATES[grande] = (RATES[grande] || 0) + 1; } }
        while (y < but && ok) {
          if (!fait && ne >= quand && (der === 'big' || ne > quand + 4)) { const i0 = cols.length, r0 = route.length; if (tourner(vise(), 1.6, () => { epreuve(LD[id], Z, n, r0); }) || tourner(cap + 3.1, 2.4, () => { epreuve(LD[id], Z, n, r0); })) { (E.sous ||= []).push([LD[id], r0, route.length - 1]); fait = ++id >= LD.length; quand = ne + 1; E.r0 ??= r0; E.r1 = route.length - 1; der = 'big'; continue; } }
          const w = { big: 3, small: 3, beam: 2, round: 2.2, mur: 1.5, ramp: .8, mover: 1.4 + 2.6 * du, asc: 1.2 * du }; if (Z.plus) w[Z.plus] = 1.8;
          if (BOUGE.has(der)) for (const k in w) if (k !== 'big' && k !== 'small') w[k] = 0;
          if (der !== 'big' && der !== 'pad') w.mur = 0; if (der === 'pad') w.mover = w.ramp = 0; if (Z.grav) w.beam = 0; w[der] = der === 'big' ? 1 : (w[der] || 0) * .35; if (der === 'ramp' || y > but - 2.4) w.ramp = 0;
          let s = 0; for (const k in w) s += w[k]; let r = R() * s, k = 'big'; for (const q in w) if ((r -= w[q]) <= 0 && w[q]) { k = q; break; }
          const lim = but + 1.2 - y, gap = k === 'ramp' ? .8 : k === 'mur' ? 1.25 + du * .4 : BOUGE.has(k) && k !== 'tapis' || BOUGE.has(der) ? 1.75 + du * .8 : 1.62 + R() * .5 + du * (1.1 + R() * .7), sz = 1 - .3 * du, o = du && k !== 'ramp' ? { w: D[k === 'mur' ? 'big' : k][0] * sz, d: D[k === 'mur' ? 'big' : k][2] * sz } : {}; // des sauts à la limite, sur des appuis de plus en plus petits
         
          let dy = k === 'mur' ? 3.3 + R() * .3 : k === 'ramp' ? .4 : BOUGE.has(k) ? 1.1 : k === 'beam' ? 1.2 + R() * .4 : 1.45 + R() * .45; if (dy > lim) dy = Math.max(.5, lim); if (y + dy > but + .9) dy = Math.max(.4, but - y + .4);
          if (!tourner(vise(), large(), () => put(k === 'mur' ? 'big' : k, Z, gap, dy, n, o))) { but2 = pt(); if (!tourner(vise(), av.kind === 'long' ? .6 : 1.6, () => put('small', Z, 1.4, Math.min(.9, lim), n))) { ok = false; RATES.coin = (RATES.coin || 0) + 1; break; } k = 'small'; } der = k === 'mur' ? 'big' : k;
        }
        if (ok && !fait) { ok = false; RATES['defi ' + LD[id]] = (RATES['defi ' + LD[id]] || 0) + 1; }
      }
      if (!ok && n && recul++ < 400) { rate[n] = (rate[n] || 0) + 1; const v = Math.max(0, n - 1 - (rate[n] >> 1) % 4); sel[v] = (sel[v] || 0) + 1; revenir(deps[v]); etapes.length = v; n = v - 1; continue; } // cul-de-sac : on refait l'étape d'avant autrement
      if (!ok) return null; etapes.push(E); // tour impossible à finir : à l'appelant d'en tirer une autre
    }
  }
  ordre.forEach((Z, t) => { const E = etapes[t * parZone]; zones.push({ ...Z, t, base: E.base, route: E.route, pad: E.pad, etape: E.n }); });
  plus({ t: 'c', x: 0, y: -1.5, z: 0, r: 60, hx: 60, hy: .5, hz: 60, kind: 'sol', sol: 1, e: -1, zone: 'chantier' });
  let f0; tourner(Math.atan2(-av.z, -av.x), 1.6, () => { f0 = put('pad', ordre[9], 1.6, 3000 - y, etapes.length - 1); }) || (f0 = put('pad', ordre[9], 1.6, 3000 - y, etapes.length - 1)); f0.fin = true; const haut = y;
  // Les vrais raccourcis : par un tuyau fin, on rejoint un ascenseur à rythme ou un mur géant à lasers, dehors, et on retombe 100 à 150 m plus haut sur le chemin.
  { const vide = (V, bas, top, sauf) => !vols.some(v => v.k !== sauf && v.y0 < top && v.y2 > bas && touche(v, V, .5)); let num = Math.floor(RG() * 2);
    const boite = (x, z, h, a, b) => ({ x, z, ux: Math.cos(h), uz: Math.sin(h), a, b, r: Math.hypot(a, b) });
    // Tir de canon : de quoi passer au-dessus du bord du palier avant d'y redescendre, sans rien rencontrer en route.
    const tir = (x, z, y0, b, G, k) => { const H = b.y + b.hy - y0, X = b.x - x, W = b.z - z, D = Math.hypot(X, W), i = Math.abs(X * b.m[0] + W * b.m[6]) / D, j = Math.abs(X * b.m[2] + W * b.m[8]) / D, bord = Math.min(i > 1e-6 ? b.hx / i : 1e9, j > 1e-6 ? b.hz / j : 1e9);
      for (let mg = 4; mg <= 24; mg += 2) { const v = Math.sqrt(2 * G * (H + mg)), q = Math.sqrt(2 * G * mg), T = (v + q) / G; if (2 * q / G / T * D < bord + 1.6) continue; let ok = true; for (let s = 0; s < 18 && ok; s++) { const f = (s + .5) / 18, t = f * T, y = y0 + v * t - G * t * t / 2; if (f * D > D - bord - .5 && y > y0 + H - .1) continue; ok = !vols.some(o => o.k !== k && o.y0 < y + 3.2 && o.y1 > y - 1 && touche(o, boite(x + X * f, z + W * f, Math.atan2(W, X), D / 30, 1.7), .3)); } if (ok) return mg; } return 0; };
    for (let n = 1; n < etapes.length - 6; n++) { if (n % 3) continue; const E = etapes[n], A = E.pad, a = E.route, y0 = E.base, Z = ordre[E.zone], lift = num % 2 === 0, k = lift ? 6 : 4, B = etapes[n + k], haut = B.base, HM = k * ETAPE - 27, t0 = Math.atan2(A.z, A.x); let P = null;
      for (let q = 0; q < 160 && !P; q++) { const t = t0 + ((q % 40) + 1 >> 1) * (q % 2 ? .13 : -.13), r = 24.2 + (q / 40 | 0) * .7, x = Math.cos(t) * r, z = Math.sin(t) * r, dx = x - A.x, dz = z - A.z, D = Math.hypot(dx, dz), h = Math.atan2(dz, dx), c1 = Math.abs(Math.cos(h) * A.m[0] + Math.sin(h) * A.m[6]), c2 = Math.abs(Math.cos(h) * A.m[2] + Math.sin(h) * A.m[8]), bord = Math.min(c1 > 1e-6 ? A.hx / c1 : 1e9, c2 > 1e-6 ? A.hz / c2 : 1e9);
        for (const s of lift ? [1] : [1, -1]) { const L = D - bord - (lift ? 2.6 : 1.5) - .3; if (L < 5 || L > 19 || route[a - 1]?.c.course && Math.cos(h) * A.m[0] + Math.sin(h) * A.m[6] < -.3) continue; /* pas du côté où la route arrive */ const o = { x, z, h, L, s, x0: A.x + Math.cos(h) * (bord + .1), z0: A.z + Math.sin(h) * (bord + .1) }; if (!vide(boite(A.x + Math.cos(h) * (bord + L / 2), A.z + Math.sin(h) * (bord + L / 2), h, L / 2, .5), y0 - .8, y0 + 2.6, a)) continue;
          if (lift) { if (!vide(boite(x, z, h, 2.7, 1.9), y0 - 1.5, haut + 5, a)) continue; } else { const g = h + s * 1.5708, u = Math.cos(g), w = Math.sin(g), g2 = g + s * .5, tx = x + u * 7, tz = z + w * 7; o.g = g; o.top = [tx, tz]; o.can = [tx + Math.cos(g2) * 8, tz + Math.sin(g2) * 8]; o.g2 = g2; if (Math.hypot(...o.can) > 28 || Math.hypot(tx, tz) > 28.5 || !vide(boite(x, z, g, 2.8, 1.6), y0 - 2.5, y0 + 4, a) || !vide(boite(x + u * 2.4, z + w * 2.4, g, 1, 2.8), y0 - 1, y0 + HM + 4, a) || !vide(boite(tx, tz, g, 4.1, 2), y0 + HM - 2, y0 + HM + 4.5, a) || !vide(boite(...o.can, g2, 3.3, 3.3), y0 + HM - 2, y0 + HM + 6, a) || !(o.mg = tir(...o.can, y0 + HM + .3, B.pad, 20 * (Z.grav || 1), B.route))) continue; }
          P = o; break; } }
      if (!P) continue; const L = [], V = voies.length + 1, v0 = vols.length, nd = (c, top) => { c.route = a + 1 + L.length; c.voie = V; L.push({ c, top }); return c; }, nf = 1 + Math.floor(P.L / 7), l = P.L / nf, C = Math.cos(P.h), S = Math.sin(P.h); for (let j = 0; j < nf; j++) nd(X.fil(Z, P.x0 + C * l * j, P.z0 + S * l * j, P.h, y0 + .04, l - .02, n), y0 + .04);
      if (lift) { const c = nd(poser('danse', Z, P.x, P.z, P.h, y0 + .15, n), y0 + .15); X.danser(c, k * ETAPE + 2, 18 + k, B.pad, n, true); c.rail = 1; vols.push({ ...boite(P.x, P.z, P.h, 2.7, 1.9), y0: y0 - 1, y1: haut + 5, y2: haut + 5, k: 0 }); }
      else { const u = Math.cos(P.g), w = Math.sin(P.g), top = y0 + HM; nd(poser('big', Z, P.x, P.z, P.g, y0 + .15, n, { h: 1.1 }), y0 + .15); const m = nd(plus({ t: 'b', x: P.x + u * 2.9, y: y0 - .4 + (HM + .4) / 2, z: P.z + w * 2.9, hx: .07, hy: (HM + .4) / 2, hz: 2.6, m: mat(-P.g), yaw: -P.g, kind: 'grillage', grimpe: 1, mur: 1, geant: 1, e: n, zone: Z.id, rayons: [] }), top), R = hasard(G0 + 900 + n); let cote = 1;
        for (let y = 9, j = 0; y < HM - 6; y += 6.5 + R() * 2, j++) { const dy = y - m.hy; if (j % 3 === 2) X.rayon(m, 0, dy, 0, .06, 2.6, 3.6, 1.3, j * 1.2); else if (j % 3 === 1) { X.pics(m, -1.45, dy, j * 1.2); X.pics(m, 1.45, dy + 1.6, j * 1.2 + 1.8); } else { cote = -cote; X.rayon(m, cote * 1.3, dy, 0, .06, 1.3, 0, 0, 0); } }
        nd(poser('long', Z, ...P.top, P.g, top, n), top); const c = nd(poser('canon', Z, ...P.can, P.g2, top + .3, n), top + .3), b = B.pad; c.lance = { arr: { x: b.x, y: b.y, z: b.z, hy: b.hy, w: b.w, m: b.m }, mg: P.mg, R: Math.max(16, Math.hypot(b.x - c.x, b.z - c.z) * 1.4) }; { const G = 20 * (Z.grav || 1), H = b.y + b.hy - top - .3, v = Math.sqrt(2 * G * (H + P.mg)), T = (v + Math.sqrt(2 * G * P.mg)) / G; for (let s = 0; s < 14; s++) { const f = (s + .5) / 14, y = top + .3 + v * f * T - G * f * f * T * T / 2; vols.push({ ...boite(c.x + (b.x - c.x) * f, c.z + (b.z - c.z) * f, 0, 2, 2), y0: y - 2, y1: y + 4, y2: y + 4, k: 0 }); } } vols.push({ ...boite(P.x + u * 2.6, P.z + w * 2.6, P.g, 1, 2.8), y0: y0 - 1, y1: top, y2: top, k: 0 }); }
      for (let i = v0; i < vols.length; i++) vols[i].k = -9; E.portee = haut + 5; A.raccourci = { h: P.h, m: k * ETAPE, type: lift ? 'rythme' : 'mur' }; voies.push({ id: V, a, b: B.route, type: lift ? 'rythme' : 'mur', noeuds: L }); num++; n += 2; } }
  // Chaque étape a sa tour de décor, posée là où le chemin ne passe pas : au milieu, à gauche, à droite.
  zones.forEach((Z, i) => Z.top = zones[i + 1]?.base ?? haut); const coeurs = [];
  etapes.forEach((E, i) => { E.top = etapes[i + 1]?.base ?? haut; const h = E.top - E.base - 2.5; if (h < 3) return; const R = hasard(500 + i), bas = E.base - 1, L = vols.filter(v => v.y2 > bas - 2 && v.y0 < bas + h + 3); let bon = null; for (let q = 0; q < 90 && !bon; q++) { const r = 2 + q * .27, g = R() * 6.283, v = { x: Math.cos(g) * r, z: Math.sin(g) * r, ux: 1, uz: 0, a: 4.2, b: 4.2, r: 5.9 }; if (!L.some(o => touche(v, o, .9))) bon = v; }
    bon ||= { x: 24.5, z: 0 }; const c = { t: 'c', x: bon.x, y: bas + h / 2, z: bon.z, r: 3.6, hy: h / 2, hx: 3.6, hz: 3.6, m: mat(0), yaw: 0, kind: 'coeur', zone: ordre[E.zone].id, h, e: i, vi: vi++ }; cols.push(c); coeurs.push(c); });
  const battes = []; for (let i = 0; i < 14; i++) { const n = [1, 7, 15, 24, 31, 40, 52, 60, 69, 80, 88, 97, 106, 115][i], c = etapes[n].pad, s = i % 2 ? 1 : -1; battes.push({ i, e: n, x: c.x + c.m[2] * 1.9 + c.m[0] * s * 2.4, y: c.y + c.hy, z: c.z + c.m[8] * 1.9 + c.m[6] * s * 2.4, yaw: i }); } // rares : une tous les 200 m environ
  presser(cols);
  return { graine, cols, route, zones, etapes, coeurs, battes, haut, voies, essais: RATES, chemins: voies.map(v => route.map((r, i) => i <= v.a || i >= v.b ? r : v.noeuds[i - v.a - 1] || route[v.b])) };
}
// Reprendre là où on en était : la dernière plateforme large et fixe à la hauteur atteinte ou juste en dessous.
export function reprise(level, k) { const R = level.route; k = Math.max(0, Math.min(R.length - 1, k | 0)); while (k > 0 && !(['pad', 'big', 'long', 'gare'].includes(R[k].c.kind) && !R[k].c.pend && !R[k].c.cloture)) k--; return k; }
export function poserSur(level, k) { const r = level.route[k], c = r.c, m = c.m; return (i, n) => { const s = (i - (n - 1) / 2) * Math.min(.95, (c.w - .8) / n); return [c.x - m[0] * s, r.top + .02, c.z - m[6] * s, Math.atan2(m[0], m[6])]; }; }
export function spawnAt(level, ei) {
  const E = level.etapes[ei], c = E.pad;
  return (i, n) => { const s = (i - (n - 1) / 2) * .95, m = c.m; return [c.x - m[0] * s, E.base + .02, c.z - m[6] * s, Math.atan2(m[0], m[6])]; };
}
