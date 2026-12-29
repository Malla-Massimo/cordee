import test from 'node:test'; import assert from 'node:assert/strict'; import { spawn } from 'node:child_process'; import { WebSocket } from 'ws';
const PORT = 3999, attends = ms => new Promise(r => setTimeout(r, ms));
const jouer = m => new Promise((ok, non) => { const w = new WebSocket(`ws://127.0.0.1:${PORT}/ws`), j = { w, dire: o => w.send(JSON.stringify(o)) }; w.on('error', non); w.on('open', () => j.dire(m)); w.on('message', b => { const d = JSON.parse(b); j[d.a] = d; if (d.a === 'salle' || d.a === 'erreur') ok(j); }); });
const hub = (partie, id, cle, plus) => jouer({ a: 'hub', partie, id, cle: cle + '-cle-longue', nom: id, ...plus });
test('serveur', async t => {
  const s = spawn('node', ['serveur/serveur.js'], { env: { ...process.env, PORT } }); await new Promise(r => s.stdout.once('data', r)); t.after(() => s.kill());
  await t.test('les fichiers', async () => { for (const f of ['/', '/main.js', '/polices/figtree.woff2']) assert.equal((await fetch(`http://127.0.0.1:${PORT}${f}`)).status, 200); assert.equal((await fetch(`http://127.0.0.1:${PORT}/../package.json`)).status, 404); });
  await t.test('Hub : même partie, même cordée, et chacun retrouve sa place', async () => {
    const a = await hub('p1', 'ana', 'a', { depart: 3, but: 300, lg: 7 }), b = await hub('p1', 'bob', 'b'); await attends(200); assert.equal(a.salle.joueurs.length, 2); assert.equal(a.salle.lg, 7); assert.ok(a.e.p[0][1] > 899);
    b.w.close(); await attends(200); assert.equal(a.salle.joueurs[1].la, false); assert.equal((await hub('p1', 'bob', 'voleur')).erreur.t, 'Cette place est déjà prise.');
    const b2 = await hub('p1', 'bob', 'b'); assert.equal(b2.salle.toi, 1); assert.equal(b2.salle.joueurs.length, 2); const c = await hub('p2', 'ana', 'a'); assert.equal(c.salle.joueurs.length, 1); await attends(100); assert.ok(c.e.p[0][1] < 5);
  });
  await t.test('un message de travers ne casse rien', async () => { const a = await hub('p3', 'x', 'x', { depart: 'zz', but: {}, lg: 'NaN' }); a.w.send('pas du json'); a.w.send('[1]'); a.dire({ a: 'in', x: 1e9, z: null, b: 'q' }); a.dire({ a: 'regler', bas: 1 }); await attends(200); assert.ok(a.e.p[0].every(v => typeof v !== 'number' || Number.isFinite(v))); assert.equal((await fetch(`http://127.0.0.1:${PORT}/sante`)).status, 200); });
  await t.test('avec un code, sans le Hub', async () => { const a = await jouer({ a: 'creer', nom: 'Ana' }); assert.match(a.salle.code, /^[A-Z]{4}$/); const b = await jouer({ a: 'rejoindre', code: a.salle.code, nom: 'Bob' }); assert.equal(b.salle.toi, 1); });
});

test('on s’arrête net en lâchant les touches après un saut, même sur la glace', async () => {
  const { Sim } = await import('../maquette/sim.js'), m = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  for (const gl of [1, .6]) {
    const c = { t: 'b', x: 0, y: -1, z: 0, hx: 49, hy: 1, hz: 49, m, vx: 0, vy: 0, vz: 0, gl, g: 1 };
    const s = new Sim([c], 2, i => [-20, 0, i * 1.5, 0], 5), p = s.players[0], pas = n => { while (n--) s.step(1 / 60); };
    pas(30); for (const q of s.players) Object.assign(q.in, { x: 1, run: true }); pas(60);
    for (const q of s.players) q.in.jump = true; pas(12); while (p.ground <= 0) pas(1);
    const x = p.x; for (const q of s.players) Object.assign(q.in, { x: 0, jump: false }); pas(60);
    assert.ok(p.x - x < .3, `glisse de ${(p.x - x).toFixed(2)} m`);
  }
});

test('une seule touche : elle remonte l’équipier qui pend, sinon elle porte ou agrippe', async () => {
  const { Sim } = await import('../maquette/sim.js'), m = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const c = { t: 'b', x: 0, y: 19.5, z: 0, hx: 4, hy: .5, hz: 5, m, vx: 0, vy: 0, vz: 0, gl: 1, g: 1 };
  const s = new Sim([c], 2, i => i ? [4.6, 19.5, 0, 0] : [2.5, 20, 0, 0], 4), [p, q] = s.players;
  const pas = (n, e) => { while (n--) { p.in.grab = e; p.in.haul = s.tirer(p, e); s.step(1 / 60); } };
  p.in.brace = true; pas(60, false); assert.ok(q.pend > 0 && !p.in.haul); p.in.brace = false; pas(5, true); assert.ok(p.in.haul);
  pas(150, true); assert.ok(q.ground > 0 && q.y > 19.9); pas(5, false);
  q.ko = 5; q.x = p.x + 1; pas(5, true); assert.equal(p.sur, 1); assert.ok(!p.in.haul);
});

test('le dernier est accroché au bord : toute la cordée remonte, même en martelant saut', async () => {
  const { Sim } = await import('../maquette/sim.js'), m = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  for (const n of [2, 4, 8]) for (const saut of [false, true]) {
    const c = { t: 'b', x: 0, y: 58, z: 0, hx: 4, hy: 2, hz: 5, m, vx: 0, vy: 0, vz: 0, gl: 1, g: 1 };
    const s = new Sim([c], n, i => i ? [4.75, 58.4 - 1.8 * i, .4, 0] : [4.4, 58.55, 0, 0], 4), P = s.players, haut = p => p.ground > 0 && p.y > 59;
    for (let t = 0; t < 2400 && !P.every(haut); t++) {
      P.forEach((p, i) => { p.in.grab = true; p.in.jump = saut && !!p.grab && t % 30 < 4; p.in.x = haut(p) && !s.pendant(p) && p.x > 2.5 - (i % 4) * .9 ? -.7 : 0; p.in.haul = s.tirer(p, true); }); s.step(1 / 60);
    }
    assert.ok(P.every(haut), `${n} joueurs, ${saut ? 'avec' : 'sans'} saut`);
  }
});

test('on remonte seul avec E, sans aide, même avec toute la cordée dessous', async () => {
  const { Sim } = await import('../maquette/sim.js'), m = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  for (const n of [2, 4, 8]) {
    const c = { t: 'b', x: 0, y: 58, z: 0, hx: 4, hy: 2, hz: 5, m, vx: 0, vy: 0, vz: 0, gl: 1, g: 1 };
    const s = new Sim([c], n, i => i ? [4.6, 60 - 1.8 * i, .2, 0] : [2, 60, 0, 0], 4), P = s.players, haut = p => p.ground > 0 && p.y > 59;
    for (let t = 0; t < 1800 && !P.every(haut); t++) {
      P.forEach((p, i) => { p.in.grab = i > 0; p.in.x = i && haut(p) && !s.pendant(p) && p.x > 2.4 - (i % 4) * .9 ? -.7 : 0; p.in.haul = s.tirer(p, p.in.grab); }); s.step(1 / 60);
    }
    assert.ok(P.every(haut), `${n} joueurs`);
  }
});
