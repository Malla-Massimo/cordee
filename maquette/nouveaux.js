// Les obstacles sans poings ni lasers : pont-levis, tapis volant, chemin de mémoire, blocs bicolores, rafales, aimants géants.
// Aucun écran ici : le serveur et les joueurs font tourner le même code. X donne accès au chantier en cours (voir epreuves.js).
import { Calcul as M } from './calcul.js';
import { dur } from './dur.js';
const cl = (v, a, b) => v < a ? a : v > b ? b : v, sm = v => v * v * (3 - 2 * v), mod = (a, b) => (a % b + b) % b;
export const TAILLES2 = { volant: [3.4, .35, 3.4], dallem: [2, .4, 2], bicolore: [3, .6, 3], rafale: [19, .9, 4] };
export const NOUVEAUX = ['levis', 'tapisvolant', 'memoire', 'bicolore', 'rafale', 'aimant'];

export function nouveaux(X, { etape, depart, arrivee }) {
  const { poser, plus, reserve, route } = X;
  return {
    // Un grillage dressé au bord du vide. Quand la moitié de la cordée est en haut, il bascule de tout son long : c'est le pont.
    levis(Z, e) { const D = depart(Z, e, .8), L = 10 + 1.5 * dur(e), p = D.P(D.A.hx + .3), C = M.cos(X.cap), S = M.sin(X.cap), y = D.y - .03;
      const c = plus({ t: 'b', x: p[0], y: y + L / 2, z: p[1], hx: .07, hy: L / 2, hz: 2.7, m: X.mat(-X.cap), yaw: -X.cap, kind: 'levis', grimpe: 1, mur: 1, levis: 1, L, ux: C, uz: S, px: p[0], py: y, pz: p[1], e, zone: Z.id, route: route.length, gl: 1, g: Z.grav || 1, mv: { f: 'levis', x: 0, y: 0, z: 0, bas: -L / 2, haut: 0 } });
      route.push({ c, top: D.y + .04 }); const q = D.P(D.A.hx + .3 + L / 2); reserve({ x: q[0], z: q[1], yaw: -X.cap }, L / 2, 2.8, D.y - .5, D.y + L, D.y + L + 2, c.route); const b = D.P(D.A.hx + .3 + L + .15 + 2.7); X.y = D.y; etape(poser('big', Z, b[0], b[1], X.cap, D.y, e), D.y); },
    // Un tapis volant qui part du côté où l'on se penche. Tous ensemble, on le glisse entre trois colonnes.
    tapisvolant(Z, e) { const D = depart(Z, e), s = e % 4 < 2 ? 1 : -1, l0 = D.A.hx + .5 + 1.7, L = 18, H = 3, p = D.P(l0), [C, S] = [M.cos(X.cap), M.sin(X.cap)], c = etape(poser('volant', Z, p[0], p[1], X.cap, D.y + .05, e), D.y + .05, { vif: 1 }); c.vole = 1; c.L = L; c.H = H; c.ux = C; c.uz = S; c.cols = [];
      c.mv = { f: 'vole', x: 0, y: 0, z: 0, bas: 0, haut: H }; [3.4, 9.1, 14.8].forEach((l, j) => { const z = (j % 2 ? -s : s) * 1.6, q = D.P(l0 + l, z), y = D.y + H * l / L; plus({ t: 'c', x: q[0], y: y + 1, z: q[1], r: .6, hx: .6, hz: .6, hy: 3.2, w: 1.2, h: 6.4, d: 1.2, m: X.mat(-X.cap), yaw: -X.cap, kind: 'pylone', rg: j, lisse: 1, e, zone: Z.id }); c.cols.push([l, z]); });
      const q = D.P(l0 + L / 2); reserve({ x: q[0], z: q[1], yaw: -X.cap }, L / 2 + 1.6, 4.3, D.y - 2.4, D.y + H + 4.4, D.y + H + 4.4, c.route); arrivee(Z, e, D, l0 + L + 1.7 + .4 - dur(e) * .8, 0, D.y + H + .4); },
    // Des dalles toutes pareilles. Le bon chemin s'allume un instant, puis s'éteint : il faut s'en souvenir. Les autres dalles lâchent aussitôt.
    memoire(Z, e) { const D = depart(Z, e), pas = 2.3, n = 7 + M.round(2 * dur(e)), R = X.de(300 + e), l0 = D.A.hx + .5 + 1, bon = new Set(), S = []; let v = M.floor(R() * 3) - 1;
      for (let j = 0; j < n; j++) { const w = j ? cl(v + M.floor(R() * 7) - 3, -3, 3) : v; for (let u = v; ; u += M.sign(w - v)) { bon.add(j * 7 + u + 3); S.push([j, u]); if (u === w) break; } v = w; }
      S.forEach(([j, u], i) => { const p = D.P(l0 + j * pas, u * pas), c = etape(poser('dallem', Z, p[0], p[1], X.cap, D.y + j * .12, e), D.y + j * .12); c.memo = i + 1; c.nb = S.length; }); const k1 = route.length - 1;
      { const p = D.P(D.A.hx + .25), g = plus({ t: 'b', x: p[0], y: D.y + 2.1, z: p[1], hx: .08, hy: 2.2, hz: 8.2, w: .16, h: 4.4, d: 16.4, m: X.mat(-X.cap), yaw: -X.cap, kind: 'rideau', rideau: 1, lisse: 1, A: D.A, L: n * pas + 1, nb: S.length, e, zone: Z.id }); for (let j = route.length - S.length; j < route.length; j++) route[j].c.seq = g; }
      for (let j = 0; j < n; j++) for (let u = -3; u < 4; u++) { if (bon.has(j * 7 + u + 3)) continue; const p = D.P(l0 + j * pas, u * pas), c = poser('dallem', Z, p[0], p[1], X.cap, D.y + j * .12, e); c.route = null; c.fragile = 1; c.piege = 1; c.mv = { f: 'tombe', x: 0, y: 0, z: 0, bas: -15, haut: 0 }; X.vols.at(-1).k = k1; }
      const f = S.at(-1); arrivee(Z, e, D, l0 + (n - 1) * pas + 1.3, f[1] * pas, D.y + n * .12 + .3); },
    // Des blocs bleus et des blocs orange, jamais solides en même temps bien longtemps : on saute sur la couleur qui arrive.
    bicolore(Z, e) { const s = e % 4 < 2 ? 1 : -1, P = 6.4 - 1.4 * dur(e); X.put('big', Z, 1.3, .8, e); for (let j = 0; j < 5; j++) { const c = X.put('bicolore', Z, 1.3, .8, e); c.tic = { P, on: P * .76, ph: j % 2 * P / 2 }; c.teinte = j % 2; X.cap += s * .5; } X.put('big', Z, 1.2, .8, e); },
    // Une longue passerelle et une turbine sur le côté. Le vent ne souffle que devant elles : on court d'un creux à l'autre entre deux rafales, ou on s'accroche au sol.
    rafale(Z, e) { const c = X.put('rafale', Z, 1.4, .9, e), m = c.m, s = e % 4 < 2 ? 1 : -1, d = dur(e); c.vent = { P: 5.6 - 1.2 * d, on: 2, ph: e, x: -m[2] * s, z: -m[8] * s, f: 27 + 8 * d }; c.cote = s; c.abris = [-3.4, 3.4];
      for (const l of [-6.8, 0, 6.8]) { const z = s * (c.hz + 3.4); plus({ t: 'b', x: c.x + m[0] * l + m[2] * z, y: c.y + c.hy + 1.5, z: c.z + m[6] * l + m[8] * z, hx: 2, hy: 2, hz: .5, w: 4, h: 4, d: 1, m, yaw: c.yaw, kind: 'turbine', lisse: 1, cote: s, sol0: c, e, zone: Z.id }); }
      reserve({ x: c.x + m[2] * s * 2, z: c.z + m[8] * s * 2, yaw: c.yaw }, 9.6, 4.4, X.y - 1.6, X.y + 4.4, X.y + 4.6, c.route); X.put('big', Z, 1.3, .8, e); },
    // Deux aimants de casse qui soulèvent la cordée par sa chaîne et la reposent plus haut.
    aimant(Z, e) { let D = depart(Z, e); const sg = e % 4 < 2 ? 1 : -1; for (let j = 0; j < 2; j++) { const A = D.A, l = 10.5 + dur(e), H = 4.2, V = 3.4 - .5 * dur(e), a = D.P(j ? 1.1 : 0), y = D.y, k = route.length; X.cap += (j ? -sg : sg) * .2; const b = [a[0] + M.cos(X.cap) * l, a[1] + M.sin(X.cap) * l], B = etape(poser('big', Z, b[0], b[1], X.cap, y + H, e), y + H);
        const c = plus({ t: 'c', x: a[0], y: y + 4.6, z: a[1], r: 1.9, hx: 1.9, hy: .35, hz: 1.9, w: 3.8, h: .7, d: 3.8, m: X.mat(-X.cap), yaw: -X.cap, kind: 'aimant', lisse: 1, aimant: 1, loin: 5, k1: k, e, zone: Z.id, mv: { f: 'nav', x: b[0] - a[0] - M.cos(X.cap) * 1.1, y: H, z: b[1] - a[1] - M.sin(X.cap) * 1.1, A: 2.6, V, ph: e + j * 2.1, b: .6, bas: 0, haut: H + 1 } }); A.tire = c;
        for (let q = 1; q < 6; q++) { const f = q / 6; reserve({ x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, yaw: -X.cap }, 1.2, 2.2, y + H * sm(f) + (f > .35 && f < .65 ? -.4 : 1), y + H * sm(f) + 6, y + H * sm(f) + 6, k); }
        X.y = y + H; const bx = B; D = { A: bx, y: y + H, P: (u, z = 0) => [bx.x + M.cos(X.cap) * u - M.sin(X.cap) * z, bx.z + M.sin(X.cap) * u + M.cos(X.cap) * z] }; } }
  };
}

// ---- ce qui se déduit de l'heure : même chose chez tout le monde ----
// Blocs bicolores : solide ou non, et le temps restant dans cet état.
export function tic(c, t) { const T = c.tic, a = mod(t + T.ph, T.P); return a < T.on ? [1, T.on - a] : [0, T.P - a]; }
// Rafale : 0 calme, 1 la turbine se lance, 2 ça souffle. Puis le temps restant.
export function vent(c, t) { const V = c.vent, a = mod(t + V.ph, V.P); return a < V.on ? [2, V.on - a] : a > V.P - 1.1 ? [1, V.P - a] : [0, V.P - 1.1 - a]; }
// Chemin de mémoire : les bonnes dalles s'allument l'une après l'autre, restent un peu, et s'éteignent toutes. Ensuite seulement, la barrière s'ouvre. 0 à 1.
const rythmeM = c => Math.min(.26, 5 / c.nb), dureeM = c => c.nb * rythmeM(c) + 2; // s : 0 fermé, w8 : le temps de la séquence
export function lueur(c) { const g = c.seq, a = g.v === 1 ? g.w8 : 0, d = c.memo * rythmeM(g) + .3, f = dureeM(g); return a > d && a < f ? Math.min(1, (a - d) * 6, (f - a) * 5) : 0; }
// Aimant : il colle depuis la fin de l'arrêt en bas jusqu'à l'arrivée en haut.
export function colle(c, t) { const m = c.mv, T = 2 * (m.A + m.V), a = mod(t + m.ph, T); return a > m.A - 1.1 && a < m.A + m.V + .15 ? 1 : a > m.A - 2 && a < m.A ? .5 : 0; } // .5 : il ronronne, il va s'allumer

// ---- forces, appelées à chaque pas de calcul ----
export function forces(sim, p, h, G) {
  for (const c of p.near) {
    if (c.vent) { const [n] = vent(c, sim.t); if (n !== 2) continue; const m = c.m, x = p.x - c.x, z = p.z - c.z, l = x * m[0] + z * m[6], w = x * m[2] + z * m[8]; if (Math.abs(l) > 9.1 || c.abris.some(a => Math.abs(a - l) < 1.2) || Math.abs(w) > c.hz + 3 || p.y < c.y - 4 || p.y > c.y + c.hy + 3.5) continue; if (p.ground > 0 && (p.in.brace || p.in.grab)) continue; const f = c.vent.f * (p.ground > 0 ? 1 : .6); p.vx += c.vent.x * f * h; p.vz += c.vent.z * f * h; p.elan = p.pose = 0; if (p.ground > 0 && !p.souf) p.dit = 'rafale'; p.souf = 1; }
    else if (c.aimant && !p.grab) { if (colle(c, sim.t) !== 1 || !(p.colle > 0) && Math.hypot(c.x - c.x0, c.z - c.z0) > 3) continue; const x = p.x - c.x, z = p.z - c.z, y = c.y - c.hy - 1.55 - p.y; if (Math.hypot(x, z) > c.r + .5 || y < -1.2 || y > 4.6) continue; const n = sim.players.length, a = p.i * 6.2832 / n, r = n < 2 ? 0 : n < 5 ? 1 : 1.5, tx = c.x + Math.cos(a) * r - p.x, tz = c.z + Math.sin(a) * r - p.z; p.vx += (c.vx + cl(tx * 6, -7, 7) - p.vx) * Math.min(1, 14 * h); p.vz += (c.vz + cl(tz * 6, -7, 7) - p.vz) * Math.min(1, 14 * h); p.vy += G * h; p.vy += (c.vy + cl(y * 5, -8, 8) - p.vy) * Math.min(1, 14 * h); p.ground = 0; p.col = null; p.coyote = 0; p.flotte = .15; p.colle = .2; p.k = c.k1 - 1; }
  }
  if (p.ground > 0 && p.souf && !p.near.some(c => c.vent && vent(c, sim.t)[0] === 2)) p.souf = 0;
}

// ---- mécaniques à état : le pont-levis et le tapis ----
export function dresser(c) { // met le pont-levis à son angle : s de 0 (debout) à 1 (couché)
  const a = c.s * 1.5708, C = Math.cos(a), S = Math.sin(a), m = c.m, { ux, uz, L } = c; m[0] = ux * C; m[3] = -S; m[6] = uz * C; m[1] = ux * S; m[4] = C; m[7] = uz * S; m[2] = -uz; m[5] = 0; m[8] = ux; c.x = c.px + ux * S * L / 2; c.y = c.py + C * L / 2; c.z = c.pz + uz * S * L / 2;
}
export function mecanique(sim, c, h) {
  const P = sim.players, x = c.x, y = c.y, z = c.z;
  if (c.rideau) { // v : 0 personne, 1 la séquence se montre derrière la barrière fermée, 2 ouverte, à la cordée de jouer
    const m = c.m, A = c.A, la = P.filter(p => p.ground > 0 && p.col === A), parti = P.some(p => { const u = p.x - c.x, w = p.z - c.z, l = u * m[0] + w * m[6], q = u * m[2] + w * m[8], h = p.y - A.y - A.hy; return l > .1 && l < c.L && Math.abs(q) < 9.5 && h > -2.5 && h < 7; });
    if (c.v === 0) { const manque = P.some(p => !la.includes(p) && (p.k ?? 0) < A.route); c.w8 = la.length ? c.w8 + h : 0; if (la.length && (!manque || c.w8 > 6)) { c.v = 1; c.w8 = 0; } } // on attend les retardataires, pour que tout le monde voie
    else if (c.v === 1) { c.w8 += h; if (parti && c.w8 < .1) c.v = 2; else if (c.w8 > dureeM(c) + .2) { c.v = 2; c.w8 = 0; } }
    else { c.w8 = parti ? 0 : c.w8 + h; if (c.w8 > (la.length ? 7 : 3)) { c.v = 0; c.w8 = 0; } } // plus personne sur les dalles : la barrière se referme, et la séquence se remontre
    c.fant = c.v === 2; return;
  }
  if (c.levis) {
    const ici = P.filter(p => p.par < 0 && (p.k ?? 0) <= c.route && Math.abs(p.y - c.py) < c.L + 3), H = P.filter(p => p.grab?.c === c), sur = H.length || P.some(p => p.ground > 0 && p.col === c);
    if (c.v === 0) { const n = H.filter(p => p.grab.l[1] > c.hy * .3).length; c.w8 = n && n >= Math.ceil(ici.length / 2) ? c.w8 + h : 0; c.s = Math.min(.05, c.w8 * .08); if (c.w8 > .6) { c.v = 1; c.w8 = 0; } }
    else if (c.v === 1) { c.w8 += h; c.s = Math.min(1, .05 + .95 * (c.w8 / 1.7) ** 2); if (c.s >= 1) { c.v = 2; c.w8 = 0; for (const p of H) { p.grab = null; p.noGrab = .6; p.y = c.py + .12; p.vy = 0; } } }
    else if (c.v === 2) { c.w8 = sur || ici.some(p => p.ground <= 0) ? 0 : c.w8 + h; if (c.w8 > 7) { c.v = 3; c.w8 = 0; } }
    else { c.s = Math.max(0, c.s - h / 2.4); if (sur) { c.v = 1; c.w8 = 1.7 * Math.sqrt(Math.max(0, (c.s - .05) / .95)); } else if (c.s <= 0) { c.v = 0; c.w8 = 0; } }
    dresser(c);
  } else {
    const L = P.filter(p => p.par < 0 && p.ground > 0 && p.col === c); let a = 0, b = 0; for (const p of L) { a += (p.x - c.x) * c.ux + (p.z - c.z) * c.uz; b += -(p.x - c.x) * c.uz + (p.z - c.z) * c.ux; } const n = L.length || 1; a /= n; b /= n; c.pa = a; c.pb = b; const mou = v => Math.sign(v) * Math.max(0, Math.abs(v) - .15);
    c.vide = L.length ? 0 : (c.vide || 0) + h; if (c.vide > 2.6 && (c.s || c.w8)) { c.v = -5; c.s = Math.max(0, c.s - 5 * h); c.w8 += cl(-c.w8, -3 * h, 3 * h); if (!c.s) c.v = 0; }
    else { c.v += (cl(mou(a) * 2.2, -3.6, 3.6) * (L.length ? 1 : 0) - c.v) * 2.2 * h; const s0 = c.s, u0 = c.w8; c.s = cl(c.s + c.v * h, 0, c.L); c.w8 = cl(c.w8 + cl(mou(b) * 1.9, -2.6, 2.6) * h, -2.6, 2.6); if (c.s !== s0 + c.v * h) c.v = 0;
      for (const [l, w] of c.cols) { const dl = 2.3 - Math.abs(c.s - l), dw = 2.3 - Math.abs(c.w8 - w); if (dl <= 0 || dw <= 0) continue; if (dl < dw) { c.s = s0 < l ? l - 2.3 : l + 2.3; if (Math.abs(c.v) > 1.6) { c.bing = sim.t; for (const p of L) { p.vx += c.ux * Math.sign(c.v) * 2.5; p.vz += c.uz * Math.sign(c.v) * 2.5; } } c.v = 0; } else c.w8 = u0 < w ? w - 2.3 : w + 2.3; } }
    c.x = c.x0 + c.ux * c.s - c.uz * c.w8; c.z = c.z0 + c.uz * c.s + c.ux * c.w8; c.y = c.y0 + c.H * c.s / c.L;
  }
  c.vx = (c.x - x) / h; c.vy = (c.y - y) / h; c.vz = (c.z - z) / h; if (Math.hypot(c.vx, c.vy, c.vz) > 30) c.vx = c.vy = c.vz = 0;
}

// ---- équipiers pilotés : renvoie vrai quand il n'y a plus rien d'autre à décider ----
export const libreAvant = (E, t) => { const a = mod(t + E.ph, E.P); return a < E.on ? 0 : E.P - a; };
// Une branche de tronc : elle tourne avec lui. mv.par : le tronc, u : sa place le long de l'axe.
export function branche(c, t) { const T = c.mv.par, m = T.m, w = -T.sens / T.r, a = c.mv.ph + w * t, C = Math.cos(a), S = Math.sin(a), r = T.r + c.hx - .12, n = c.m;
  const R = [m[0] * S - m[2] * C, m[3] * S - m[5] * C, m[6] * S - m[8] * C], K = [m[0] * C + m[2] * S, m[3] * C + m[5] * S, m[6] * C + m[8] * S]; for (let i = 0; i < 3; i++) { n[i * 3] = R[i]; n[i * 3 + 1] = m[i * 3 + 1]; n[i * 3 + 2] = K[i]; }
  c.x = T.x + m[1] * c.mv.u + R[0] * r; c.y = T.y + m[4] * c.mv.u + R[1] * r; c.z = T.z + m[7] * c.mv.u + R[2] * r; c.vx = K[0] * w * r; c.vy = K[1] * w * r; c.vz = K[2] * w * r; c.ang = a; }
export function robotTronc(sim, p, c) { const u = (p.x - c.x) * c.m[1] + (p.y - c.y) * c.m[4] + (p.z - c.z) * c.m[7], w = -c.sens / c.r; return c.branches.some(b => { if (Math.abs(b.mv.u - u) > .75) return false; const d = mod(-(b.ang ?? 0) * Math.sign(w), 6.2832) / Math.abs(w); return d < .5 && d > .12; }); }
export function robotNeuf(sim, p, o) {
  const { k, cur, nxt, nb, isLead, tgtK, go, tenir, rassembles, rank } = o, I = p.in, c = cur.c, P = sim.players, on = p.ground > 0;
  if (c.vole) { const tous = P.every(q => rank(q) >= k); if (c.s > c.L - .15) return false; let u = 0, bute = false; const j = c.cols.find(([l]) => l > c.s - 2.35); if (j) { u = j[1] > 0 ? -1.2 : 1.2; bute = Math.abs(c.w8 - j[1]) < 2.4 && j[0] - c.s < 3.4; } const e = u - c.w8, n = P.length, a = p.i * 6.2832 / n, r = n > 1 ? .5 : 0, f = tous ? bute ? c.v > .5 ? -.8 : 0 : 1.15 : c.s > .2 ? -1 : 0, w = tous ? cl(e * 1.2, -1.2, 1.2) : 0; go(c.x + c.ux * f - c.uz * w + Math.cos(a) * r, c.z + c.uz * f + c.ux * w + Math.sin(a) * r, .8); return true; }
  if (nxt.c.vole && on && (nxt.c.s > .6 || Math.abs(nxt.c.w8) > .6)) { tenir(null, .8); return true; }
  if (c.pique && on && libreAvant(c.pique.eclat, sim.t) < .9) { const q = c.pique, las = q.kind === 'rayon', x = p.x - c.x, z = p.z - c.z, l = x * c.m[0] + z * c.m[6], r = x * q.rad[0] + z * q.rad[1], a = las ? (l < 0 ? -.6 : .6) : l, b = las ? r : c.hz - .4; if (Math.hypot(a - l, b - r) > .15) go(c.x + c.m[0] * a + q.rad[0] * b, c.z + c.m[6] * a + q.rad[1] * b); return true; }
  if (c.tiroir || nxt.c.tiroir) { const etat = c => { const m = c.mv, T = 2 * (m.A + m.V), a = mod(sim.t + m.ph, T); return a < m.A ? [1, m.A - a] : [0, T - a]; }, [s, r] = nxt.c.tiroir ? etat(nxt.c) : [1, 9]; if (on && !(s && r > .9)) { tenir(nxt.c, .5); return true; } }
  if (nxt.c.pique && on) { const E = nxt.c.pique.eclat, l = libreAvant(E, sim.t); if (l < 1.45) { tenir(nxt.c, .5); return true; } }
  if (c.bras && !c.helice && on && (isLead || tgtK > k)) { const n = nxt.c, v = n.bras ? .5 : 0, q = o.pres(nxt, p, .4), x = q[0] + n.vx * v, z = q[1] + n.vz * v, e = o.pres(cur, { x, z }, .3), d = Math.hypot(x - e[0], z - e[1]), de = Math.hypot(e[0] - p.x, e[1] - p.z); if (d < 2.7 && de < .5 && !p.jumpHeld) { go(x, z); I.run = true; I.jump = true; } else if (de > .2) go(e[0], e[1], .9); return true; } // sauter à la rencontre du bloc d'au-dessus
  { const sauf = b => { const a = mod(sim.t + b.ph, b.T); return a > b.T * .47 && a < b.T * .76; }; // la boule qui tombe : passer juste après elle
    if (c.bal && on) { const l = (p.x - c.x) * c.m[0] + (p.z - c.z) * c.m[6]; if (c.pluie > 0 && l < c.pluie - 1 && l > c.pluie - 2.4 && !sauf(c.bal) && (isLead || tgtK > k)) { tenir({ x: c.x - c.m[0] * .4, z: c.z - c.m[6] * .4 }, .5); return true; } } if (nxt.c.bal && nxt.c.pluie < 0 && on && !sauf(nxt.c.bal)) { tenir(nxt.c, .5); return true; } }
  if (nxt.c.memo === 1 && on && nxt.c.seq.v !== 2) { tenir(c, .9); return true; }
  if (nxt.c.garde && on && libreAvant(nxt.c.garde.eclat, sim.t) < .75) { if (!(c.pique && libreAvant(c.pique.eclat, sim.t) < .5)) tenir(nxt.c, .6); else tenir({ x: c.x + c.pique.rad[0] * 9, z: c.z + c.pique.rad[1] * 9 }, .2); return true; }
  if (nxt.c.duo && on && P.some(q => q !== p && q.ground > 0 && q.col === nxt.c)) { tenir(null, .8); return true; } // un seul à la fois dans la première cage
  if (c.levis && on) { if (!isLead && tgtK <= k && P.some(q => rank(q) < k)) return false; go(c.px + c.ux * (c.L + 2), c.pz + c.uz * (c.L + 2)); return true; }
  if (c.tire && on) { const m = c.tire, a = p.i * 6.2832 / P.length, r = P.length > 1 ? 1 : 0, x = m.x0 + Math.cos(a) * r, z = m.z0 + Math.sin(a) * r; const q = o.pres(cur, { x, z }, .4); if (Math.hypot(q[0] - p.x, q[1] - p.z) > .3) go(q[0], q[1], .8); return true; }
  if (c.vent && on) { const m = c.m, x = p.x - c.x, z = p.z - c.z, l = x * m[0] + z * m[6], w = x * m[2] + z * m[8], [n, r] = vent(c, sim.t), W = (a, b, f = 1) => go(c.x + m[0] * a + m[2] * b, c.z + m[6] * a + m[8] * b, f), A = c.abris, sur = A.find(a => Math.abs(a - l) < .85), S = [...A, c.hx + 2], tg = n === 0 ? r + 1.1 : n === 1 ? r : 0; /* avant que ça souffle */ if (n === 2 && sur == null) { I.brace = I.grab = true; return true; }
    const but = S.find(a => a > l + .9), tard = nb.some(q => rank(q) < k || rank(q) === k && (q.x - c.x) * m[0] + (q.z - c.z) * m[6] < l - 3), z0 = ((p.i % 3) - 1) * .8; if (l > c.hx - 1.4) return false; if (sur != null && (tg < 1.05 || tard)) { if (Math.abs(w - z0) > .4) W(sur + ((p.i % 2) - .5) * .7, z0, .6); return true; } if (tard && sur == null && l < A[0]) { W(A[0], z0); I.run = true; return true; }
    if (l < A[0] - .9 && tg < .85) { I.brace = I.grab = true; return true; } W(Math.min(but, c.hx - .6), z0); I.run = true; return true; }
  if (nxt.c.tic && on || c.tic && on) { const N = nxt.c.tic ? tic(nxt.c, sim.t) : [1, 9], Cc = c.tic ? tic(c, sim.t) : [1, 9], ok = N[0] ? N[1] > 1.15 : N[1] < .35; if (!ok && !(Cc[1] < .45 && c.tic && N[0] && N[1] > .5)) { tenir(nxt.c, .5); return true; } }
  return false;
}
