// Engins : voiture et train sur une piste en l'air, trampolines géants et canons, béliers déclenchés par laser, souffleries.
// Tout se calcule ici sans écran : le serveur et les joueurs font tourner le même code.
const cl = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;

// ---- piste : une ligne de points espacés d'un mètre ----
export const VOIES = [-3.45, -1.15, 1.15, 3.45]; // le milieu des quatre voies du train
export const LARGE = { voiture: 4, train: 4.7 }, DEPART = { voiture: 2.6, train: 8.4 };
export function piste(P, s, u, h, o) { // point à la distance s, décalé de u sur le côté, à la hauteur h
  const n = P.X.length - 1, q = cl(s, 0, n - .001), i = Math.floor(q), f = q - i, j = Math.min(n - 1, i + 1), T = (A, k) => A[k + 1 > n ? n : k + 1] - A[Math.max(0, k - 1)];
  let tx = mix(T(P.X, i), T(P.X, j), f), tz = mix(T(P.Z, i), T(P.Z, j), f), ty = mix(T(P.Y, i), T(P.Y, j), f) / 2; const l = Math.sqrt(tx * tx + tz * tz) || 1; tx /= l; tz /= l; const r = s - q; // au-delà des bouts, tout droit
  o.x = mix(P.X[i], P.X[i + 1], f) - tz * u + tx * r; o.y = mix(P.Y[i], P.Y[i + 1], f) + h; o.z = mix(P.Z[i], P.Z[i + 1], f) + tx * u + tz * r; o.tx = tx; o.tz = tz; o.p = ty; return o;
}
const Q = {}, Q2 = {}, V1 = {}, V2 = {};
const virage = (C, s) => { const a = piste(C.P, s - 3, 0, 0, V1), b = piste(C.P, s + 3, 0, 0, V2); return -(a.tx * b.tz - a.tz * b.tx) / 6; }; // courbure : la voiture est chassée vers l'extérieur
// Où s'assoit chacun : [en avant, sur le côté, hauteur].
const PLACES = { voiture: [[.35, -.5, .62], [.35, .5, .62], [-.75, -.55, .72], [-.75, .55, .72], [-1.5, -.55, .72], [-1.5, .55, .72], [-2.15, -.55, .72], [-2.15, .55, .72]], train: [[0, -.0, .55], [-2.5, -.42, .5], [-2.5, .42, .5], [-4.9, -.42, .5], [-4.9, .42, .5], [-7.3, -.42, .5], [-7.3, .42, .5], [-.9, .0, .55]] };
// La locomotive laisse une trace (écart et hauteur) tous les demi-mètres : chaque wagon repasse exactement là où elle est passée.
const noter = (c, s, u, h) => { const T = c.trace ||= [], a = Math.max(0, Math.floor(c.su ?? s * 2) + 1), b = Math.floor(s * 2); for (let i = a; i <= b; i++) T[i] = [u, h]; c.su = b; };
const poser = c => { const T = c.trace = []; c.su = Math.floor(c.s * 2); for (let i = 0; i <= c.su; i++) T[i] = [c.u, 0]; }; // tout le train aligné sur sa voie
const suit = (c, k, o) => { const s = c.s - k; if (k <= 0) return piste(c.course.P, s, c.u + (c.vs > 3 ? c.vu / c.vs * -k : 0), c.h, o); const q = Math.max(0, s * 2), i = Math.floor(q), f = q - i, T = c.trace || [], N = [c.u, c.h], a = T[i] || N, b = i + 1 > c.su ? N : T[i + 1] || N; return piste(c.course.P, s, mix(a[0], b[0], f), mix(a[1], b[1], f), o); };
const E1 = {}, E2 = {};
export function wagon(c, k, o = {}) { // deux essieux posés sur les rails : ils donnent la place, le cap et la pente de la caisse
  if (c.kind !== 'train') return piste(c.course.P, c.s - k, c.u, c.h, o);
  const a = suit(c, k - .85, E1), b = suit(c, k + .85, E2), x = a.x - b.x, z = a.z - b.z, l = Math.hypot(x, z) || 1; o.x = (a.x + b.x) / 2; o.y = (a.y + b.y) / 2; o.z = (a.z + b.z) / 2; o.tx = x / l; o.tz = z / l; o.p = (a.y - b.y) / l; return o;
}
export const W = [0, 2.5, 4.9, 7.3]; // recul de chaque élément du train
export const embarque = c => piste(c.course.P, c.v === 0 && c.kind === 'voiture' ? Math.max(0, (c.cp || 0) - DEPART.voiture) : 0, 0, 0, {}); // là où l'on monte

const plancher = (C, s, u) => { for (const o of C.obst) if (o.t === 'rampe' && s >= o.s && s <= o.s + o.l && Math.abs(u - o.u) < o.d / 2 + .3) return (s - o.s) * o.k; return 0; };
const trou = (C, s, u) => C.obst.find(o => o.t === 'trou' && s > o.s + .7 && s < o.s + o.l - .7 && u > o.u0 && u < o.u1);
export const pale = (o, u, h, t, hw) => { // une pale d'éolienne passe-t-elle là ? renvoie l'écart d'angle le plus petit, signé vers l'avenir
  const du = u - o.c * (hw + 1.4), dy = h + .9 - 4.6, a = Math.atan2(dy, du), T = 2.0944, q = ((a - o.om * t - o.ph) * Math.sign(o.om) % T + T) % T; return { avant: q / Math.abs(o.om), apres: (T - q) / Math.abs(o.om), r: Math.hypot(du, dy) };
};
// Une pale touche-t-elle la voiture ? On compare la pale entière à toute la carrosserie, passagers compris.
const AVANT = 2.15, ARRIERE = 3.1;
export const heurte = (o, s, u, h, t, hw) => { const d = o.s - s; if (d > AVANT || d < -ARRIERE) return false; const X = u - o.c * (hw + 1.4), Y = h - 4.6; for (let j = 0; j < 3; j++) { const a = o.om * t + o.ph + j * 2.0944, x = Math.cos(a), y = Math.sin(a); for (let r = .6; r < 7.5; r += .3) if (Math.abs(r * x - X) < 1.2 && r * y - Y > -.1 && r * y - Y < 1.9) return true; } return false; };
const passe = (o, s, u, h, t, hw, v) => { for (let q = 0; s + v * q < o.s + ARRIERE + .4; q += .06) if (heurte(o, s + v * q, u, h, t + q, hw)) return false; return true; }; // peut-on traverser à cette vitesse ?
// Le pilote automatique : pour les équipiers de la maquette, et si le conducteur est parti ou assommé.
export const glisse = (o, t) => o.a * Math.sin(o.om * t + o.ph); // un bloc qui traverse la route sans arrêt
export const libre = (C, s) => C.obst.find(o => o.f != null && o.s - s > -1.5)?.f ?? 1; // la voie dégagée au prochain rang
export function pilote(c, t) {
  const C = c.course, r = { av: 1, u: 0, saut: false }, hw = LARGE[c.kind];
  if (c.kind === 'train') { r.ln = libre(C, c.s); r.u = VOIES[r.ln]; r.saut = C.obst.some(o => o.t === 'barre' && o.s - c.s < 5.6 && o.s - c.s > 1.5); return r; }
  for (const o of C.obst) {
    const d = o.s - c.s; if (d > 24 || d < -(o.l || 1.2) - 1.5) continue; r.d = d;
    if (o.t === 'rampe') { r.u = o.u; break; }
    if (o.v != null) { r.u = o.v; break; } // le passage prévu
    if (o.t === 'trou') { if (o.u0 > -9 || o.u1 < 9) { r.u = o.u0 <= -hw ? (o.u1 + hw) / 2 + .3 : (o.u0 - hw) / 2 - .3; break; } continue; }
    if (o.t === 'bloc') { r.u = o.u > 0 ? o.u - 2.95 : o.u + 2.95; break; }
    if (o.t === 'glisse') { if (d < -2.6) continue; const w = q => glisse(o, t + Math.max(0, d + q) / Math.max(4, c.vs)), a = w(-1), b = w(3), m = (a + b) / 2; r.u = m > 0 ? -2.75 : 2.75; if (d > 2.9 && d < 9 && Math.min(Math.abs(a - r.u), Math.abs(b - r.u)) < 2.9) r.av = d < 4.5 ? -.2 : .2; break; }
    if (o.t === 'eol') { r.u = -o.c * 2.6; if (d > AVANT + .1 && d < 10) { const v = Math.max(6, c.vs), ok = passe(o, c.s, r.u, 0, t, hw, v + 1.5) && passe(o, c.s, r.u, 0, t, hw, v + 3); if (!ok) r.av = d > 6 ? .35 : d > 3.4 ? .1 : -.3; } break; }
  }
  return r;
}
const EMPATTEMENT = 2.3, braque = v => .8 / (1 + .012 * v * v); // plus on va vite, moins on peut braquer
// Conduite automatique : vise un point plus loin sur la route, et contrebraque dans les virages.
export function volant(c, t) {
  const r = pilote(c, t), e = cl(r.u - c.u, -5, 5), v = Math.max(3, Math.abs(c.vs)), a = cl(Math.atan2(e, 2.6 + v * .3) - c.phi, -1.2, 1.2), m = braque(v), vise = q => cl(EMPATTEMENT * (q * 5 / v - virage(c.course, c.s)) / m, -1, 1);
  if (c.rec > t && Math.abs(c.u) < 3) return { av: -1, la: cl(-(cl(e * .2, -.4, .4) - c.phi) * 4, -1, 1) }; // après un choc de face : reculer en remettant le nez dans l'axe
  const d = r.d ?? 99, serre = Math.abs(e) > .5 || Math.abs(a) > .25; return { av: r.av < 0 ? r.av : Math.min(r.av, serre ? (d < 9 ? .4 : d < 15 ? .6 : .8) : .95), la: vise(a) };
}
export function lancer(p, x, y, z, T, g) { p.vx = (x - p.x) / T; p.vz = (z - p.z) / T; p.vy = (y - p.y) / T + g * T / 2; p.vol = T; p.ground = 0; p.col = null; p.grab = null; p.coyote = 0; p.pend = 0; p.elan = p.pose = 0; p.siege = -1; }
export function place(b, i, n) { const L = Math.min(n, 4), r = i / 4 | 0, m = b.m, u = (i % 4 - (L - 1) / 2) * Math.min(1.3, (b.w - 1.4) / 4), v = n > 4 ? (r - .5) * 1.5 : 0; return [b.x + m[2] * u + m[0] * v, b.y + b.hy + .05, b.z + m[8] * u + m[6] * v]; }

export function asseoir(sim, p, c) {
  if (p.sur >= 0) sim.poser(p); const pris = new Set(sim.players.filter(q => q.siege === c.i).map(q => q.place)); let k = 0; if (p.ko > 0) k = 1; while (pris.has(k)) k++;
  if (k > 0 && !p.robot && !(p.ko > 0)) { const q = sim.players.find(q => q.siege === c.i && q.place === 0 && q.robot); if (q) { q.place = k; k = 0; } } // le volant revient au joueur, pas à l'équipier piloté
  Object.assign(p, { siege: c.i, place: k, pret: false, grab: null, pend: 0, mantle: 0, hisse: 0, vol: 0, k: c.route, voie: null });
}
// La voiture tape un bloc : elle reste dehors, rebondit de face, ripe de côté.
function cogner(c, d, e, r) { const ps = r + 1.5 - Math.abs(d), pu = r + .8 - Math.abs(e), av = c.abri <= 0; if (pu < ps) { const q = Math.sign(e || 1); c.u += q * pu; if (av) choc(c, c.vs * .75, q * 4); } else { const q = Math.sign(d || 1); c.s -= q * ps; if (av) { choc(c, -c.vs * .4, 0); c.rec = -1; } else if (c.vs * Math.cos(c.phi) * q > 0) c.vs = 0; } }
function choc(c, vs, vu) { if (c.abri > 0) return; c.abri = 1.1; c.vs = vs; c.vu = vu; c.choc = .6; }
// Sortie de route : tout le monde saute de l'engin et tombe avec lui.
export const SAUT = -11.5, seuil = c => c.kind === 'voiture' && fond(c.course, c.s, c.u) ? -6 : SAUT; // la profondeur à partir de laquelle on peut sauter de la voiture qui tombe : sous un trou de la route, il n'y a que trois petits panneaux
// La voiture quitte la route : tout le monde reste à bord, et chacun saute quand il veut pour s'accrocher au mur le plus proche.
function sortir(c) { c.v = 4; c.w8 = 0; c.vh = Math.min(0, c.vh); c.vs *= .6; }
const fond = (C, s, u) => C.obst.find(o => o.t === 'trou' && s > o.s && s < o.s + o.l + .5 && u > o.u0 - .8 && u < o.u1 + .8);
function dehors(c, p, t) { const I = p.in, q = Math.hypot(I.x, I.z), T = fond(c.course, c.s, c.u), k = T ? 0 : -Math.sign(c.u), mx = T ? t.tx : -t.tz * k, mz = T ? t.tz : t.tx * k, F = T && c.kind === 'voiture' ? cl((T.s + T.l - c.s) / .42, 6.5, 17) : 6.5; // sans direction, on part tout seul vers le mur
  Object.assign(p, { siege: -1, ground: 0, col: null, coyote: 0, vol: 0, noGrab: 0, pend: 0, jumpHeld: true, vx: (q > .3 ? I.x / q : mx) * F, vy: 1, vz: (q > .3 ? I.z / q : mz) * F, k: c.route }); }
// Un endroit dégagé un peu plus loin, où une autre voiture attendra la cordée.
function relais(c) { const C = c.course, T = fond(C, c.s, c.u); for (let s = T ? T.s + T.l + 4.5 : c.s + 2; s < C.L - 14; s++) if (!C.obst.some(o => o.t !== 'rang' && o.s < s + 6 && o.s + (o.l || 1) > s - 3.5)) return s; return 0; }
// Personne n'a sauté : au fond, tout le monde est éjecté vers la tour.
function ejecter(sim, c, bord) { const m = c.vs * .8; for (const p of bord) { assis(sim, c, p, 0); const r = Math.hypot(Q2.x, Q2.z) || 1; // éjectés vers la tour : ils retombent sur ce qu'il y a plus bas
    Object.assign(p, { siege: -1, ground: 0, col: null, coyote: 0, vol: .85, vx: Q2.tx * m * .3 - Q2.x / r * 12, vy: 5, vz: Q2.tz * m * .3 - Q2.z / r * 12, dit: 'sortie' }); } }
// Le train percute quelque chose : il déraille, la cordée est jetée sur les rails juste derrière et continue à pied.
function derailler(sim, c, bord) { c.v = 5; c.w8 = 0; c.vs = c.vu = c.vh = c.h = 0; bord.sort((a, b) => a.i - b.i).forEach((p, i) => { assis(sim, c, p, 0); const o = suit(c, 1.6 + i * .9, {}); lancer(p, o.x, o.y + .05, o.z, .7, 20 * (c.g || 1)); p.g = c.g || 1; p.k = c.route; p.voie = null; p.dit = 'crash'; }); }
// La voiture rentre dans un bloc : tout le monde passe par-dessus le pare-brise. L'épave reste là, une autre voiture attend plus loin.
function projeter(sim, c, bord, t) { const v = Math.max(7, c.vs * .85), k = c.u > 0 ? -1 : 1; c.v = 5; c.w8 = 0; c.cp = relais(c); c.vs = c.vu = c.vh = 0; c.choc = .9; for (const p of bord) { assis(sim, c, p, 0); const w = k * .8 + ((p.i % 3) - 1) * 1.1; Object.assign(p, { siege: -1, ground: 0, col: null, coyote: 0, vol: 0, pend: 0, jumpHeld: true, x: p.x, y: p.y + .5, vx: t.tx * v - t.tz * w, vy: 7.6, vz: t.tz * v + t.tx * w, sonne: 1.1, noGrab: .9, g: c.g || 1, k: c.route, voie: null, dit: 'choc' }); } }
const EPAVE = 14; // l'épave reste sur les rails un moment, puis un autre train attend en gare
export function rouler(sim, c, h) {
  const C = c.course, P = sim.players, hw = LARGE[c.kind], train = c.kind === 'train', E = C.dep, bord = [];
  for (const p of P) if (p.siege === c.i) bord.push(p);
  c.abri -= h; c.phi ||= 0; c.st ||= 0; c.choc = Math.max(0, (c.choc || 0) - h);
  if (c.v === 0) { // à l'arrêt, on embarque
    c.s = train ? DEPART.train : Math.max(DEPART.voiture, c.cp || 0); c.u = c.vs = c.vu = c.h = c.vh = c.phi = c.st = c.rec = 0; c.ln = 1; if (train) { c.u = VOIES[1]; poser(c); } piste(C.P, c.s - DEPART[c.kind], 0, 0, Q);
    if (!train && c.cp > DEPART.voiture) { c.vide = P.some(p => Math.abs(p.y - Q.y) < 16 && Math.hypot(p.x - Q.x, p.z - Q.z) < 34) ? 0 : (c.vide || 0) + h; if (c.vide > 2) c.cp = c.vide = 0; } // plus personne ici : elle retourne au départ
    for (const p of P) if (p.siege < 0 && p.par < 0 && !(p.vol > 0) && Math.abs(p.y - Q.y) < 1.7 && Math.abs((p.x - Q.x) * Q.tx + (p.z - Q.z) * Q.tz - 1.9) < 3 && Math.abs((p.x - Q.x) * -Q.tz + (p.z - Q.z) * Q.tx) < 3) { asseoir(sim, p, c); bord.push(p); }
    // On part dès qu'un joueur à bord avance, où qu'il soit assis. Ceux qui sont restés à quai suivent au bout de la chaîne.
    let part = false; for (const p of bord) { const f = p.in.x * Q.tx + p.in.z * Q.tz > .4; p.av = f && !p.robot && !(p.ko > 0) ? (p.av || 0) + h : 0; if (p.av > .35 && !part) { part = true; const D = bord.find(q => q.place === 0); if (!train && D && D !== p && (D.robot || D.ko > 0 || !(D.av > 0))) { D.place = p.place; p.place = 0; } } }
    c.w8 = bord.length ? c.w8 + h : 0; if (bord.length && (part || bord.length >= P.length && c.w8 > .8 || c.w8 > 25)) { c.v = 1; c.w8 = 0; for (const p of bord) p.av = 0; }
  } else if (c.v === 1 || c.v === 4) {
    if (c.v === 1) for (const p of P) if (p.siege < 0 && p.par < 0 && !(p.vol > 0) && (Math.hypot(p.x - c.x, p.y - c.y - .5, p.z - c.z) < 2.1 || [P[p.i - 1], P[p.i + 1]].some(q => q?.siege === c.i && Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) < 1.75))) { asseoir(sim, p, c); bord.push(p); } // un retardataire qui rattrape l'engin monte à bord
    const t = piste(C.P, c.s, 0, 0, Q), D = bord.find(p => p.place === 0), gens = bord.some(p => !p.robot), sol = plancher(C, c.s, c.u), pose = c.h <= sol + .02 && c.v === 1; let av = 0, la = 0, turbo = false;
    if (!train) { const I = D && !(D.ko > 0) ? D.in : null, cf = Math.cos(c.phi), sf = Math.sin(c.phi), hx = t.tx * cf - t.tz * sf, hz = t.tz * cf + t.tx * sf; if (I) { const f = D.robot ? 1 : 1.42; av = cl((I.x * hx + I.z * hz) * f, -1, 1); la = cl((-I.x * hz + I.z * hx) * f, -1, 1); turbo = I.run; if (Math.abs(la) < .2) la = 0; } // le volant se lit par rapport à la voiture
      if (c.rec === -1) c.rec = sim.t + 1.3; if (c.v === 1) c.w8 = Math.abs(av) + Math.abs(la) > .1 ? 0 : c.w8 + h; if (c.v === 1 && (!I || c.w8 > (D.robot ? 8 : 25))) { const r = volant(c, sim.t); av = r.av; la = r.la; } }
    else { let n = 0; for (const p of bord) if (!(p.ko > 0) && !(gens && p.robot)) { la += -p.in.x * t.tz + p.in.z * t.tx; n++; } la = cl(la / Math.max(1, n / 2), -1, 1); if (Math.abs(la) < .35) c.lb = 0; else if (c.v === 1 && !(c.lb > sim.t)) { const g = c.ln + Math.sign(la); if (c.lb === 0 || !c.lb || g >= 0 && g <= 3) { c.ln = g; c.lb = sim.t + .34; } } } // la moitié des joueurs suffit. Touche maintenue, on s'arrête au bord ; un appui de plus et on quitte les rails
    // Tout le monde saute en même temps : le train saute. La voiture, elle, ne décolle que sur une rampe.
    let js = 0, nv = 0; if (c.v === 1) for (const p of bord) { if (p.ko > 0 || gens && p.robot) continue; nv++; if (p.in.jump && !p.jumpHeld) p.sautT = sim.t; p.jumpHeld = p.in.jump; if (sim.t - p.sautT < .45) js++; }
    if (pose) {
      const pente = t.p, but = train ? 13 - pente * 9 : av > .1 ? av * (turbo ? 16 : 11.5) : av < -.1 ? (c.vs > 1 ? 0 : av * 4.5) : 0; c.vs += cl(but - c.vs, (train || av < -.1 ? -20 : -6) * h, (train ? 6 : 9) * h);
      if (train && js && js >= Math.ceil(nv / 2)) { c.vh = 7; c.h += .05; for (const p of bord) p.sautT = -9; }
    }
    if (train && c.v === 1) c.vu += cl(cl((-3.45 + 2.3 * c.ln - c.u) * 7, -8, 8) - c.vu, -60 * h, 60 * h);
    if (!train) { // comme une vraie voiture : les roues braquent, et c'est en avançant qu'elle tourne
      c.st += cl(la * braque(c.vs) - c.st, -4.5 * h, 4.5 * h); c.phi += ((pose ? c.vs / EMPATTEMENT * c.st : 0) + virage(C, c.s) * c.vs * Math.cos(c.phi)) * h; if (c.phi > 3.1416) c.phi -= 6.2832; else if (c.phi < -3.1416) c.phi += 6.2832; c.vu -= c.vu * 5 * h; }
    c.s = Math.max(1, c.s + c.vs * Math.cos(c.phi) * h); c.u += (c.vu + (train ? 0 : c.vs * Math.sin(c.phi))) * h; const s2 = plancher(C, c.s, c.u);
    if (c.v === 1) {
      if (pose && c.vh <= 0) { const tr = trou(C, c.s, c.u); if (tr) { sortir(c); } else if (sol > s2 + .3) { c.vh = c.vs * C.pentes; c.h = sol; } else { c.h = s2; c.vh = 0; } } // en haut de la rampe, on décolle
      else { c.vh -= 20 * h; c.h += c.vh * h; if (c.h <= s2) { const tr = trou(C, c.s, c.u); if (tr) { sortir(c); } else { c.h = s2; if (c.vh < -5) c.choc = .25; c.vh = 0; } } }
      if (c.v === 1 && Math.abs(c.u) > hw - .1) sortir(c); // pas de barrière : on tombe
      if (c.v === 1) for (const o of C.obst) { const d = o.s - c.s;
        if (o.t === 'wagon') { if (Math.abs(d) < o.l / 2 + 1.3 && Math.abs(c.u - o.u) < 1.5 && c.h < 2.4) { derailler(sim, c, bord); break; } continue; }
        const ou = o.t === 'glisse' ? glisse(o, sim.t) : o.u; if ((o.t === 'bloc' || o.t === 'glisse') && Math.abs(d) < o.r + 1.5 && Math.abs(c.u - ou) < o.r + (train ? .5 : .8) && c.h < o.r * 1.5) { if (train) { derailler(sim, c, bord); break; } else if (c.abri <= 0 && (o.t === 'glisse' ? c.vs > 1 : c.vs * Math.cos(c.phi) * Math.sign(d) > 4.2 && o.r + .8 - Math.abs(c.u - ou) > .22)) { projeter(sim, c, bord, t); break; } else cogner(c, d, c.u - ou, o.r); }
        else if (o.t === 'barre' && Math.abs(d) < 1 && c.h < .55) { derailler(sim, c, bord); break; }
        else if (o.t === 'eol' && c.abri <= 0) { if (heurte(o, c.s, c.u, c.h, sim.t, hw)) { c.abri = 1.1; c.vu = -o.c * 32; c.vh = 4.2; c.h += .08; c.choc = .6; } } }
      if (c.v === 1 && c.s > C.L - 1) { c.v = 2; c.w8 = 0; c.cp = 0; c.s = C.L - 1; bord.sort((a, b) => a.i - b.i).forEach((p, i) => { const q = place(C.arr, i, bord.length); assis(sim, c, p, 0); lancer(p, ...q, .75, 20 * (c.g || 1)); p.g = c.g || 1; }); c.vs = 0; }
    } else if (c.v === 4) { // elle tombe profond avant qu'on puisse sauter : on attrape le bas du mur, et il faut tout remonter
      c.vh = Math.max(-13, c.vh - 18 * h); c.h += c.vh * h; c.w8 += h; const T = fond(C, c.s, c.u); if (T) { const m = T.s + T.l - 2.1; const a = Math.max(T.u0, -hw) + 1, b = Math.min(T.u1, hw) - 1; if (c.s > m) { c.s = Math.max(m, c.s - 6 * h); c.vs = 0; } else c.vs += cl((m - c.s) / Math.max(.2, (c.h - seuil(c)) / 11) - c.vs, -5 * h, 5 * h); c.u += (cl(c.u, Math.min(a, (a + b) / 2), Math.max(b, (a + b) / 2)) - c.u) * 3 * h; } /* elle garde son élan et pique du nez, à peine guidée vers le mur : il reste à portée d'un saut */ else { c.u = cl(c.u, -hw - 2, hw + 2); c.vs *= 1 - 2 * h; }
      for (const p of bord) { const I = p.in, tenu = [P[p.i - 1], P[p.i + 1]].some(q => q && q.siege < 0 && (q.grab || q.ground > 0) && Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) > sim.lmax - .5); /* un voisin accroché l'arrache de son siège */ if (c.h < seuil(c) && !(p.ko > 0) && (I.jump && !p.jumpHeld || I.grab && c.h < seuil(c) - .8) || tenu) { dehors(c, p, t); if (tenu) { p.vx = p.vz = 0; p.vy = -1; } } p.jumpHeld = I.jump; }
      const R = bord.filter(p => p.siege === c.i); if (c.h < -20.5 || !R.length && c.w8 > 2.6) { c.cp = relais(c); if (R.length) ejecter(sim, c, R); c.v = 2; c.w8 = 0; c.vs = c.vu = 0; } }
  } else if (c.v === 5) { c.w8 += h; if (c.w8 > (train ? EPAVE : 2.6)) { c.v = 0; c.w8 = 0; }
  } else { c.w8 += h; if (c.w8 > (c.cp > 3 ? 1.5 : 4)) { c.v = 0; c.w8 = 0; } }
  if (train) noter(c, c.s, c.u, c.h); piste(C.P, c.s, c.u, c.h, Q); { const f = Math.cos(c.phi), g = Math.sin(c.phi), x = Q.tx * f - Q.tz * g; Q.tz = Q.tz * f + Q.tx * g; Q.tx = x; } c.vx = Q.tx * c.vs; c.vz = Q.tz * c.vs; c.vy = 0; c.x = Q.x; c.y = Q.y; c.z = Q.z; c.cap = Math.atan2(Q.tx, Q.tz); c.pente = Q.p - nez(c);
  for (const p of bord) if (p.siege === c.i) assis(sim, c, p, h);
}
const nez = c => c.v === 4 && c.kind === 'voiture' ? Math.min(.75, -c.h * .13) : 0; // les roues avant tombent les premières
export function assis(sim, c, p, h) {
  const [a, b, y] = PLACES[c.kind][p.place] || [-1, 0, 1]; if (c.kind === 'train') { let k = 0; for (const w of W) if (Math.abs(w + a) < 1) k = w; wagon(c, k, Q2); const e = a + k, tx = Q2.tx, tz = Q2.tz; Q2.x += tx * e - tz * b; Q2.z += tz * e + tx * b; Q2.y += y + Q2.p * e; } else { piste(c.course.P, c.s, c.u, c.h + y, Q2); Q2.p -= nez(c); const f = Math.cos(c.phi), g = Math.sin(c.phi), tx = Q2.tx * f - Q2.tz * g, tz = Q2.tz * f + Q2.tx * g; Q2.x += tx * a - tz * b; Q2.z += tz * a + tx * b; Q2.y += Q2.p * f * a; Q2.tx = tx; Q2.tz = tz; } if (h > 0) { p.vx = c.vx; p.vz = c.vz; p.vy = 0; }
  p.x = Q2.x; p.y = Q2.y; p.z = Q2.z; p.yaw = Math.atan2(Q2.tx, Q2.tz); p.ground = .034; p.col = null; p.coyote = 0; p.k = c.route;
}
// Le trampoline géant ne vise rien et n'attend personne : dès que quelqu'un retombe dessus (ou y appuie sur Espace), la toile
// se creuse, puis lance tous ceux qui ont sauté avec lui, chacun dans la direction de ses touches. Les autres les retiennent par la chaîne.
function trampoline(sim, c, h) {
  const P = sim.players, L = c.lance; if (c.v === 1) { c.s = Math.max(0, c.s - h * 1.4); if (c.s <= 0) c.v = 0; }
  for (const p of P) { if (!(p.ground > 0 && p.col === c) || p.par >= 0 || p.ko > 0 || p.sonne > 0) { p.arme = 0; if (!(p.ground > 0 && p.col === c)) p.toile = 0; continue; } const neuf = !p.toile; p.toile = 1; if (neuf || p.in.jump && !p.jumpHeld) { p.arme = 1; if (c.v !== 2) { c.v = 2; c.w8 = 0; } } }
  if (c.v !== 2) return; c.w8 += h; c.s = Math.min(1, c.w8 / L.att); if (c.w8 < L.att) return;
  c.v = 1; c.s = 1; c.w8 = 0; const g = 20 * (c.g || 1), A = L.arr, H = A.y + A.hy - c.y - c.hy, v = Math.sqrt(2 * g * (H + L.mg)), T = (v + Math.sqrt(v * v - 2 * g * H)) / g;
  for (const p of P) if (p.arme > 0) { const m = Math.hypot(p.in.x, p.in.z) || 1, k = m > .1 ? Math.hypot(A.x - p.x, A.z - p.z) / T / m : 0; Object.assign(p, { arme: 0, toile: 0, vx: p.in.x * k, vz: p.in.z * k, vy: v, envol: T + .4, ground: 0, col: null, grab: null, coyote: 0, pend: 0, elan: 0, pose: 0, g: c.g || 1, k: c.route, voie: null, dit: 'envol' }); }
}
// Le canon : on tombe dans le fût, on vise avec les touches de direction, et Espace fait feu. v : 0 vide, 2 on vise, 1 il vient de tirer.
// Pendant la visée, c.s est la distance visée (part de L.R) et c.w8 sa direction.
export const cible = c => { const d = c.s * c.lance.R; return [c.x + Math.cos(c.w8) * d, c.z + Math.sin(c.w8) * d]; };
export function propulser(sim, c, h) {
  if (c.kind === 'catapulte') return trampoline(sim, c, h); const P = sim.players, L = c.lance, A = L.arr; if (c.v === 1) { c.s = Math.max(0, c.s - h * 1.4); if (c.s <= 0) c.v = c.w8 = 0; return; }
  for (const p of P) if (p.siege < 0 && p.par < 0 && !(p.vol > 0) && !(p.ko > 0) && p.ground > 0 && p.col === c && Math.hypot(p.x - c.x, p.z - c.z) < 1.7) { asseoir(sim, p, c); p.feu = 1; if (c.v === 0) { c.v = 2; c.w8 = Math.atan2(A.z - c.z, A.x - c.x) + (c.i % 2 ? .9 : -.9); c.s = .5; } }
  const B = P.filter(p => p.siege === c.i); if (!B.length) { c.v = c.s = c.w8 = 0; return; }
  let x = 0, z = 0, feu = false; const M = B.filter(p => !p.robot); for (const p of M.length ? M : B) { x += p.in.x; z += p.in.z; if (p.in.jump && !p.feu) feu = true; } for (const p of B) { p.feu = p.in.jump ? 1 : 0; p.tC = (p.tC || 0) + h; } // tous ceux qui sont dedans visent ensemble
  const m = Math.hypot(x, z); if (m > .1) { const f = Math.min(1, m) / m * 7.5 * h, q = cible(c), a = q[0] - c.x + x * f, b = q[1] - c.z + z * f; c.s = Math.min(1, Math.hypot(a, b) / L.R); c.w8 = Math.atan2(b, a); }
  const q = cible(c), a = Math.cos(c.w8) * c.s, b = Math.sin(c.w8) * c.s; for (const p of B) { const n = p.place, r = n ? .72 : 0, t = n * 2.4; p.x = c.x + a * .45 + Math.cos(t) * r; p.z = c.z + b * .45 + Math.sin(t) * r; p.y = c.y + c.hy + 1 + (n % 2) * .12; p.vx = p.vy = p.vz = 0; p.yaw = Math.atan2(a, b); p.ground = .034; p.col = null; p.coyote = 0; p.k = c.route; p.voie = c.voie || null; }
  if (!feu || sim.client) return;
  c.v = 1; c.s = 1; const g = 20 * (c.g || 1), H = A.y + A.hy - (c.y + c.hy), v = Math.sqrt(2 * g * (H + L.mg)), T = (v + Math.sqrt(v * v - 2 * g * H)) / g;
  for (const p of B) { const i = p.place, l = Math.min(4, B.length), u = (i % 4 - (l - 1) / 2) * 1.1, w = B.length > 4 ? ((i / 4 | 0) - .5) * 1.4 : 0; lancer(p, q[0] + A.m[2] * u + A.m[0] * w, A.y + A.hy + .05, q[1] + A.m[8] * u + A.m[6] * w, T, g); p.g = c.g || 1; p.k = c.route; p.voie = null; p.dit = 'envol'; }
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

export const tenue = n => 1 + .55 * n; // une planche fendue tient plus longtemps quand la cordée est longue
// Mécaniques qui répondent au poids et aux pas : bascule, cages à contrepoids, planches qui lâchent.
export function rouages(sim, c, h) {
  const P = sim.players, dessus = c => P.filter(p => p.par < 0 && (p.ground > 0 && p.col === c || c.roc && p.grab?.c === c)), y = c.y;
  if (c.balance) { const L = dessus(c); if (c.ux == null) { c.ux = Math.cos(c.yaw); c.uz = -Math.sin(c.yaw); } let q = 0; for (const p of L) q += (p.x - c.x) * c.ux + (p.z - c.z) * c.uz;
    c.v += (L.length ? -q * 1.15 / (1 + L.length * .5) : (.22 - c.s) * 3) * h; c.v -= c.v * 2.2 * h; c.v = cl(c.v, -.8, .8); c.s += c.v * h; if (Math.abs(c.s) > .27) { c.s = Math.sign(c.s) * .27; c.v = 0; }
    const a = Math.cos(c.s), b = Math.sin(c.s), C = Math.cos(c.yaw), S = Math.sin(c.yaw), m = c.m; m[0] = C * a; m[1] = -C * b; m[2] = S; m[3] = b; m[4] = a; m[5] = 0; m[6] = -S * a; m[7] = S * b; m[8] = C; c.wl = c.v; return; }
  if (c.duo) { const B = c.duo, a = dessus(c).length, b = dessus(B).length; const t = cl((a - b) / Math.max(2, P.length), -1, 1); // une vraie balance : la plus lourde descend et y reste, à poids égal elles se mettent à niveau
    c.v += ((t - c.s) * 3.4 - c.v * 2.6) * h; c.s = cl(c.s + c.v * h, -1, 1); if (!a && !b && Math.abs(c.s) + Math.abs(c.v) < .004) c.s = c.v = c.w8 = 0;
    const yb = B.y; c.y = c.y0 - c.mv.y * c.s; B.y = B.y0 + c.mv.y * c.s; c.vy = (c.y - y) / h; B.vy = (B.y - yb) / h; for (const q of [c, B]) if (Math.abs(q.vy) > 20) q.vy = 0; return; }
  // planche : elle tremble dès qu'on marche dessus, lâche, puis se remet en place
  if (c.v === 0) { if (dessus(c).length) { c.v = 1; c.w8 = 0; } return; }
  c.w8 += h; if (c.v === 1) { if (c.w8 > (c.piege ? .02 : c.pourri ? .5 : tenue(P.length))) { c.v = 2; c.w8 = 0; if (c.roc) for (const p of P) if (p.grab?.c === c) { p.grab = null; p.noGrab = .4; p.dit = 'lache'; } } } else { c.s = Math.min(14, (c.piege ? 16 : 9) * c.w8 * c.w8); if (c.w8 > 2.2) { c.v = c.s = c.w8 = 0; } }
  c.y = c.y0 - c.s; c.vy = c.v === 2 ? Math.max(-18, (c.y - y) / h) : 0; if (c.vy > 0) c.vy = 0;
}
