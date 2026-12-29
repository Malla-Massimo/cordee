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
