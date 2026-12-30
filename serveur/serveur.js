// Serveur de Cordée : fichiers du jeu + parties en ligne, sur un seul port.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Salle, nomPropre } from './salle.js';
import { preparer } from './tours.js';
const PORT = +process.env.PORT || 3000, MAX = +process.env.MAX_SALLES || 30, RAC = path.join(path.dirname(fileURLToPath(import.meta.url)), '../maquette');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2' }, F = new Map();
for (const f of fs.readdirSync(RAC, { recursive: true })) { const p = path.join(RAC, f), t = MIME[path.extname(f)]; if (t && fs.statSync(p).isFile()) { const b = fs.readFileSync(p); F.set('/' + f.split(path.sep).join('/'), { b, z: zlib.gzipSync(b), t, e: '"' + crypto.createHash('sha1').update(b).digest('hex').slice(0, 16) + '"' }); } }
F.set('/', F.get('/index.html'));
const salles = new Map(), GARDE = (+process.env.GARDE_HEURES || 6) * 36e5; // une cordée partie retrouve sa hauteur avec le même code
const srv = http.createServer((q, r) => {
  const u = (q.url || '/').split('?')[0]; if (u === '/sante') { r.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); return r.end(JSON.stringify({ cordee: true, salles: salles.size })); }
  const f = F.get(u); if (!f || (q.method !== 'GET' && q.method !== 'HEAD')) { r.writeHead(f ? 405 : 404); return r.end(); }
  const h = { 'content-type': f.t, etag: f.e, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff', vary: 'accept-encoding' }; if (q.headers['if-none-match'] === f.e) { r.writeHead(304, h); return r.end(); }
  const gz = /\bgzip\b/.test(q.headers['accept-encoding'] || ''), b = gz ? f.z : f.b; if (gz) h['content-encoding'] = 'gzip'; h['content-length'] = b.length; r.writeHead(200, h); r.end(q.method === 'HEAD' ? undefined : b);
});
const wss = new WebSocketServer({ server: srv, path: '/ws', maxPayload: 1024 });
const code = () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ'; let c; do c = Array.from({ length: 4 }, () => A[crypto.randomInt(A.length)]).join(''); while (salles.has(c)); return c; };
// Quand tout est pris, la plus ancienne cordée vide laisse sa place.
const deLaPlace = () => { if (salles.size < MAX) return true; const v = [...salles.values()].filter(s => !s.membres.length).sort((a, b) => a.vide - b.vide)[0]; return !!v && salles.delete(v.code); };
wss.on('connection', ws => {
  let salle = null, moi = null, jetons = 200, der = Date.now(); ws.vivant = true; ws.on('pong', () => ws.vivant = true); ws.on('error', () => { });
  const erreur = t => ws.send(JSON.stringify({ a: 'erreur', t }));
  ws.on('message', brut => {
    const n = Date.now(); jetons = Math.min(200, jetons + (n - der) * .12); der = n; if (--jetons < 0) return ws.close(1008); // au plus 120 messages par seconde
    let d; try { d = JSON.parse(brut); } catch { return; } if (!d || typeof d !== 'object') return;
    if (d.a === 'ping') return ws.send(JSON.stringify({ a: 'pong', i: +d.i || 0 }));
    if (moi) { if (d.a === 'in') salle.touches(moi, d); else if (d.a === 'regler') salle.regler(moi, d); else if (d.a === 'fin') salle.choisir(moi, d.q); else if (d.a === 'quitter') { salle.sortir(moi); moi = salle = null; } return; }
    if (d.a === 'creer') { if (!deLaPlace()) return erreur('Le serveur est plein, réessaie plus tard.'); salle = new Salle(code()); salles.set(salle.code, salle); }
    else if (d.a === 'rejoindre') { salle = salles.get(String(d.code || '').toUpperCase().trim()); if (!salle) return erreur('Aucune partie avec ce code.');
      const old = d.jeton && salle.membres.find(m => m.jeton === d.jeton); if (old) { const w = old.ws; old.ws = ws; moi = old; if (w && w !== ws) w.close(4000); return salle.infos(); }
      if (salle.membres.length >= 8) { salle = null; return erreur('Cette cordée est déjà complète (8 joueurs).'); } }
    else if (d.a === 'hub') { // depuis le Hub : une cordée par partie, sans code à taper
      const t = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', partie = t(d.partie, 80), id = t(d.id, 60), cle = t(d.cle, 80); if (!partie || !id || cle.length < 8) return;
      const c = 'hub:' + partie; salle = salles.get(c);
      if (!salle) { if (!deLaPlace()) { salle = null; return erreur('Le serveur est plein, réessaie plus tard.'); } salle = new Salle(c, { depart: d.depart, but: d.but, lg: d.lg }); salles.set(c, salle); }
      const old = salle.membres.find(m => m.id === id); if (old) { if (old.cle !== cle) { salle = null; return erreur('Cette place est déjà prise.'); } const w = old.ws; old.ws = ws; moi = old; if (w && w !== ws) w.close(4000); return salle.infos(); }
      if (salle.membres.length >= 8) { salle = null; return erreur('Cette cordée est déjà complète (8 joueurs).'); }
      moi = { ws, id, cle, nom: nomPropre(d.nom), jeton: crypto.randomUUID(), p: null, depuis: 0 }; return salle.entrer(moi);
    }
    else return;
    moi = { ws, nom: nomPropre(d.nom), jeton: crypto.randomUUID(), p: null, depuis: 0 }; salle.entrer(moi);
  });
  ws.on('close', () => { if (moi && moi.ws === ws) salle.couper(moi); });
});
let t0 = performance.now(), acc = 0;
const horloge = setInterval(() => { const t = performance.now(); acc = Math.min(acc + t - t0, 100); t0 = t; while (acc >= 1000 / 60) { acc -= 1000 / 60; for (const s of salles.values()) { try { s.avancer(); } catch (e) { console.error('salle', s.code, e); salles.delete(s.code); s.membres.forEach(m => m.ws?.close(1011)); } } } for (const s of salles.values()) if (!s.membres.length && Date.now() - s.vide > GARDE) salles.delete(s.code); }, 8);
const pouls = setInterval(() => { for (const w of wss.clients) { if (!w.vivant) { w.terminate(); continue; } w.vivant = false; w.ping(); } }, 15000);
srv.listen(PORT, () => { console.log(`Cordée écoute sur le port ${PORT}`); preparer(); });
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { clearInterval(horloge); clearInterval(pouls); for (const w of wss.clients) w.close(1001); srv.close(() => process.exit(0)); setTimeout(() => process.exit(0), 1500).unref(); });
