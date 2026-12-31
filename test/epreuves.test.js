import { asseoir } from '../maquette/engins.js';
import test from 'node:test'; import assert from 'node:assert/strict';
import { TOUR, lieux } from '../maquette/atelier.js'; import { NOUVEAUX, lueur } from '../maquette/nouveaux.js'; import { allume } from '../maquette/defis.js';
import { Sim, brain, rank } from '../maquette/sim.js'; import { build, poserSur } from '../maquette/level.js'; import { Salle } from '../serveur/salle.js'; import { Ligne } from '../maquette/enligne.js';
const lv = build(), R = lv.route, trouve = k => R.findIndex(r => r.c.kind === k);
const jouer = (k, n, fin, max = 60, pas = () => { }) => { const s = new Sim(lv.cols, n, poserSur(lv, k), 5, lv); s.choix = 0; s.players.forEach(p => p.k = k); for (let t = 0; t < max * 60; t++) { s.players.forEach((p, i) => brain(s, i, 0, R, true)); s.step(1 / 60); pas(s); if (fin(s)) return s; } return null; };

test('voiture, train, trampoline géant et canon montent toute la cordée au palier suivant', () => {
  for (const kind of ['voiture', 'train', 'catapulte', 'canon']) for (const n of [2, 8]) {
    const L = lv.cols.filter(c => c.kind === kind).slice(0, 3).map(c => c.route); assert.equal(L.length, 3); // conduire n'est pas gagné d'avance : une route sur trois suffit, comme pour le saut à huit sur le trampoline géant ; tout le reste doit toujours réussir
    const ok = L.filter(k => { const haut = R[k + 1].top; assert.ok(haut - R[k - 1].top > 18); const la = new Set(); return jouer(k - 1, n, s => { for (const p of s.players) if (p.ground > 0 && p.siege < 0 && p.y > haut - .5) la.add(p.i); return la.size === n; }, 75); }).length; assert.ok(ok >= (kind === 'voiture' || kind === 'catapulte' ? 1 : 3), `${kind} à ${n} : ${ok} sur 3`);
  }
});
test('sans personne au volant, la voiture finit quand même la route', () => {
  const k = trouve('voiture'), s = new Sim(lv.cols, 2, poserSur(lv, k - 1), 5, lv), c = R[k].c; s.players.forEach(p => p.k = k - 1); let t = 0;
  for (; t < 9000 && c.v !== 2; t++) { s.players.forEach((p, i) => { if (p.siege < 0) brain(s, i, 0, R, true); else Object.assign(p.in, { x: 0, z: 0, jump: false }); }); s.step(1 / 60); } assert.equal(c.v, 2);
});
// Une cordée conduite par des joueurs : `mains(p, c)` tient les commandes à bord, les robots font le reste à pied.
const conduire = (c, n, max, mains, fin) => { const k = c.route, s = new Sim(lv.cols, n, poserSur(lv, k - 1), 5, lv); s.players.forEach(p => p.k = k - 1); let mene = true; const vus = new Set(); for (let t = 0; t < max * 60; t++) { s.players.forEach((p, i) => { brain(s, i, 0, R, true); if (mene && p.siege >= 0 && c.s > 25) { p.robot = false; Object.assign(p.in, { x: 0, z: 0, jump: false, run: false }, mains(p, c)); } }); s.step(1 / 60); vus.add(c.v); if (c.v >= 4) mene = false; if (fin(s, vus)) return { s, vus }; } return { s, vus, rate: true }; };
const arrives = k => s => s.players.every(p => rank(p) > k && p.ground > 0 && p.siege < 0);
test('aucune barrière : qui ne tourne pas quitte la route, toute la cordée tombe et retombe sur une plateforme', () => {
  let n = 0; for (const c of lv.cols.filter(c => c.kind === 'voiture').slice(0, 6)) { let bas = 0; const r = conduire(c, 3, 60, (p, c) => ({ x: Math.sin(c.cap), z: Math.cos(c.cap), run: true }), (s, vus) => { if (vus.has(4)) bas = Math.max(bas, R[c.route - 1].top - Math.min(...s.players.map(p => p.y))); return vus.has(4) && c.v !== 4 && s.players.every(p => p.ground > 0 || p.pend > .3 || p.grab); }); if (r.vus.has(5) && !r.vus.has(4)) continue; /* un bloc l'a arrêtée avant */ n++; assert.ok(r.vus.has(4), 'elle doit pouvoir tomber'); assert.ok(!r.rate, 'la cordée se rattrape'); assert.ok(bas < 250, `perdu ${bas.toFixed(0)} m`); } assert.ok(n >= 2);
});
test('au premier obstacle le train déraille, et la cordée finit à pied sur les rails', () => {
  let vu = 0; for (const c of lv.cols.filter(c => c.kind === 'train').slice(0, 3)) for (const n of [2, 4]) { const r = conduire(c, n, 150, () => ({}), (s, vus) => vus.has(5) && arrives(c.route)(s)); if (!r.vus.has(5)) continue; /* il est sorti par un trou */ vu++; assert.ok(!r.rate, `la cordée à ${n} doit arriver à pied`); } assert.ok(vu >= 4, 'il doit dérailler');
});
test('à bord du train, le joueur choisit la voie et les robots ne s’en mêlent pas', () => {
  const c = lv.cols.find(c => c.kind === 'train'), k = c.route, s = new Sim(lv.cols, 4, poserSur(lv, k - 1), 5, lv); s.players.forEach(p => p.k = k - 1); let ln = null, n = 0;
  for (let t = 0; t < 3600 && n < 90; t++) { s.players.forEach((p, i) => { brain(s, i, 0, R, true); if (i === 0 && p.siege >= 0) { p.robot = false; Object.assign(p.in, { x: 0, z: 0, jump: false }); } }); s.step(1 / 60); if (c.v === 1) { ln ??= c.ln; n++; assert.equal(c.ln, ln); } } assert.equal(n, 90);
});
test('les rondins tournent : qui ne bouge pas est emporté sur le côté', () => {
  const c = lv.cols.find(c => c.tronc), s = new Sim(lv.cols, 2, i => [c.x + i * .5 * c.m[0], c.y + c.r + .6, c.z + i * .5 * c.m[6], 0], 5, lv); let d = 0; for (let t = 0; t < 150; t++) { s.step(1 / 60); const p = s.players[0]; d = Math.max(d, ((p.x - c.x) * c.sx + (p.z - c.z) * c.sz) * Math.sign(c.sens)); } assert.ok(d > .8, `emporté de ${d.toFixed(2)} m`);
});
test('couper un laser fait partir le gant, qui pousse', () => {
  const l = lv.cols.find(c => c.laser && !c.mv.y), g = lv.cols[lv.cols.indexOf(l) + 1], s = new Sim(lv.cols, 2, i => [l.x0 ?? l.x, (l.y0 ?? l.y) - .5, (l.z0 ?? l.z) + i * .8, 0], 5, lv); let max = 0; for (let t = 0; t < 90; t++) { s.step(1 / 60); max = Math.max(max, g.s); } assert.ok(max > .9); assert.ok(g.s < .5);
});
test('en ligne, chacun voit la voiture au même endroit, et un nouveau venu monte à bord', () => {
  const k = trouve('voiture'), S = new Salle('TEST', null, build()); S.k = k - 1; const boite = [], ws = { readyState: 1, bufferedAmount: 0, send: m => boite.push(JSON.parse(m)) }; for (const nom of ['a', 'b']) S.entrer({ nom, ws: nom === 'a' ? ws : null, depuis: Date.now() + 1e9 });
  const cl = new Ligne(structuredClone(lv), { sim() { }, salle() { }, note() { } }); cl.lag = .05; let ecart = 0, vu = 0; const c = S.level.route[k].c;
  for (let t = 0; t < 60 * 90; t++) {
    S.sim.players.forEach((p, i) => brain(S.sim, i, 0, S.level.route, true)); S.avancer(); while (boite.length) cl.recu(boite.shift()); if (cl.sim) cl.sim.step(1 / 60);
    if (c.v === 1 && c.s > 40 && S.membres.length === 2) { S.entrer({ nom: 'c', ws: null, depuis: Date.now() + 1e9 }); assert.equal(S.sim.players[2].siege, c.i); }
    if (c.v === 1 && cl.sim?.players[0].siege >= 0) { vu++; const d = cl.level.route[k].c; ecart = Math.max(ecart, Math.abs(d.s - c.s)); } if (c.v === 2) break;
  }
  assert.equal(c.v, 2); assert.ok(vu > 300, `vu ${vu}`); assert.ok(ecart < 3, `écart ${ecart.toFixed(2)} m`);
});
test('le rouleau géant suit la position : immobile au milieu, en avant devant, en arrière derrière, et il emporte qui ne bouge pas', () => {
  const lv = build(TOUR), c = lv.cols.find(c => c.geante), essai = (d, sec, s0 = 0) => { const s = new Sim(lv.cols, 2, i => [c.x0 + c.ux * d + c.m[1] * (i - .5) * 1.4, c.y0 + Math.sqrt(c.r ** 2 - d * d) + .03, c.z0 + c.uz * d + c.m[7] * (i - .5) * 1.4, 0], 5, lv); c.s = s0; if (s0) s.players.forEach(p => { p.x += c.ux * s0; p.y += c.uy * s0; p.z += c.uz * s0; }); for (let t = 0; t < sec * 60; t++) s.step(1 / 60); return { v: c.v, s: c.s - s0, o: (s.players[0].x - c.x) * c.ux + (s.players[0].z - c.z) * c.uz }; };
  assert.ok(Math.abs(essai(0, 3).s) < .1); const av = essai(.6, .8); assert.ok(av.v > .5 && av.o > .6, JSON.stringify(av)); const ar = essai(-.6, .8, 1.5); assert.ok(ar.v < -.5 && ar.o < -.6, JSON.stringify(ar));
});
test('chaque numéro donne une tour de 3000 m qui lui est propre, et toujours la même', () => {
  const trace = l => l.cols.map(c => [c.kind, c.x, c.y, c.z, c.yaw].join()).join('|'), vus = new Set(); for (const g of [1, 2, 3, 4242, 999999]) { const l = build(g); vus.add(trace(l)); assert.equal(l.graine, g); assert.ok(Math.abs(l.haut - 3000) < .01); assert.equal(l.zones.length, 10); } assert.equal(vus.size, 5); assert.equal(trace(build(4242)), trace(build(4242)));
});
test('en ligne, toute la cordée est sur la même tour, et recommencer en tire une autre', () => {
  const boites = [[], []], S = new Salle('TOUR'); boites.forEach((b, i) => S.entrer({ nom: 'j' + i, ws: { readyState: 1, bufferedAmount: 0, send: m => b.push(JSON.parse(m)) } }));
  const cl = boites.map(() => new Ligne(build(), { sim() { }, salle() { }, note() { }, tour: build })), lire = () => cl.forEach((c, i) => { while (boites[i].length) c.recu(boites[i].shift()); });
  lire(); const g = S.level.graine; for (const c of cl) { assert.equal(c.level.graine, g); assert.equal(c.level.cols.length, S.level.cols.length); assert.ok(Math.abs(c.sim.players[0].y - S.sim.players[0].y) < .1); }
  S.regler(S.membres[0], { bas: 1 }); lire(); assert.notEqual(S.level.graine, g); for (const c of cl) assert.equal(c.level.graine, S.level.graine);
});
test('les wagons restent sur les rails : sur leur voie, attelés, et dans l’axe de la piste', async () => {
  const { wagon, piste, W, VOIES } = await import('../maquette/engins.js'), k = trouve('train'), c = R[k].c, s = new Sim(lv.cols, 4, poserSur(lv, k - 1), 5, lv); s.players.forEach(p => p.k = k - 1); let vu = 0, poses = 0;
  for (let t = 0; t < 60 * 60 && c.v !== 2; t++) { s.players.forEach((p, i) => brain(s, i, 0, R, true)); s.step(1 / 60); if (c.v !== 1 || c.s < 12) continue; const w = W.map(q => wagon(c, q));
    w.forEach((o, j) => { if (j) { const e = Math.hypot(o.x - w[j - 1].x, o.z - w[j - 1].z) - (W[j] - W[j - 1]); assert.ok(Math.abs(e) < 1.2, `attelage ${e}`); } const q = piste(c.course.P, c.s - W[j], 0, 0, {}), u = -(o.x - q.x) * q.tz + (o.z - q.z) * q.tx, d = Math.min(...VOIES.map(v => Math.abs(v - u))); vu++; if (d < .15) { poses++; assert.ok(o.tx * q.tx + o.tz * q.tz > .8); } }); }
  assert.equal(c.v, 2); assert.ok(poses / vu > .6, `${poses} sur ${vu}`);
});
test('chaque route de voiture a au moins quinze obstacles, dont des trous à contourner', () => { for (const g of [1, 2, 3]) for (const c of build(g).cols) if (c.kind === 'voiture') { const O = c.course.obst; assert.ok(O.filter(o => o.t !== 'rampe').length >= 15); assert.ok(O.some(o => o.t === 'trou' && o.u0 > -4 && o.u1 < 4)); } });

// Une cordée posée au départ d'une épreuve ou d'un raccourci, avec des robots. pas(s) peut changer leurs touches.
const essai = (l, k, n, max, voie, fin, pas = () => { }) => { const s = new Sim(l.cols, n, poserSur(l, k), 5, l); s.choix = 0; s.players.forEach(p => p.k = k); for (let t = 0; t < max * 60; t++) { s.players.forEach((p, i) => { if (voie >= 0 && !i) { p.fk = k; p.fv = voie; } brain(s, i, 0, l.route); }); pas(s); s.step(1 / 60); if (fin(s)) return s; } return null; };
test('l’ascenseur à flèches : le bon sens au bon moment, quatre ratés permis, au cinquième toute la cordée est balayée', () => {
  const v = lv.voies.findIndex(v => v.type === 'rythme'), V = lv.voies[v], c = V.noeuds.at(-1).c, haut = lv.route[V.b].top, muet = n => s => { if (c.v === 1 && c.danse.T.some((t, j) => j >= 4 && j < 4 + n && Math.abs(t - c.w8) < .3)) s.players[1].in.x = s.players[1].in.z = 0; };
  const monte = s => s.players.every(p => p.ground > 0 && p.siege < 0 && p.y > haut - .5); assert.ok(essai(lv, V.a, 3, 60, v, monte), 'sans faute'); assert.ok(haut - lv.route[V.a].top >= 100);
  assert.ok(essai(lv, V.a, 3, 60, v, monte, muet(4)), 'quatre ratés'); let h = 0; assert.ok(essai(lv, V.a, 3, 60, v, s => { h = Math.max(h, c.s); return c.v === 3; }, muet(5)), 'cinq ratés'); assert.ok(h > .2 && h < .9, `${h}`);
});
test('le rythme : appuyer trop tôt ou trop tard est dit, sans être puni sur le coup ; une flèche dans le mauvais sens aussi', () => {
  const L = lieux(lv, 'danse')[0], c = lv.route.slice(L.k, L.fin + 1).find(r => r.c.danse).c, vus = new Set(); essai(lv, L.k, 2, 60, -1, () => c.v === 3, s => { const p = s.players[1], D = c.danse; if (c.v === 1) { p.in.jump = Math.abs(c.w8 - D.T[2] + .34) < .03 || Math.abs(c.w8 - D.T[2]) < .05 || Math.abs(c.w8 - D.T[3] - .18) < .03 || Math.abs(c.w8 - D.T[4] - .1) < .02; vus.add(p.avis); } }); assert.ok(vus.has('tot') && vus.has('parfait') && vus.has('bien'), [...vus].join());
  const v = lv.voies.findIndex(v => v.type === 'rythme'), V = lv.voies[v], d = V.noeuds.at(-1).c; let sens = false; essai(lv, V.a, 1, 60, v, () => sens || d.v === 3, s => { const p = s.players[0]; if (d.v === 1) { p.in.x = -p.in.x; p.in.z = -p.in.z; sens ||= p.avis === 'sens'; } }); assert.ok(sens, 'mauvais sens');
});
test('les raccourcis rejoignent le chemin 100 à 150 m plus haut, et le mur géant se grimpe', () => {
  for (const g of [1, 2, 3]) { const l = build(g); assert.ok(l.voies.length >= 25); for (const v of l.voies) { const d = l.route[v.b].top - l.route[v.a].top; assert.ok(d > 99 && d < 151, `${d}`); } assert.ok(new Set(l.voies.map(v => v.type)).size === 2); }
  const v = lv.voies.findIndex(v => v.type === 'mur'), V = lv.voies[v]; assert.ok(essai(lv, V.a, 3, 90, v, s => s.players.every(p => p.ground > 0 && rank(p) >= V.b)));
});
test('on part quand on veut : celui qui reste à quai est traîné au bout de la chaîne', () => {
  for (const kind of ['voiture', 'train']) { let max = 0; for (const c of lv.cols.filter(c => c.kind === kind).slice(0, 4)) { const s = new Sim(lv.cols, 2, poserSur(lv, c.route - 1), 5, lv); s.players.forEach(p => p.k = c.route - 1); let loin = 0;
    for (let t = 0; t < 60 * 14; t++) { brain(s, 0, 0, R, true); Object.assign(s.players[1].in, { x: 0, z: 0, jump: false, grab: false, haul: false }); if (s.players[0].siege >= 0 && c.v === 0) { const p = s.players[0]; p.robot = false; p.in.x = Math.sin(c.cap); p.in.z = Math.cos(c.cap); } s.step(1 / 60); if (c.v === 1 && c.s > 30) { const [a, b] = s.players; if (b.siege >= 0) break; loin = Math.max(loin, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)); if (c.s > 45) break; } } assert.ok(loin < 14, `${kind} ${loin}`); max = Math.max(max, loin); if (max > 2) break; } assert.ok(max > 2, `${kind} ${max}`); }
});
test('sans parachute, une chute se termine toujours sur une plateforme, si on s’accroche à temps', () => {
  for (const g of [1, 2]) { const l = build(g); for (const e of [24, 53, 88]) for (const [r, a] of [[9, 0], [30, 2], [44, 4]]) { const y = l.etapes[e].base + 12, s = new Sim(l.cols, 3, i => [Math.cos(a) * r + i, y, Math.sin(a) * r, 0], 5, l); let t = 0; for (; t < 1800; t++) { s.players.forEach(p => { p.in.grab = true; p.in.haul = s.tirer(p, true); p.in.brace = p.ground > 0 && !p.in.haul; }); s.step(1 / 60); if (s.players.some(p => p.ground > 0 || p.grab) && s.players.every(p => p.ground > 0 || p.pend > .3 || p.grab)) break; } const d = y - Math.max(...s.players.map(p => p.y)); assert.ok(t < 1800 && d < 200, `étape ${e}, rayon ${r} : ${d.toFixed(0)} m`); } }
});
test('les plateformes qui se balancent ne se touchent jamais', () => {
  for (const g of [1, 2, 3, 4]) { const l = build(g), s = new Sim(l.cols, 2, poserSur(l, 0), 5, l), M = l.cols.filter(c => c.mv && ['balance', 'suspendu', 'grue'].includes(c.kind)); s.mobs = M; let vus = 0;
    for (s.t = 0; s.t < 24; s.t += .2) { s.move(); for (let i = 0; i < M.length; i++) for (let j = i + 1; j < M.length && j < i + 4; j++) { const a = M[i], b = M[j]; if (a.e !== b.e || Math.abs(a.y - b.y) > a.hy + b.hy) continue; vus++; const x = b.x - a.x, z = b.z - a.z; let libre = false; for (const [u, w] of [[a.m[0], a.m[6]], [a.m[2], a.m[8]], [b.m[0], b.m[6]], [b.m[2], b.m[8]]]) { const p = o => o.hx * Math.abs(o.m[0] * u + o.m[6] * w) + o.hz * Math.abs(o.m[2] * u + o.m[8] * w); if (Math.abs(x * u + z * w) > p(a) + p(b) + .3) libre = true; } assert.ok(libre, `tour ${g}, ${a.kind} et ${b.kind}, étape ${a.e}`); } } assert.ok(vus > 0); }
});
test('en ligne, le rythme avance du même pas chez le joueur et sur le serveur', () => {
  const v = lv.voies.findIndex(v => v.type === 'rythme'), V = lv.voies[v], S = new Salle('RYTH', null, build()), boite = [], ws = { readyState: 1, bufferedAmount: 0, send: m => boite.push(JSON.parse(m)) }; S.k = V.a; for (const nom of ['a', 'b']) S.entrer({ nom, ws: nom === 'a' ? ws : null, depuis: Date.now() + 1e9 });
  const l2 = build(), cl = new Ligne(l2, { sim() { }, salle() { }, note() { } }); cl.lag = .05; const c = S.level.voies[v].noeuds.at(-1).c, d = l2.voies[v].noeuds.at(-1).c; let vu = 0, ecart = 0;
  for (let t = 0; t < 60 * 50 && c.v !== 3; t++) { S.sim.players.forEach((p, i) => { if (!i) { p.fk = V.a; p.fv = v; } brain(S.sim, i, 0, S.level.route); }); S.avancer(); while (boite.length) cl.recu(boite.shift()); cl.sim?.step(1 / 60); if (c.v === 1 && c.w8 > 1) { vu++; assert.equal(d.v, 1); ecart = Math.max(ecart, Math.abs(d.w8 - c.w8 - .1), Math.abs(cl.sim.players[1].y - S.sim.players[1].y) / 20); } }
  assert.equal(c.v, 3); assert.ok(c.s > .9 && vu > 300); assert.ok(ecart < .2, `écart ${ecart}`);
});
test('l’atelier : chaque mécanique existe dans sa tour, au moins une fois', async () => {
  const { LISTE, TOUR, lieux } = await import('../maquette/atelier.js'), l = build(TOUR); for (const [id] of LISTE.flatMap(g => g[1])) assert.ok(lieux(l, id).length, id);
});
test('les drones, les canons et les trampolines géants montent de 50 m d’un coup', () => {
  for (const g of [1, 2]) { const l = build(g), vus = new Set(); l.route.forEach((r, i) => { if (!['drone', 'canon', 'catapulte'].includes(r.c.kind) || vus.has(r.c.kind)) return; const s = new Sim(l.cols, 3, poserSur(l, i - 1), 5, l); s.choix = 0; s.players.forEach(p => p.k = i - 1); let t = 0; for (; t < 60 * 40 && !s.players.every(p => p.ground > 0 && rank(p) > i); t++) { s.players.forEach((p, j) => brain(s, j, 0, l.route)); s.step(1 / 60); } assert.ok(l.route[i + 1].top - r.top > 45); if (t < 60 * 40) vus.add(r.c.kind); }); assert.equal(vus.size, 3, `tour ${g} : ${[...vus]}`); }
});
test('trampoline géant : il part dès qu’on retombe dessus, et il faut y être tous ensemble, dans la bonne direction', () => {
  const i = R.findIndex(r => r.c.kind === 'catapulte'), c = R[i].c, A = R[i + 1].c, X = A.x - c.x, Z = A.z - c.z, D = Math.hypot(X, Z);
  const essai = (sens, retard = [0, 0, 0]) => { let part = 1e9; const s = new Sim(lv.cols, 3, j => [c.x - Z / D * (j - 1) * .9, c.y + c.hy + 1 + (retard[j] ? 9 : 0), c.z + X / D * (j - 1) * .9, 0], 7, lv); for (let t = 0; t < 330; t++) { s.players.forEach((p, j) => { if (t < retard[j]) Object.assign(p, { y: c.y + c.hy + 1, vy: 0 }); const u = p.col === A ? 0 : sens[j]; Object.assign(p.in, { x: X / D * u, z: Z / D * u, jump: false, grab: false, haul: false }); }); s.step(1 / 60); if (s.players.some(p => p.envol > 0)) part = Math.min(part, t); } return [s.players.filter(p => p.ground > 0 && p.col === A).length, part]; };
  const [n, part] = essai([1, 1, 1]); assert.equal(n, 3); assert.ok(part < 60, `parti après ${part} images`); assert.ok(essai([1, 1, 1], [0, 90, 90])[1] < 60, 'le premier n’attend personne'); assert.ok(essai([1, 1, 1], [0, 90, 90])[0] < 3, 'un seul ne suffit pas'); assert.equal(essai([1, 1, -1])[0], 0, 'un saut de travers fait tomber tout le monde');
});
test('le canon : on tombe dedans, on vise avec les touches, et il tire là où l’on vise', () => {
  const i = R.findIndex(r => r.c.kind === 'canon'), c = R[i].c, A = R[i + 1].c, essai = bon => { const s = new Sim(lv.cols, 2, poserSur(lv, i), 5, lv); s.players.forEach(p => { p.x = c.x + (p.i - .5) * .8; p.z = c.z; }); let arrive = 0; for (let t = 0; t < 900; t++) { s.players.forEach(p => { const d = c.s * c.lance.R, x = bon * (A.x - c.x) - Math.cos(c.w8) * d, z = bon * (A.z - c.z) - Math.sin(c.w8) * d, l = Math.hypot(x, z) || 1; Object.assign(p.in, { x: c.v === 2 && l > .3 ? x / l : 0, z: c.v === 2 && l > .3 ? z / l : 0, jump: t === 240, grab: false, haul: false }); }); s.step(1 / 60); if (t === 200) assert.ok(s.players.every(p => p.siege === c.i), 'tous dedans'); if (s.players.every(p => p.ground > 0 && p.col === A)) arrive = 1; } return arrive; };
  assert.equal(essai(1), 1); assert.equal(essai(-1), 0, 'visé à côté, on retombe');
});
test('la grande roue, les godets et la navette montent de 50 m ; roue et godets tournent sans attendre personne', () => {
  for (const kind of ['cabine', 'godet', 'navette']) { const L = R.map((r, i) => r.barres && r.c.kind === kind ? i : -1).filter(i => i > 0); assert.ok(L.length, kind); for (const i of L) assert.ok(R[i + 1].top - R[i - 1].top > 45); if (kind === 'navette') continue; const c = R[L[0]].c, s = new Sim(lv.cols, 1, poserSur(lv, 0), 5, lv); s.players[0].y = c.y; s.step(1 / 60); const y = c.y, x = c.x; for (let t = 0; t < 60; t++) { s.players[0].y = y; s.step(1 / 60); } assert.ok(Math.hypot(c.y - y, c.x - x) > .5); }
});
test('grande roue géante : on entre en bas, elle monte de 50 m, et toute la cordée descend en haut', () => {
  let ok = 0; const K0 = R.map((r, i) => r.barres ? i : -1).filter(i => i > 0).slice(0, 3); for (const i of K0) { assert.ok(R[i + 1].top - R[i - 1].top > 45); if (jouer(i - 1, 4, s => s.players.every(p => p.ground > 0 && rank(p) > i), 90)) ok++; } assert.ok(ok >= 2, `${ok} sur ${K0.length}`);
});
test('un bloc qui sort du sol n’éjecte que s’il pousse : à l’arrêt, c’est un simple mur', () => {
  const S = lv.cols.filter(c => c.kind === 'surgi' && c.mv?.f === 'nav').slice(0, 6); let murs = 0, coups = 0;
  for (const b of S) for (let ph = 0; ph < 40; ph++) for (const haut of [0, 1]) { const y = b.y + b.hy, s = new Sim(lv.cols, 2, i => haut ? [b.x, y + .1, b.z, 0] : [b.x - b.m[0] * 1.3, y + .1, b.z - b.m[6] * (1.3), 0], 5, lv); s.t = ph * .25; let sorti = 0, coup = 0;
    for (let t = 0; t < 20; t++) { const B = b.y - (b.y0 ?? b.y); s.players.forEach(p => Object.assign(p.in, { x: haut ? 0 : b.m[0], z: haut ? 0 : b.m[6], run: true })); s.step(1 / 60); if (B > 4 && Math.abs(b.vy) < .01) sorti++; if (s.players[0].sonne > 0) coup = 1; } if (!haut && sorti >= 19) { murs++; assert.equal(coup, 0, 'frôler un bloc immobile ne fait rien'); } if (haut && coup) coups++; }
  assert.ok(murs > 5, `${murs} murs`); assert.ok(coups > 5, `${coups} éjectés`);
});
test('escalade : on ne tient jamais debout sur une paroi, on saute là où l’on pousse, et la cordée passe les quatre passages', () => {
  const lv = build(TOUR), P = lieux(lv, 'prises')[0], c = lv.route[P.k + 1].c.roc ? lv.route[P.k + 1].c : lv.route.slice(P.k).find(r => r.c.roc).c;
  // Lâché sur le dessus d'une prise : il glisse et tombe.
  let s = new Sim(lv.cols, 1, () => [c.x + c.m[0] * .1, c.y + c.hy + .05, c.z + c.m[6] * .1, 0], 5, lv), p = s.players[0]; for (let t = 0; t < 90; t++) { s.step(1 / 60); assert.notEqual(p.col, c, 'debout sur la prise'); } assert.ok(p.y < c.y - 1.5, 'il est resté dessus');
  // Accroché : Espace en poussant de côté fait partir de ce côté-là, sans s'éloigner du mur.
  for (const u of [-1, 1]) { s = new Sim(lv.cols, 1, () => [c.x + c.m[0] * .7, c.y - 1.4, c.z + c.m[6] * .7, 0], 5, lv); p = s.players[0]; p.in.grab = true; for (let t = 0; t < 20; t++) s.step(1 / 60); assert.equal(p.grab?.c, c, 'pas accroché'); const x = p.x, z = p.z; Object.assign(p.in, { x: c.m[2] * u, z: c.m[8] * u, jump: true }); s.step(1 / 60); p.in.grab = false; for (let t = 0; t < 14; t++) s.step(1 / 60); const l = (p.x - x) * c.m[2] + (p.z - z) * c.m[8], d = (p.x - x) * c.m[0] + (p.z - z) * c.m[6]; assert.ok(l * u > .8 && Math.abs(d) < .3, `parti de ${l.toFixed(1)}, écarté de ${d.toFixed(1)}`); }
  for (const id of ['falaise', 'prises', 'piliers', 'parois']) { const L = lieux(lv, id); assert.ok(L.length, id); let ok = 0; for (const l of L) for (const n of [1, 2, 4]) { const s = new Sim(lv.cols, n, poserSur(lv, l.k), 5, lv); s.choix = 0; s.players.forEach(p => p.k = l.k); for (let t = 0; t < 3600 && !ok; t++) { s.players.forEach((_, i) => brain(s, i, 0, lv.route)); s.step(1 / 60); if (s.players.every(p => rank(p) >= l.fin)) ok++; } } assert.ok(ok, `${id} : personne ne passe`); }
});
test('la route : tomber dans un trou garde tout le monde à bord, on saute, on s’accroche au grillage, et une autre voiture attend', () => {
  let vu = 0, haut = 0; for (const n of [1, 3]) for (const c of lv.cols.filter(c => c.kind === 'voiture').slice(0, 8)) { const o = c.course.obst.find(o => o.t === 'trou' && o.pu == null && o.s > 20); if (!o) continue; const s = new Sim(lv.cols, n, poserSur(lv, c.route - 1), 5, lv); s.players.forEach(p => asseoir(s, p, c)); Object.assign(c, { v: 1, s: o.s - 1, u: (Math.max(-3.8, o.u0) + Math.min(3.8, o.u1)) / 2, vs: 7, h: 0, phi: 0, cp: 0, w8: 0, st: 0, vh: 0, vu: 0, rec: 0, abri: 0, cap: 0 });
    let tous = false, mur = 0, pied = false; for (let t = 0; t < 4800 && !pied; t++) { s.players.forEach((p, i) => { brain(s, i, 0, R, true); if (c.v === 1) Object.assign(p.in, t ? { x: Math.sin(c.cap), z: Math.cos(c.cap), jump: false } : { x: 0, z: 0, jump: false }); }); s.step(1 / 60); if (c.v === 4 && c.h < -.5 && c.h > -1.3) tous ||= s.players.every(p => p.siege === c.i); mur = Math.max(mur, s.players.filter(p => p.grab?.c.chute).length); pied = c.v !== 1 && c.v !== 4 && mur && s.players.every(p => p.siege >= 0 || p.ground > 0 && p.col?.dalle); }
    assert.ok(tous, 'personne n’est éjecté'); if (mur) vu++; if (pied) haut++; } assert.ok(vu >= 3 && haut >= 1, `${vu} accrochées, ${haut} remontées`);
});
test('l’éolienne jette la voiture hors de la route, du côté du grillage', () => {
  let n = 0; for (const c of lv.cols.filter(c => c.kind === 'voiture')) for (const o of c.course.obst.filter(o => o.t === 'eol').slice(0, 2)) { const s = new Sim(lv.cols, 1, poserSur(lv, c.route - 1), 5, lv), p = s.players[0]; asseoir(s, p, c); Object.assign(c, { v: 1, s: o.s - 1, u: 0, vs: 0, h: 0, phi: 0, cp: 0, w8: 0, st: 0, vh: 0, vu: 0, rec: 0, abri: 0, cap: 0 }); for (let t = 0; t < 300 && c.v === 1; t++) { Object.assign(p.in, { x: 0, z: 0, jump: false }); if (c.abri <= 0) Object.assign(c, { s: o.s - 1, vs: 0, w8: 0 }); s.step(1 / 60); } assert.equal(c.v, 4); assert.ok(c.u * o.c < 0); n++; } assert.ok(n >= 2);
});
test('les nouveaux obstacles se passent, seul et à plusieurs', () => {
  const l = build(TOUR); for (const id of NOUVEAUX) for (const n of [1, 2]) { let ok = 0; for (const L of lieux(l, id).slice(0, 3)) for (const g of [5, 9]) { const s = new Sim(l.cols, n, poserSur(l, L.k), g, l); s.choix = 0; s.players.forEach(p => p.k = L.k); let t = 0; for (; t < 60 * 45 && !s.players.every(p => rank(p) >= L.fin); t++) { s.players.forEach((p, i) => brain(s, i, 0, l.route)); s.step(1 / 60); } if (t < 60 * 45) ok++; } assert.ok(ok, `${id} à ${n}`); }
});
test('les cages à contrepoids restent là où le poids les laisse', () => {
  const c = lv.cols.find(c => c.duo), s = new Sim(lv.cols, 1, () => [c.x, c.y + c.hy + .1, c.z, 0], 5, lv); for (let t = 0; t < 360; t++) s.step(1 / 60); const y = c.y; assert.ok(y < c.y0 - 1, 'elle descend'); for (let t = 0; t < 480; t++) s.step(1 / 60); assert.ok(Math.abs(c.y - y) < .05, 'et elle ne remonte pas toute seule');
});
test('en ligne, le tapis volant et le pont-levis sont au même endroit chez tout le monde', () => {
  for (const kind of ['volant', 'levis']) { const l = build(TOUR), l2 = build(TOUR), c = l.cols.find(c => c.kind === kind), d = l2.cols[l.cols.indexOf(c)], S = new Salle('TAPIS', null, l), boite = [], ws = { readyState: 1, bufferedAmount: 0, send: m => boite.push(JSON.parse(m)) }; S.k = c.route - 1; for (const nom of ['a', 'b']) S.entrer({ nom, ws: nom === 'a' ? ws : null, depuis: Date.now() + 1e9 });
    const cl = new Ligne(l2, { sim() { }, salle() { }, note() { } }); let ecart = 0, max = 0; for (let t = 0; t < 1800; t++) { S.sim.players.forEach((p, i) => brain(S.sim, i, 0, l.route)); S.sim.step(1 / 60); if (t % 3 === 0) S.etat(); while (boite.length) cl.recu(boite.shift()); cl.sim?.step(1 / 60); max = Math.max(max, c.s); if (cl.sim && t > 60 && c.v !== 3) ecart = Math.max(ecart, Math.hypot(c.x - d.x, c.y - d.y, c.z - d.z)); } assert.ok(max > .9, `${kind} n'a pas bougé`); assert.ok(ecart < 1.4, `${kind} : ${ecart.toFixed(2)} m d'écart`); }
});

test('rentrer dans un bloc éjecte tout le monde, et une autre voiture attend plus loin', () => {
  let n = 0; for (const c of lv.cols.filter(c => c.kind === 'voiture').slice(0, 5)) { const o = c.course.obst.find(o => o.t === 'bloc' && o.s > 20); if (!o) continue; const s = new Sim(lv.cols, 2, poserSur(lv, c.route - 1), 5, lv); s.players.forEach(p => asseoir(s, p, c)); Object.assign(c, { v: 1, s: o.s - 6, u: o.u, vs: 9, h: 0, phi: 0, cp: 0, w8: 0, st: 0, vh: 0, vu: 0, rec: 0, abri: 0, cap: 0 });
    for (let t = 0; t < 60 && c.v === 1; t++) { s.players.forEach(p => Object.assign(p.in, { x: Math.sin(c.cap), z: Math.cos(c.cap), jump: false })); s.step(1 / 60); } assert.equal(c.v, 5); assert.ok(s.players.every(p => p.siege < 0)); assert.ok(c.cp > o.s); n++; } assert.ok(n >= 2);
});
test('le silo : une porte laser avant chaque marche, et jamais deux de suite ouvertes ensemble', () => {
  let n = 0; for (let i = 0; i < R.length - 1; i++) { const a = R[i].c.garde, b = R[i + 1].c.garde; if (!a || !b) continue; let ouverte = 0; for (let t = 100; t < 108; t += .02) { const x = !allume(a, t), y = !allume(b, t); assert.ok(!(x && y)); if (x) ouverte++; } assert.ok(ouverte > 50); n++; } assert.ok(n >= 7);
});
test('le treillis d’os : un seul chemin mène en haut, les autres finissent sur un os qui lâche', () => {
  let n = 0; for (const g of [TOUR, 1, 2]) { const l = build(g), O = l.cols.filter(c => c.crane), suit = c => O.filter(q => q !== c && Math.hypot(q.crane[0][0] - c.crane[1][0], q.crane[0][1] - c.crane[1][1]) < .01 && q.y > c.y && q.y < c.y + 1.3); for (const c of O) { if (c.route != null) continue; const s = suit(c); assert.ok(c.pourri ? true : s.length, 'un faux chemin ne s’arrête que sur un os pourri'); n++; } } assert.ok(n > 10);
});
test('le broyeur : on ne peut ni agripper une mâchoire, ni sauter par-dessus', () => { const M = lv.cols.filter(c => c.kind === 'machoire'); assert.ok(M.length); for (const c of M) assert.ok(c.lisse && c.h > 5); });
test('deux épreuves d’une même étape ne se chevauchent pas : rien ne traverse le broyeur', () => {
  for (const g of [90, 92, 1, 2]) { const l = build(g); for (const E of l.etapes) for (const [d, a] of E.sous || []) { if (d !== 'broyeur') continue; const c = l.route[a].c; for (const r of l.route) { const o = r.c; if (o === c || o.course || Math.abs(o.y - c.y - 2) > 1.6 || o.route <= a + 1 && o.route >= a - 1) continue; const x = o.x - c.x, z = o.z - c.z; assert.ok(Math.abs(x * c.m[0] + z * c.m[6]) > c.hx + .2 || Math.abs(x * c.m[2] + z * c.m[8]) > c.hz + .2, `tour ${g}, ${o.kind}`); } } }
});
test('le chemin de mémoire : la barrière reste fermée tant que la séquence se montre, même en sautant, puis elle s’ouvre', () => {
  let n = 0; for (const g of lv.cols.filter(c => c.rideau).slice(0, 3)) { const A = g.A, s = new Sim(lv.cols, 1, () => [A.x, A.y + A.hy + .02, A.z, 0], 5, lv), p = s.players[0]; p.k = A.route; let ouvre = 0, allumees = 0; const D = lv.cols.filter(c => c.seq === g);
    for (let t = 0; t < 900 && !ouvre; t++) { Object.assign(p.in, { x: g.m[0] * .9, z: g.m[6] * .9, run: true, grab: true, jump: t % 50 < 25 }); s.step(1 / 60); allumees = Math.max(allumees, D.filter(c => lueur(c) > .5).length); if (g.v === 2) ouvre = t; else assert.ok((p.x - g.x) * g.m[0] + (p.z - g.z) * g.m[6] < 0, 'passé avant la fin'); }
    assert.ok(ouvre > 200, 'elle finit par s’ouvrir'); assert.equal(allumees, D.length); assert.ok(D.every(c => lueur(c) === 0), 'tout est éteint quand on joue'); n++; } assert.ok(n);
});
