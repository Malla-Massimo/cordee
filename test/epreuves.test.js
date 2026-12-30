import test from 'node:test'; import assert from 'node:assert/strict';
import { Sim, brain, rank } from '../maquette/sim.js'; import { build, poserSur } from '../maquette/level.js'; import { Salle } from '../serveur/salle.js'; import { Ligne } from '../maquette/enligne.js';
const lv = build(), R = lv.route, trouve = k => R.findIndex(r => r.c.kind === k);
const jouer = (k, n, fin, max = 60, pas = () => { }) => { const s = new Sim(lv.cols, n, poserSur(lv, k), 5, lv); s.players.forEach(p => p.k = k); for (let t = 0; t < max * 60; t++) { s.players.forEach((p, i) => brain(s, i, 0, R, true)); s.step(1 / 60); pas(s); if (fin(s)) return s; } return null; };

test('voiture, train, trampoline géant et canon montent toute la cordée au palier suivant', () => {
  for (const kind of ['voiture', 'train', 'catapulte', 'canon']) for (const n of [2, 8]) {
    const k = trouve(kind), haut = R[k + 1].top; assert.ok(k > 0, kind); const s = jouer(k - 1, n, s => s.players.every(p => p.ground > 0 && p.siege < 0 && p.y > haut - .5)); assert.ok(s, `${kind} à ${n}`); assert.ok(haut - R[k - 1].top > 18);
  }
});
test('sans personne au volant, la voiture finit quand même la route', () => {
  const k = trouve('voiture'), s = new Sim(lv.cols, 2, poserSur(lv, k - 1), 5, lv), c = R[k].c; s.players.forEach(p => p.k = k - 1); let t = 0;
  for (; t < 9000 && c.v !== 2; t++) { s.players.forEach((p, i) => { if (p.siege < 0) brain(s, i, 0, R, true); else Object.assign(p.in, { x: 0, z: 0, jump: false }); }); s.step(1 / 60); } assert.equal(c.v, 2);
});
test('pied au plancher et sans regarder, la voiture tombe parfois, mais elle est toujours remise sur la route', () => {
  for (const c of lv.cols.filter(c => c.kind === 'voiture').slice(0, 6)) { const k = c.route, s = new Sim(lv.cols, 2, poserSur(lv, k - 1), 5, lv); s.players.forEach(p => p.k = k - 1); let bas = 0; for (let t = 0; t < 3600 && c.v !== 2; t++) { s.players.forEach((p, i) => { if (p.siege < 0) brain(s, i, 0, R, true); else Object.assign(p.in, { x: Math.sin(c.cap), z: Math.cos(c.cap), run: true, jump: false }); }); s.step(1 / 60); bas = Math.max(bas, c.v === 4 ? c.w8 : 0, c.v ? R[k - 1].top - s.players[0].y : 0); } assert.ok(bas < 26, `tombe de ${bas.toFixed(0)} m`); }
});
test('couper un laser fait partir le gant, qui pousse', () => {
  const l = lv.cols.find(c => c.laser && !c.mv.y), g = lv.cols[lv.cols.indexOf(l) + 1], s = new Sim(lv.cols, 2, i => [l.x0 ?? l.x, (l.y0 ?? l.y) - .5, (l.z0 ?? l.z) + i * .8, 0], 5, lv); let max = 0; for (let t = 0; t < 90; t++) { s.step(1 / 60); max = Math.max(max, g.s); } assert.ok(max > .9); assert.ok(g.s < .5);
});
test('après une longue chute, un parachute ramène la cordée sur une plateforme', () => {
  for (const e of [20, 53, 88]) { const c = lv.etapes[e].pad, s = new Sim(lv.cols, 4, i => [c.x + 7 + i, c.y + 12, c.z + 7, 0], 5, lv); let ouvert = false, t = 0; for (; t < 1500; t++) { s.step(1 / 60); ouvert ||= s.players.some(p => p.para); if (t > 60 && s.players.every(p => p.ground > 0 || p.pend > .3 || p.grab)) break; } assert.ok(ouvert); assert.ok(Math.max(...s.players.map(p => p.y)) > c.y - 90, `étape ${e}`); }
});
test('en ligne, chacun voit la voiture au même endroit, et un nouveau venu monte à bord', () => {
  const k = trouve('voiture'), S = new Salle('TEST'); S.k = k - 1; const boite = [], ws = { readyState: 1, bufferedAmount: 0, send: m => boite.push(JSON.parse(m)) }; for (const nom of ['a', 'b']) S.entrer({ nom, ws: nom === 'a' ? ws : null, depuis: Date.now() + 1e9 });
  const cl = new Ligne(structuredClone(lv), { sim() { }, salle() { }, note() { } }); cl.lag = .05; let ecart = 0, vu = 0; const c = S.level.route[k].c;
  for (let t = 0; t < 60 * 40; t++) {
    S.sim.players.forEach((p, i) => brain(S.sim, i, 0, S.level.route, true)); S.avancer(); while (boite.length) cl.recu(boite.shift()); if (cl.sim) cl.sim.step(1 / 60);
    if (c.v === 1 && c.s > 40 && S.membres.length === 2) { S.entrer({ nom: 'c', ws: null, depuis: Date.now() + 1e9 }); assert.equal(S.sim.players[2].siege, c.i); }
    if (c.v === 1 && cl.sim?.players[0].siege >= 0) { vu++; const d = cl.level.route[k].c; ecart = Math.max(ecart, Math.abs(d.s - c.s)); } if (c.v === 2) break;
  }
  assert.equal(c.v, 2); assert.ok(vu > 300, `vu ${vu}`); assert.ok(ecart < 3, `écart ${ecart.toFixed(2)} m`);
});
test('le rouleau géant suit la position : immobile au milieu, en avant devant, en arrière derrière, et il emporte qui ne bouge pas', () => {
  const c = lv.cols.find(c => c.geante), essai = (d, sec, s0 = 0) => { const s = new Sim(lv.cols, 2, i => [c.x0 + c.ux * d + c.m[1] * (i - .5) * 1.4, c.y0 + Math.sqrt(c.r ** 2 - d * d) + .03, c.z0 + c.uz * d + c.m[7] * (i - .5) * 1.4, 0], 5, lv); c.s = s0; if (s0) s.players.forEach(p => { p.x += c.ux * s0; p.y += c.uy * s0; p.z += c.uz * s0; }); for (let t = 0; t < sec * 60; t++) s.step(1 / 60); return { v: c.v, s: c.s - s0, o: (s.players[0].x - c.x) * c.ux + (s.players[0].z - c.z) * c.uz }; };
  assert.ok(Math.abs(essai(0, 3).s) < .1); const av = essai(.6, .8); assert.ok(av.v > .5 && av.o > .6, JSON.stringify(av)); const ar = essai(-.6, .8, 1.5); assert.ok(ar.v < -.5 && ar.o < -.6, JSON.stringify(ar));
});
