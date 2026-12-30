// Les pièges et les jeux d'adresse : plateforme à rythme, tyrolienne à haies, lasers qui clignotent sur les grillages, coups qui éjectent.
// Aucun écran ici : le serveur et les joueurs font tourner le même code.
import { lancer, place } from './engins.js';
const cl = (v, a, b) => v < a ? a : v > b ? b : v, sm = v => v * v * (3 - 2 * v);

// ---- le rythme : tout le monde appuie sur la bonne touche au bon moment, ou tout le monde est balayé ----
export const TOL = .32; // marge autour du temps, en secondes
export const temps = (D, j) => D.t0 + j * D.pas;
// S sauter, E s'accrocher, puis avant, arrière, gauche, droite vus depuis le dos des grimpeurs.
export function action(p, c) { const I = p.in, s = Math.sin(c.cap), k = Math.cos(c.cap), f = I.x * s + I.z * k, r = I.z * s - I.x * k; return I.jump ? 'S' : I.grab ? 'E' : Math.max(Math.abs(f), Math.abs(r)) < .5 ? '' : Math.abs(f) > Math.abs(r) ? f > 0 ? 'H' : 'B' : r > 0 ? 'D' : 'G'; }
function balayer(sim, c, L) { c.v = 3; c.w8 = 0; for (const p of L) { const x = p.x - c.x, z = p.z - c.z, d = Math.hypot(x, z) || 1, a = c.cap + 1.571; Object.assign(p, { siege: -1, vol: .5, ground: 0, col: null, coyote: 0, vx: x / d * 5 + Math.sin(a) * 9, vz: z / d * 5 + Math.cos(a) * 9, vy: 6.5, dit: p.i === c.qui ? 'rate' : 'balaye' }); } }
export function danser(sim, c, h) {
  const D = c.danse, P = sim.players, N = D.seq.length, y = c.y; c.cap ??= Math.atan2(c.m[0], c.m[6]); const L = P.filter(p => p.siege === c.i).sort((a, b) => a.place - b.place);
  if (c.v === 0) { let n = 0, tot = 0; const S = []; for (const p of P) { if (p.par >= 0 || p.ko > 0) continue; tot++; if (p.ground > 0 && p.col === c) { n++; S.push(p); } }
    c.w8 = n ? c.w8 + h : 0; if (n && (n >= tot && c.w8 > .9 || c.w8 > 12)) { c.v = 1; c.w8 = 0; c.juge = -1; c.qui = -1; S.forEach((p, i) => Object.assign(p, { siege: c.i, place: i, bon: -1, da: '*', hop: 0, grab: null, pend: 0 })); } }
  else if (c.v === 1) {
    for (const p of P) if (p.siege < 0 && p.par < 0 && !(p.vol > 0) && p.ground > 0 && p.col === c) { Object.assign(p, { siege: c.i, place: Math.max(0, ...L.map(q => q.place + 1)), bon: Math.round((c.w8 - D.t0) / D.pas), da: '*', hop: 0, grab: null, pend: 0 }); L.push(p); } // un retardataire remonté à la chaîne
    c.w8 += h; const w = c.w8, x = (w - D.t0) / D.pas; let faute = -1;
    for (const p of L) { const a = action(p, c); if (a && a !== p.da) { const j = Math.round(x); if (a === 'S') p.hop = .42; if (j >= 0 && j < N && Math.abs(w - temps(D, j)) <= TOL && p.bon < j) { if (a === D.seq[j]) p.bon = j; else faute = p.i; } } p.da = a; }
    const j = Math.floor((w - D.t0 - TOL) / D.pas); if (j >= 0 && j < N && j > c.juge) { c.juge = j; for (const p of L) if (p.bon < j) faute = p.i; }
    const b = cl(Math.floor(x), -1, N - 1); c.s = b < 0 ? 0 : Math.min(1, (b + sm(cl((x - b) / .6, 0, 1))) / N);
    if (!sim.client) { if (!L.length) { c.v = 3; c.w8 = 0; } else if (faute >= 0) { c.qui = faute; balayer(sim, c, L); } else if (x > N - .25) { c.v = 3; c.w8 = 0; const g = 20 * (c.g || 1), d = Math.hypot(D.arr.x - c.x, D.arr.z - c.z), T = Math.max(.8, d / 16); L.forEach((p, i) => { const q = place(D.arr, i, L.length); lancer(p, ...q, T, g); p.g = c.g || 1; p.k = c.route; p.voie = c.voie || null; p.dit = 'bravo'; }); } }
  } else { c.w8 += h; c.s = Math.max(0, c.s - h * Math.max(.25, 12 / D.H)); if (c.s <= 0 && c.w8 > 1.5) { c.v = 0; c.w8 = 0; } }
  c.y = c.y0 + D.H * c.s; c.vy = (c.y - y) / h; if (Math.abs(c.vy) > 45) c.vy = 0;
  if (c.v === 1) for (const p of L) { const q = place(c, p.place, L.length); p.hop = Math.max(0, (p.hop || 0) - h); p.x = q[0]; p.z = q[2]; p.y = c.y + c.hy + .02 + Math.sin(p.hop / .42 * 3.1416) * .7; p.vx = p.vz = 0; p.vy = c.vy; p.yaw = c.cap; p.ground = .034; p.col = null; p.k = c.route; p.voie = c.voie || null; }
}

// ---- lasers qui clignotent ----
export const allume = (c, t) => { const E = c.eclat; if (!E.P) return true; let a = (t + E.ph) % E.P; if (a < 0) a += E.P; return a < E.on; };
export const libreDans = (c, t) => { const E = c.eclat; if (!E.P) return 0; let a = (t + E.ph) % E.P; if (a < 0) a += E.P; return a < E.on ? 0 : E.P - a; }; // temps de passage restant
const local = (c, x, y, z) => { const m = c.m; x -= c.x; y -= c.y; z -= c.z; return [m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, m[2] * x + m[5] * y + m[8] * z]; };
export function pieges(sim) {
  for (const p of sim.players) { if (p.par >= 0 || p.siege >= 0 || p.vol > 0) continue;
    for (const c of p.near) {
      if (c.eclat && p.noGrab < .2 && allume(c, sim.t)) { const q = local(c, p.x, p.y + .8, p.z); if (Math.abs(q[0]) < .75 && Math.abs(q[1]) < c.hy + .72 && Math.abs(q[2]) < c.hz + .28) { const n = p.grab?.n || [0, 0, 0]; if (c.pics) { if (!p.grab) continue; p.grab = null; p.noGrab = .9; p.sonne = .35; p.vx = n[0] * 7.5; p.vz = n[2] * 7.5; p.vy = 3.5; p.dit = 'pics'; continue; } p.grab = null; p.noGrab = .75; p.vx += n[0] * 3.5; p.vz += n[2] * 3.5; p.vy = 1; p.dit = 'grille'; } }
      if (c.barrage && p.noGrab < .2 && !(p.sonne > 0)) { const q = local(c, p.x, p.y + .75, p.z); if (Math.abs(q[0]) < c.hx + .2 && Math.abs(q[1]) < .78 && Math.abs(q[2]) < c.hz + .25) { p.vx += -c.m[0] * 7; p.vz += -c.m[6] * 7; p.vy = 3.5; p.ground = 0; p.coyote = 0; p.sonne = .5; p.noGrab = .7; p.grab = null; p.dit = 'barrage'; } } // hors de la nacelle, par le côté ouvert
      if (c.haie && !(p.haie > sim.t)) { const q = local(c, p.x, p.y + .75, p.z); if (Math.abs(q[0]) < c.hx + .32 && Math.abs(q[1]) < c.hy + .7 && Math.abs(q[2]) < c.hz + .3 && (p.grab?.c.prise || p.fil)) { p.grab = null; p.fil = null; p.noGrab = .9; p.haie = sim.t + 1; p.vx *= -.25; p.vz *= -.25; p.vy = 2; p.dit = 'haie'; } }
    } }
}
// Où en est un laser ou une rangée de pics : 0 au repos, 1 il prévient, 2 il est dangereux. k : avancée dans cette phase, de 0 à 1.
export const ALERTE = .9;
export function phase(c, t) { const E = c.eclat; if (!E.P) return { n: 2, k: 1 }; let a = (t + E.ph) % E.P; if (a < 0) a += E.P; return a < E.on ? { n: 2, k: a / E.on } : a > E.P - ALERTE ? { n: 1, k: 1 - (E.P - a) / ALERTE } : { n: 0, k: (a - E.on) / (E.P - ALERTE - E.on) }; }
// Un coup qui éjecte : le joueur vole, et la chaîne tire les autres. Ceux qui tiennent E résistent.
export function taper(sim, p, c, n, v) { if (p.sonne > 0 || p.abri > 0) return; const f = c.punch, d = Math.hypot(n[0], n[2]); let x = n[0], z = n[2]; if (d < .3) { x = c.kind === 'surgi' ? c.m[2] * c.cote : Math.sin(p.yaw); z = c.kind === 'surgi' ? c.m[8] * c.cote : Math.cos(p.yaw); } const l = Math.hypot(x, z) || 1; p.vx = x / l * f; p.vz = z / l * f; p.vy = f * .55; p.sonne = .7; p.grab = null; p.ground = 0; p.coyote = 0; p.dit = 'coup'; }

// ---- le trajet d'une tyrolienne : une suite de points espacés d'un mètre ----
export function sur(m, s, o) { const a = .1, g = (s < a ? s * s / (2 * a) : s > 1 - a ? 1 - a - (1 - s) * (1 - s) / (2 * a) : s - a / 2) / (1 - a), n = m.pts.length - 1, q = cl(g * n, 0, n - .001), i = Math.floor(q), f = q - i, A = m.pts[i], B = m.pts[i + 1]; o.x = A[0] + (B[0] - A[0]) * f; o.y = A[1] + (B[1] - A[1]) * f; o.z = A[2] + (B[2] - A[2]) * f; const C = m.pts[Math.max(0, i - 1)], E = m.pts[Math.min(n, i + 2)]; o.yaw = Math.atan2(-(E[2] - C[2]), E[0] - C[0]); return o; }

// ---- équipiers pilotés ----
// Au rythme : la bonne touche, juste à temps.
export function robotDanse(sim, p, c) { const I = p.in, D = c.danse; if (c.v !== 1) return; const x = (c.w8 - D.t0) / D.pas, j = Math.round(x), d = Math.abs(c.w8 - temps(D, j)); if (j < 0 || j >= D.seq.length || d > .1) return; const a = D.seq[j], s = Math.sin(c.cap), k = Math.cos(c.cap), f = a === 'H' ? 1 : a === 'B' ? -1 : 0, r = a === 'D' ? 1 : a === 'G' ? -1 : 0; if (a === 'S') I.jump = true; else if (a === 'E') I.grab = true; else { I.x = f * s - r * k; I.z = f * k + r * s; } }
// Sur un grillage : contourner les rayons fixes, attendre les autres, aller vers la sortie.
export function robotGrille(sim, p, nb) {
  const g = p.grab, c = g.c, I = p.in, z = g.l[2], y = g.l[1], t = sim.t; I.grab = true; let dz = 0, dy = 0;
  const L = c.rayons || [], devant = L.filter(l => l.dy + l.hy > y - 1.75).sort((a, b) => a.dy - b.dy), fixe = devant.find(l => !l.eclat.P); let tz = c.sortie ?? 0; if (c.sortie == null) tz = fixe ? -Math.sign(fixe.dz) * c.hz * .55 : z; tz += ((p.i % 3) - 1) * .5; const serre = sim.players.some(q => q !== p && q.grab?.c === c && Math.abs(q.grab.l[2] - z) < .75 && Math.abs(q.grab.l[1] - y) < 1.3);
  if (Math.abs(tz - z) > (serre ? .5 : .12)) dz = Math.sign(tz - z); if (!dz || c.sortie == null && !(fixe && fixe.dy - fixe.hy < y + .6)) dy = 1;
  const v = 2.2, zone = (l, a, b) => Math.abs(a - l.dz) < l.hz + .42 && b + .25 > l.dy - l.hy && b - 1.7 < l.dy + l.hy; // là où un rayon touche
  for (const l of L) { if (zone(l, z, y)) continue; const e = .45; if (!zone(l, z + dz * e, y + dy * e)) continue; const large = dy ? 2 * l.hy + 2.2 : 2 * l.hz + 1.1; if (libreDans(l, t) < Math.min(large / v + .1, l.eclat.P ? l.eclat.P - l.eclat.on - .15 : 99)) dz = dy = 0; }
  if (!L.some(l => zone(l, z, y)) && nb.some(q => q.grab?.c === c && (dy ? q.grab.l[1] < y - 3 : Math.abs(q.grab.l[2] - z) > 3.2 && (q.grab.l[2] - z) * dz < 0) || q.ground <= 0 && !q.grab && q.y < p.y - 1 && !(q.pend > .5 && sim.tension(p.i) < 1))) dz = dy = 0; // attendre l'équipier, mais jamais au milieu du danger
  I.x = c.m[2] * dz - g.n[0] * dy; I.z = c.m[8] * dz - g.n[2] * dy; if (dy && y > c.hy - .12) I.jump = (t * 60 | 0) % 6 < 3;
}
