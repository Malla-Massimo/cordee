import test from 'node:test'; import assert from 'node:assert/strict';
import { Sim, brain } from '../maquette/sim.js'; import { build, poserSur } from '../maquette/level.js'; import { demander, bilan, FETE, COMPTE, BAGARRE, PODIUM } from '../maquette/finale.js';
import { Salle } from '../serveur/salle.js'; import { Ligne } from '../maquette/enligne.js';
const lv = build(20), R = lv.route, sommet = n => { const s = new Sim(lv.cols, n, poserSur(lv, R.length - 1), 5, lv); s.players.forEach(p => p.k = R.length - 1); return s; };
const jouer = (s, sec, fin, robots = true) => { for (let t = 0; t < sec * 60; t++) { if (robots) s.players.forEach((p, i) => brain(s, i, 0, R)); s.step(1 / 60); if (fin(s)) return t / 60; } return null; };

test('au sommet : stats, chaînes enlevées, bagarre, et un seul gagnant', () => {
  for (const n of [2, 5, 8]) {
    const s = sommet(n); assert.ok(jouer(s, 2, s => s.fin) != null); assert.equal(s.fin.ph, FETE); assert.equal(s.links.length, n - 1); const q = s.fin.bilan.prix; assert.equal(new Set(q.map(x => x.i)).size, n, 'un titre pour chacun'); assert.equal(new Set(q.map(x => x.t)).size, q.length);
    assert.ok(jouer(s, 30, s => s.fin.ph === COMPTE) != null); assert.equal(s.links.length, 0); assert.ok(s.players.every(p => p.vie && p.batte)); assert.ok(jouer(s, 5, s => s.fin.ph === BAGARRE) != null);
    assert.ok(jouer(s, 120, s => s.fin.ph === PODIUM) != null, `${n} joueurs`); assert.equal(s.players.filter(p => p.roi).length, 1); assert.ok(s.players.every(p => p.y > lv.haut - 1), 'tout le monde est remonté');
    assert.ok(demander(s, 'revanche')); assert.equal(s.fin.ph, COMPTE); assert.ok(jouer(s, 130, s => s.fin.ph === PODIUM) != null); assert.equal(s.players.filter(p => p.roi).length, 1);
  }
});
test('même si personne ne se bat, le vent finit par désigner un gagnant', () => { for (const brace of [false, true]) { const s = sommet(3); s.players.forEach(p => p.in.brace = brace); assert.ok(jouer(s, 160, s => s.fin?.ph === PODIUM, false) != null); assert.equal(s.players.filter(p => p.roi).length, 1); } });
test('tout seul, on fait la fête sans bagarre', () => { const s = sommet(1); assert.ok(jouer(s, 40, s => s.fin?.ph === PODIUM) != null); assert.ok(!s.players[0].roi); });
test('un but plus bas : la fête s’y passe, puis on se rattache et on continue', () => {
  const E = lv.etapes[lv.zones[1].etape], s = new Sim(lv.cols, 3, poserSur(lv, E.route), 5, lv); s.players.forEach(p => p.k = E.route); s.but = E.base; jouer(s, 160, s => s.fin?.ph === PODIUM); assert.equal(s.fin.pad, E.pad); assert.ok(demander(s, 'suite')); assert.equal(s.fin, null); assert.equal(s.links.length, 2); assert.ok(jouer(s, 60, s => s.players.some(p => p.ground > 0 && p.y > E.base + 2)) != null, 'la cordée repart'); assert.equal(s.fin, null);
});
test('les stats comptent les chutes, les coups et le leader', () => {
  const s = new Sim(lv.cols, 2, poserSur(lv, 1), 5, lv); s.players.forEach(p => p.k = 1); s.but = 3000; jouer(s, 1, () => false, false); const [a, b] = s.players;
  for (const p of [a, b]) p.y += 12; a.stat.h = b.stat.h = a.y; jouer(s, 3, () => false, false); assert.equal(a.stat.chutes, 1); assert.ok(Math.abs(a.stat.perdu - 12) < 1.5); a.batte = 3; a.yaw = Math.atan2(b.x - a.x, b.z - a.z); a.in.frappe = true; jouer(s, .1, () => false, false); assert.equal(a.stat.ko, 0, 'la batte n’est pas encore passée'); jouer(s, .15, () => false, false); assert.equal(a.stat.ko, 1); a.stat.tete = 50; const P = bilan(s).prix; assert.equal(P.find(x => x.t === 'Leader du groupe').i, 0); assert.equal(P.find(x => x.t === 'Traître à la batte').i, 0);
});
// Une vraie partie en ligne, sans réseau : la salle parle à des joueurs qui simulent chez eux.
test('en ligne : tout le monde voit la même fin, et la couronne reste sur la bonne tête', () => {
  const S = new Salle('TEST', null, lv), G = []; S.k = R.length - 1; const entrer = nom => { const l = new Ligne(build(20), { note() { }, salle() { }, sim() { }, tour: g => build(g) }), m = { nom, jeton: nom, id: nom, p: null, depuis: 0, ws: { readyState: 1, bufferedAmount: 0, send: t => l.recu(JSON.parse(t)) } }; G.push({ l, m }); S.entrer(m); return { l, m }; };
  const A = entrer('Ana'), B = entrer('Bob'), C = entrer('Cléo'), pas = (sec, fin, mains = () => { }) => { for (let t = 0; t < sec * 60; t++) { mains(t); S.avancer(); for (const { l } of G) if (l.sim) { if (l.sim.players[l.moi]) l.sim.players[l.moi].in = { ...S.membres[l.moi].p.in }; l.sim.step(1 / 60); } if (fin()) return true; } return false; };
  assert.ok(pas(3, () => S.sim.fin)); pas(.2, () => false); for (const { l } of G) { assert.equal(l.sim.fin.ph, FETE); assert.deepEqual(l.prix.noms, ['Ana', 'Bob', 'Cléo']); }
  pas(3, () => false); for (const { m } of G) S.touches(m, { x: 0, z: 0, b: 32 }); assert.ok(pas(1, () => S.sim.fin.ph === COMPTE), 'tous prêts : on n’attend pas'); for (const { m } of G) S.touches(m, { x: 0, z: 0, b: 0 }); S.choisir(A.m, 'tour'); assert.equal(S.sim.fin.ph, COMPTE, 'pas avant le podium'); assert.ok(pas(5, () => S.sim.fin.ph === BAGARRE)); pas(.2, () => false); for (const { l } of G) { assert.equal(l.sim.links.length, 0); assert.equal(l.sim.players[0].batte, 3); }
  const D = entrer('Dan'); assert.equal(S.sim.links.length, 0); pas(.3, () => false); assert.ok(!D.m.p.vie, 'arrivé en pleine bagarre, il regarde'); S.sortir(D.m); G.pop();
  // Bob frappe Ana de face : elle part, et elle le sent aussi chez elle.
  const c = S.sim.fin.pad, haut = c.y + c.hy; Object.assign(A.m.p, { x: c.x, y: haut, z: c.z, vx: 0, vz: 0 }); Object.assign(B.m.p, { x: c.x - c.m[0] * 1.2, y: haut, z: c.z - c.m[6] * 1.2, yaw: Math.atan2(c.m[0], c.m[6]), vx: 0, vz: 0 }); pas(.1, () => false); S.touches(B.m, { x: 0, z: 0, b: 32 }); pas(.25, () => false); assert.equal(A.m.p.coups, 1); assert.equal(A.l.sim.players[0].coups, 1); assert.ok(Math.hypot(A.l.sim.players[0].x - A.m.p.x, A.l.sim.players[0].z - A.m.p.z) < .5);
  Object.assign(A.m.p, { y: haut - 9 }); pas(.2, () => false); assert.ok(!A.l.sim.players[0].vie); S.sortir(C.m); G.splice(2, 1); assert.ok(pas(4, () => S.sim.fin.ph === PODIUM), 'il ne reste que Bob'); pas(.2, () => false); assert.ok(B.m.p.roi); for (const { l } of G) assert.equal(l.sim.players.findIndex(p => p.roi), 1);
  S.choisir(A.m, 'revanche'); assert.equal(S.sim.fin.ph, COMPTE); B.m.p.roi = true; S.sim.fin.ph = PODIUM; S.sim.fin.t = 0; pas(.1, () => false); S.choisir(B.m, 'tour'); assert.equal(S.level, lv, 'seul le premier lance une nouvelle tour'); S.choisir(A.m, 'tour'); assert.notEqual(S.level, lv); pas(.2, () => false); assert.equal(S.sim.fin, undefined); assert.equal(S.sim.links.length, 1); assert.ok(B.m.p.roi, 'la couronne suit dans la partie suivante'); for (const { l } of G) { assert.ok(!l.sim.fin); assert.ok(l.sim.players[1].roi); assert.equal(l.sim.links.length, 1); }
});
