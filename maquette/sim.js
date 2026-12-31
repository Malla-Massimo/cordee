// Physique de la cordée. Aucun accès à l'écran ici : ce fichier tournera tel quel sur le serveur.
// Masse d'un joueur = 1, donc une force se lit comme une accélération (m/s²).
import { rouler, propulser, belier, lasers, embarque, pilote, volant, piste, rouages, libre, VOIES, cible, tenue } from './engins.js';
import { danser, pieges, taper, sur, robotDanse, robotGrille, libreDans } from './defis.js';
import { forces, mecanique, robotNeuf, tic, branche, robotTronc, libreAvant } from './nouveaux.js';
import { arene, cogner, robotFin } from './finale.js';
export const COUP = .55, TOUCHE = .39; // un coup de batte : sa durée, et ce qu'il en reste quand la batte passe devant
export const K = {
  G: 20, MARCHE: 26, COURSE: 37, V_MARCHE: 4.6, V_COURSE: 7.2,
  FREIN: 15,      // joueur qui ne fait rien : il est entraîné, même par un seul équipier
  ANCRE: 62,      // joueur qui tient E : en retient trois
  TIRE: 30,       // force d'un joueur qui tire la chaîne
  PRISE: 500,     // joueur agrippé : retient toute la cordée
  ARRET: 150,     // arrêt net de son propre élan ; ne sert jamais à retenir la chaîne
  SAUT: 10.5, AIR: 13, R: .35, H: 1.5, TAILLE: .75, SUB: 4, ITER: 12, LMIN: 1.3
};
const cl = (v, a, b) => v < a ? a : v > b ? b : v;

export function mat(yaw = 0, pitch = 0) { // rotation Y puis Z local (rampe le long de x)
  const c = Math.cos(yaw), s = Math.sin(yaw), a = Math.cos(pitch), b = Math.sin(pitch);
  return [c * a, -c * b, s, b, a, 0, -s * a, s * b, c];
}
const toL = (o, x, y, z) => { const m = o.m; x -= o.x; y -= o.y; z -= o.z;
  return [m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, m[2] * x + m[5] * y + m[8] * z]; };
const toW = (o, x, y, z) => { const m = o.m;
  return [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z]; };

// Point du solide le plus proche de p : {d distance signée, n normale, p point}
export function closest(o, x, y, z) {
  if (o.t === 's') { const a = x - o.x, b = y - o.y, c = z - o.z, l = Math.hypot(a, b, c) || 1e-6, n = [a / l, b / l, c / l]; return { d: l - o.r, n, p: [o.x + n[0] * o.r, o.y + n[1] * o.r, o.z + n[2] * o.r] }; }
  const q = toL(o, x, y, z); let c, d, n;
  if (o.t === 'c') {
    const r = Math.hypot(q[0], q[2]) || 1e-6, ux = q[0] / r, uz = q[2] / r;
    if (r < o.r && Math.abs(q[1]) < o.hy) {
      const a = o.r - r, b = o.hy - Math.abs(q[1]);
      if (a < b) { c = [ux * o.r, q[1], uz * o.r]; n = [ux, 0, uz]; d = -a; }
      else { const s = Math.sign(q[1]) || 1; c = [q[0], s * o.hy, q[2]]; n = [0, s, 0]; d = -b; }
    } else { const rr = Math.min(r, o.r); c = [ux * rr, cl(q[1], -o.hy, o.hy), uz * rr]; }
  } else {
    const h = [o.hx, o.hy, o.hz]; c = [cl(q[0], -h[0], h[0]), cl(q[1], -h[1], h[1]), cl(q[2], -h[2], h[2])];
    if (c[0] === q[0] && c[1] === q[1] && c[2] === q[2]) {
      let k = 0, m = 1e9; for (let i = 0; i < 3; i++) { const e = h[i] - Math.abs(q[i]); if (e < m) { m = e; k = i; } }
      const s = Math.sign(q[k]) || 1; n = [0, 0, 0]; n[k] = s; c[k] = s * h[k]; d = -m;
    }
  }
  if (!n) { n = [q[0] - c[0], q[1] - c[1], q[2] - c[2]]; d = Math.hypot(...n) || 1e-6; n = n.map(v => v / d); }
  const P = toW(o, ...c);
  return { d, n: toW(o, ...n), p: [P[0] + o.x, P[1] + o.y, P[2] + o.z], l: c };
}

const ROULE = .7; // part de la vitesse du rouleau qui entraîne les pieds, en plus de son avance
const sm = v => v * v * (3 - 2 * v), VIDE = { x: 0, z: 0 };
// Aller-retour avec arrêts : 0 au départ, 1 à l'arrivée. Renvoie aussi le temps d'arrêt restant.
export function trajet(m, t) { let a = (t + (m.ph || 0)) % (2 * (m.A + m.V)); if (a < 0) a += 2 * (m.A + m.V); if (a < m.A) return [0, m.A - a]; a -= m.A; if (a < m.V) return [sm(a / m.V), 0]; a -= m.V; if (a < m.A) return [1, m.A - a]; a -= m.A; return [1 - sm(a / m.V), 0]; }
// Toutes les positions dépendent seulement du temps : serveur et joueurs voient la même chose.
function ou(m, t, o) {
  if (m.f === 'nav') { const f = trajet(m, t)[0]; o[0] = m.x * f; o[1] = m.y * f + (m.b || 0) * 4 * f * (1 - f); o[2] = m.z * f; }
  else if (m.f === 'pend') { const a = Math.sin(t * 6.283 / m.T + m.ph) * m.amp; o[0] = Math.sin(a) * m.L * m.ux; o[1] = m.L * (1 - Math.cos(a)); o[2] = Math.sin(a) * m.L * m.uz; }
  else if (m.f === 'suite') { let a = (t + m.ph) % m.T; if (a < 0) a += m.T; const E = m.pts; let i = 0; while (i < E.length - 2 && a >= E[i + 1][0]) i++; const p = E[i], q = E[i + 1], d = q[0] - p[0], u = Math.min(1, (a - p[0]) / d); o[0] = p[1] + (q[1] - p[1]) * u; o[2] = p[3] + (q[3] - p[3]) * u; o[1] = p[4] ? p[2] + p[4] * u * d - p[5] * (u * d) ** 2 / 2 : p[2] + (q[2] - p[2]) * u; }
  else if (m.f === 'orbite') { const a = m.ph + m.om * t; o[0] = Math.sin(a) * m.R - m.x; o[1] = 0; o[2] = Math.cos(a) * m.R - m.z; }
  else if (m.f === 'fleche') { const f = trajet(m, t)[0], a = m.th * f, c = Math.cos(a), s = Math.sin(a); o[0] = m.x - c * m.x + s * m.z; o[1] = m.y * f; o[2] = m.z - s * m.x - c * m.z; o[3] = a; }
  else if (m.f === 'boucle') { // une chaîne de nacelles : montée, demi-tour, descente, demi-tour
    const A = m.w * 3.14159265, T = 2 * (m.H + A); let s = (m.V * t + m.ph * T) % T, z, y; if (s < 0) s += T;
    if (s < m.H) { z = -m.w; y = s; } else if ((s -= m.H) < A) { z = -m.w * Math.cos(s / m.w); y = m.H + m.w * Math.sin(s / m.w); } else if ((s -= A) < m.H) { z = m.w; y = m.H - s; } else { s -= m.H; z = m.w * Math.cos(s / m.w); y = -m.w * Math.sin(s / m.w); }
    o[0] = m.x * z; o[1] = y; o[2] = m.z * z; }
  else if (m.f === 'tourne') { o[0] = o[1] = o[2] = 0; }
  else { const s = Math.sin(t * 6.283 / m.T + (m.ph || 0)); o[0] = m.x * s; o[1] = m.y * s; o[2] = m.z * s; }
}
const SU = {}, mat2 = (m, a) => { const c = Math.cos(a), s = Math.sin(a); m[0] = c; m[1] = 0; m[2] = s; m[3] = 0; m[4] = 1; m[5] = 0; m[6] = -s; m[7] = 0; m[8] = c; };
const O1 = [0, 0, 0, 0], O2 = [0, 0, 0, 0], AILLEURS = new Set(['port', 'duo', 'tombe', 'bascule', 'danse', 'levis', 'vole']); // ceux-là avancent selon ce que font les joueurs

export class Sim {
  constructor(cols, n, spawn, lmax = 5, level = null, garder = false) {
    this.level = level;
    this.cols = cols; this.lmax = lmax; this.t = 0; this.players = []; this.links = [];
    cols.forEach((c, i) => { c.i = i; c.br = c.t === 's' ? c.r : c.t === 'c' ? Math.hypot(c.r, c.hy) : Math.hypot(c.hx, c.hy, c.hz); c.x0 ??= c.x; c.y0 ??= c.y; c.z0 ??= c.z; if (!garder || c.s == null) { c.x = c.x0; c.y = c.y0; c.z = c.z0; } c.vx = c.vy = c.vz = 0; });
    this.mob = cols.filter(c => c.mv); this.mobs = this.mob; this.geants = cols.filter(c => c.geante); this.ports = cols.filter(c => c.mv?.f === 'port'); this.courses = cols.filter(c => c.course); this.lances = cols.filter(c => c.lance); this.beliers = cols.filter(c => c.kind === 'belier'); this.meca = cols.filter(c => c.balance || c.duo || c.fragile || c.levis || c.vole || c.rideau); this.tics = cols.filter(c => c.tic); this.danses = cols.filter(c => c.danse); this.etats = [...this.danses, ...this.geants, ...this.ports, ...this.courses, ...this.lances, ...this.beliers, ...this.meca]; if (!garder) this.etats.forEach(c => { c.s = c.v = c.w8 = c.a = 0; c.sd = -1; if (c.course) Object.assign(c, { u: 0, ln: 0, vs: 0, vu: 0, h: 0, vh: 0, cp: 0, abri: 0, choc: 0, phi: 0, st: 0 }); }); this.battes = new Map(); this.cases = new Map(); // solides rangés par tranche de 8 m de haut
    for (const c of cols) { if (c.course) continue; const h = Math.min(c.br, c.t === 'c' && !c.couche ? c.hy : c.br) + 3.5, b = c.mv?.bas ?? (c.mv ? -Math.abs(c.mv.y) : 0), t = c.souffle ?? c.mv?.haut ?? (c.mv ? Math.abs(c.mv.y) : 0); for (let k = Math.floor((c.y + b - h) / 8); k <= Math.floor((c.y + t + h) / 8); k++) { if (!this.cases.has(k)) this.cases.set(k, []); this.cases.get(k).push(c); } }
    for (let i = 0; i < n; i++) {
      const s = spawn(i, n);
      this.players.push({ i, nb: n, x: s[0], y: s[1], z: s[2], vx: 0, vy: 0, vz: 0, yaw: s[3] || 0, ground: 0, col: null, grab: null, noGrab: 0, coyote: 0, jumpHeld: false, load: 0, push: 0, coince: 0, pend: 0, monte: false, lien: -1, sauveur: -1, reste: 0, vL: 0, hisse: 0, voie: null, tenu: 0, ko: 0, abri: 0, batte: 0, coup: 0, sur: -1, par: -1, g: 1, sautT: 0, elan: 0, pose: 0, ancre: 0, poids: 0, leve: false, siege: -1, place: 0, vol: 0, sonne: 0,
        in: { x: 0, z: 0, run: false, jump: false, grab: false, haul: false, brace: false, frappe: false } });
      if (i) this.links.push({ L: lmax, lam: 0, T: 0, P: null, w: 0 });
    }
  }
  move() { // plateformes mobiles
    const e = .004; for (const c of this.mobs) { if (AILLEURS.has(c.mv.f)) continue; if (c.mv.f === 'autour') { branche(c, this.t); continue; } if (c.mv.om) { const a = c.yaw + c.mv.om * this.t; mat2(c.m, a); c.a = c.mv.om * this.t; c.om = c.mv.om; if (c.mv.f === 'tourne') continue; } ou(c.mv, this.t, O1); ou(c.mv, this.t + e, O2); c.x = c.x0 + O1[0]; c.y = c.y0 + O1[1]; c.z = c.z0 + O1[2]; c.vx = (O2[0] - O1[0]) / e; c.vy = (O2[1] - O1[1]) / e; c.vz = (O2[2] - O1[2]) / e; if (c.mv.f === 'fleche') { c.a = -O1[3]; mat2(c.m, c.yaw + c.a); c.om = (O1[3] - O2[3]) / e; } if (c.mv.f === 'suite' && Math.hypot(c.vx, c.vy, c.vz) > 40) c.vx = c.vy = c.vz = 0; }
  }
  // Rouleau géant : il ne bouge que si l'on s'écarte du sommet, et le bois file sous les pieds. À chacun de se recentrer pour rester dessus.
  roues(h) {
    for (const c of this.geants) { let n = 0, o = 0; for (const p of this.players) if (p.ground > 0 && p.col === c) { n++; o += (p.x - c.x) * c.ux + (p.z - c.z) * c.uz; }
      c.w8 = n || c.s <= 0 ? 0 : Math.min(3, c.w8 + h); // vide depuis 3 s, il revient chercher la cordée
      if (!n && c.s <= 0 && c.v <= 0) { c.s = c.v = 0; } else { const q = n ? o / n : 0, e = Math.sign(q) * Math.max(0, Math.abs(q) - .18); c.v += ((n ? cl(e, -1.2, 1.2) * 5.5 : c.w8 >= 3 ? -2 : 0) - c.v * (n ? .9 : 1.4)) * h; c.v = cl(c.v, -3.4, 3.4); c.s += c.v * h; if (c.s < 0 || c.s > c.L) { c.s = cl(c.s, 0, c.L); c.v = 0; } }
      c.x = c.x0 + c.ux * c.s; c.y = c.y0 + c.uy * c.s; c.z = c.z0 + c.uz * c.s; c.vx = c.ux * c.v; c.vy = c.uy * c.v; c.vz = c.uz * c.v; c.tx = c.vx * ROULE; c.tz = c.vz * ROULE; }
  }
  // Drone, tyrolienne : v = 0 attend la cordée, 1 avance, 2 attend qu'on lâche, 3 revient.
  porter(h) {
    const P = this.players, tot = P.filter(p => p.par < 0 && !(p.ko > 0)).length;
    for (const c of this.ports) { const m = c.mv; let n = 0; for (const p of P) if (p.par < 0 && (p.grab?.c === c || c.monte && p.ground > 0 && p.col === c)) n++; const x = c.x, y = c.y, z = c.z;
      if (c.v === 0) { c.w8 = n ? c.w8 + h : 0; if (n && (n >= tot && c.w8 > .8 || c.w8 > 18)) { c.v = 1; c.w8 = 0; } }
      else if (c.v === 1) { c.s += h / m.V; if (c.s >= 1) { c.s = 1; c.v = 2; c.w8 = 0; } }
      else if (c.v === 2) { c.w8 = n ? 0 : c.w8 + h; if (c.w8 > 3) { c.v = 3; c.w8 = 0; } }
      else { c.s -= h / m.V; if (c.s <= 0) { c.s = 0; c.v = 0; } }
      if (c.v & 1 || c.s !== c.sd) { c.sd = c.s; c.a = m.tour * sm(c.s); c.m = mat(c.yaw + c.a); }
      const f = m.haut1 ? sm(cl((c.s - .5) / .5, 0, 1)) : sm(c.s), g = m.haut1 ? sm(cl(c.s / .56, 0, 1)) : f;
      if (m.pts) { const o = sur(m, c.s, SU); c.x = o.x; c.y = o.y; c.z = o.z; c.m = mat(o.yaw); c.a = o.yaw - c.yaw; } else { c.x = c.x0 + m.x * f; c.y = c.y0 + m.y * g + m.b * 4 * f * (1 - f); c.z = c.z0 + m.z * f; } c.vx = (c.x - x) / h; c.vy = (c.y - y) / h; c.vz = (c.z - z) / h; if (Math.hypot(c.vx, c.vy, c.vz) > 40) c.vx = c.vy = c.vz = 0; }
  }
  step(dt) {
    const Y = this.players.map(p => p.y); this.mobs = this.mob.filter(c => Y.some(y => Math.abs(y - c.y0) < 85));
    for (const p of this.players) p.near = (this.cases.get(Math.floor(p.y / 8)) || []).filter(c => { const r = c.br + 3 + (c.souffle || c.loin || 0); const dx = c.x - p.x, dy = c.y - p.y, dz = c.z - p.z; return dx * dx + dy * dy + dz * dz < r * r; });
    const h = dt / K.SUB; for (let s = 0; s < K.SUB; s++) this.sub(h); this.actions(dt); arene(this, dt);
  }
  // À la fin, on enlève les chaînes pour la bagarre. On les remet si la cordée continue à grimper.
  delier() { this.links = []; for (const p of this.players) p.pend = 0; }
  relier() { this.links = this.players.slice(1).map(() => ({ L: this.lmax, lam: 0, T: 0, P: null, w: 0 })); }
  // Reprend les grimpeurs et les engins d'une autre simulation du même niveau (quand la cordée change de taille).
  reprendre(old, av) {
    this.t = old.t; this.battes = old.battes; av.forEach((q, i) => { const p = this.players[i]; if (q) for (const k of ['vx', 'vy', 'vz', 'in', 'k', 'ko', 'abri', 'batte', 'grab', 'g', 'ground', 'col', 'siege', 'place', 'vol', 'stat', 'vie', 'coups', 'roi']) p[k] = q[k]; });
    this.but = old.but; this.fige = old.fige; if (old.fin) { this.fin = old.fin; if (!old.links.length) this.delier(); }
  }
  assommer(p, t) { if (p.abri > 0 || p.ko > 0) return false; if (p.siege >= 0) return false; p.ko = t; p.grab = null; if (p.sur >= 0) this.poser(p); return true; }
  poser(p) { const q = this.players[p.sur]; p.sur = -1; if (q) { q.par = -1; q.vx = p.vx + Math.sin(p.yaw) * 1.5; q.vz = p.vz + Math.cos(p.yaw) * 1.5; q.vy = p.vy + 1; } }
  actions(dt) { // battes, équipiers assommés, portage
    const P = this.players;
    for (const p of P) {
      if (p.ko > 0) { p.ko -= dt; if (p.ko <= 0) { p.ko = 0; p.abri = 3; if (p.par >= 0) this.poser(P[p.par]); } } else p.abri -= dt; const arme = p.coup > TOUCHE; p.coup -= dt; if (p.ko > 0 || p.sonne > 0) p.coup = Math.min(p.coup, 0); /* touché avant d'avoir frappé : coup perdu */ const passe = arme && p.coup > 0 && p.coup <= TOUCHE;
      const I = p.in, f = I.frappe && !p.fT, g = I.grab && !p.gT; p.fT = I.frappe; p.gT = I.grab; if (p.ko > 0 || p.siege >= 0) continue;
      if (!p.batte && !p.robot && this.level?.battes) for (const b of this.level.battes) if (Math.abs(b.y - p.y) < 1.2 && Math.hypot(b.x - p.x, b.z - p.z) < .9 && !(this.battes.get(b.i) > this.t)) { p.batte = 3; this.battes.set(b.i, this.t + 120); p.dit = 'batte'; break; }
      if (this.fin) { if (f && p.batte > 0 && p.coup <= 0 && !p.grab) p.coup = COUP; if (passe) cogner(this, p); continue; }
      if (f && p.batte > 0 && p.coup <= 0 && !p.grab) p.coup = COUP; if (passe && p.batte > 0) { const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw); let v = null, vd = 1.9; for (const q of P) if (q !== p && q.par < 0 && q.siege < 0) { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d < vd && Math.abs(q.y - p.y) < 1.3 && (dx * fx + dz * fz) / (d || 1) > .15) { v = q; vd = d; } }
        if (v && this.assommer(v, 10)) { p.batte--; if (p.stat) p.stat.ko++; v.vx += fx * 3.5; v.vz += fz * 3.5; v.vy += 3; } }
      if (g && this.pendant(p)) ; /* remonter passe avant porter */ else if (g && p.sur >= 0) this.poser(p); else if (g && p.ground > 0 && p.par < 0) { let v = null, vd = 1.7; for (const q of P) if (q !== p && q.ko > 0 && q.par < 0 && q.sur < 0) { const d = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z); if (d < vd) { v = q; vd = d; } } if (v) { p.sur = v.i; v.par = p.i; } }
    }
  }
  sub(h) {
    this.t += h; this.move(); this.roues(h); this.porter(h); const Yp = this.players, pres = c => Yp.some(p => Math.abs(p.y - (c.y0 ?? c.y)) < 45);
    for (const c of this.courses) if (c.v || c.cp > 3 || pres(c)) rouler(this, c, h); for (const c of this.lances) if (c.v || pres(c)) propulser(this, c, h); for (const c of this.beliers) if (c.v) belier(this, c, h); for (const c of this.meca) if (c.s || c.v || c.balance || pres(c)) (c.levis || c.vole || c.rideau ? mecanique : rouages)(this, c, h); for (const c of this.tics) if (pres(c)) { c.fant = !tic(c, this.t)[0]; if (c.fant) for (const p of Yp) if (p.grab?.c === c) { p.grab = null; p.noGrab = .3; } } lasers(this); for (const c of this.danses) if (c.v || pres(c)) danser(this, c, h); pieges(this);
    const P = this.players, cons = [];
    for (const p of P) { // 1. forces propres
      if (p.par >= 0) { p.jumpHeld = false; continue; } if (p.siege >= 0) continue; if (p.vol > 0) { p.vol -= h; p.vy -= K.G * (p.g || 1) * h; p.jumpHeld = p.in.jump; p.pend = 0; continue; }
      p.sonne -= h; const on = p.ground > 0, I = p.ko > 0 || p.sonne > 0 || this.fige || on && p.arme > 0 ? VIDE : p.in; if (p.envol > 0) p.envol = on || p.grab ? 0 : p.envol - h;
      if (p.col) p.g = p.col.g || 1; p.vy -= K.G * (p.g || 1) * h; p.noGrab -= h; p.coyote = on ? .1 : p.coyote - h; p.push = 0;
      const mag = Math.min(1, Math.hypot(I.x, I.z)), c0 = p.col, om = c0?.om || 0, bx = c0 ? c0.vx + (c0.tx || 0) + om * (p.z - c0.z) : 0, bz = c0 ? c0.vz + (c0.tz || 0) - om * (p.x - c0.x) : 0, gl = c0?.gl || 1;
      // Élan : on s'arrête net en lâchant les touches, et à l'atterrissage on ne garde que la vitesse voulue.
      // Le délai court fait que la chaîne, elle, entraîne toujours quelqu'un qui ne bouge pas.
      if (p.ko > 0 || p.sonne > 0) p.elan = p.pose = 0; else if (!on) p.elan = p.pose = .12; else {
        const dx = p.vx - bx, dz = p.vz - bz, va = mag > .05 && !I.brace && !I.haul, ux = va ? I.x / mag : 0, uz = va ? I.z / mag : 0, a = Math.max(0, dx * ux + dz * uz), ex = dx - ux * a, ez = dz - uz * a, v = Math.hypot(ex, ez);
        if ((va ? p.pose : p.elan) > 0 && v > 1e-3) { const k = Math.min(1, K.ARRET * h / v); p.vx -= ex * k; p.vz -= ez * k; }
        p.pose -= h; p.elan = va ? .12 : p.elan - h;
      }
      let cap = 0; if (on || p.grab) p.fil = null;
      if (p.grab) {
        const g = p.grab, a = toW(g.c, ...g.l); a[0] += g.c.x; a[1] += g.c.y; a[2] += g.c.z; const pl = g.c.levis ? g.c.s * 1.5708 : 0; if (pl) { const f = Math.cos(pl); g.n = [-g.c.ux * f, 0, -g.c.uz * f]; a[1] += 1.45 * (1 - f) + .3 * Math.sin(pl); }
        if (I.grab) g.aide = false; const libre = g.c.prise || !this.pendant(p) && !this.sous(p); // on ne se hisse pas avec quelqu'un dans le vide : il s'accroche d'abord à côté
        if (!I.grab && !g.aide) p.grab = null;
        else if (libre && (I.jump && !p.jumpHeld) || libre && (!g.c.grimpe && !g.c.prise && (p.tenu = I.x * g.n[0] + I.z * g.n[2] < -.5 ? p.tenu + h * 2 : ![P[p.i - 1], P[p.i + 1]].some(q => q && q.ground <= 0 && !q.grab && q.y < p.y - .8) ? p.tenu + h : 0) > .8)) { p.tenu = 0; p.hisse = .6; p.grab = null; p.noGrab = .35; p.vy = g.c.grimpe ? 8.8 : 8.2; p.vx = -g.n[0] * 1.5; p.vz = -g.n[2] * 1.5; p.jumpHeld = I.jump; p.coyote = 0; p.mantle = .55; p.mn = g.n;
          if (g.c.saute && !g.c.haut0) { p.vx = g.n[0] * 6.4; p.vz = g.n[2] * 6.4; p.vy = 8.9 * Math.sqrt(p.g || 1); p.noGrab = .22; p.mantle = 0; } // de mur en mur
          if (g.c.roc) { const a = I.x * g.n[0] + I.z * g.n[2], dos = a > .3 || g.c.dos && mag < .3; p.hisse = p.mantle = 0; p.vy = 8.9 * Math.sqrt(p.g || 1); // escalade : on bondit là où l'on pousse. Vers la paroi : tout droit vers le haut
            if (dos) { p.vx = (mag < .3 ? g.n[0] : I.x / mag) * 6.2; p.vz = (mag < .3 ? g.n[2] : I.z / mag) * 6.2; p.noGrab = .22; } else { p.vx = (I.x - a * g.n[0]) * 5.4; p.vz = (I.z - a * g.n[2]) * 5.4; p.noGrab = .3; } }
          if (g.c.prise) { p.vx = g.c.vx; p.vz = g.c.vz; p.vy = 8.6; p.mantle = 0; if (g.c.kind === 'tyro') p.fil = g.c; } }
        else { if (g.c.roc) coller(this, p, g, I, h); if (g.n[0] || g.n[2]) p.yaw = Math.atan2(-g.n[0], -g.n[2]);
          if (g.c.grimpe && !g.c.roc) { const m = -(I.x * g.n[0] + I.z * g.n[2]), l = I.x * g.n[2] - I.z * g.n[0], c = g.c, dl = toL({ m: c.m, x: 0, y: 0, z: 0 }, g.n[2] * l, 0, -g.n[0] * l); g.l[1] = cl(g.l[1] + (Math.abs(m) > .3 ? m : 0) * 2.3 * h, -c.hy, c.hy); for (const q of P) if (q !== p && q.grab?.c === c && (q.grab.n[0] * g.n[0] + q.grab.n[2] * g.n[2]) > 0) { const e = g.l[2] - q.grab.l[2], w = .66 - Math.abs(e); if (w > 0 && Math.abs(g.l[1] - q.grab.l[1]) < 1.25) g.l[2] = cl(g.l[2] + (e || p.i - q.i > 0 ? Math.sign(e || 1) : -1) * Math.min(1.3, w * 6) * h, -c.hz + .25, c.hz - .25); } // chacun sa place, on ne se superpose pas
            if (Math.abs(l) > .3) g.l[2] = cl(g.l[2] + dl[2] * 2.2 * h, -c.hz, c.hz); }
          const om = g.c.roc && g.c.om || 0; cons.push({ k: 'g', p, l: [0, 0, 0], cap: K.PRISE * h, t: [cl((a[0] + g.n[0] * .4 - p.x) * 10, -4, 4) + g.c.vx + om * (p.z - g.c.z), cl((a[1] - (g.c.prise ? 1.62 : 1.45) - p.y) * 10, -4, 4) + g.c.vy, cl((a[2] + g.n[2] * .4 - p.z) * 10, -4, 4) + g.c.vz - om * (p.x - g.c.x)] }); }
      } else if (on || p.coyote > 0) {
        if (I.jump && !p.jumpHeld && !(p.col?.kind === 'catapulte')) { p.vy = K.SAUT + (p.col ? Math.max(0, p.col.vy) : 0); p.coyote = 0; p.ground = 0; p.col = null; }
        else if (mag > .05 && !I.brace && !I.haul) { // effort musculaire : la force baisse avec la vitesse
          const F = (I.run ? K.COURSE : K.MARCHE) * gl, V = (p.sur >= 0 ? .85 : 1) * (I.run ? K.V_COURSE : K.V_MARCHE) * mag;
          let fx = F * (I.x / mag - (p.vx - bx) / V), fz = F * (I.z / mag - (p.vz - bz) / V); const f = Math.hypot(fx, fz), m = F * 1.06;
          if (f > m) { fx *= m / f; fz *= m / f; } p.vx += fx * h; p.vz += fz * h; p.push = Math.min(f, m);
        } else cap = (p.ko > 0 || p.sonne > 0 ? 9 : I.brace ? K.ANCRE : I.haul ? 48 : K.FREIN) * (gl < 1 && !I.brace && !I.haul ? gl : Math.max(gl, .75));
        const tenu = on && p.ancre > 0 ? 30 * p.poids + 50 : 0; if (tenu && !cap) cons.push({ k: 'f', p, l: [0, 0], cap: tenu * h, bx: p.vx, bz: p.vz });
        if (cap && on) cons.push({ k: 'f', p, l: [0, 0], cap: Math.max(cap, tenu) * h, bx, bz });
      } else if (p.fil && !on) { const c = p.fil; p.vx += (c.vx - p.vx) * 6 * h; p.vz += (c.vz - p.vz) * 6 * h; if (p.y < c.y - 5 || p.sonne > 0) p.fil = null; // lâché au-dessus d'une haie : on garde l'élan de la tyrolienne
      } else if (p.envol > 0) { if (mag > .05) { p.vx += (I.x / mag * 4.4 - p.vx) * .4 * h; p.vz += (I.z / mag * 4.4 - p.vz) * .4 * h; } // lancé par le trampoline : on ne corrige presque plus
      } else if (mag > .05 && !(p.vol > 0)) {
        const V = I.run ? K.V_COURSE : K.V_MARCHE; p.vx += K.AIR * (I.x - p.vx / V) * h; p.vz += K.AIR * (I.z - p.vz / V) * h;
      }
      p.plane = (p.plane || 0) - h; for (const c of p.near) if (c.plane && p.y > c.y + c.hy - .3 && p.y < c.y + c.hy + c.souffle && Math.hypot(p.x - c.x, p.z - c.z) < c.r + .35) { // ventilateur flottant : on plane, Espace donne un coup de reins
        p.bond = (p.bond || 0) - h; if (I.jump && !p.sautV && p.bond <= 0) { p.vy = 6.4; p.bond = .7; } p.vy += K.G * (p.g || 1) * h; if (p.bond < .3) p.vy += (cl((c.y + c.hy + 1.9 + Math.sin(this.t * 2 + p.i) * .15 - p.y) * 2.4, -3, 5) - p.vy) * 5 * h; { const f = mag > .05 ? 2.2 : 3.5, u = 5 * mag; p.vx += ((mag > .05 ? I.x / mag * u : (c.x - p.x) * .8) - p.vx) * f * h; p.vz += ((mag > .05 ? I.z / mag * u : (c.z - p.z) * .8) - p.vz) * f * h; } p.ground = 0; p.coyote = 0; p.flotte = .15; p.plane = 1; p.k = c.route; p.voie = null; p.sautV = I.jump; }
      if (p.plane > 0 && !(p.flotte > 0) && p.ground <= 0 && !p.grab) p.vy += K.G * (p.g || 1) * .58 * h; // en apesanteur, ou presque, entre deux ventilateurs
      for (const c of p.near) if (c.souffle && !c.plane && p.y > c.y + c.hy - .3 && p.y < c.y + c.hy + c.souffle && Math.hypot(p.x - c.x, p.z - c.z) < c.r + .3) { p.vy += (K.G * (p.g || 1) + (Math.min(8.5, (c.y + c.hy + c.souffle - p.y) * 5) - p.vy) * 5) * h; if (p.vy > 1) { p.ground = 0; p.coyote = 0; } p.flotte = .15; if (p.ground <= 0) { p.k = c.route; p.voie = null; } }
      forces(this, p, h, K.G * (p.g || 1)); p.colle = (p.colle || 0) - h; p.flotte -= h; p.ancre -= h; p.hisse -= h; if (p.mantle > 0) { p.mantle -= h; if (p.mantle < .32) { p.vx -= p.mn[0] * 16 * h; p.vz -= p.mn[2] * 16 * h; } }
      p.jumpHeld = p.arme > 0 ? p.in.jump : I.jump;
      if (mag > .1 && !p.grab) { const w = Math.atan2(I.x, I.z); let d = (w - p.yaw + 9.4248) % 6.2832 - 3.1416; p.yaw += d * Math.min(1, 14 * h); }
      if (I.grab && !p.grab && p.noGrab <= 0 && !(p.flotte > 0) && !on && !(p.envol > 0 && p.vy > 9)) { const m = p.monte && p.pend > .3; if (!m || p.near.some(c => c.grimpe)) { this.tryGrab(p); if (m && p.grab && !p.grab.c.grimpe) p.grab = null; else if (m && p.grab) p.pend = 0; } } // pendu contre un grillage, on l'attrape directement
      p.ground -= h; if (p.ground <= 0) p.col = null;
    }
    this.chutes(h);
    for (const p of P) if (p.par < 0 && p.siege < 0) for (const c of p.near) if (!c.fant && !(c.prise && (p.grab?.c === c || p.fil === c))) for (let k = 0; k < 3; k++) { // 2. contacts décor
      const q = closest(c, p.x, p.y + K.R + k * .4, p.z), gap = q.d - K.R; if (gap > .04) continue;
      if (p.vol > 0) { if (c.lance) break; if (gap > 0) continue; const seul = c.arrivee && q.n[1] > .5; for (const o of P) if (o === p || !seul && o.vol > 0) { o.vol = 0; if (!seul) o.dit = 'bloque'; } } // un obstacle arrête le vol, et toute la cordée retombe
      if (p.envol > 0 && c.lance && p.vy > 5) break;
      if (p.envol > 0 && q.n[1] < .5 && gap < 0 && !c.lance) { p.envol = 0; p.dit = 'bloque'; }
      if (c.boule && c.mv?.f === 'suite' && c.y < c.y0 - 2.5) break; // une boule qui a quitté son étape ne gêne plus personne
      if (c.belier && c.v === 1 && !(p.sonne > 0)) { const d = Math.hypot(c.bx, c.bz), F = 19; for (const q of P) if (q.par < 0 && q.siege < 0) Object.assign(q, { vx: c.bx / d * F, vz: c.bz / d * F, vy: q === p ? 8 : 7.5, sonne: .9, grab: null, ground: 0, col: null, coyote: 0, pend: 0, dit: q === p ? 'gant' : 'gants' }); break; } // un gant en prend un, et toute la cordée s'envole avec lui
      if (c.punch) { const o = (c.vx + (c.om ? c.om * (p.z - c.z) : 0)) * q.n[0] + c.vy * q.n[1] + (c.vz - (c.om ? c.om * (p.x - c.x) : 0)) * q.n[2], v = o - p.vx * q.n[0] - p.vy * q.n[1] - p.vz * q.n[2]; if (o > 1.2 && v > 2.2 && (c.kind === 'surgi' ? q.n[1] > .5 || Math.abs(c.vy) < .1 : q.n[1] <= .7)) /* il faut que l'obstacle avance vers le joueur : immobile, ou frôlé de côté, c'est un simple mur */ taper(this, p, c, q.n, v); }
      if (c.boule) { const v = (c.vx - p.vx) * q.n[0] + (c.vy - p.vy) * q.n[1] + (c.vz - p.vz) * q.n[2]; if (v > 4.5 && this.assommer(p, 1.3)) { const d = Math.hypot(c.vx, c.vz) || 1; p.vx = c.vx / d * 11; p.vz = c.vz / d * 11; p.vy = 5; p.dit = 'coup'; } }
      else if (c.roc) { if (q.n[1] > .55) { const f = !c.quatre ? [c.m[0], c.m[6]] : [p.x - c.x, p.z - c.z], l = Math.hypot(...f) || 1, s = !c.quatre && toL(c, p.x, p.y, p.z)[0] < 0 && !c.prisee ? -1 : 1; p.vx += f[0] / l * s * 30 * h; p.vz += f[1] / l * s * 30 * h; } } // on ne tient pas debout sur une paroi d'escalade
      else if (q.n[1] > .55 || p.coince > .4) { p.ground = .034; p.col = c; if (c.tremp && p.vy < 2 && !p.in.brace) { p.vy = c.tremp; p.ground = 0; p.coyote = 0; p.k = c.route; p.voie = c.voie || 0; p.rebond = this.t; continue; } }
      cons.push({ k: 'c', p, n: q.n, l: 0, b: (gap > 0 ? -gap / h : Math.min(3, -gap * .15 / h)), vb: q.n[0] * (c.vx + (c.mv && c.om ? c.om * (p.z - c.z) : 0)) + q.n[1] * (c.vy + (c.wl ? c.wl * ((p.x - c.x) * c.ux + (p.z - c.z) * c.uz) : 0)) + q.n[2] * (c.vz - (c.mv && c.om ? c.om * (p.x - c.x) : 0)) });
    }
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { // 3. contacts entre joueurs
      const a = P[i], b = P[j]; if (a.par >= 0 || b.par >= 0 || a.siege >= 0 || b.siege >= 0 || a.vol > 0 || b.vol > 0 || (a.grab && b.grab && a.grab.c === b.grab.c) || (a.grab?.c.roc || b.grab?.c.roc) && a.ground <= 0 && b.ground <= 0) continue; /* sur une paroi d'escalade, on bondit par-dessus les autres */ const dy = b.y - a.y, S = K.H - 2 * K.R, oy = dy > S ? dy - S : dy < -S ? dy + S : 0;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, oy, dz), gap = d - .66; if (gap > .02) continue;
      const n = d > 1e-4 ? [dx / d, oy / d, dz / d] : [1, 0, 0];
      if (n[1] > .6) { b.ground = .034; } else if (n[1] < -.6) a.ground = .034;
      cons.push({ k: 'pp', a, b, n, l: 0, b0: gap > 0 ? -gap / h : Math.min(2, -gap * .1 / h) });
    }
    const L = this.links; // 4. chaîne
    for (const p of P) { const V = [P[p.i - 1], P[p.i + 1]]; p.leve = p.ground > 0 && p.in.haul && p.par < 0 && !V.some(q => q && (q.y < p.y - 1 || q.pend > .1 && q.sauveur === p.i)) && V.some(q => q && q.y > p.y + 1.6 && (q.ground > 0 || q.grab)); } // debout en bas : E fait monter à la chaîne
    for (let i = 0; i < L.length; i++) {
      const e = L[i], a0 = P[i], b0 = P[i + 1], a = a0.par >= 0 ? P[a0.par] : a0, b = b0.par >= 0 ? P[b0.par] : b0, A = [a0.x, a0.y + K.TAILLE, a0.z], B = [b0.x, b0.y + K.TAILLE, b0.z]; if (a === b || a.siege >= 0 && b.siege >= 0 || a.vol > 0 && b.vol > 0) { e.lam = 0; e.L = this.lmax; e.T *= .9; e.P = null; e.len = Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]); continue; }
      e.P = this.wrap(a, b, A, B) || this.wrap(b, a, B, A); const M = e.P;
      let nA, nB, len;
      const u = (p, q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); return d < .05 ? [[0, 0, 0], d] : [[(q[0] - p[0]) / d, (q[1] - p[1]) / d, (q[2] - p[2]) / d], d]; };
      if (M) { const s = u(A, M), t = u(B, M); nA = s[0]; nB = t[0]; len = s[1] + t[1]; } else { const s = u(A, B); nA = s[0]; nB = nA.map(v => -v); len = s[1]; } let part = 0; for (const [q, n, k] of [[a, nA, 0], [b, nB, 1]]) if (q.siege >= 0 || q.vol > 0) { part -= q.vx * n[0] + q.vy * n[1] + q.vz * n[2]; if (k) nB = [0, 0, 0]; else nA = [0, 0, 0]; } // un engin ou un vol emporte ceux qui sont restés au bout de la chaîne
      const f = p => !(p.ko > 0) && (p.monte ? p.lien === i : (p.in.haul || p.grab?.aide) && this.pulls(p, i)) ? K.TIRE : 0; let F = f(a0) + f(b0); e.len = len;
      const aide = f(a0) && f(b0); // Qui grimpe avec E y arrive seul, même chargé : celui du haut est calé le temps de la montée.
      for (const [p, q, d] of [[a0, b0, -1], [b0, a0, 1]]) if (f(p) && (p.monte || p.leve) || q.grab && f(q) && p.pend > 0) { let n = 1; for (let j = p.i + d; P[j] && P[j].ground <= 0 && !P[j].grab; j += d) n++; F = Math.max(F, 24 * n + 12); if (q.ground > 0) { q.ancre = .1; q.poids = n; } }
      if (F) { if (e.L > len + .05) e.L = Math.max(len, e.L - 6 * h); else if (e.T < (M && F <= 60 && !(a0.ancre > 0 || b0.ancre > 0) ? Math.min(F, 38) : F)) e.L = Math.max(K.LMIN, e.L - (aide ? 3.4 : 2) * h); }
      else if (e.T < 4) e.L = Math.min(this.lmax, e.L + 3 * h);
      e.w = (nA[0] || nA[1] || nA[2] ? 1 : 0) + (nB[0] || nB[1] || nB[2] ? 1 : 0);
      const C = len - e.L; e.on = C > -.12 && e.w > 0;
      if (e.on) { const l = e.lam * .9; e.lam = 0; cons.push({ k: 'l', e, a, b, nA, nB, b0: (C > 0 ? Math.min(part ? 9 : 3, C * .12 / h) : C / h) + part, l }); } else { e.lam = 0; e.T *= .9; }
    }
    for (const c of cons) if (c.k === 'l') { app(c.a, c.nA, c.l); app(c.b, c.nB, c.l); }
    for (let it = 0; it < K.ITER; it++) for (let z = cons.length - 1; z >= 0; z--) { // 5. résolution
      const c = cons[it & 1 ? z : cons.length - 1 - z], p = c.p;
      if (c.k === 'c') { const v = p.vx * c.n[0] + p.vy * c.n[1] + p.vz * c.n[2] - c.vb, o = c.l; c.l = Math.max(0, o + c.b - v); app(p, c.n, c.l - o); }
      else if (c.k === 'pp') { const { a, b, n } = c, v = (b.vx - a.vx) * n[0] + (b.vy - a.vy) * n[1] + (b.vz - a.vz) * n[2], o = c.l; c.l = Math.max(0, o + (c.b0 - v) / 2); app(b, n, c.l - o); app(a, n, o - c.l); }
      else if (c.k === 'l') { const { a, b, nA, nB } = c, v = -(a.vx * nA[0] + a.vy * nA[1] + a.vz * nA[2] + b.vx * nB[0] + b.vy * nB[1] + b.vz * nB[2]), o = c.l; c.l = Math.max(0, o + (v + c.b0) / c.e.w); app(a, nA, c.l - o); app(b, nB, c.l - o); }
      else if (c.k === 'f') { const o = c.l; let x = o[0] - (p.vx - c.bx), z2 = o[1] - (p.vz - c.bz); const m = Math.hypot(x, z2); if (m > c.cap) { x *= c.cap / m; z2 *= c.cap / m; } p.vx += x - o[0]; p.vz += z2 - o[1]; c.l = [x, z2]; }
      else { const o = c.l, t = c.t; let q = [o[0] + t[0] - p.vx, o[1] + t[1] - p.vy, o[2] + t[2] - p.vz]; const m = Math.hypot(...q); if (m > c.cap) q = q.map(v => v * c.cap / m); p.vx += q[0] - o[0]; p.vy += q[1] - o[1]; p.vz += q[2] - o[2]; c.l = q; }
    }
    this.pendus(h);
    for (const c of cons) {
      if (c.k === 'l') { c.e.lam = c.l; c.e.T += (c.l / h - c.e.T) * .15; }
      else if (c.k === 'f') c.p.push = Math.hypot(...c.l) / h;
      else if (c.k === 'g' && !c.p.grab?.c.prise && Math.hypot(...c.l) > c.cap * .999) { c.p.over = (c.p.over || 0) + h; if (c.p.over > .5) { c.p.grab = null; c.p.noGrab = .6; c.p.over = 0; } } else if (c.k === 'g') c.p.over = 0;
    }
    for (const p of P) { if (p.par >= 0 || p.siege >= 0) continue; const v = Math.hypot(p.vx, p.vy, p.vz), m = p.vol > 0 || p.vy > 0 ? 70 : 42; p.coince = p.flotte > 0 || p.pend > 0 && this.tension(p.i) > 6 ? 0 : p.ground <= 0 && !p.grab && Math.abs(p.vy) < .15 ? p.coince + h : p.ground > 0 && p.coince > .4 ? p.coince : 0; if (p.coince > .8) p.coince = 0; /* calé entre un bord et quelqu’un : il peut resauter */ if (v > m) { p.vx *= m / v; p.vy *= m / v; p.vz *= m / v; } p.x += p.vx * h; p.y += p.vy * h; p.z += p.vz * h; const r = Math.hypot(p.x, p.z); if (r > 58) { p.x *= 58 / r; p.z *= 58 / r; } }
    for (const p of P) if (p.par >= 0) { const q = P[p.par]; p.x = q.x; p.y = q.y + 1.32; p.z = q.z; p.vx = q.vx; p.vy = q.vy; p.vz = q.vz; p.yaw = q.yaw + 1.571; p.ground = q.ground; p.col = q.col; p.grab = null; }
  }
  // Après 35 m de chute libre, on dérive vers une large plateforme plus bas : on tombe vraiment, mais jamais jusqu'au sol.
  chutes(h) {
    const R = this.level?.route; if (!R) return;
    for (const p of this.players) { if (p.ground > 0 || p.grab || p.siege >= 0 || p.par >= 0 || p.pend > .3 || p.vol > 0 || p.flotte > 0) { p.haut = p.y; p.cible = null; continue; } p.haut = Math.max(p.haut ?? p.y, p.y); if (p.haut - p.y < 35 || p.vy > -8) continue;
      if (!p.cible || p.cible.y > p.y - 4) { const v = this.players.find(q => q !== p && q.cible && q.cible.y < p.y - 6 && Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < 14); p.cible = v?.cible || null; let m = 1e9; if (!v) for (const { c } of R) { const b = p.y - c.y; if (b < 14 || b > 90 || c.mv || c.hx < 2.6 || c.hz < 1.4 || c.couche || c.course || c.pitch) continue; const d = Math.hypot(c.x - p.x, c.z - p.z), n = d + b * .35; if (d < b * .5 && n < m) { m = n; p.cible = c; } } }
      const c = p.cible; if (!c) continue; const T = Math.max(.12, (p.y - c.y - c.hy) / Math.max(8, -p.vy)), u = (((p.i % 4) - 1.5) * .8) * Math.min(1, c.hx / 3), x = (c.x + c.m[0] * u - p.x) / T, z = (c.z + c.m[6] * u - p.z) / T, d = Math.hypot(x, z), k = Math.min(1, 22 / (d || 1)), f = Math.min(1, 5 * h); p.vx += (x * k - p.vx) * f; p.vz += (z * k - p.vz) * f; }
  }
  // Pendu au bout de la chaîne : un voisin plus haut retient, et rien sous les pieds. E ou R fait grimper à la chaîne.
  pendus(h) {
    const P = this.players, L = this.links;
    for (const p of P) {
      let haut = null, k = -1; if ((p.ground <= 0 || P[p.i - 1]?.siege >= 0 || P[p.i + 1]?.siege >= 0) && !p.grab && p.siege < 0 && p.par < 0 && !(p.vol > 0) && !(p.flotte > 0)) for (const j of [p.i - 1, p.i]) { const e = L[j], q = P[j === p.i ? p.i + 1 : j]; if (e && q?.siege >= 0 && e.len > 1.9 && this.cols[q.siege].v === 1) { haut = q; k = j; break; } if (e && q && e.T > 5 && (e.P || q.y > p.y + .6) && (e.P ? e.P[1] : q.y) > p.y + .9 && (!haut || q.y > haut.y)) { haut = q; k = j; } }
      p.pend = haut ? Math.min(1, p.pend + h) : Math.max(0, Math.min(p.pend, .3) - h * 1.5); if (haut) { p.lien = k; p.sauveur = haut.i; }
      const e = L[p.lien], monte = p.pend > .15 && !(p.ko > 0) && (p.in.grab || p.in.haul); p.monte = monte; p.vL = p.pend > 0 && e ? (e.L - (p.L0 ?? e.L)) / h : 0; p.L0 = e?.L;
      const V = haut?.flotte > 0 && this.level?.route[haut.k]?.c; if (V?.plane && (monte || haut.in.haul)) { // l'équipier plane : le courant d'air aide à remonter jusqu'à lui
        const x = V.x - p.x, z = V.z - p.z, d = Math.hypot(x, z) || 1, v = p.y > V.y + V.hy - .1 ? 3 : d < V.r + .75 ? -2.5 : 0; p.vx += (x / d * v - p.vx) * 5 * h; p.vz += (z / d * v - p.vz) * 5 * h; p.vy += (K.G * (p.g || 1) + (4.5 - p.vy) * 6) * h; }
      if (haut?.grab && !haut.grab.c.prise && p.pend > .15 && p.noGrab <= 0 && (monte || haut.in.haul || haut.grab.aide) && haut.y - p.y < 2.1) { const g = haut.grab; this.accoster(p, g.c, g.l, g.n, (p.x - haut.x) * g.n[2] - (p.z - haut.z) * g.n[0] < 0 ? -1 : 1); continue; }
      if (haut?.grab?.c.prise && monte && haut.y - p.y < 1.7 && p.noGrab <= 0) { const g = haut.grab, c = g.c, X = c.hx - .4; let l = null; for (let j = 1; j < 24 && l == null; j++) { const x = g.l[0] + (j & 1 ? -1 : 1) * (j + 1 >> 1) * .65; if (Math.abs(x) <= X && !P.some(q => q.grab?.c === c && Math.abs(q.grab.l[0] - x) < .6 && Math.abs(q.grab.l[2] - g.l[2]) < .6)) l = x; } if (l != null) { p.grab = { c, n: [0, 0, 0], l: [l, -c.hy, g.l[2]] }; p.pend = 0; continue; } } // remonté jusqu'à la barre : on la reprend à côté de lui
      const Py = e?.P ? e.P[1] : haut?.ground > 0 && e.len < 2.6 ? haut.y : null; if (!haut || p.pend < .15 || Py == null) continue; /* tout contre un tuyau rond, la chaîne n'a pas d'angle : on se hisse quand même */ const tire = !(haut.ko > 0) && haut.in.haul; p.reste = Math.max(0, Py - p.y - 1.9);
      const c = haut.col; if ((monte || tire) && c && haut.ground > 0 && Py - p.y < (e.P ? 2.2 : 2.5) && p.noGrab <= 0) { // arrivé au bord : on se hisse sur la plateforme
        const q = closest(c, p.x, c.y + (c.couche ? c.r * .3 : c.t === 'c' || !c.pitch ? c.hy * .8 : 0), p.z), l = Math.hypot(q.n[0], q.n[2]); if (l > .3 && q.d > 0 && c.t !== 's' && !c.pitch && !c.grimpe && !c.couche && this.sous(p)) this.accoster(p, c, toL(c, q.p[0], c.y + c.hy, q.p[2]), [q.n[0] / l, 0, q.n[2] / l], 0); else if (l > .3 && q.d > 0) { p.mn = [q.n[0] / l, 0, q.n[2] / l]; p.vy = (e.P ? 7.4 : 9.8) * Math.sqrt(p.g || 1); p.vx = -p.mn[0]; p.vz = -p.mn[2]; p.mantle = .55; p.noGrab = .5; p.pend = 0; p.hisse = .6; } }
    }
  }
  // Quelqu'un est-il en l'air, plus bas, au bout de la chaîne de p ?
  sous(p) { return [this.players[p.i - 1], this.players[p.i + 1]].some(q => q && q.par < 0 && q.ground <= 0 && !q.grab && q.y < p.y - .8); }
  // Arrivé en haut avec du monde dessous, ou sous un équipier agrippé : on s'accroche au rebord, à la première place libre.
  accoster(p, c, gl, gn, cote) {
    if (c.roc) { const a = toL(c, p.x, p.y + 1.45, p.z), t = face(c, gl) ? 0 : 2, l = [...gl]; l[1] = cl(a[1], -c.hy, c.hy - .1); l[t] = bord(c, t, a[t]); p.grab = { c, n: [...gn], l, aide: !p.in.grab }; p.tenu = 0; p.pend = 0; p.vx *= .3; p.vz *= .3; return; }
    const g = { l: gl, n: gn }, a = toW(c, ...gl), pris = this.players.filter(o => o !== p && o.grab?.c === c).map(o => toW(c, ...o.grab.l)); let l = g.l, n = g.n;
    const s = cote || 1;
    for (let k = cote ? 2 : 1; k < 18; k++) {
      const o = (k & 1 ? -s : s) * (k >> 1) * .6, x = a[0] + g.n[2] * o + c.x, z = a[2] - g.n[0] * o + c.z, r = closest(c, x + g.n[0] * .3, a[1] + c.y, z + g.n[2] * .3), w = [r.p[0] - c.x, a[1], r.p[2] - c.z], h = Math.hypot(r.n[0], r.n[2]);
      if (r.d > .42 || h < .5 || pris.some(b => Math.hypot(b[0] - w[0], b[2] - w[2]) < .5)) continue;
      l = toL(c, r.p[0], a[1] + c.y, r.p[2]); if (!c.grimpe) n = [r.n[0] / h, 0, r.n[2] / h]; break;
    }
    p.grab = { c, n, l: [...l], aide: !p.in.grab }; p.tenu = 0; p.pend = 0; p.vx *= .3; p.vz *= .3;
  }
  tension(i) { const l = this.links; return Math.max(l[i - 1]?.T || 0, l[i]?.T || 0); }
  // L'équipier qui pend au bout de la chaîne de p, s'il y en a un (le plus bas).
  pendant(p) { let v = null; for (const q of [this.players[p.i - 1], this.players[p.i + 1]]) if (q && q.pend > .15 && !q.grab && q.par < 0 && q.sauveur === p.i && (!v || q.y < v.y)) v = q; return v; }
  // Une seule touche : dit si elle doit tirer la chaîne. Sinon elle agrippe, grimpe ou porte.
  tirer(p, e) {
    const on = p.ground > 0, I = p.in; if (!e) { p.eT = -1; p.eF = 0; return false; }
    if (!(p.eT >= 0)) { p.eT = this.t; p.eSol = on; } if (p.ko > 0 || p.par >= 0 || !on && (!p.grab || p.grab.c.prise)) return false;
    if (this.pendant(p)) { p.eF = this.t + .3; return true; } if (p.eF > this.t) return true;
    // Appui long, sans bouger, avec un équipier debout plus bas : on le hisse aussi.
    const V = [this.players[p.i - 1], this.players[p.i + 1]]; return on && p.eSol && this.t - p.eT > .3 && Math.hypot(I.x, I.z) < .1 && p.sur < 0 && !this.players.some(q => q.ko > 0 && Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < 1.7) && (V.some(q => q && q.y < p.y - 1) || V.some(q => q && q.y > p.y + 1.6));
  }
  // Un joueur tire vers lui le brin de l'équipier le plus en difficulté (le plus bas), ou celui qui le porte s'il pend.
  pulls(p, i) {
    const P = this.players, a = P[p.i - 1], b = P[p.i + 1]; if (!a || !b) return true;
    const air = p.ground <= 0 && !p.grab || p.leve, up = air ? (a.y > b.y ? a : b) : (a.y < b.y ? a : b); return (up === a ? p.i - 1 : p.i) === i;
  }
  // La chaîne passe par-dessus le bord de la plateforme où se tient le joueur du haut.
  wrap(a, b, A, B) {
    const c = a.col; if (!c || c.couche || c.t === 's' || a.ground <= 0 || b.ground > 0) return null;
    const q = toL(c, ...A), r = toL(c, B[0], B[1], B[2]); if (r[1] - K.TAILLE > c.hy - .04) return null;
    let x, z; const o = .42;
    if (c.t === 'c') { const d = Math.hypot(r[0], r[2]) || 1; x = r[0] / d * (c.r + o); z = r[2] / d * (c.r + o); }
    else {
      const X = c.hx + o, Z = c.hz + o, dx = r[0] - q[0], dz = r[2] - q[2];
      if (Math.abs(r[0]) > c.hx || Math.abs(r[2]) > c.hz) { let t = 1; if (Math.abs(r[0]) > X) t = Math.min(t, ((dx > 0 ? X : -X) - q[0]) / dx); if (Math.abs(r[2]) > Z) t = Math.min(t, ((dz > 0 ? Z : -Z) - q[2]) / dz); x = q[0] + dx * t; z = q[2] + dz * t;
        if (Math.abs(x) < c.hx + .3 && Math.abs(z) < c.hz + .3) { if (c.hx - Math.abs(x) < c.hz - Math.abs(z)) x = Math.sign(x) * X; else z = Math.sign(z) * Z; } }
      else { x = r[0]; z = r[2]; if (c.hx - Math.abs(x) < c.hz - Math.abs(z)) x = Math.sign(x || 1) * X; else z = Math.sign(z || 1) * Z; }
    }
    const w = toW(c, x, c.hy + K.TAILLE + .12, z); return [w[0] + c.x, w[1] + c.y, w[2] + c.z];
  }
  tryGrab(p) {
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), hy = p.y + 1.45; let best = null, bd = .8;
    for (const c of p.near) for (const s of [.3, 0]) {
      if (c.boule || c.sol || c.fant || c.belier || c.lisse || c.levis && c.s > .1 || c.mv?.f === 'tourne' && !c.roc || c.roc && c.v === 2) continue; const q = closest(c, p.x + fx * s, hy, p.z + fz * s); if (q.d > bd + (c.roc ? .2 : 0) || (q.d < 0 && !c.grimpe && !c.prise)) continue;
      const nx = q.p[0] - p.x, nz = q.p[2] - p.z, d = Math.hypot(nx, nz); if (c.roc) { const o = toL(c, p.x, hy, p.z), k = c.quatre && Math.abs(o[2]) - c.hz > Math.abs(o[0]) - c.hx ? 2 : 0, l = [0, cl(o[1], -c.hy, c.hy - .1), 0], g = c.prisee ? 1 : Math.sign(o[k]) || 1; l[k] = g * (k ? c.hz : c.hx); l[2 - k] = bord(c, 2 - k, o[2 - k]); best = { c, q, l, n: [c.m[k] * g, 0, c.m[6 + k] * g] }; bd = q.d; continue; } if (c.grimpe) { const o = toL(c, p.x, hy, p.z), k = Math.sign(o[0]) || 1; best = { c, y: q.p[1] + .05, q, n: [c.m[0] * k, 0, c.m[6] * k] }; bd = q.d; continue; } if (c.prise) { best = { c, y: q.p[1] + .05, q, n: d > .15 ? [-nx / d, 0, -nz / d] : [0, 0, 0] }; bd = q.d; continue; } if (d < .1) continue;
      const ix = q.p[0] + nx / d * .12, iz = q.p[2] + nz / d * .12; // rebord : il doit y avoir du vide juste au-dessus
      let y = null; for (let k = 0; k < 6; k++) if (closest(c, ix, q.p[1] + k * .12, iz).d > 0) { y = q.p[1] + k * .12; break; }
      if (y === null || y < p.y + .9 || q.n[1] < -.6) continue;
      best = { c, y, q, n: [-nx / d, 0, -nz / d] }; bd = q.d;
    }
    if (!best) return; const o = best.c; if (best.l) { p.grab = { c: o, n: best.n, l: best.l }; return; }
    p.grab = { c: o, n: best.n, l: toL(o, best.q.p[0], best.y - .05, best.q.p[2]) };
    if (o.prise) { const g = p.grab; g.n = [0, 0, 0]; g.l = [cl(g.l[0], -o.hx + .4, o.hx - .4), -o.hy, cl(g.l[2], -Math.max(0, o.hz - .5), Math.max(0, o.hz - .5))];
      const X = o.hx - .4, pris = x => this.players.some(q => q !== p && q.grab?.c === o && Math.abs(q.grab.l[0] - x) < .62 && Math.abs(q.grab.l[2] - g.l[2]) < .62), x0 = g.l[0]; for (let k = 0; k < 24 && pris(g.l[0]); k++) { const x = x0 + (k & 1 ? -1 : 1) * (1 + (k >> 1)) * .32; if (Math.abs(x) <= X) g.l[0] = x; } }
  }
}
// Escalade : sur quelle face d'une paroi on est (0 : devant ou derrière, 2 : sur le côté), et jusqu'où on peut glisser de côté.
const face = (c, l) => c.quatre && c.hz - Math.abs(l[2]) < c.hx - Math.abs(l[0]) ? 2 : 0, bord = (c, t, v) => { const m = (t ? c.hz : c.hx) - .22; return cl(v, -m, m); };
// Accroché à une paroi : elle peut tourner, on suit sa face. On glisse de côté, on monte, on descend, et chacun garde sa place.
function coller(sim, p, g, I, h) {
  const c = g.c, k = face(c, g.l), t = 2 - k, s = Math.sign(g.l[k]) || 1, m = c.m; g.n = [m[k] * s, 0, m[6 + k] * s]; const a = -(I.x * g.n[0] + I.z * g.n[2]), l = I.x * m[t] + I.z * m[6 + t]; g.l[k] = s * (k ? c.hz : c.hx);
  g.l[1] = cl(g.l[1] + (Math.abs(a) > .3 ? a : 0) * 2.3 * h, -c.hy, c.hy - .1); if (Math.abs(l) > .3) g.l[t] += l * 2.2 * h;
  for (const q of sim.players) if (q !== p && q.grab?.c === c && face(c, q.grab.l) === k && Math.sign(q.grab.l[k]) === s) { const e = g.l[t] - q.grab.l[t], w = .62 - Math.abs(e); if (w > 0 && Math.abs(g.l[1] - q.grab.l[1]) < 1.2) g.l[t] += (e ? Math.sign(e) : p.i > q.i ? 1 : -1) * Math.min(1.3, w * 6) * h; }
  g.l[t] = bord(c, t, g.l[t]);
}
function app(p, n, l) { p.vx += n[0] * l; p.vy += n[1] * l; p.vz += n[2] * l; }

// ---- Équipiers pilotés par l'ordinateur (maquette seulement) ----
export function rank(p) { const gc = p.grab?.c, c = p.ground > 0 ? p.col : null; if ((gc?.prise || gc?.grimpe) && gc.route != null) { p.k = gc.route; if (gc.voie) p.voie = gc.voie; } if (c?.sol) { p.k = -1; p.voie = null; } if (c && c.route != null) { p.k = c.route; p.voie = c.voie || 0; } return p.k ?? 0; }
// Le chemin que suit un grimpeur piloté : le raccourci si quelqu'un devant lui l'a pris, sinon le chemin normal.
export function chemin(sim, i, lead) {
  const l = sim.level, p = sim.players[i], P = sim.players; if (!l?.voies?.length) return l?.route; const k = rank(p), v = p.voie && l.voies[p.voie - 1]; if (v && k > v.a && k < v.b) return l.chemins[p.voie - 1];
  for (let q = 0; q < l.voies.length; q++) { const f = l.voies[q]; if (k !== f.a) continue; const d = i < lead ? 1 : -1; for (let j = i; j !== lead;) { j += d; const o = P[j], w = o.voie && l.voies[o.voie - 1], r = rank(o); if (r > f.a && r < f.b) return w ? l.chemins[o.voie - 1] : l.route; }
    if (i === lead) { if (p.fk !== f.a) { p.fk = f.a; const L = l.voies.map((w, n) => w.a === f.a ? n : -1).filter(n => n >= 0), t = sim.choix ?? Math.random(), n = Math.floor(t * (L.length + 1)); p.fv = n ? L[n - 1] : -1; } return p.fv >= 0 ? l.chemins[p.fv] : l.route; } break; }
  return l.route;
}
export function brain(sim, i, lead, route) {
  if (sim.fin) return robotFin(sim, i);
  sim.players[i].robot = true; if (sim.level?.route === route) route = chemin(sim, i, lead); penser(sim, i, lead, route); const p = sim.players[i], I = p.in, c = route[p.k]?.c;
  if (i === lead) { const R = sim.players.map(rank), m = Math.max(...R), b = Math.min(...R), S = sim.sur_place ||= { m, b, t: sim.t }; if (m > S.m || b !== S.b || sim.players.some(q => q.siege >= 0)) { S.m = m; S.b = b; S.t = sim.t; } }
  if (!c || p.ground <= 0 || p.ko > 0 || p.par >= 0 || p.siege >= 0) return;
  if (p.robot && [sim.players[i - 1], sim.players[i + 1]].some(q => q && q.sonne > 0)) { I.x = I.z = 0; I.jump = I.haul = false; I.brace = I.grab = true; return; } I.brace = false; // un voisin est balayé : tenir bon
  const S = sim.sur_place, d0 = S ? sim.t - S.t : 0; if (d0 > 25 && d0 % 25 < 5 && !c.course) { // bloqués depuis longtemps : ceux de devant reviennent vers le dernier, et on repart groupés
    const q = sim.players.reduce((a, o) => rank(o) < rank(a) ? o : a), x = q.x - p.x, z = q.z - p.z, d = Math.hypot(x, z); if (rank(p) > rank(q) && d > .3) { I.x = x / d; I.z = z / d; I.haul = I.grab = I.run = false; I.jump = false; S.m = Math.min(S.m, rank(p)); return; } }
  if (c.pend && p.col === c) { // attendre que la masse s'éloigne
    const b = c.pend, l = (p.x - c.x) * c.m[0] + (p.z - c.z) * c.m[6], m = b.mv, o = (b.x - b.x0) * m.ux + (b.z - b.z0) * m.uz, v = b.vx * m.ux + b.vz * m.uz, vers = (u, w) => { const x = c.x + c.m[0] * u - p.x, z = c.z + c.m[6] * u - p.z, d = Math.hypot(x, z) || 1, s = Math.min(1, d / .6) * w; I.x = x / d * s; I.z = z / d * s; I.run = w === 1; I.haul = I.jump = false; };
    if (l > 1.7 || l < -2.3) p.file = false; if (l > -1.7 && l < 1.7) vers(p.file || l > 0 ? 2.4 : -2, 1); else if (l <= -1.7 && I.x * c.m[0] + I.z * c.m[6] > 0) { if (l < -2.4 && l > -4.2) vers(-2, .7); else if (l >= -2.4) { if (Math.abs(o) > 1.5 && o * v > 0) { p.file = true; vers(2.4, 1); } else vers(-2, .5); } }
  }
  if (c.pluie != null && p.col === c && !I.haul && Math.hypot(I.x, I.z) < .1) { const l = (p.x - c.x) * c.m[0] + (p.z - c.z) * c.m[6] - c.pluie; if (Math.abs(l) < 1.15) { const s = (l > 0 && c.pluie < 2.5 ? 1 : l < 0 ? -1 : 1) * .6; I.x = c.m[0] * s; I.z = c.m[6] * s; } } // ne pas rester sous les boules
  if (c.tronc && !I.haul && p.col?.tronc) { const d = p.col, w = (p.x - d.x) * d.sx + (p.z - d.z) * d.sz, v = cl(-w * 1.3 - d.sens / K.V_MARCHE, -.9, .9), a = I.x * d.sz - I.z * d.sx, A = a * .75; I.x = d.sz * A + d.sx * v; I.z = -d.sx * A + d.sz * v; I.run = false; if (robotTronc(sim, p, d)) I.jump = !p.jumpHeld; } // le tronc tourne : marcher en crabe pour rester dessus
  if (c.kind === 'tuyau' && p.col === c && !I.haul) { const w = (p.x - c.x) * c.m[0] + (p.z - c.z) * c.m[6], a = I.x * c.m[1] + I.z * c.m[7], v = cl(-w * 3, -.7, .7); I.x = c.m[1] * a + c.m[0] * v; I.z = c.m[7] * a + c.m[6] * v; } // rester sur l'arête du tuyau
  if (c.rouage && Math.hypot(I.x, I.z) < .15 && !I.haul && !I.jump) { const u = (p.x - c.x) * c.m[0] + (p.z - c.z) * c.m[6], v = cl(-u * 1.4 - c.sens / K.V_MARCHE, -1, 1); I.x = c.m[0] * v; I.z = c.m[6] * v; I.jump = p.y < c.y + c.r - .4 && (sim.t * 60 | 0) % 20 < 4; } // marcher contre l'engrenage pour rester en haut
  if (c.kind === 'broyeur' && p.col === c && !I.haul) { const f = -c.sens / (I.run ? K.V_COURSE : K.V_MARCHE); I.x += c.m[0] * f; I.z += c.m[6] * f; const n = Math.hypot(I.x, I.z); if (n > 1) { I.x /= n; I.z /= n; } } // contre le tapis roulant
  if (c.balles && p.col === c && !((q, l) => l > c.hx * .5 && Math.hypot(q[0] - p.x, q[1] - p.z) < 4.6)(near(route[p.k + 1], p, .5), (p.x - c.x) * c.m[0] + (p.z - c.z) * c.m[6]) && !I.haul && Math.hypot(I.x, I.z) > .1) { // choisir le couloir le plus libre parmi ceux où aucune boule n'arrive
    const L = q => [(q.x - c.x) * c.m[0] + (q.y - c.y) * c.m[3] + (q.z - c.z) * c.m[6], (q.x - c.x) * c.m[2] + (q.z - c.z) * c.m[8]], [l, w] = L(p); let b = 0, bd = 1e9; for (let z = -2.4; z < 2.5; z += .4) { let n = Math.abs(z - w) * .5 + Math.abs(z) * .1; for (const o of c.balles) { const [u, v] = L(o), d = u - l; if (d < -1.2 || d > 9 || o.y < c.y - 3) continue; const g = o.r + .5 - Math.abs(z - v); if (g > 0) n += (3 + g * 3) * (1.3 - d / 10); if ((v - w) * (v - z) < 0 && d < 2.5) n += 6; } if (n < bd) { bd = n; b = z; } }
    const v = cl((b - w) * 2.5, -1, 1), a = Math.abs(b - w) > .7 && c.balles.some(o => { const d = L(o)[0] - l; return d > 0 && d < 3.5 && Math.abs(L(o)[1] - w) < o.r + .5; }) ? 0 : 1; I.x = c.m[0] * a + c.m[2] * v; I.z = c.m[6] * a + c.m[8] * v; const n = Math.hypot(I.x, I.z) || 1; if (n > 1) { I.x /= n; I.z /= n; } I.run = true; }
  else if (c.kind === 'pente' && !c.balles && !I.haul && Math.hypot(I.x, I.z) > .1) { const w = (p.x - c.x) * c.m[2] + (p.z - c.z) * c.m[8]; I.x = c.m[0] - c.m[2] * cl(w, -1, 1); I.z = c.m[6] - c.m[8] * cl(w, -1, 1); const n = Math.hypot(I.x, I.z); I.x /= n; I.z /= n; }
}
// Traverser une épreuve posée sur un long couloir : renvoie faux quand on est au bout.
function defiler(sim, p, c, nb, go) {
  const I = p.in, t = sim.t, L = q => (q.x - c.x) * c.m[0] + (q.z - c.z) * c.m[6], l = L(p), w = (p.x - c.x) * c.m[2] + (p.z - c.z) * c.m[8], W = (a, b, m = 1) => go(c.x + c.m[0] * a + c.m[2] * b, c.z + c.m[6] * a + c.m[8] * b, m), fin = c.hx - 1.3; if (l > fin || !c.jalons && nb.some(q => rank(q) > rank(p))) return false; // au bout, ou un voisin est déjà passé : on le rejoint
  if (nb.some(q => q.siege < 0 && !(L(q) > l - 2.6) && Math.hypot(q.x - p.x, q.z - p.z) > Math.min(3.3, sim.lmax - 1.5))) return true; // attendre celui de derrière
  const bouge = v => { if (v) W(l + v, cl(w, -c.hz + .8, c.hz - .8)); return true; };
  if (c.portes) for (const [x, g] of c.portes) { const d = x - l; if (d < .15 || d > 1.3 || Math.abs((g.x - p.x) * c.m[2] + (g.z - p.z) * c.m[8]) > 1.6) continue; if (libreDans(g, t) < .5) { if (d < .7) bouge(-.7); return true; } }
  if (c.jalons) { const j = c.jalons.find(j => j[0] > l + .25 && !(j[0] - l < .9 && Math.abs(j[1] - w) < .3 && false)); if (j) { const pr = c.jalons.filter(q => q[0] <= l + .25).at(-1), mur = c.jalons.indexOf(j) % 2 === 1; W(mur ? j[0] + .2 : j[0] + .1, j[1]); if (mur && Math.abs(w - j[1]) > .55) W(Math.min(l, j[0] - 1.5), j[1]); if (tick8(sim)) I.jump = Math.hypot(p.vx, p.vz) < .6 && !mur; if (!(c.lasers && c.lasers[0][0] - l < 1.6)) return true; } }
  if (c.lasers) for (const [x, b] of c.lasers) { const d = x - l; if (d < -.3 || d > 1.7) continue; const y = b ? 1.3 + Math.sin(t * 6.283 / 4.4 + lp(sim, c, x)) * .85 : .5, v = b ? Math.cos(t * 6.283 / 4.4 + lp(sim, c, x)) : 0;
    if (y < .85 && v <= .55 || !b) { if (d < .4 && p.ground > 0) return bouge(-1); W(l + 2.5, 0 * w + cl(w, -1.6, 1.6)); I.run = true; I.jump = d < 1.45 && d > .5; return true; } if (y > 1.72 && v > -.2) { W(l + 2.5, cl(w, -1.6, 1.6)); I.run = true; return true; } return d < 1.2 ? bouge(-.7) : true; }
  if (c.surgis) { let att = false, z = 0; for (const [x, , ] of c.surgis) { const d = x - l; if (d < -.95 || d > 2.1) continue; const S = c.surgis.filter(q => q[0] === x).map(q => { const [f, r] = trajet(q[2], t); return { z: q[1], libre: f < .02 ? r : 0 }; }).sort((a, b) => b.libre - a.libre)[0]; if (d < .9 && d > -.95) { z = Math.sign(w) * 1.15; break; } if (S.libre > .75) z = S.z; else att = true; break; }
    if (att) return true; if (z && Math.abs(z - w) > .5) { const x = c.surgis.find(q => q[0] - l > -.95)?.[0] ?? 0; W(x - l < 1.3 && x > l ? Math.min(l, x - 1.25) : l, z); if (Math.abs(x - l) > 1.1) return true; } W(l + 2, z || cl(w, -1.3, 1.3)); I.run = true; if (Math.hypot(p.vx, p.vz) < .8 && tick8(sim)) I.jump = true; return true; }
  if (c.pistons) for (const [x, mv] of c.pistons) { const d = x - l; if (d < .9 || d > 2.1) continue; const [f, rest] = trajet(mv, t); if (f < .02 && rest > .6) break; if (d < 1.25) return bouge(-.6); return true; }
  W(Math.min(l + 2, c.hx), cl(w * .6, -c.hz + 1, c.hz - 1)); I.run = !!c.pistons; return true;
}
const tick8 = s => (s.t * 60 | 0) % 40 < 4, lp = (sim, c, x) => { for (const q of sim.cols) if (q.laser && q.e === c.e && Math.abs((q.x - c.x) * c.m[0] + (q.z - c.z) * c.m[6] - x) < .1) return q.mv.ph; return 0; };
// À pied sur la route ou sur les rails, après une sortie de route : suivre la piste, passer entre les trous et les obstacles.
function aPied(sim, p, c, nb, go, nxt) {
  const C = c.course, I = p.in, X = C.P.X, Y = C.P.Y, Z = C.P.Z, on = p.ground > 0; let n = 0, m = 1e9; for (let i = 0; i < X.length; i++) { const d = (X[i] - p.x) ** 2 + (Z[i] - p.z) ** 2 + 4 * (Y[i] - p.y) ** 2; if (d < m) { m = d; n = i; } }
  const q = piste(C.P, n, 0, 0, {}), s = n + (p.x - q.x) * q.tx + (p.z - q.z) * q.tz, u = -(p.x - q.x) * q.tz + (p.z - q.z) * q.tx, train = c.kind === 'train', vers = (a, b, f = 1) => { const w = piste(C.P, a, b, 0, {}); go(w.x, w.z, f); }; p.cs = s; if (Math.abs(u) > 9 || p.y < q.y - 5) return false;
  if (p.pend > .15) { I.grab = true; return true; }
  if (on && nb.some(o => o.pend > .15 && o.sauveur === p.i || o.ground <= 0 && !o.grab && o.y < p.y - 1.1 && Math.hypot(o.x - p.x, o.z - p.z) < 6)) { I.haul = true; return true; }
  const loin = sim.players.some(o => o.siege < 0 && o.k === p.k && o.cs > 9); if (c.v !== 5 && s < 9 && !loin) { if (c.v === 0) { const w = embarque(c); go(w.x + w.tx * .6, w.z + w.tz * .6); } return true; }
  if (on && c.kind === 'voiture' && c.v === 0 && c.cp > 3 && Math.abs(s - c.cp) < 14 && Math.abs(s - c.cp) > .5) { const o = C.obst.find(o => o.t === 'bloc' && Math.min(s, c.cp) < o.s + 1.8 && Math.max(s, c.cp) > o.s - 1.8); if (o && Math.abs(u - (o.v || 0)) > .5 && Math.abs(s - o.s) < 2.6) vers(s, o.v || 0); else vers(o && Math.abs(s - o.s) < 2.4 ? o.s + (s > c.cp ? -2.6 : 2.6) : c.cp, o ? o.v || 0 : 0); return true; } // une autre voiture attend un peu plus loin
  // à la gare, on attend l'engin
  if (s > C.L - 2) { const w = near(nxt, p, .8); go(w[0], w[1]); I.jump = s > C.L - 1.4 && on; I.grab = !on; return true; }
  if (on && nb.some(o => o.siege < 0 && o.k === p.k && s - o.cs > 2.9)) return true; // attendre celui de derrière
  let but = u; if (train) { but = VOIES[libre(C, s)]; for (const o of C.obst) if (o.t === 'barre' && o.s - s > .35 && o.s - s < 1.5) I.jump = on; }
  else for (const o of C.obst) { const d = o.s - s; if (o.t === 'rampe' || o.t === 'glisse' || o.t === 'eol' || d < -(o.l || 1.6) - .8) continue; if (d > 13) break; if (o.pu != null) { but = o.pu; break; } but = o.v ?? but; break; }
  if (!on) { const T = C.obst.find(o => o.t === 'trou' && Math.abs(s - o.s - o.l) < 1.6 && u > o.u0 && u < o.u1); if (T) { vers(s + 3, u); I.run = true; I.grab = p.y < q.y - .3 && !(p.y > q.y - 1.6 && p.hisse > -.15); return true; } } // au ras du mur : se rétablir droit devant
  but = cl(but, train ? -4.1 : -3.45, train ? 4.1 : 3.45); const e = Math.abs(but - u); vers(s + (e > 1.2 ? .7 : 2.4), but); I.run = e < .5; I.grab = !on && p.y < q.y - .3; return true;
}
// Au volant ou dans un wagon.
function rouler_(sim, p) {
  const c = sim.cols[p.siege], I = p.in, C = c.course; if (c.danse) return robotDanse(sim, p, c); if (c.lance) { const A = c.lance.arr, q = cible(c), x = A.x - q[0], z = A.z - q[1], d = Math.hypot(x, z), tous = sim.players.every(o => o.siege === c.i || o.ko > 0 || o.par >= 0); if (d > .35) { const f = Math.min(1, d); I.x = x / d * f; I.z = z / d * f; } else I.jump = (tous || p.tC > 9) && (sim.t * 60 | 0) % 20 < 4; return; } if (c.v === 4) { I.jump = c.h < -1.6 - p.i * .5 && (sim.t * 60 | 0) % 8 < 4; return; } if (c.v !== 1) return; if (c.kind === 'voiture') { const r = volant(c, sim.t), hx = Math.sin(c.cap), hz = Math.cos(c.cap); I.x = hx * r.av - hz * r.la; I.z = hz * r.av + hx * r.la; const m = Math.max(1, Math.hypot(I.x, I.z)); I.x /= m; I.z /= m; return; }
  const r = pilote(c, sim.t), q = piste(C.P, c.s, 0, 0, {}), la = c.kind === 'train' ? Math.sign(r.ln - c.ln) : cl((r.u - c.u) * 1.1, -1, 1), av = c.kind === 'train' ? 0 : r.av; I.x = q.tx * av - q.tz * la; I.z = q.tz * av + q.tx * la; const m = Math.hypot(I.x, I.z); if (m > 1) { I.x /= m; I.z /= m; } I.jump = r.saut;
}
const cur0 = r => r?.c;
// Le point à viser pour s'accrocher à une paroi : devant sa face, à z sur le côté. Un pilier se prend de partout.
const devant = (c, z) => c.quatre ? [c.x, c.z] : [c.x + c.m[0] * (c.hx + .4) + c.m[2] * z, c.z + c.m[6] * (c.hx + .4) + c.m[8] * z];
function robotRoc(sim, p, nb, route, k, tete, f) {
  const g = p.grab, c = g.c, I = p.in, N = route[k + 1]; I.grab = true; if (!N) return; if (sim.pendant(p) || sim.sous(p)) { I.haul = !!sim.pendant(p); return; }
  const R = N.c.roc, T = R ? devant(N.c, 0) : near(N, p, .7), dx = T[0] - p.x, dz = T[1] - p.z, d = Math.hypot(dx, dz) || 1, pret = !nb.some(q => rank(q) < k - 1) && (tete || rank(f) > k), main = c.y + g.l[1], y = R ? N.c.y + N.c.vy * .45 : N.top + .2, net = !p.jumpHeld;
  if (c.quatre) { const a = c.om * .1, X = g.n[0] + a * g.n[2], Z = g.n[2] - a * g.n[0]; if (pret && (X * dx + Z * dz) / d > .95 && net) { I.x = dx / d; I.z = dz / d; I.jump = true; } return; }
  const w = toL(c, T[0], c.y, T[1])[2], zt = bord(c, 2, w), yt = cl(y - c.y, -c.hy, c.hy - .1), ez = zt - g.l[2], ey = c.mv && !c.fragile ? 0 : yt - g.l[1];
  if (Math.abs(ez) > .15 && !sim.players.some(q => q !== p && q.grab?.c === c && Math.abs(q.grab.l[1] - g.l[1]) < 1.2 && Math.abs(q.grab.l[2] - zt) < .7 && Math.abs(ez) < 1) || Math.abs(ey) > .15) { const u = cl(ez * 4, -1, 1), v = cl(ey * 4, -1, 1); I.x = c.m[2] * u - g.n[0] * v; I.z = c.m[8] * u - g.n[2] * v; return; }
  if (!pret || !net) return; const e = y - main; if (c.dos && R && (e > 1.2 || e < -1.5) || c.dos && !R && e > .4) return; I.jump = true;
  if (c.dos) { I.x = dx / d; I.z = dz / d; } else { const u = cl((w - g.l[2]) / 2.9, -1, 1); I.x = c.m[2] * u - g.n[0] * .2; I.z = c.m[8] * u - g.n[2] * .2; }
}
const reel = (r, p) => { if (r.vif) return { c: r.c, top: r.c.y + r.c.hy }; if (!r.groupe) return r; if (r.boucle) return cabine(r, p); let b = r.groupe[0], bd = 1e9; if (p.ground > 0 && r.groupe.includes(p.col)) b = p.col; else for (const c of r.groupe) { const d = (c.x + c.vx * .35 - p.x) ** 2 + (c.z + c.vz * .35 - p.z) ** 2; if (d < bd) { bd = d; b = c; } } return { c: b, top: r.top }; };
// La nacelle à prendre : celle où l'on est, sinon la plus proche qui passe à la bonne hauteur.
function cabine(r, p) {
  const on = p.ground > 0; if (on && r.groupe.includes(p.col)) return { c: p.col, top: p.col.y + p.col.hy, loop: 1 }; let b = null, bd = 1e9; const seul = p.nb === 1 && r.c.kind === 'godet'; for (const c of r.groupe) { if (on && r.barres) { const z = (c.x - c.x0) * c.mv.x + (c.z - c.z0) * c.mv.z; if (seul ? z < 1.9 || z > 3.1 : c.kind === 'godet' ? z < .2 || z > 2.2 : z < -.4 || z > 3.6) continue; } const x = c.x + c.vx * .4 - p.x, y = c.y + c.hy + c.vy * .4 - p.y, z = c.z + c.vz * .4 - p.z; if (on && (y < -1.1 || y > (seul ? 2.6 : 1.35) || c.vy < (seul ? -4 : c.kind === 'godet' ? -2.4 : -.4))) continue; const d = x * x + z * z + y * y * 1.5; if (d < bd) { bd = d; b = c; } }
  return b && !(on && bd > (r.barres ? 26 : 19)) ? { c: b, top: b.y + b.hy, loop: 1 } : { c: r.c, top: r.top, attendre: r.barres ? { x: r.c.x0, z: r.c.z0 } : r.c, loop: 1 };
}
function penser(sim, i, lead, route) {
  const P = sim.players, p = P[i], I = p.in, k = rank(p); I.x = I.z = 0; I.run = I.jump = I.grab = I.haul = I.brace = I.frappe = false; if (p.ko > 0 || p.par >= 0) return; if (p.siege >= 0) return rouler_(sim, p); if (p.vol > 0) return;
  const dir = i < lead ? 1 : -1, nb = [P[i - 1], P[i + 1]].filter(Boolean), on = p.ground > 0, tick = (sim.t * 60 | 0);
  if (nb.some(q => q.siege >= 0 && sim.cols[q.siege].v === 1)) { I.grab = I.haul = true; return; } // traîné par l'engin : remonter la chaîne jusqu'à bord
  const hang = q => q.par < 0 && q.ground <= 0 && !q.grab && q.y < p.y + .4 && (q.pend > 0 || q.y < p.y - 1.1);
  const go = (x, z, m = 1) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz) || 1, s = Math.min(1, d / .8) * m; I.x = dx / d * s; I.z = dz / d * s; return Math.hypot(dx, dz); };
  // tombé loin de sa plateforme : repérer celle qu'on peut rejoindre d'ici, y aller, et reprendre le chemin à partir d'elle
  if (k >= 0 && route[k] && !p.grab && !p.fil && !(p.pend > .1) && (on ? p.col && p.col.route == null && !p.col.sol : p.y < route[k].top - 7)) {
    let b = null, bd = 1e9; for (let j = 0; j <= k; j++) { const r = route[j], h = r.top - p.y; if (h > (on ? 1.6 : 0) || h < -30 || r.c.course || r.c.prise || r.c.roc || on && Math.hypot(r.c.x - p.col.x, r.c.z - p.col.z) < p.col.hx + r.c.hx * .7) continue; const d = Math.max(0, Math.hypot(r.c.x - p.x, r.c.z - p.z) - r.c.hx) - (on ? h * .5 : h * .15); if (d < bd) { bd = d; b = r; } }
    if (b) { const q = near(b, p, .8); go(q[0], q[1]); I.run = true; I.grab = !on; if (on) { const e = Math.hypot(p.x + I.x * .7 - p.col.x, p.z + I.z * .7 - p.col.z) > p.col.hx; I.jump = e || tick % 90 < 5; } return; } }
  if (k < 0) { const q = near(route[0], p, 1.2), d = go(q[0], q[1]); I.jump = d < 3.5 && tick % 30 < 8; I.grab = !on; return; }
  if (p.fil) { I.grab = true; return; }
  if (p.grab?.c.roc) return robotRoc(sim, p, nb, route, k, i === lead, P[i + dir]);
  if (!on && !p.grab && k >= 0 && (route[k]?.c.roc || route[k + 1]?.c.roc && p.y > route[k].top - .6 && !(p.hisse > -.5 && p.bord?.route != null))) { I.grab = true; if (p.pend > .2) { I.haul = true; return; } const n = route[k + 1], c = n?.c.roc && p.y + 1.45 > n.c.y - n.c.hy - .9 || !route[k].c.roc ? n : route[k].c.roc && n && !n.c.roc && p.y > n.top - 1.6 ? n : route[k], q = c.c.roc ? devant(c.c, 0) : near(c, p, .8); go(q[0], q[1]); I.run = true; return; }
  if (p.grab?.c.saute) { const g = p.grab, c = g.c; I.grab = true; if (nb.some(q => rank(q) < k - 2 || q.ground <= 0 && !q.grab && q.y < p.y - 1)) return; if (c.haut0) { I.x = -g.n[0]; I.z = -g.n[2]; if (g.l[1] > c.hy - .12) I.jump = tick % 6 < 3; return; } if (g.l[1] < c.hy - .3) { I.x = -g.n[0]; I.z = -g.n[2]; } else if (!P.some(q => q !== p && q.grab?.c === route[k + 1]?.c && nb.includes(q) && P.length > 6)) I.jump = tick % 10 < 3; return; }
  if (p.grab?.c.rayons) return robotGrille(sim, p, nb);
  if (p.grab?.c.prise) { const c = p.grab.c; if (c.kind === 'tyro' && c.v === 1 && c.haies) { const v = Math.hypot(c.vx, c.vz); I.jump = c.haies.some(q => { const x = q.x - p.x, z = q.z - p.z, d = (x * c.vx + z * c.vz) / (v || 1); return d > 0 && d < v * .34 && Math.hypot(x, z) < 6; }); }
    I.grab = true; p.gt = 0; if (p.grab.c.v === 2) { I.grab = false; p.noGrab = .6; } return; }
  if (p.grab?.c.levis) { const g = p.grab; I.grab = true; if (g.l[1] < g.c.hy * (.75 - (p.i >> 2) * .45) && !g.c.v) { I.x = g.c.ux; I.z = g.c.uz; } return; }
  if (p.grab?.c.coul) { const g = p.grab, c = g.c, n = route[k + 1]?.c; I.grab = true; if (sim.pendant(p) || sim.sous(p) || nb.some(q => rank(q) < k - 1)) { I.haul = !!sim.pendant(p); return; } if (g.l[1] < c.hy - .12) { I.x = -g.n[0]; I.z = -g.n[2]; return; } if (c.sommet) { I.x = -g.n[0]; I.z = -g.n[2]; I.jump = tick % 6 < 3; return; } const w = (n.x + n.vx * .5 - p.x) * c.m[2] + (n.z + n.vz * .5 - p.z) * c.m[8]; if (Math.abs(w) < n.hz - .35) { I.jump = tick % 6 < 3; } return; }
  if (!on && !p.grab && k >= 0 && (route[k]?.c.coul || route[k + 1]?.c.coul) && !(route[k]?.c.sommet && p.hisse > -.5)) { I.grab = true; if (p.pend > .2) I.haul = true; else { const c = route[k + 1]?.c.coul ? route[k + 1].c : route[k].c; go(c.x, c.z); } return; }
  if (p.grab?.c.grimpe) { const g = p.grab; I.grab = true; I.x = -g.n[0]; I.z = -g.n[2]; if (g.l[1] > g.c.hy - .12) { I.jump = tick % 6 < 3; } return; }
  if (p.grab) { I.grab = true; p.bord = p.grab.c; p.gt = (p.gt || 0) + 1; if (p.grab.c.pique && p.gt < 900 && libreAvant(p.grab.c.pique.eclat, sim.t) < 1.3) return; if (p.gt < 900 && (sim.pendant(p) || sim.sous(p))) { I.haul = true; return; } if (p.gt > (nb.some(q => q.grab && !q.grab.c.prise && q.y > p.y + .8) ? 150 : 14)) { I.jump = p.gt % 6 < 3; if (I.jump && p.gt > 900) p.gt = 0; } return; } p.gt = 0;
  { const N = route[k + 1]?.c, W = N?.saute || N?.rayons || N?.roc || N?.levis || N?.coul ? N : null; if (W && k >= 0) { // vers un grillage : sauter contre, et s'accrocher
      if (W.levis && W.v && on) { if (nb.some(hang)) { I.haul = true; return; } if (W.v === 2) go(W.px + W.ux * 2, W.pz + W.uz * 2); else { const q = near(route[k], p, .9); go(q[0], q[1], .5); } return; }
      const D8 = W.roc && devant(W, W.entre || 0), z = W.levis ? ((p.i % 4) - (Math.min(4, P.length) - 1) / 2) * .9 : W.rayons ? cl(-(W.sortie ?? 0), -W.hz + .6, W.hz - .6) : 0, C = route[k].c, x = (D8 ? D8[0] : W.x + W.m[2] * z) - p.x, w = (D8 ? D8[1] : W.z + W.m[8] * z) - p.z, d = Math.hypot(x, w) || 1; if (!on) { if (p.pend > .2) { I.haul = I.grab = true; return; } I.grab = true; I.x = x / d; I.z = w / d; return; }
      if (nb.some(hang)) { I.haul = true; return; } const f = P[i + dir]; if (i !== lead && rank(f) <= k && !W.levis) { const q = near({ c: C }, { x: W.x, z: W.z }, 1.2); go(q[0] , q[1], .5); return; } if (i === lead && nb.some(q => rank(q) < k)) return; go(p.x + x, p.z + w); I.jump = d < 2.6 && tick % 20 < 6; return; } }
  if (cur0(route[k])?.fil && on) { const c = route[k].c, u = (p.x - c.x) * c.ax + (p.z - c.z) * c.az, w = -(p.x - c.x) * c.az + (p.z - c.z) * c.ax, b = i === lead ? 1 : rank(P[i + dir]) > k || (P[i + dir].x - c.x) * c.ax + (P[i + dir].z - c.z) * c.az > u + 1.3 || (P[i + dir].x - c.x) * c.ax + (P[i + dir].z - c.z) * c.az < u ? 1 : 0; if (nb.some(hang)) { I.haul = true; return; }
    if (i === lead && nb.some(q => rank(q) < k && Math.hypot(q.x - p.x, q.z - p.z) > 3.4)) return; if (u < c.hy - .15) { if (b || Math.abs(w) > .06) { const a = b * .7, l = cl(-w * 5, -.6, .6); I.x = c.ax * a - c.az * l; I.z = c.az * a + c.ax * l; } return; } }
  const isL0 = i === lead, f = P[i + dir], isLead = i === lead, tgtK = isLead || route[k + 1]?.barres && f.ground <= 0 && f.vy > -4 && rank(f) === k ? k + 1 : rank(f); // vers une nacelle qui passe, on saute avec celui de devant
  const nxt = reel(route[Math.min(route.length - 1, k + 1)], p), cur = reel(route[k], p);
  if (cur.c.course && aPied(sim, p, cur.c, nb, go, nxt)) return;
  if (nxt.c.course || cur.c.course && !on) { if (!on) { I.grab = true; } }
  if (!on && nxt.c.prise && p.y > cur.top - .4) { I.grab = true; return; }
  if (on) { p.bord = null; p.att = 0; } if (!on && p.hisse > -.5 && p.bord?.route != null) { const q = near({ c: p.bord }, p, .7); go(q[0], q[1]); return; } // se rétablir d'abord sur ce qu'on tenait
  if (!on && (p.att = (p.att || 0) + 1) < 70) for (const q of nb) if (q.ground > 0 && q.col?.route != null && sim.tension(i) > 4 && p.y > q.y - .3 && p.y < q.y + .5) { go(q.x, q.z); return; }
  if (!on && cur.c.prise) { const q = near(nxt, p, .8); go(q[0], q[1]); I.grab = p.noGrab <= 0; if (sim.tension(i) > 9 && p.y < nxt.top - .3) { I.haul = true; I.x = I.z = 0; } return; }
  if (!on && p.pend > .3 && P[p.sauveur]?.flotte > 0) { I.grab = true; return; }
  if (!on && (p.att || 0) % 900 < 600 && cur.c.plane && Math.hypot(p.x - cur.c.x, p.z - cur.c.z) < cur.c.r + 3 && sim.tension(i) < 20) { const a = p.i * 6.283 / P.length, dv = isLead || tgtK > k, att = isLead && nb.some(q => rank(q) < k && !(q.ko > 0)); if (!dv || att || p.y < nxt.top + (nxt.c.plane ? .3 : .2) - 1.6 && nxt.c.plane) { go(cur.c.x + Math.cos(a) * .7, cur.c.z + Math.sin(a) * .7, .6); return; } const q = near(nxt, p, 1); go(q[0], q[1]); I.jump = tick % 50 < 5; I.grab = !nxt.c.plane && p.y > nxt.top - 1.9 && p.plane < .85; return; }
  if (!on && cur.c.souffle && Math.hypot(p.x - cur.c.x, p.z - cur.c.z) < cur.c.r + 2.5 && sim.tension(i) < 14) { if (p.y < nxt.top + .5) { const a = p.i * 6.283 / P.length; go(cur.c.x + Math.cos(a) * 1.1, cur.c.z + Math.sin(a) * 1.1, .7); } else { const q = near(nxt, p, 1); go(q[0], q[1]); } return; }
  if (!on && p.envol > 0) { const q = near(nxt, p, 1.4), T = Math.max(.2, p.envol - .4); const X = (q[0] - p.x) / T, Z = (q[1] - p.z) / T, x = X + (X - p.vx) * 2, z = Z + (Z - p.vz) * 2, d = Math.hypot(X - p.vx, Z - p.vz), l = Math.hypot(x, z) || 1; if (d > .25) { I.x = x / l; I.z = z / l; } I.grab = p.vy < 5; return; }
  if (!on) { // en l'air : viser la suite, s'agripper, remonter la chaîne si on pend
    I.grab = p.vy < 4; const T = sim.tension(i);
    const low = p.y < cur.top - .6, aim = low && nxt.top - p.y > 3.4 || cur.c.helice && p.vh && nb.some(q => rank(q) < k) ? cur : (p.y > cur.top - .4 || nxt.top - p.y < 3) ? nxt : cur;
    const q = near(aim, p, .7), av = aim.c.mv && aim === nxt ? .25 : 0; go(q[0] + aim.c.vx * av, q[1] + aim.c.vz * av); I.run = Math.hypot(q[0] - p.x, q[1] - p.z) > 1; if (T > (p.att % 900 < 600 ? 9 : 3) && p.y < cur.top - .5) { I.haul = true; I.x *= .4; I.z *= .4; } return;
  }
  const tire = q => { const o = P[2 * q.i - i]; return hang(q) && !(o && o.ground > 0 && Math.abs(o.i - lead) < Math.abs(i - lead) && rank(o) >= k && tick % 900 < 700); }; // à deux autour d'un équipier pendu, un seul tire : celui de devant
  if (nb.some(tire)) { p.tir = (p.tir || 0) + 1; if (p.tir % 420 < 330) { I.haul = true; return; } } else p.tir = 0; // coincé sous un bord ? il relâche un peu, puis il recommence
  if (!isL0 && k === rank(P[lead]) && !cur.c.pend) for (const o of P) { // s'écarter quand quelqu'un pousse pour passer
    if (o === p || o.ground <= 0) continue; const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), m = Math.hypot(o.in.x, o.in.z); if (d > .85 || m < .3 || Math.hypot(o.vx, o.vz) > .8 || dx * o.in.x + dz * o.in.z < .3 * d * m) continue;
    const s = dx * o.in.z - dz * o.in.x > 0 ? 1 : -1, e = near(cur, { x: p.x + s * o.in.z / m * 1.5, z: p.z - s * o.in.x / m * 1.5 }, .5); if (Math.hypot(e[0] - p.x, e[1] - p.z) > .25) { go(e[0], e[1]); return; }
  }
  if (cur.c.geante) { const tous0 = P.every(q => rank(q) >= k), c = cur.c, o = (p.x - c.x) * c.ux + (p.z - c.z) * c.uz, l = (p.x - c.x) * c.m[1] + (p.z - c.z) * c.m[7]; if (c.s < c.L - .25 || !tous0 && P.every(q => rank(q) <= k)) { const tous = P.every(q => rank(q) >= k), v = cl(((tous ? .55 : (c.s > .3 ? -.45 : 0) - c.v * .25) - o) * 2.2 - c.v * ROULE / K.V_MARCHE, -1, 1), w = cl(((p.i - (P.length - 1) / 2) * Math.min(.76, 5.6 / P.length) - l) * .8, -.5, .5); I.x = c.ux * v + c.m[1] * w; I.z = c.uz * v + c.m[7] * w; return; } }
  const rassembles = () => P.every(q => rank(q) >= k || q.ko > 0), tenir = (c, m = 1) => { const q = near(cur, c || p, m); if (Math.hypot(q[0] - p.x, q[1] - p.z) > .35) go(q[0], q[1], .6); };
  if (robotNeuf(sim, p, { k, cur, nxt, nb, isLead, tgtK, go, tenir, rassembles, rank, pres: near })) return;
  if (cur.c.danse) { const c = cur.c, u = ((p.i % 4) - 1.5) * 1, v = p.i > 3 ? -.8 : .5; if (c.v !== 3 || c.s < .01) { const x = c.x + c.m[2] * u + c.m[0] * v, z = c.z + c.m[8] * u + c.m[6] * v; if (Math.hypot(x - p.x, z - p.z) > .4) go(x, z, .7); return; } }
  if (nxt.c.danse && (nxt.c.v !== 0 || nxt.c.s > 0)) { tenir(null, .8); return; }
  if (cur.c.quai) { const [f, r] = trajet(cur.c.mv, sim.t); if (!(f > .98 && r > .25)) { tenir(f > .5 ? route[Math.min(route.length - 1, k + 1)].c : null, .8); return; } }
  if (cur.c.swing || nxt.c.swing) { const q = near(nxt, p, .5); if (Math.hypot(q[0] - p.x, q[1] - p.z) > 5 && (isLead || tgtK > k)) { const e = near(cur, { x: q[0], z: q[1] }, .5); if (Math.hypot(e[0] - p.x, e[1] - p.z) > .3) go(e[0], e[1], .8); return; } }
  if (route[k].barres) { const c = cur.c; for (const b of route[k].barres) { const h = b.y - p.y; if (h < -.4 || h > 4.5 || Math.hypot(b.x - p.x, b.z - p.z) > 6) continue; const u = -b.cote * b.ec * 1.15, a = ((p.i % 3) - 1) * .8; go(c.x + c.vx * .1 + c.m[2] * u + c.m[0] * a, c.z + c.vz * .1 + c.m[8] * u + c.m[6] * a); return; } }
  if (cur.loop && !(cur.top > nxt.top - 1.35 && cur.top < nxt.top + 3)) { tenir(null, .8); return; }
  if (cur.c.cloture) { const c = cur.c, l = (p.x - c.x) * c.m[0] + (p.z - c.z) * c.m[6]; const f1 = isLead ? !nb.some(q => rank(q) < k) : tgtK > k || (f.x - c.x) * c.m[0] + (f.z - c.z) * c.m[6] > .3; if (l < .3 && f1) { const w = (p.x - c.x) * c.m[2] + (p.z - c.z) * c.m[8], v = cl(-w, -.3, .3) - Math.sign(w) * Math.max(0, Math.abs(w) - 1.5); I.x = c.m[0] + c.m[2] * v; I.z = c.m[6] + c.m[8] * v; const n = Math.hypot(I.x, I.z); I.x /= n; I.z /= n; I.jump = l > -1 && tick % 8 < 5; return; } }
  if (cur.c.defile && defiler(sim, p, cur.c, nb, go)) return;
  if (cur.c.helice) { const c = cur.c, b = sim.cols[c.bras], a = Math.atan2(p.x - c.x, p.z - c.z), an = b.a + b.mv.ph, T = 6.2832, q = ((a - an) * Math.sign(b.mv.om) % T + T) % T / Math.abs(b.mv.om); if (q < .36 && q > .05 && Math.hypot(p.x - c.x, p.z - c.z) < 3.2) { I.jump = tick % 6 < 4; } p.vh = I.jump; }
  if (cur.c.pale) { const c = cur.c, b = c.pale, a = Math.atan2(p.x - c.x, p.z - c.z), an = b.a + b.mv.ph, T = 1.5708, q = ((a - an) * Math.sign(b.mv.om) % T + T) % T / Math.abs(b.mv.om), d = Math.hypot(p.x - c.x, p.z - c.z); if (q < .42 && q > .05 && d < 4.5) I.jump = tick % 6 < 4; if (d < 1.9) { const q = near(nxt, p, .6), x = q[0] - c.x, z = q[1] - c.z, m = Math.atan2(x, z) - a, s = Math.sin(m) >= 0 ? 1 : -1; go(p.x + Math.sin(a + s * .9) * 2, p.z + Math.cos(a + s * .9) * 2); return; } }
  if (cur.c.kind === 'catapulte') { // sauter tous ensemble, droit vers le palier
    const c = cur.c, a = p.i * 6.283 / P.length, r = P.length > 2 ? 1.7 : .6, x = c.x + Math.cos(a) * r - p.x, z = c.z + Math.sin(a) * r - p.z, d = Math.hypot(x, z), prets = P.every(q => q.ko > 0 || q.par >= 0 || q.col === c && Math.hypot(q.vx, q.vz) < .6), A = nxt.c; if (c.v !== 2 && d > .5) { go(p.x + x, p.z + z, .7); return; }
    if (c.v === 2 || isL0 && prets && c.v === 0) { const X = A.x - p.x, Z = A.z - p.z, D = Math.hypot(X, Z) || 1; I.x = X / D; I.z = Z / D; I.jump = !p.jumpHeld || p.arme > 0; } return; }
  if (cur.c.lance) { go(cur.c.x, cur.c.z); return; } // dans le fût
  if (nxt.c.kind === 'catapulte') { // sur le palier d'avant : s'aligner au bord, et sauter dessus tous en même temps
    const c = nxt.c, a = cur.c, x = c.x - a.x, z = c.z - a.z, d = Math.hypot(x, z), g8 = P.length > 4, u = g8 ? ((p.i >> 1) - (P.length - 1 >> 1) / 2) * 1.1 : (p.i - (P.length - 1) / 2) * .85, r8 = g8 ? p.i % 2 * .9 : 0, e = near(cur, { x: a.x + x / d * 9 - z / d * u, z: a.z + z / d * 9 + x / d * u }, .45 + r8), l = Math.hypot(e[0] - p.x, e[1] - p.z), prets = P.every(q => q.ko > 0 || q.par >= 0 || rank(q) === k && q.ground > 0 && Math.hypot(q.vx, q.vz) < .5 && Math.hypot(q.x - c.x, q.z - c.z) < c.r + (g8 ? 5 : 3.6));
    if (P.some(q => q !== p && rank(q) >= k && (q.arme > 0 || q.ground <= 0 && q.vy > 2)) || isLead && prets && (l < .4 || (p.att8 = (p.att8 || 0) + 1) > 120) && sim.t % 2 < .3) { go(c.x - z / d * u, c.z + x / d * u); I.run = true; I.jump = true; return; }
    if (l > .25) go(e[0], e[1], .7); return; }
  if (isLead) {
    if (k >= route.length - 1) return;
    const cl8 = cur.c.fragile ? () => true : cur.c.defile ? q => rank(q) > k || (q.x - cur.c.x) * cur.c.m[0] + (q.z - cur.c.z) * cur.c.m[6] > cur.c.hx - 2.2 : cur.c.cloture ? q => (q.x - cur.c.x) * cur.c.m[0] + (q.z - cur.c.z) * cur.c.m[6] > 0 : () => true, passe = !cur.c.cloture || cl8(p); // se regrouper avant de repartir
    if (passe && (cur.c.kind === 'long' && !cur.c.pend || cur.c.kind === 'pad' || cur.c.defile || cur.c.kind === 'gare') && P.some(q => q !== p && !(q.ko > 0) && (rank(q) < k || rank(q) === k && !cl8(q))) || P.some(q => rank(q) < k && !(q.ko > 0) && (route[rank(q)]?.c.roc || route[rank(q) + 1]?.c.roc)) || !cur.c.fragile && P.some(q => rank(q) < k - 3 && !(q.ko > 0))) { const q = near(nxt, p, .6), e = near(cur, { x: q[0], z: q[1] }, .9); if (!P.some(o => o !== p && Math.hypot(o.x - e[0], o.z - e[1]) < .6)) go(e[0], e[1], .8); return; }
    if (!cur.c.fragile && !cur.c.plane && nb.some(q => rank(q) < k - 1 || (rank(q) < k && Math.hypot(q.x - p.x, q.z - p.z) > 3.2))) { const q = near(nxt, p, .6), e = near(cur, { x: q[0], z: q[1] }, .9); go(e[0], e[1], .8); return; }
  } else {
    const d = Math.hypot(f.x - p.x, f.z - p.z);
    if (tgtK === k && sim.t - f.appel < .3 && !nxt.loop) { const q = near(nxt, p, .6), e = near(cur, { x: q[0], z: q[1] }, .35), x = q[0] - e[0], z = q[1] - e[1], l = Math.hypot(x, z) || 1, s = p.i % 2 ? .75 : -.75, w = near(cur, { x: e[0] - z / l * s, z: e[1] + x / l * s }, .35); if (Math.hypot(w[0] - p.x, w[1] - p.z) > .25) go(w[0], w[1], .8); p.appel = sim.t; return; } // celui de devant prend son élan : se mettre au bord à côté de lui
    if (tgtK <= k) { if (tgtK === k && d > 1.7) go(f.x, f.z, d > 3 ? 1 : .6); else if (tgtK < k && d > 2.5) { const e = near(cur, f, .6); go(e[0], e[1], .6); } else { const o = P[i - dir]; if (o && rank(o) < k) { const q = near(nxt, p, .7), e = near(cur, { x: q[0], z: q[1] }, 1); if (Math.hypot(e[0] - p.x, e[1] - p.z) > .8 && d > 1) go(e[0], e[1], .5); } } return; }
  }
  if (nxt.attendre) { tenir(nxt.attendre, .7); return; }
  if (nxt.loop && !rassembles() && isLead && !cur.loop) { tenir(nxt.c, .8); return; }
  if (nxt.c.helice) { const c = nxt.c, b = sim.cols[c.bras], g = near(nxt, p, .5), T = 6.2832, q = ((Math.atan2(g[0] - c.x, g[1] - c.z) - b.a - b.mv.ph) * Math.sign(b.mv.om) % T + T) % T / Math.abs(b.mv.om); if (q > .3 && q < 1.25) { tenir(c, .5); return; } } // ne pas retomber sur la barre
  if (nxt.c.quai) { const [f, r] = trajet(nxt.c.mv, sim.t); if (!(f < .02 && r > .8) || isLead && (!rassembles() || r < 1.6)) { tenir(nxt.c, .8); return; } }
  if (nxt.c.pousse) { const [f, r] = trajet(nxt.c.pousse, sim.t); if (!(f < .02 && r > .75)) { tenir(nxt.c, .6); return; } }
  if (nxt.c.fragile && nxt.c.v === 2 || nxt.c.fragile && nxt.c.v === 1 && nxt.c.w8 > tenue(P.length) - 1) { tenir(nxt.c, .5); return; }
  if (nxt.c.entree) { const [x, z] = nxt.c.entree; if (Math.hypot(x - p.x, z - p.z) > .5) { go(x, z); return; } const q = near(nxt, p, .5); go(q[0], q[1], .75); I.jump = tick % 8 < 5; return; }
  if (nxt.c.course) { const q = embarque(nxt.c); go(q.x + q.tx * .4 - q.tz * ((p.i % 3) - 1) * .8, q.z + q.tz * .4 + q.tx * ((p.i % 3) - 1) * .8); return; }
  if (nxt.c.prise) { if (nxt.c.v !== 0 || nxt.c.s > 0) { const q = near(cur, p, 1.2); go(q[0], q[1], .5); return; } const q = near(nxt, p, .4), d = go(q[0], q[1], .6); I.jump = d < .8 && tick % 10 < 4; return; }
  if (nxt.c.geante && nxt.c.s > .6) { const m = near(cur, nxt.c, .9); go(m[0], m[1], .5); return; }
  if (nxt.c.monte) { if (nxt.c.s > 0) { const m = near(cur, nxt.c, 1); go(m[0], m[1], .5); return; } }
  if (cur.c.monte && cur.c.v !== 2) { const m = near(cur, nxt.c, 1.6); go(m[0], m[1], .5); return; }
  if (nxt.c.mv?.y && nxt.c.mv.f !== 'duo' && !nxt.c.monte && !nxt.loop && nxt.c.y + nxt.c.hy - p.y > 1.75) { const m = near(cur, p, .9); go(m[0], m[1], .4); return; }
  // passer à la plateforme suivante : prendre son élan, viser où elle sera, et sauter du bord au bon moment
  const n = nxt.c, vite = n.mv && !nxt.loop ? .55 : 0, q0 = near(nxt, p, .6), q = [q0[0] + n.vx * vite, q0[1] + n.vz * vite], e = near(cur, { x: q[0], z: q[1] }, .3), de = cur.c.geante || cur.c.rouage ? 0 : Math.hypot(e[0] - p.x, e[1] - p.z), gap = Math.hypot(q[0] - p.x, q[1] - p.z), saut = Math.hypot(q[0] - e[0], q[1] - e[1]), hautS = n.y + n.hy - p.y;
  const blocked = P.some(o => o !== p && rank(o) === k + 1 && Math.hypot(o.x - q[0], o.z - q[1]) < .75), bouge = n.mv || cur.c.mv;
  if (bouge && !cur.loop && !nxt.loop && de < 1.2 && (saut > 4.7 || hautS > 2.3) && saut < 11) { p.patient = (p.patient || 0) + 1; if (p.patient < 900) { if (de > .3) go(e[0], e[1], .7); return; } } else p.patient = 0;
  const der = P[i - dir]; if (saut > 2 && der && !cur.loop && !cur.c.fragile && !cur.c.plane && der.siege < 0 && !(der.ko > 0) && Math.hypot(der.x - q[0], der.z - q[1]) > sim.lmax - .1 && Math.hypot(der.x - e[0], der.z - e[1]) > 1.1) { p.longe = (p.longe || 0) + 1; if (p.longe % 700 < 400) { p.appel = sim.t; if (de > .3) go(e[0], e[1], .7); return; } } else p.longe = 0; // la chaîne est trop courte pour ce saut : attendre l'équipier de derrière au bord
  if (blocked && tick % 200 >= 40) return; if ((saut < 1.2 ? gap > 1.25 : saut < 2 && gap > 4.2) && de > .45) { go(e[0], e[1]); return; }
  if (saut > 2 && de > .7 && (e[0] - p.x) * (q[0] - p.x) + (e[1] - p.z) * (q[1] - p.z) < .8 * de * gap) { go(e[0], e[1]); I.run = de > 2; return; } // le bord n'est pas sur la ligne droite
  go(q[0], q[1]); if (saut > 2) { I.run = true; I.jump = de < .7 && tick % 8 < 6 && gap < 8; } else if (gap < 4.4) { I.jump = tick % 8 < 5; I.run = gap > 2.8; }
}
// point de la plateforme r le plus proche de p, en retrait de m
export function near(r, p, m) {
  const c = r.c; if (c.levis) { const l = cl((p.x - c.px) * c.ux + (p.z - c.pz) * c.uz, m, c.L - m), w = cl(-(p.x - c.px) * c.uz + (p.z - c.pz) * c.ux, -c.hz + m, c.hz - m); return [c.px + c.ux * l - c.uz * w, c.pz + c.uz * l + c.ux * w]; }
  if (c.geante) { const l = p.nb ? (p.i - (p.nb - 1) / 2) * Math.min(.76, 5.6 / p.nb) : cl((p.x - c.x) * c.m[1] + (p.z - c.z) * c.m[7], -c.hy + m, c.hy - m); return [c.x + c.m[1] * l, c.z + c.m[7] * l]; }
  const a = toL(c, p.x, c.y, p.z); if (c.couche) { const h = Math.max(.02, c.hy - m), w = [c.x, c.z]; if (c.rouage) { const l = cl(a[1], -h, h); return [w[0] + c.m[1] * l, w[1] + c.m[7] * l]; } const f = Math.hypot(c.m[1], c.m[7]), l = cl(((p.x - c.x) * c.m[1] + (p.z - c.z) * c.m[7]) / f / f, -h, h); return [w[0] + c.m[1] * l, w[1] + c.m[7] * l]; }
  if (c.t === 'c') { const d = Math.hypot(a[0], a[2]) || 1, k = Math.min(1, Math.max(0, c.r - m) / d), w = toW(c, a[0] * k, 0, a[2] * k); return [w[0] + c.x, w[2] + c.z]; }
  const hx = Math.max(.02, c.hx - m), hz = Math.max(.02, c.hz - m), w = toW(c, cl(a[0], -hx, hx), 0, cl(a[2], -hz, hz)); return [w[0] + c.x, w[2] + c.z];
}
