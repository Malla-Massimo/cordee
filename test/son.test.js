import test from 'node:test'; import assert from 'node:assert/strict';
import { BRUITS, FONDS, fabriquer } from '../maquette/bruits.js';
import { AIRS, partition, accord, INSTRUMENTS } from '../maquette/musiques.js';
import { ZONES, build, poserSur } from '../maquette/level.js';
import { Sim, brain } from '../maquette/sim.js';
import { Son } from '../maquette/son.js';

test('chaque bruit est propre : ni trou, ni saturation, ni silence', () => {
  for (const n of [...Object.keys(BRUITS), ...Object.keys(FONDS)]) for (const s of fabriquer(n)) { let m = 0, e = 0; for (const v of s) { assert.ok(Number.isFinite(v), n); m = Math.max(m, Math.abs(v)); e += v * v; } assert.ok(m <= .95, `${n} sature`); assert.ok(Math.sqrt(e / s.length) > .03, `${n} est muet`); }
  for (const n of Object.keys(FONDS)) { const s = fabriquer(n)[0]; let p = 0; for (let i = 1; i < s.length; i++) p = Math.max(p, Math.abs(s[i] - s[i - 1])); assert.ok(Math.abs(s[0] - s[s.length - 1]) <= p, `${n} claque quand il boucle`); }
});
test('chaque thème a ses pas et sa musique, et l’air suit les accords', () => {
  for (const { id } of ZONES) {
    assert.ok(BRUITS['pas-' + id], id); const A = AIRS[id], { notes, duree } = partition(id); assert.ok(duree > 50 && duree < 110); for (const n of notes) { assert.ok(INSTRUMENTS.has(n.i), n.i); assert.ok(n.t >= 0 && n.t < duree && n.m > 20 && n.m < 110, `${id} ${JSON.stringify(n)}`); }
    let bon = 0, tout = 0; for (const [c, m] of [[A.a, A.A], [A.b, A.B]]) { const C = c.split(' ').map(Number), M = m.split('|').map(x => x.trim().split(/\s+/)); assert.equal(C.length, 8); assert.equal(M.length, 8); M.forEach((x, k) => { assert.equal(x.length, 8, `${id}, mesure ${k + 1}`); for (const q of [0, 4]) if (!isNaN(+x[q])) { tout++; if (accord(A, C[k]).some(h => h % 7 === x[q] % 7)) bon++; } }); } assert.ok(bon / tout > .85, `${id} : ${bon} sur ${tout}`);
  }
});
// Une oreille sans haut-parleur : elle note ce que le jeu aurait fait entendre.
export function oreille() { const s = new Son(); s.ctx = { state: 'running', currentTime: 0 }; s.creux = s.voile = { gain: { setTargetAtTime() { } }, frequency: { setTargetAtTime() { } } }; s.entendu = {}; s.continu = {}; s.jouer = (n, o, v = 1, r = 1) => { assert.ok(BRUITS[n], n); assert.ok(Number.isFinite(v * r), n); if (o) assert.ok(Number.isFinite(s.placer(o).v), n); s.entendu[n] = (s.entendu[n] || 0) + 1; }; s.changer = z => assert.ok(AIRS[z]); s.melanger = () => { for (const [n, q] of s.voulu) { assert.ok(FONDS[n], n); assert.ok(Number.isFinite(q.v * q.r) && q.v <= 1.2 && q.r > .2 && q.r < 4, `${n} ${JSON.stringify(q)}`); if (q.v > .02) s.continu[n] = (s.continu[n] || 0) + 1; } }; return s; }
const cam = p => ({ x: p.x, y: p.y + 3, z: p.z + 9, tx: p.x, ty: p.y + 1, tz: p.z });
test('on entend courir, sauter, tomber, la voiture et le train, sans rien changer à la partie', () => {
  const niveau = build(7), monter = (k, sec, son) => { const s = new Sim(niveau.cols, 3, poserSur(niveau, k), 5, niveau); s.players.forEach(p => p.k = k); for (let i = 0; i < sec * 60; i++) { s.players.forEach((p, j) => brain(s, j, 0, niveau.route)); s.step(1 / 60); if (son) { son.ctx.currentTime += 1 / 60; son.image(s, 0, cam(s.players[0]), 1 / 60, { zone: 'rome' }); } } return s; };
  const a = oreille(), avec = monter(0, 40, a), sans = monter(0, 40, null); assert.deepEqual(avec.players.map(p => [p.x, p.y, p.z]), sans.players.map(p => [p.x, p.y, p.z])); assert.ok(a.entendu['pas-rome'] > 30); assert.ok(a.entendu.saut > 3); assert.ok(a.entendu.pose > 3);
  for (const [kind, fond, depart] of [['voiture', 'moteur', 'demarre'], ['train', 'roulement', 'sifflet']]) { const o = oreille(), k = niveau.route.findIndex(r => r.c.gare && niveau.route[niveau.route.indexOf(r) + 1].c.kind === kind); assert.ok(k > 0, kind); monter(k, 30, o); assert.ok(o.entendu[depart] >= 1, `${kind} : ${JSON.stringify(o.entendu)}`); assert.ok(o.continu[fond] > 200); }
  const c = oreille(), s = new Sim([{ t: 'b', x: 0, y: -1, z: 0, hx: 50, hy: 1, hz: 50, m: [1, 0, 0, 0, 1, 0, 0, 0, 1], vx: 0, vy: 0, vz: 0, gl: 1, g: 1 }], 2, i => [i * 1.5, 30, 0, 0], 5); for (let i = 0; i < 200; i++) { s.step(1 / 60); c.ctx.currentTime += 1 / 60; c.image(s, 0, cam(s.players[0]), 1 / 60); } assert.equal(c.entendu.cri, 2); assert.equal(c.entendu.chute, 2);
});
