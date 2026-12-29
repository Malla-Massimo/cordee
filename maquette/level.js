// La tour : 10 thèmes de 300 m. Le parcours est tiré au sort une fois pour toutes (mêmes graines partout),
// découpé en étapes de 25 m. Chaque étape commence par un palier et contient une épreuve à passer ensemble.
import { mat } from './sim.js';
// plus : l'élément propre au thème. glisse : adhérence. grav : pesanteur.
export const ZONES = [
  { id: 'chantier', nom: 'Chantier', plus: 'tapis' }, { id: 'egypte', nom: 'Égypte' }, { id: 'rome', nom: 'Rome' }, { id: 'japon', nom: 'Japon', plus: 'roue' },
  { id: 'amerique', nom: 'Amérique', plus: 'asc' }, { id: 'informatique', nom: 'Informatique', plus: 'tapis' }, { id: 'glace', nom: 'Glace', glisse: .6 },
  { id: 'enfer', nom: 'Enfer', plus: 'asc' }, { id: 'espace', nom: 'Espace', plus: 'roue', grav: .75 }, { id: 'paradis', nom: 'Paradis', plus: 'roue' }
];
export const PAS = 300, ETAPE = 25, RAYON = 17; // RAYON : demi-largeur du terrain de jeu
const D = { geante: [3.8, 3.8, 4.4], big: [5.4, 1.4, 3], small: [2.1, 1.3, 2.1], beam: [6.4, .5, .9], round: [2.3, 1.6, 2.3], ramp: [5.4, .4, 2.4], mover: [3.6, .5, 3], asc: [3.4, .5, 3], tapis: [5.2, .5, 2.4], roue: [3.6, .5, 3.6], long: [8, 1.1, 3.8], grue: [3.8, .6, 3], navette: [6.4, .6, 3.4], drone: [6, .4, 2.6], tyro: [6.6, .3, .5], tremplin: [2.8, .6, 2.8], pente: [7, .4, 4.4], pad: [9, 1, 6.4] };
const GROS = { chantier: 2.5, egypte: 1.5, rome: 1.1, japon: 1.1, amerique: 1.35, informatique: .7, glace: 1.5, enfer: 1.8, espace: 1, paradis: 1.1 };
// Les épreuves tournent d'une étape à l'autre.
export const DEFIS = ['grillage', 'grues', 'geante', 'drone', 'pluie', 'navette', 'pendule', 'tremplins', 'tyro', 'paroi', 'boules'];
const ALT = /*ALT*/{}/*FIN*/; // graines de remplacement des étapes que les grimpeurs d'essai n'ont pas réussies
export function hasard(g) { let s = (g * 48271 + 11) % 2147483647 || 7; for (let i = 0; i < 4; i++) s = s * 16807 % 2147483647; return () => (s = s * 16807 % 2147483647) / 2147483647; }
const BOUGE = new Set(['mover', 'asc', 'tapis', 'roue']);
export function build(alt = ALT) {
  const cols = [], route = [], zones = [], etapes = [], voies = [], vols = []; let y = 0, vi = 0, ne = 0, cap = 0, av = null; // cap : direction de marche, av : plateforme précédente
  const plus = o => { const c = { m: mat(0), zone: 'chantier', vi: vi++, gl: 1, g: 1, yaw: 0, ...o }; cols.push(c); return c; };
  // Volume occupé par une plateforme : son bloc, plus la hauteur libre qu'il faut au-dessus pour sauter.
  const reserve = (c, dx, dz, bas, solide, haut, k) => vols.push({ x: c.x, z: c.z, ux: Math.cos(c.yaw), uz: -Math.sin(c.yaw), a: dx, b: dz, y0: bas, y1: solide, y2: haut, k, r: Math.hypot(dx, dz) });
  const RATES = { n: 0 };
  const touche = (A, B, e) => { const x = B.x - A.x, z = B.z - A.z; if (x * x + z * z > (A.r + B.r + e) ** 2) return false; for (const [u, w] of [[A.ux, A.uz], [-A.uz, A.ux], [B.ux, B.uz], [-B.uz, B.ux]]) if (Math.abs(x * u + z * w) > e + A.a * Math.abs(A.ux * u + A.uz * w) + A.b * Math.abs(-A.uz * u + A.ux * w) + B.a * Math.abs(B.ux * u + B.uz * w) + B.b * Math.abs(-B.uz * u + B.ux * w)) return false; return true; };
  const libre = n0 => { for (let i = n0; i < vols.length; i++) { const A = vols[i]; if (Math.hypot(A.x, A.z) > RAYON) return false; for (let j = Math.max(0, i - 160); j < i; j++) { const B = vols[j]; if (A.f && A.f === B.f && A.f[0] === 'd' || A.k - B.k < 2 && A.k >= B.k || A.f && A.f === B.f && Math.abs(A.k - B.k) < 2) continue; if ((A.y0 < B.y2 && A.y1 > B.y0 || B.y0 < A.y2 && B.y1 > A.y0) && touche(A, B, A.f && A.f === B.f ? .05 : .8)) { return false; } } } return true; };
  const poser = (kind, Z, x, z, h, top, e, o = {}) => {
    let [w, hh, d] = D[kind]; if (kind === 'big') hh = GROS[Z.id]; w = o.w || w; hh = o.h || hh; d = o.d || d;
    const yaw = -h, pitch = kind === 'ramp' || kind === 'pente' ? .3 : 0, rond = kind === 'round' || kind === 'roue' || kind === 'tremplin', m = mat(yaw, pitch), yy = pitch ? top + Math.sin(.3) * w / 2 : top;
    const c = { t: rond ? 'c' : 'b', x, y: yy - hh / 2, z, hx: w / 2, hy: hh / 2, hz: (rond ? w : d) / 2, r: w / 2, m, yaw, pitch, kind, zone: Z.id, w, h: hh, d, route: route.length, e, vi: vi++, gl: Z.glisse || 1, g: Z.grav || 1 };
    if (kind === 'mover') c.mv = { x: m[2] * 1.3, y: 0, z: m[8] * 1.3, T: 7, ph: ne };
    if (kind === 'asc') c.mv = { x: 0, y: .9, z: 0, T: 6, ph: ne };
    if (kind === 'tapis') { const s = ne % 3 ? -1.5 : 1.5; c.tx = m[0] * s; c.tz = m[6] * s; c.sens = s; }
    if (kind === 'roue') c.om = ne % 2 ? .8 : -.8;
    ne++; cols.push(c); const lat = kind === 'mover' ? 1.3 : kind === 'grue' ? 2.1 : 0, v = kind === 'asc' ? .9 : 0, mont = pitch ? Math.sin(.3) * w : 0;
    reserve(c, w / 2, c.hz + lat, top - hh - v, top + mont + v, top + mont + v + 3.7 + (kind === 'tremplin' ? 2.6 : 0), route.length); return c;
  };
  // Un coin tourné de travers ne doit pas venir toucher la plateforme d'avant.
  const proche = (A, x, z, a, b, e) => touche({ x: A.x, z: A.z, ux: Math.cos(A.yaw), uz: -Math.sin(A.yaw), a: A.hx, b: A.hz, r: Math.hypot(A.hx, A.hz) }, { x, z, ux: Math.cos(cap), uz: Math.sin(cap), a, b, r: Math.hypot(a, b) }, e);
  // Pose la suite du chemin devant la plateforme précédente, dans la direction du cap.
  const put = (kind, Z, gap, dy, e, o = {}) => {
    const w = o.w || D[kind][0]; let x = 0, z = 0; const C = Math.cos(cap), S = Math.sin(cap); y += dy;
    if (av) { const q = Math.abs(C * Math.cos(av.yaw) - S * Math.sin(av.yaw)), r = Math.abs(C * Math.sin(av.yaw) + S * Math.cos(av.yaw)), t = av.t === 'c' ? av.r : Math.min(q > 1e-6 ? av.hx / q : 1e9, r > 1e-6 ? av.hz / r : 1e9); let l = t + gap + w / 2; for (let k = 0; k < 9; k++) { x = av.x + C * l; z = av.z + S * l; if (!proche(av, x, z, w / 2, (kind === 'round' || kind === 'roue' || kind === 'tremplin' ? w : o.d || D[kind][2]) / 2, gap * .8)) break; l += .15; } } else { x = -7; z = -9; }
    const c = poser(kind, Z, x, z, cap, y, e, o); route.push({ c, top: c.pitch ? y + Math.sin(.3) * w / 2 : y }); av = c; if (c.pitch) y += Math.sin(.3) * w; return c;
  };
  const photo = () => [cols.length, route.length, vols.length, y, vi, ne, cap, av, voies.length], revenir = p => { cols.length = p[0]; route.length = p[1]; vols.length = p[2];[, , , y, vi, ne, cap, av] = p; voies.length = p[8]; };
  // Essaie plusieurs directions, de la plus proche du cap voulu à la plus éloignée, et garde la première qui passe.
  const tourner = (voulu, max, f) => { const p = photo(), d0 = Math.atan2(Math.sin(voulu - cap), Math.cos(voulu - cap)), d = Math.max(-max, Math.min(max, d0)), sg = d0 < 0 ? -1 : 1; for (const o of [0, .25, -.25, .5, -.5, .8, -.8, 1.15, -1.15, 1.6, -1.6]) { const q = d + o * sg; if (Math.abs(q) > max + .3) continue; cap = p[6] + q; f(); if (libre(p[2])) return true; revenir(p); } return false; };
  const bout = (c, u, r = 0) => { const s = u * (c.hx - r); return [c.x + c.m[0] * s, c.y + c.hy, c.z + c.m[6] * s]; };
  const boule = (c, r, pts, T, ph, e) => { const p0 = pts[0]; return plus({ t: 's', r, hx: r, hy: r, hz: r, x: c.x, y: c.y, z: c.z, kind: 'boule', boule: 1, e, zone: c.zone, mv: { f: 'suite', T, ph, pts, x: 0, y: 0, z: 0, bas: Math.min(...pts.map(q => q[2])) - 4, haut: Math.max(...pts.map(q => q[2])) } }); };
  const port = (kind, Z, A, e) => { const [w, h, d] = D[kind], c = plus({ t: 'b', x: A.x, y: A.y + A.hy + 2.6 - h / 2, z: A.z, hx: w / 2, hy: h / 2, hz: d / 2, w, h, d, r: w / 2, m: A.m, yaw: A.yaw, kind, zone: Z.id, e, prise: 1, route: route.length }); route.push({ c, top: c.y + c.hy }); return c; };
  const vers = (c, B, V, haut) => { const tour = Math.atan2(Math.sin(B.yaw - c.yaw), Math.cos(B.yaw - c.yaw)); c.mv = { f: 'port', tour, x: B.x - c.x, y: B.y + B.hy + 2.9 - c.hy - c.y, z: B.z - c.z, V, haut1: haut, b: haut ? 0 : -.5, bas: -3, haut: 10 }; };
  const DEFI = {
    grillage(Z, e) { const c = put('long', Z, 1.4, .9, e), h = 3.5; c.cloture = 1; plus({ t: 'b', x: c.x, y: c.y + c.hy + h / 2, z: c.z, hx: .07, hy: h / 2, hz: 1.9, m: c.m, yaw: c.yaw, kind: 'grillage', grimpe: 1, e, zone: Z.id }); },
    paroi(Z, e) { put('big', Z, 1.4, .8, e); const h = 4.9, c = put('long', Z, 1.5, 5, e), b = bout(c, -1); plus({ t: 'b', x: b[0] - c.m[0] * .12, y: b[1] - h / 2, z: b[2] - c.m[6] * .12, hx: .07, hy: h / 2, hz: 1.8, m: c.m, yaw: c.yaw, kind: 'grillage', grimpe: 1, mur: 1, e, zone: Z.id }); },
    grues(Z, e) { for (let j = 0; j < 3; j++) { const c = put('grue', Z, 1.5, .8, e), s = j % 2 ? 1 : -1; c.mv = { x: c.m[2] * 2.1, y: 0, z: c.m[8] * 2.1, T: 8, ph: s * 1.571 + ne }; } },
    // Drone et tyrolienne partent quand toute la cordée est accrochée (voir ports() dans sim.js).
    drone(Z, e) { const A = put('long', Z, 1.3, .9, e), d = port('drone', Z, A, e), c = put('long', Z, .9, 6.5, e); vers(d, c, 5.5, 1); },
    tyro(Z, e) { const A = put('long', Z, 1.3, .9, e), d = port('tyro', Z, A, e), c = put('long', Z, 9, -1.6, e); vers(d, c, 5, 0); },
    navette(Z, e) { const c = put('navette', Z, 1.3, .5, e); c.monte = 1; c.mv = { f: 'port', tour: 0, x: 0, y: 7.6, z: 0, V: 6, haut1: 0, b: 0, bas: 0, haut: 7.6 }; put('long', Z, 1.3, 7.8, e); },
    tremplins(Z, e) { for (let j = 0; j < 2; j++) { const c = put('tremplin', Z, 1.3, .4, e); c.tremp = 12.6 * Math.sqrt(Z.grav || 1); put('big', Z, 1.1, 2.9, e); } },
    geante(Z, e) { put('big', Z, 1.3, .8, e); const R1 = 2.6, L = 6, A = cols[cols.length - 1], g = put('geante', Z, .5, .4, e), B = put('long', Z, L + .5, .7, e), b = bout(B, -1), q = bout(A, 1), l = Math.hypot(b[0] - q[0], b[2] - q[2]), ux = (b[0] - q[0]) / l, uz = (b[2] - q[2]) / l;
      Object.assign(g, { t: 'c', r: R1, hy: 3.3, hx: R1, hz: 3.3, couche: 1, geante: 1, ux, uz, uy: 0, L: l - 2 * (R1 + .45), x: q[0] + ux * (R1 + .45), y: q[1] + .4 - R1, z: q[2] + uz * (R1 + .45), m: [ux, -uz, 0, 0, 0, 1, uz, ux, 0], yaw: Math.atan2(-uz, ux) }); },
    boules(Z, e) { const c = put('pente', Z, .9, .3, e), B = put('long', Z, .9, .7, e), dx = c.m[0], dy = c.m[3], dz = c.m[6], n = Math.cos(.3), r = .55;
      for (const s of [-1, 1]) { const P = u => [c.m[0] * u * c.hx + c.m[1] * (r + c.hy) + c.m[2] * s * 1.3, c.m[3] * u * c.hx + c.m[4] * (r + c.hy), c.m[6] * u * c.hx + c.m[7] * (r + c.hy) + c.m[8] * s * 1.3], h = P(.95), f = P(-1.02), v = 3.4, tr = c.w / v; boule(c, r, [[0, h[0], h[1] + 6, h[2], -.01, 14], [.92, ...h], [.92 + tr, ...f, -.5, 20], [2.6 + tr, f[0] - dx * 4, f[1] - 29, f[2] - dz * 4]], 6.4, s * 1.6 + 3, e); } },
    pluie(Z, e) { for (let j = 0; j < 2; j++) { const c = put('long', Z, 1.4, .9, e), r = .6; for (const s of [j ? 1 : -1]) { const w = (l, z, yy) => [c.m[0] * l + c.m[2] * z, yy, c.m[6] * l + c.m[8] * z], l = s * 1.9, o = c.hy + r; c.pluie = l; const A1 = w(l, 0, o + 8), B1 = w(l, 0, o), C1 = w(l, -1.0, o), D1 = w(l, -2.5, o), F1 = w(l, -4.5, o - 26); boule(c, r, [[0, ...A1, -.01, 16], [1, ...B1, 4, 16], [1.5, ...C1], [2.4, ...D1, -.2, 18], [4.1, ...F1]], Z.glisse ? 6 : 4.4, j * 1.3 + s * 1.3 + 2, e); } } },
    pendule(Z, e) { put('big', Z, 1.3, .9, e); for (let j = 0; j < 2; j++) { const c = put('long', Z, 1.3, .8, e), r = .85, L = 6; c.etroit = 1; c.hz = 1; c.d = 2; c.pend = plus({ t: 's', r, hx: r, hy: r, hz: r, x: c.x, y: c.y + c.hy + .25 + r, z: c.z, kind: 'pendule', boule: 1, e, zone: Z.id, yaw: c.yaw, m: c.m, mv: { f: 'pend', T: 4.6, ph: j * 1.8, L, amp: .85, ux: c.m[2], uz: c.m[8], x: 0, y: 0, z: 0, bas: 0, haut: 3 } }); } }
  };
  // Volumes que balaient les engins, à garder vides.
  const balaye = (c, dl, dz, b, h) => reserve(c, c.hx + dl, c.hz + dz, c.y + c.hy + b, c.y + c.hy + h, c.y + c.hy + h, c.route ?? route.length);
  const espace = { grillage: L => balaye(L[0], 0, 0, 0, 7), paroi: L => reserve(L[1], L[1].hx + 1.4, 2, L[1].y - 5, L[1].y, L[1].y, L[1].route), navette: L => balaye(L[0], .2, .2, 0, 11), drone: L => { balaye(L[0], .2, .2, 0, 12); }, tyro: L => { const A = L[0], B = L.at(-1), c = { ...A, x: (A.x + B.x) / 2, z: (A.z + B.z) / 2, hx: Math.hypot(A.x - B.x, A.z - B.z) / 2, hz: 1.2 }; reserve(c, c.hx, 1.4, A.y + A.hy - 1, A.y + A.hy + 4.2, A.y + A.hy + 4.2, A.route + 1); }, pendule: L => { for (const c of L) if (c.pend) balaye(c, -3, 4.8, .2, 6.2); }, pluie: L => { for (const c of L) balaye(c, 0, 0, 0, 7); } };
  // Embranchement : le chemin tranquille fait le tour, le raccourci va tout droit, et parfois un troisième part de l'autre côté.
  const fourche = (Z, n, R) => {
    const F = put('long', Z, 1.5, .9, n), a = route.length - 1, dist = 16, H = 6.1, M = 5, C = Math.cos(cap), S = Math.sin(cap), s = R() < .5 ? -1 : 1, id = 'f' + a, x0 = F.x + C * F.hx, z0 = F.z + S * F.hx, y0 = y;
    const marque = v0 => { for (let i = v0; i < vols.length; i++) vols[i].f = id; };
    const arc = (cote, voie) => { // M marches réparties le long d'un détour
      const pt = t => [dist * t, cote * 8.6 * Math.sin(Math.PI * t) ** .5], T = [0]; for (let i = 1; i <= 80; i++) { const p = pt((i - 1) / 80), q = pt(i / 80); T.push(T[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1])); } const L = T[80], w = (L - (M + 1) * 1.45) / M, L2 = [];
      for (let j = 0; j < M; j++) { const g = 1.45 + j * (w + 1.45) + w / 2; let i = 1; while (T[i] < g) i++; const t = (i - (T[i] - g) / (T[i] - T[i - 1])) / 80, p = pt(t), q = pt(t + .01), h = cap + Math.atan2(q[1] - p[1], q[0] - p[0]), kind = ['big', 'beam', 'big', 'round', 'small'][(j + (voie ? 2 : 0) + n) % 5], c = poser(kind, Z, x0 + C * p[0] - S * p[1], z0 + S * p[0] + C * p[1], h, y0 + H * (j + 1) / (M + 1), n, { w: kind === 'round' ? 2.7 : w, h: kind === 'beam' ? .5 : 1.1, d: kind === 'beam' ? 1.3 : 2.2 }); if (voie) { c.route = a + 1 + j; c.voie = voie; vols.at(-1).k = c.route; L2.push({ c, top: c.y + c.hy }); } else route.push({ c, top: c.y + c.hy }); }
      return L2; };
    const v0 = vols.length; arc(s, null); cap = Math.atan2(S, C); const bx = 2.7 + dist; const b = poser('big', Z, x0 + C * bx, z0 + S * bx, cap, y0 + H, n, { h: Math.min(1.4, GROS[Z.id]) }); route.push({ c: b, top: y0 + H }); av = b; const ib = route.length - 1;
    const ajoute = (L, type) => { const id2 = L[0].c.voie; voies.push({ id: id2, a, b: ib, type, noeuds: L }); };
    // le raccourci
    const type = ['paroi', 'pas', 'tremplins'][(n * 5 + (n / 3 | 0)) % 3], P = type === 'paroi' ? [['long', 5.6, 5, 2.4, 1.1], ['beam', 5.6, 5.55, 1, .5]] : type === 'pas' ? [1, 2, 3, 4].map(j => ['small', 1.7, H * j / 5, 1.3, .8]) : [['tremplin', 2.4, .3], ['big', 5, 3.1, 1.8, 1], ['tremplin', 2.4, 3.4]], W = P.reduce((q, p) => q + p[1], 0), g = (dist - W) / (P.length + 1), V = voies.length + 1, LR = []; let l = g;
    P.forEach((p, j) => { const c = poser(p[0], Z, x0 + C * (l + p[1] / 2), z0 + S * (l + p[1] / 2), cap, y0 + p[2], n, { w: p[1], d: p[3], h: p[4] }); l += p[1] + g; c.route = a + 1 + j; c.voie = V; vols.at(-1).k = c.route; if (p[0] === 'tremplin') c.tremp = 12.6 * Math.sqrt(Z.grav || 1); LR.push({ c, top: y0 + p[2] }); });
    if (type === 'paroi') { const c = LR[0].c, e = bout(c, -1), h = 4.9; plus({ t: 'b', x: e[0] - c.m[0] * .12, y: e[1] - h / 2, z: e[2] - c.m[6] * .12, hx: .07, hy: h / 2, hz: 1.2, m: c.m, yaw: c.yaw, kind: 'grillage', grimpe: 1, mur: 1, e: n, zone: Z.id }); }
    ajoute(LR, 'raccourci'); marque(v0); const p = photo(); if (R() < .55) { const v1 = vols.length, L = arc(-s, voies.length + 1); marque(v1); cap = Math.atan2(S, C); if (libre(v1)) ajoute(L, 'detour'); else { const q = p; revenir(q); } } y = y0 + H; F.fourche = { s, H, dist, b: ib, trois: voies.at(-1).type === 'detour' };
  };
  const epreuve = (d, Z, n, r0) => { const v0 = vols.length; DEFI[d](Z, n); espace[d]?.(route.slice(r0).map(r => r.c)); for (let i = v0; i < vols.length; i++) vols[i].f = 'd' + n; };
  const deps = [], sel = [], parZone = PAS / ETAPE; let recul = 0;
  { for (let n = 0; n < parZone * ZONES.length; n++) {
      const t = Math.floor(n / parZone), Z = ZONES[t], dur = t / 9, dep = photo(); deps[n] = dep; const prov = n % 3 === 1; let E, ok = false;
      for (let essai = 0; essai < 150 && !ok; essai++) { revenir(dep); ok = true; if (essai) RATES.n++;
        const R = hasard(1000 + n * 37 + (alt[n] || 0) * 7919 + essai * 100003 + (sel[n] || 0) * 1299709), pt = () => { const q = R() * 6.283, r = (.45 + .55 * R()) * (RAYON - 3); return [Math.cos(q) * r, Math.sin(q) * r]; };
        // Le chemin vise un point du terrain, tout droit, puis un autre à l'opposé : on traverse le milieu, on part à gauche ou à droite.
        let but2 = pt(); const vise = () => { for (let q = 0; q < 20 && Math.hypot(but2[0] - av.x, but2[1] - av.z) < 7; q++) { for (let k = 0; k < 9; k++) { const b = pt(); if (k === 0 || Math.hypot(b[0] - av.x, b[1] - av.z) > Math.hypot(but2[0] - av.x, but2[1] - av.z)) but2 = b; if (Math.hypot(but2[0] - av.x, but2[1] - av.z) > 15) break; } } return Math.atan2(but2[1] - av.z, but2[0] - av.x); };
        let pad; ne = 0; if (av) { if (!tourner(vise(), 1.2, () => { pad = put('pad', Z, 1.5, n * ETAPE - y, n); })) { ok = false; RATES.pad = (RATES.pad || 0) + 1; continue; } } else { cap = .9; pad = put('pad', Z, 0, 0, n); }
        let der = 'pad', fait = false, fk = !prov; const quand = 2 + Math.floor(R() * 3), defi = DEFIS[(n * 7 + Math.floor(n / 11) * 3) % 11], but = (n + 1) * ETAPE - 1.3; E = { base: y, route: route.length - 1, pad, zone: t, n, defi }; ne = 0;
        const large = () => av.kind === 'long' ? .45 : der === 'big' || der === 'pad' || der === 'small' || der === 'round' ? 1.6 : .45;
        while (y < but) {
          if (!fait && ne >= quand && (der === 'big' || ne > quand + 4)) { const i0 = cols.length, r0 = route.length; if (tourner(vise(), 1.6, () => { epreuve(defi, Z, n, r0); }) || tourner(cap + 3.1, 2.4, () => { epreuve(defi, Z, n, r0); })) { fait = true; E.r0 = r0; E.r1 = route.length - 1; der = 'big'; continue; } }
          if (fait && !fk && der === 'big' && av.kind !== 'long' && y < but - 9) { if (tourner(Math.atan2(-av.z, -av.x), 2.6, () => fourche(Z, n, R))) { fk = true; der = 'big'; continue; } }
          const w = { big: 3, small: 3, beam: 2, round: 2.2, mur: 1.5, ramp: .8, mover: 1.1 }; if (Z.plus) w[Z.plus] = 1.8;
          if (BOUGE.has(der)) for (const k in w) if (k !== 'big' && k !== 'small') w[k] = 0;
          if (der !== 'big' && der !== 'pad') w.mur = 0; if (der === 'pad') w.mover = w.ramp = 0; if (Z.grav) w.beam = 0; w[der] = der === 'big' ? 1 : (w[der] || 0) * .35; if (der === 'ramp' || y > but - 2.4) w.ramp = 0;
          let s = 0; for (const k in w) s += w[k]; let r = R() * s, k = 'big'; for (const q in w) if ((r -= w[q]) <= 0 && w[q]) { k = q; break; }
          const lim = but + 1.2 - y, gap = k === 'ramp' ? .8 : k === 'mur' ? 1.25 : BOUGE.has(k) && k !== 'tapis' ? 1.75 : BOUGE.has(der) ? 1.7 : 1.1 + R() * .45 + dur * .3;
          let dy = k === 'mur' ? 2.8 + R() * .3 : k === 'ramp' ? .3 : BOUGE.has(k) ? .7 : k === 'beam' ? .6 + R() * .4 : .85 + R() * .5 + dur * .1; if (dy > lim) dy = Math.max(.5, lim);
          if (!tourner(vise(), large(), () => put(k === 'mur' ? 'big' : k, Z, gap, dy, n))) { but2 = pt(); if (!tourner(vise(), av.kind === 'long' ? .6 : 1.6, () => put('small', Z, 1.4, Math.min(.9, lim), n))) { ok = false; RATES.coin = (RATES.coin || 0) + 1; break; } k = 'small'; } der = k === 'mur' ? 'big' : k;
        }
        if (ok && !fait) { ok = false; RATES['defi ' + defi] = (RATES['defi ' + defi] || 0) + 1; } if (ok && !fk) { ok = false; RATES.fourche = (RATES.fourche || 0) + 1; }
      }
      if (!ok && n && recul++ < 60) { sel[n - 1] = (sel[n - 1] || 0) + 1; revenir(deps[n - 1]); etapes.length = n - 1; n -= 2; continue; } // cul-de-sac : on refait l'étape d'avant autrement
      if (!ok) RATES.perdu = (RATES.perdu || []).concat(n); etapes.push(E);
    }
  }
  ZONES.forEach((Z, t) => { const E = etapes[t * parZone]; zones.push({ ...Z, t, base: E.base, route: E.route, pad: E.pad, etape: E.n }); });
  plus({ t: 'c', x: 0, y: -1.5, z: 0, r: 60, hx: 60, hy: .5, hz: 60, kind: 'sol', sol: 1, e: -1, zone: 'chantier' });
  let f0; tourner(Math.atan2(-av.z, -av.x), 1.6, () => { f0 = put('pad', ZONES[9], 1.6, 3000 - y, etapes.length - 1); }) || (f0 = put('pad', ZONES[9], 1.6, 3000 - y, etapes.length - 1)); f0.fin = true; const haut = y;
  // Chaque étape a sa tour de décor, posée là où le chemin ne passe pas : au milieu, à gauche, à droite.
  zones.forEach((Z, i) => Z.top = zones[i + 1]?.base ?? haut); const coeurs = [];
  etapes.forEach((E, i) => { E.top = etapes[i + 1]?.base ?? haut; const h = E.top - E.base - 2.5, R = hasard(500 + i), bas = E.base - 1, L = vols.filter(v => v.y2 > bas - 2 && v.y0 < bas + h + 3); let bon = null; for (let q = 0; q < 90 && !bon; q++) { const r = 2 + q * .27, g = R() * 6.283, v = { x: Math.cos(g) * r, z: Math.sin(g) * r, ux: 1, uz: 0, a: 4.2, b: 4.2, r: 5.9 }; if (!L.some(o => touche(v, o, .9))) bon = v; }
    bon ||= { x: 28, z: 0 }; const c = { t: 'c', x: bon.x, y: bas + h / 2, z: bon.z, r: 3.6, hy: h / 2, hx: 3.6, hz: 3.6, m: mat(0), yaw: 0, kind: 'coeur', zone: ZONES[E.zone].id, h, e: i, vi: vi++ }; cols.push(c); coeurs.push(c); });
  const battes = []; for (let i = 0; i < 14; i++) { const n = [1, 7, 15, 24, 31, 40, 52, 60, 69, 80, 88, 97, 106, 115][i], c = etapes[n].pad, s = i % 2 ? 1 : -1; battes.push({ i, e: n, x: c.x + c.m[2] * 1.9 + c.m[0] * s * 2.4, y: c.y + c.hy, z: c.z + c.m[8] * 1.9 + c.m[6] * s * 2.4, yaw: i }); } // rares : une tous les 200 m environ
  return { cols, route, zones, etapes, coeurs, battes, haut, voies, essais: RATES, chemins: voies.map(v => route.map((r, i) => i <= v.a || i >= v.b ? r : v.noeuds[i - v.a - 1] || route[v.b])) };
}
// Reprendre là où on en était : la dernière plateforme large et fixe à la hauteur atteinte ou juste en dessous.
export function reprise(level, k) { const R = level.route; k = Math.max(0, Math.min(R.length - 1, k | 0)); while (k > 0 && !(['pad', 'big', 'long'].includes(R[k].c.kind) && !R[k].c.pend && !R[k].c.cloture)) k--; return k; }
export function poserSur(level, k) { const r = level.route[k], c = r.c, m = c.m; return (i, n) => { const s = (i - (n - 1) / 2) * Math.min(.95, (c.w - .8) / n); return [c.x - m[0] * s, r.top + .02, c.z - m[6] * s, Math.atan2(m[0], m[6])]; }; }
export function spawnAt(level, ei) {
  const E = level.etapes[ei], c = E.pad;
  return (i, n) => { const s = (i - (n - 1) / 2) * .95, m = c.m; return [c.x - m[0] * s, E.base + .02, c.z - m[6] * s, Math.atan2(m[0], m[6])]; };
}
