// La fin de la partie : les stats, la fête, puis on enlève les chaînes et on se tape dessus. Le dernier resté en haut gagne.
// Aucun accès à l'écran ici : le serveur s'en sert aussi. fete.js s'occupe de l'affichage.
import { rank } from './sim.js';
export const FETE = 0, COMPTE = 1, BAGARRE = 2, PODIUM = 3, VENT = 50; // les quatre moments, et la seconde où le vent se lève pour qu'il y ait toujours un gagnant
const cl = (v, a, b) => v < a ? a : v > b ? b : v, REBORD = 2.5; // temps qu'on peut rester accroché au bord

// ---- les stats, comptées pendant la montée ----
const vierge = () => ({ t: 0, tete: 0, chutes: 0, perdu: 0, pire: 0, sauve: 0, pend: 0, sauts: 0, traine: 0, dist: 0, sieste: 0, ko: 0, h: null, air: false, aide: -1 });
function suivre(sim, dt) {
  const P = sim.players, R = P.map(rank), m = Math.max(...R), devant = R.filter(k => k === m).length === 1 ? R.indexOf(m) : -1;
  P.forEach((p, i) => {
    const s = p.stat ||= vierge(), sol = p.ground > 0, tenu = sol || !!p.grab, v = Math.hypot(p.vx, p.vz), va = Math.hypot(p.in.x, p.in.z) > .1; s.t += dt; if (i === devant) s.tete += dt;
    if (p.siege >= 0 || p.vol > 0 || p.par >= 0) { s.h = null; s.air = true; return; }
    if (tenu) { const d = s.h == null ? 0 : s.h - p.y; if (d > 5) { s.chutes++; s.perdu += d; s.pire = Math.max(s.pire, d); } s.h = p.y; if (s.aide >= 0) { const a = P[s.aide]; if (a?.stat) a.stat.sauve++; s.aide = -1; } }
    if (sol && p.col) { const c = p.col, w = Math.hypot(p.vx - (c.vx || 0), p.vz - (c.vz || 0)); if (va) s.dist += Math.min(w, 9) * dt; else if (w > 1.2 && !c.mv && !c.geante) s.traine += w * dt; else if (v < .3) s.sieste += dt; }
    if (!sol && !s.air && p.vy > 6 && p.jumpHeld) s.sauts++; s.air = !sol;
    if (p.pend > .25) { s.pend += dt; const q = P[p.sauveur]; if (q?.in.haul && !(q.ko > 0)) s.aide = q.i; }
  });
}
const n0 = v => Math.round(v), fois = (n, m) => `${n0(n)} ${m}${n0(n) > 1 ? 's' : ''}`;
export const duree = s => s < 60 ? `${n0(s)} s` : s < 3600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 3600)} h ${String(Math.floor(s / 60) % 60).padStart(2, '0')}`;
// Chaque titre va à celui qui le mérite vraiment. On essaie d'en donner un à tout le monde.
const TITRES = [
  ['Ange gardien', s => s.sauve, 1, s => `a remonté un équipier ${n0(s.sauve)} fois`],
  ['Traître à la batte', s => s.ko, 1, s => `${fois(s.ko, 'équipier')} assommé${s.ko > 1 ? 's' : ''}`],
  ['Sac à dos', s => s.pend, 5, s => `${duree(s.pend)} à pendre au bout de la chaîne`],
  ['Plus beau plongeon', s => s.pire, 12, s => `${n0(s.pire)} m d’un seul coup`],
  ['Kangourou', s => s.sauts, 10, s => fois(s.sauts, 'saut')],
  ['Touriste', s => s.traine, 8, s => `s’est fait tirer sur ${n0(s.traine)} m`],
  ['Sieste', s => s.sieste, 15, s => `${duree(s.sieste)} sans rien faire`],
  ['Marathonien', s => s.dist, 50, s => `${n0(s.dist)} m de course à pied`]
];
export function bilan(sim) {
  const S = sim.players.map(p => p.stat || vierge()), I = S.map((_, i) => i), prix = [], vus = new Set(), donner = (t, i, d) => { prix.push({ t, i, d }); vus.add(i); }, max = f => I.reduce((a, i) => f(S[i]) > f(S[a]) ? i : a, 0), T = Math.max(...S.map(s => s.t), 1);
  const lead = max(s => s.tete), sur = max(s => -s.chutes - s.perdu / 1e5 - (s === S[lead] ? 1e-6 : 0)), gam = max(s => s.chutes + s.perdu / 1e5);
  if (S[lead].tete > 1) donner('Leader du groupe', lead, `en tête ${Math.max(1, n0(S[lead].tete / T * 100))} % du temps`);
  donner('Pied sûr', sur, S[sur].chutes ? `${fois(S[sur].chutes, 'chute')} seulement` : 'pas une seule chute'); if (S[gam].chutes && gam !== sur) donner('Roi de la gamelle', gam, `${fois(S[gam].chutes, 'chute')}, ${n0(S[gam].perdu)} m perdus`);
  const reste = TITRES.map(([t, f, min, d]) => { const i = max(f); return { t, i, d: d(S[i]), ok: f(S[i]) >= min }; }).filter(x => x.ok), N = Math.max(5, I.length);
  for (const x of reste) if (!vus.has(x.i)) { donner(x.t, x.i, x.d); x.ok = false; } for (const x of reste) if (x.ok && prix.length < N) donner(x.t, x.i, x.d);
  const D = ['Force tranquille', 'Figurant', 'Mystère', 'Passager discret', 'Grand timide', 'Agent secret', 'Fantôme', 'Témoin']; let nd = 0; for (const i of I) if (!vus.has(i)) donner(D[nd++ % 8], i, S[i].dist > 30 ? `${n0(S[i].dist)} m parcourus sans faire de vagues` : 'personne ne sait comment il est arrivé là');
  return { h: n0(sim.but), t: T, chutes: S.reduce((a, s) => a + s.chutes, 0), perdu: n0(S.reduce((a, s) => a + s.perdu, 0)), prix };
}

// ---- le déroulé ----
// Le côté dégagé de la plateforme : la caméra s'y met, et le podium lui fait face.
export const face = c => Math.atan2(c.m[2], c.m[8]);
// La plateforme de la hauteur visée : c'est là que tout se passe.
const terrain = sim => sim.but < sim.level.haut - 1 && sim.level.etapes.find(E => Math.abs(E.base - sim.but) < .4)?.pad || sim.level.route.at(-1).c;
function poser(sim, p, u, v, cap = null) { // à cet endroit de la plateforme, tourné vers son milieu
  const c = sim.fin.pad, m = c.m, x = m[0] * u + m[2] * v, z = m[6] * u + m[8] * v; Object.assign(p, { x: c.x + x, y: c.y + c.hy + .03, z: c.z + z, vx: 0, vy: 0, vz: 0, yaw: cap ?? Math.atan2(-x, -z), ground: .03, col: c, grab: null, ko: 0, sonne: 0, abri: 0, coup: 0, sur: -1, par: -1, siege: -1, vol: 0, pend: 0, haut: c.y + c.hy, cible: null, bord0: 0, k: c.route, voie: null });
}
function enPlace(sim) { const c = sim.fin.pad, P = sim.players, n = P.length; P.forEach((p, i) => { const a = (i + .5) / n * 6.2832; poser(sim, p, Math.cos(a) * (c.hx - 1.4), Math.sin(a) * (c.hz - 1.1)); }); }
function passer(sim, ph) {
  const f = sim.fin, P = sim.players; f.ph = ph; f.t = 0;
  if (ph === COMPTE) { f.fini = 0; sim.delier(); enPlace(sim); for (const p of P) { p.vie = true; p.coups = 0; p.roi = false; } }
  if (ph === PODIUM) { const c = f.pad, A = P.filter(p => !p.roi), r = P.find(p => p.roi), dos = face(c); if (P.length > 1) { sim.delier(); if (r) poser(sim, r, 0, .9, dos); A.forEach((p, j) => poser(sim, p, ((j - (A.length - 1) / 2)) * Math.min(1.5, 7.4 / A.length), -1.3, dos)); } }
  for (const p of P) { p.batte = ph === FETE || P.length < 2 ? 0 : 3; p.pret = false; } sim.fige = ph === COMPTE;
}
export const attente = f => 9 + f.bilan.prix.length * 1.3; // le temps de tout lire
export const force = t => t < VENT ? 0 : Math.min(95, 12 + (t - VENT) * 1.6);
// À chaque pas de la simulation. Chez un joueur en ligne, seuls le vent et le rebord comptent : le serveur décide du reste.
export function arene(sim, dt) {
  const P = sim.players, f = sim.fin;
  if (!f) { if (sim.client || !sim.level?.route) return; suivre(sim, dt); const b = sim.but ??= sim.level.haut; if (P.every(p => p.ground > 0 && p.siege < 0 && p.y > b - .3)) { sim.fin = { ph: FETE, t: 0, pad: terrain(sim), bilan: bilan(sim) }; passer(sim, FETE); } return; }
  f.t += dt; const haut = f.pad.y + f.pad.hy;
  if (f.ph === BAGARRE) {
    const F = force(f.t), a = Math.floor(f.t / 7) * 2.4;
    for (const p of P) { if (!p.vie) continue; if (F && p.ground > 0) { p.vx += Math.cos(a) * F * dt; p.vz += Math.sin(a) * F * dt; }
      p.bord0 = p.grab ? (p.bord0 || 0) + dt : p.ground > 0 ? 0 : p.bord0 || 0; if (p.bord0 > REBORD && p.grab) { p.grab = null; p.noGrab = 1.5; } }
  }
  if (sim.client) return;
  if (f.ph === FETE) { const H = P.filter(p => !p.robot); for (const p of P) { if (p.in.frappe && !p.fF && f.t > 1.5) p.pret = true; p.fF = p.in.frappe; } if (f.t > attente(f) || f.t > 2.5 && H.length && H.every(p => p.pret)) passer(sim, P.length > 1 ? COMPTE : PODIUM); }
  else if (f.ph === COMPTE) { if (f.t > 3.4) passer(sim, BAGARRE); }
  else if (f.ph === BAGARRE) {
    if (!f.fini) for (const p of P) if (p.vie && (p.y < haut - 3.4 || p.ground > 0 && p.col && p.col !== f.pad || p.grab && p.grab.c !== f.pad)) { p.vie = false; p.batte = 0; f.der = p; }
    const V = P.filter(p => p.vie); if (V.length < 2) { if (!f.fini) { for (const p of P) p.roi = false; (V[0] || (P.includes(f.der) ? f.der : P[0])).roi = true; } f.fini = (f.fini || 0) + dt; if (f.fini > 1.8) passer(sim, PODIUM); }
  }
  else for (const p of P) if (p.y < haut - 7) poser(sim, p, 0, 0); // au podium, qui tombe revient
}
export function demander(sim, quoi) { // ce qu'on choisit une fois le gagnant connu
  const f = sim.fin; if (f?.ph !== PODIUM) return false; if (quoi === 'revanche' && sim.players.length > 1) { passer(sim, COMPTE); return true; }
  if (quoi === 'suite' && sim.but < sim.level.haut - 1) { enPlace(sim); for (const p of sim.players) { p.batte = 0; if (p.stat) p.stat.h = null; } sim.fin = null; sim.fige = false; sim.but = sim.level.haut; sim.relier(); return true; } return false;
}
// Un coup de batte : chaque coup reçu fait partir plus loin au suivant. Se camper (E sans bouger) amortit.
export function cogner(sim, p) {
  p.coup = .45; if (sim.client || sim.fin.ph < BAGARRE) return; const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw); let v = null, vd = 2.1;
  for (const q of sim.players) if (q !== p && q.vie && !(q.abri > 0)) { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d < vd && Math.abs(q.y - p.y) < 1.75 && (dx * fx + dz * fz) / (d || 1) > .2) { v = q; vd = d; } }
  if (!v) return; const n = ++v.coups, k = (2.7 + 1.05 * Math.min(n, 14)) * (v.in.brace ? .6 : 1), dx = v.x - p.x, dz = v.z - p.z, d = Math.hypot(dx, dz) || 1, x = fx + dx / d, z = fz + dz / d, l = Math.hypot(x, z) || 1;
  Object.assign(v, { vx: x / l * k, vz: z / l * k, vy: Math.min(7, 2.3 + .27 * n), sonne: .55 + .03 * Math.min(n, 10), abri: .35, noGrab: .3, grab: null, ground: 0, coyote: 0, col: null });
}

// ---- les grimpeurs pilotés par l'ordinateur ----
export function robotFin(sim, i) {
  const P = sim.players, p = P[i], I = p.in, f = sim.fin, c = f.pad, t = sim.t; p.robot = true; I.x = I.z = 0; I.run = I.jump = I.grab = I.haul = I.brace = I.frappe = false;
  if (f.ph !== BAGARRE) { if (f.ph === FETE || f.ph === PODIUM) I.jump = p.ground > 0 && (t * .9 + i * .37) % 1.6 < .06; return; } if (!p.vie) return;
  const m = c.m, L = q => [(q.x - c.x) * m[0] + (q.z - c.z) * m[6], (q.x - c.x) * m[2] + (q.z - c.z) * m[8]], [u, v] = L(p), aller = (a, b, k = 1) => { const d = Math.hypot(a, b) || 1; I.x = (m[0] * a + m[2] * b) / d * k; I.z = (m[6] * a + m[8] * b) / d * k; };
  if (p.grab) { I.grab = true; I.x = -p.grab.n[0]; I.z = -p.grab.n[2]; I.jump = (t * 60 | 0) % 12 < 4; return; }
  if (p.ground <= 0) { aller(-u, -v); I.grab = true; return; }
  const bord = Math.min(c.hx - Math.abs(u), c.hz - Math.abs(v)), F = force(f.t); if (bord < .8 || F > 20 && bord < 1.6) { aller(-u, -v); I.run = true; return; }
  let q = null, qd = 1e9; for (const o of P) if (o !== p && o.vie && o.y > c.y - 2) { const d = Math.hypot(o.x - p.x, o.z - p.z) + (o.i === p.cible0 ? -.8 : 0) + ((o.i * 7 + i * 3) % 5) * .15; if (d < qd) { qd = d; q = o; } } if (!q) { if (Math.hypot(u, v) > .6) aller(-u, -v, .5); return; }
  p.cible0 = q.i; p.pas0 = (p.pas0 ?? .4 + Math.random() * .5) - 1 / 60; const [a, b] = L(q), du = a - u, dv = b - v, d = Math.hypot(du, dv);
  if (p.pas0 > 0 && d < 1.8) { const s = i % 2 ? 1 : -1; aller(-u * .6 - du * .5 - dv * s * .7, -v * .6 - dv * .5 + du * s * .7, .7); return; } // il recule et tourne autour avant de refrapper
  aller(du, dv); I.run = d > 3; if (d < 1.7 && p.pas0 <= 0) { const e = Math.sin(p.yaw) * (q.x - p.x) + Math.cos(p.yaw) * (q.z - p.z); if (e / d > .7) { I.frappe = true; p.pas0 = .55 + Math.random() * .9; } }
}

// ---- en ligne : ce que le serveur envoie, et ce que chaque joueur en fait ----
const r2 = v => Math.round(v * 100) / 100;
export const emballer = sim => { const f = sim.fin; return f ? [f.ph, r2(f.t), f.pad.i, f.fini ? 1 : 0, sim.players.map(p => (p.vie ? 1 : 0) | (p.pret ? 2 : 0)), sim.players.map(p => p.coups || 0), sim.players.map(p => r2(Math.max(0, p.sonne)))] : 0; };
export function deballer(sim, d, etats) {
  if (!d) { if (sim.fin) { sim.fin = null; sim.fige = false; sim.relier(); } return; }
  const f = sim.fin ||= {}, P = sim.players; Object.assign(f, { ph: d[0], t: d[1], pad: sim.cols[d[2]], fini: d[3] }); sim.fige = f.ph === COMPTE; if (sim.links.length && (f.ph === COMPTE || f.ph === BAGARRE || f.ph === PODIUM && P.length > 1)) sim.delier();
  P.forEach((p, i) => { p.vie = !!(d[4][i] & 1); p.pret = !!(d[4][i] & 2); p.coups = d[5][i] || 0; const s = d[6][i] || 0, q = etats[i]; if (s > 0 && s > p.sonne + .15) { p.vx = q[3]; p.vy = q[4]; p.vz = q[5]; p.sonne = s; p.grab = null; p.noGrab = .3; p.ground = 0; p.coyote = 0; p.col = null; } }); // un coup reçu se sent tout de suite
}
