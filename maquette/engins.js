// Engins : voiture et train sur une piste en l'air, trampolines géants et canons, béliers déclenchés par laser, souffleries.
// Tout se calcule ici sans écran : le serveur et les joueurs font tourner le même code.
const cl = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;

// ---- piste : une ligne de points espacés d'un mètre ----
export const LARGE = { voiture: 3.3, train: 1.9 }, DEPART = { voiture: 2.6, train: 8.4 };
export function piste(P, s, u, h, o) { // point à la distance s, décalé de u sur le côté, à la hauteur h
  const n = P.X.length - 1, q = cl(s, 0, n - .001), i = Math.floor(q), f = q - i, j = Math.min(n - 1, i + 1), T = (A, k) => A[k + 1 > n ? n : k + 1] - A[Math.max(0, k - 1)];
  let tx = mix(T(P.X, i), T(P.X, j), f), tz = mix(T(P.Z, i), T(P.Z, j), f), ty = mix(T(P.Y, i), T(P.Y, j), f) / 2; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; const r = s - q; // au-delà des bouts, tout droit
  o.x = mix(P.X[i], P.X[i + 1], f) - tz * u + tx * r; o.y = mix(P.Y[i], P.Y[i + 1], f) + h; o.z = mix(P.Z[i], P.Z[i + 1], f) + tx * u + tz * r; o.tx = tx; o.tz = tz; o.p = ty; return o;
}
const Q = {}, Q2 = {};
// Où s'assoit chacun : [en avant, sur le côté, hauteur].
const PLACES = { voiture: [[.35, -.5, .62], [.35, .5, .62], [-.75, -.55, .72], [-.75, .55, .72], [-1.5, -.55, .72], [-1.5, .55, .72], [-2.15, -.55, .72], [-2.15, .55, .72]], train: [[0, -.0, .55], [-2.5, -.42, .5], [-2.5, .42, .5], [-4.9, -.42, .5], [-4.9, .42, .5], [-7.3, -.42, .5], [-7.3, .42, .5], [-.9, .0, .55]] };
export const wagon = (c, k) => piste(c.course.P, c.s - k, c.u, c.h, {});
export const embarque = c => piste(c.course.P, 0, 0, 0, {}); // là où l'on monte

const plancher = (C, s, u) => { for (const o of C.obst) if (o.t === 'rampe' && s >= o.s && s <= o.s + o.l && Math.abs(u - o.u) < o.d / 2 + .3) return (s - o.s) * o.k; return 0; };
const trou = (C, s, u) => C.obst.find(o => o.t === 'trou' && s > o.s + .7 && s < o.s + o.l - .7 && u > o.u0 && u < o.u1);
export const pale = (o, u, h, t, hw) => { // une pale d'éolienne passe-t-elle là ? renvoie l'écart d'angle le plus petit, signé vers l'avenir
  const du = u - o.c * (hw + 1.4), dy = h + .9 - 4.6, a = Math.atan2(dy, du), T = 2.0944, q = ((a - o.om * t - o.ph) * Math.sign(o.om) % T + T) % T; return { avant: q / Math.abs(o.om), apres: (T - q) / Math.abs(o.om), r: Math.hypot(du, dy) };
};
// Le pilote automatique : pour les équipiers de la maquette, et si le conducteur est parti ou assommé.
export function pilote(c, t) {
  const C = c.course, r = { av: 1, u: 0, saut: false }, hw = LARGE[c.kind];
  for (const o of C.obst) {
    const d = o.s - c.s; if (d > 17 || d < -(o.l || 1.5) - 2) continue;
    if (o.t === 'rampe') { r.u = o.u; break; }
    if (o.t === 'trou') { if (o.u0 > -9 || o.u1 < 9) { r.u = o.u0 <= -hw ? (o.u1 + hw) / 2 + .3 : (o.u0 - hw) / 2 - .3; break; } continue; }
    if (o.t === 'bloc') { r.u = o.u > 0 ? o.u - 2.9 : o.u + 2.9; if (c.kind === 'train') r.u = o.u > 0 ? -1.4 : 1.4; break; }
    if (o.t === 'barre') { if (d < 5.2 && d > 1.5) r.saut = true; break; }
    if (o.t === 'eol') { if (d > 2.4 && d < 8) { const v = Math.max(5, c.vs), p = pale(o, c.u, c.h, t + (d - 2.2) / v, hw); if (p.avant < .75 || p.apres < .15) r.av = d > 5 ? .3 : -.2; } break; }
  }
  return r;
}
export function lancer(p, x, y, z, T, g) { p.vx = (x - p.x) / T; p.vz = (z - p.z) / T; p.vy = (y - p.y) / T + g * T / 2; p.vol = T; p.ground = 0; p.col = null; p.grab = null; p.coyote = 0; p.pend = 0; p.elan = p.pose = 0; p.siege = -1; }
export function place(b, i, n) { const L = Math.min(n, 4), r = i / 4 | 0, m = b.m, u = (i % 4 - (L - 1) / 2) * Math.min(1.3, (b.w - 1.4) / 4), v = n > 4 ? (r - .5) * 1.5 : 0; return [b.x + m[2] * u + m[0] * v, b.y + b.hy + .05, b.z + m[8] * u + m[6] * v]; }

export function asseoir(sim, p, c) {
  if (p.sur >= 0) sim.poser(p); const pris = new Set(sim.players.filter(q => q.siege === c.i).map(q => q.place)); let k = 0; if (p.ko > 0) k = 1; while (pris.has(k)) k++;
  Object.assign(p, { siege: c.i, place: k, grab: null, pend: 0, mantle: 0, hisse: 0, vol: 0, k: c.route, voie: null });
}
function choc(c, vs, vu) { if (c.abri > 0) return; c.abri = 1.1; c.vs = vs; c.vu = vu; c.choc = .6; }
export function rouler(sim, c, h) {
  const C = c.course, P = sim.players, hw = LARGE[c.kind], train = c.kind === 'train', E = C.dep, bord = [];
  for (const p of P) if (p.siege === c.i) bord.push(p);
  c.abri -= h; c.choc = Math.max(0, (c.choc || 0) - h);
  if (c.v === 0) { // à l'arrêt, on embarque
    c.s = DEPART[c.kind]; c.u = c.vs = c.vu = c.h = c.vh = 0; piste(C.P, 0, 0, 0, Q);
    for (const p of P) if (p.siege < 0 && p.par < 0 && !(p.vol > 0) && Math.abs(p.y - Q.y) < 1.7 && Math.abs((p.x - Q.x) * Q.tx + (p.z - Q.z) * Q.tz - 1.9) < 3 && Math.abs((p.x - Q.x) * -Q.tz + (p.z - Q.z) * Q.tx) < 3) { asseoir(sim, p, c); bord.push(p); }
    c.w8 = bord.length ? c.w8 + h : 0; if (bord.length && (bord.length >= P.length && c.w8 > .8 || c.w8 > 25)) { c.v = 1; c.w8 = 0; c.cp = c.s; }
  } else if (c.v === 1 || c.v === 4) {
    for (const p of P) if (p.siege < 0 && p.par < 0 && !(p.vol > 0) && Math.hypot(p.x - c.x, p.y - c.y - .5, p.z - c.z) < 2.1) { asseoir(sim, p, c); bord.push(p); } // un retardataire qui rattrape l'engin monte à bord
    const t = piste(C.P, c.s, 0, 0, Q), D = bord.find(p => p.place === 0), sol = plancher(C, c.s, c.u), pose = c.h <= sol + .02 && c.v === 1; let av = 0, la = 0, turbo = false;
    if (!train) { const I = D && !(D.ko > 0) ? D.in : null; if (I) { av = I.x * t.tx + I.z * t.tz; la = -I.x * t.tz + I.z * t.tx; turbo = I.run; if (Math.abs(la) < .2) la = 0; } /* la voiture suit la route toute seule, on ne tourne que pour éviter */ if (c.v === 1) c.w8 = Math.abs(av) + Math.abs(la) > .1 ? 0 : c.w8 + h; if (c.v === 1 && (!I || c.w8 > 8)) { const r = pilote(c, sim.t); av = r.av * .9; la = cl((r.u - c.u) * 1.2, -1, 1); } }
    else { let n = 0; for (const p of bord) if (!(p.ko > 0)) { la += -p.in.x * t.tz + p.in.z * t.tx; n++; } la /= n || 1; }
    // Tout le monde saute en même temps : l'engin saute.
    let js = 0, nv = 0; for (const p of bord) { if (p.ko > 0) continue; nv++; if (p.in.jump && !p.jumpHeld) p.sautT = sim.t; p.jumpHeld = p.in.jump; if (sim.t - p.sautT < .45) js++; }
    if (pose) {
      const pente = t.p, but = train ? 11.5 - pente * 9 : av > .1 ? av * (turbo ? 15.5 : 12.5) : av < -.1 ? av * 5 : 0; c.vs += cl(but - c.vs, -20 * h, (train ? 6 : 10) * h);
      c.vu += cl((train ? cl(la * 1.5, -1.45, 1.45) - c.u : la * 1.5) * 5 - c.vu, -40 * h, 40 * h);
      if (js && js >= Math.ceil(nv / 2)) { c.vh = 7; c.h += .05; for (const p of bord) p.sautT = -9; }
    }
    c.s = Math.max(1, c.s + c.vs * h); c.u += c.vu * h; const s2 = plancher(C, c.s, c.u);
    if (c.v === 1) {
      if (pose && c.vh <= 0) { const tr = trou(C, c.s, c.u); if (tr) { c.v = 4; c.w8 = 0; c.cp = Math.max(DEPART[c.kind], tr.s - 15); c.vh = 0; } else if (sol > s2 + .3) { c.vh = c.vs * C.pentes; c.h = sol; } else { c.h = s2; c.vh = 0; } } // en haut de la rampe, on décolle
      else { c.vh -= 20 * h; c.h += c.vh * h; if (c.h <= s2) { const tr = trou(C, c.s, c.u); if (tr) { c.v = 4; c.w8 = 0; c.cp = Math.max(DEPART[c.kind], tr.s - 15); } else { c.h = s2; if (c.vh < -5) c.choc = .25; c.vh = 0; } } }
      if (Math.abs(c.u) > hw - 1.05) { const nu = !train && C.nu.some(q => c.s > q[0] && c.s < q[1]); if (!nu) { c.u = Math.sign(c.u) * (hw - 1.05); c.vu = 0; } else if (Math.abs(c.u) > hw - .1) { c.v = 4; c.w8 = 0; c.cp = Math.max(DEPART[c.kind], c.s - 6); } }
      for (const o of C.obst) { const d = o.s - c.s;
        if (o.t === 'bloc' && Math.abs(d) < o.r + 1.5 && Math.abs(c.u - o.u) < o.r + (train ? .5 : .8) && c.h < o.r * 1.5) { if (train) { if (!(c.abri > 0)) o.x = 1; choc(c, 3, 0); } else { const cote = Math.abs(d) < o.r + .6; choc(c, cote ? c.vs * .6 : -5 * Math.sign(d || 1), -Math.sign(o.u || 1) * 5); if (!cote && c.vs * d > 0) c.vs = -4 * Math.sign(d); } }
        else if (o.t === 'barre' && Math.abs(d) < 1 && c.h < .55) choc(c, 3, 0);
        else if (o.t === 'eol' && Math.abs(d) < 1.7) { const p = pale(o, c.u, c.h, sim.t, hw); if (p.r < 6.4 && Math.min(p.avant, p.apres) * Math.abs(o.om) < .17) choc(c, d > -.4 ? -7 : 9, -o.c * 3); } }
      if (c.s > C.L - 1) { c.v = 2; c.w8 = 0; c.s = C.L - 1; bord.sort((a, b) => a.i - b.i).forEach((p, i) => { const q = place(C.arr, i, bord.length); assis(sim, c, p, 0); lancer(p, ...q, .75, 20 * (c.g || 1)); p.g = c.g || 1; }); c.vs = 0; }
    } else { c.vh -= 20 * h; c.h += c.vh * h; c.w8 += h; if (c.w8 > 1) { c.v = 1; c.s = c.cp; c.u = c.vu = c.vs = 0; c.h = 2.2; c.vh = 0; c.w8 = 0; c.abri = 1; for (const p of bord) p.dit = 'remorque'; } }
  } else { c.w8 += h; if (c.w8 > 4) { c.v = 0; c.w8 = 0; } }
  piste(C.P, c.s, c.u, c.h, Q); c.vx = Q.tx * c.vs; c.vz = Q.tz * c.vs; c.vy = 0; c.x = Q.x; c.y = Q.y; c.z = Q.z; c.cap = Math.atan2(Q.tx, Q.tz); c.pente = Q.p;
  for (const p of bord) if (p.siege === c.i) assis(sim, c, p, h);
}
function assis(sim, c, p, h) {
  const [a, b, y] = PLACES[c.kind][p.place] || [-1, 0, 1]; piste(c.course.P, c.s + a, c.u + b, c.h + y, Q2); if (h > 0) { p.vx = c.vx; p.vz = c.vz; p.vy = 0; }
  p.x = Q2.x; p.y = Q2.y + (c.kind === 'voiture' ? a * 0 : 0); p.z = Q2.z; p.yaw = Math.atan2(Q2.tx, Q2.tz); p.ground = .034; p.col = null; p.coyote = 0; p.k = c.route;
}
// Trampoline géant et canon : ils partent quand toute la cordée est dessus, et visent le palier d'arrivée.
export function propulser(sim, c, h) {
  const P = sim.players, L = c.lance; if (c.v === 1) { c.s = Math.max(0, c.s - h * 1.4); if (c.s <= 0) c.v = 0; return; }
  let n = 0, tot = 0; for (const p of P) { if (p.par >= 0) continue; const sur = p.ground > 0 && p.col === c; if (!(p.ko > 0)) { tot++; if (sur) n++; } }
  c.w8 = n ? c.w8 + h : 0; if (!n || !(n >= tot && c.w8 > L.att || c.w8 > 14)) return;
  c.v = 1; c.s = 1; c.w8 = 0; const g = 20 * (c.g || 1), A = L.arr, H = A.y + A.hy - (c.y + c.hy), v = Math.sqrt(2 * g * (H + 1.6)), T = (v + Math.sqrt(v * v - 2 * g * H)) / g; let i = 0;
  for (const p of P) if (p.par < 0 && Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z) < 11) { const q = place(A, i++, P.length); lancer(p, ...q, T, g); p.g = c.g || 1; p.k = c.route; p.voie = null; p.dit = 'envol'; }
}
// Bélier : sort d'un coup quand on coupe son laser, puis se replie.
export function belier(sim, c, h) {
  const x = c.x, z = c.z; if (c.v === 1) { c.s = Math.min(1, c.s + h / .34); if (c.s >= 1) { c.w8 += h; if (c.w8 > .35) { c.v = 2; c.w8 = 0; } } } else if (c.v === 2) { c.s = Math.max(0, c.s - h / 1.1); if (c.s <= 0) c.v = 0; }
  c.x = c.x0 + c.bx * c.s; c.z = c.z0 + c.bz * c.s; c.vx = cl((c.x - x) / h, -14, 14); c.vz = cl((c.z - z) / h, -14, 14); c.vy = 0;
}
export function lasers(sim) {
  for (const p of sim.players) { if (p.par >= 0 || p.siege >= 0 || p.vol > 0) continue;
    for (const c of p.near) if (c.laser) { const dx = p.x - c.x, dz = p.z - c.z, m = c.m; if (Math.abs(dx * m[0] + dz * m[6]) < .3 && Math.abs(dx * m[2] + dz * m[8]) < c.hz && c.y > p.y - .02 && c.y < p.y + 1.5) { const b = sim.cols[c.i + 1]; c.coupe = sim.t; if (b.v === 0) { b.v = 1; b.w8 = 0; p.dit = 'laser'; } } } }
}
