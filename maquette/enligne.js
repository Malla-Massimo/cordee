// Partie en ligne côté joueur : on simule tout de suite chez soi, et on se recale en douceur sur le serveur.
import { Sim } from './sim.js';
import { deballer } from './finale.js';
const ROUTE = ['u', 'vs', 'vu', 'h', 'vh', 'choc', 'cp', 'abri', 'ln', 'phi', 'st'];
export class Ligne {
  constructor(level, ev) { this.level = level; this.ev = ev; this.moi = 0; this.joueurs = []; this.sim = null; this.lag = .05; this.der = ''; this.te = 0; this.essais = 0; }
  url() { return new URL('ws', location.href.split(/[?#]/)[0]).href.replace(/^http/, 'ws'); }
  ouvrir(msg) {
    this.fini = false; const ws = this.ws = new WebSocket(this.url());
    ws.onopen = () => { this.essais = 0; ws.send(JSON.stringify(msg)); clearInterval(this.pi); this.pi = setInterval(() => this.dire({ a: 'ping', i: Math.round(performance.now()) }), 2000); };
    ws.onmessage = e => { let d; try { d = JSON.parse(e.data); } catch { return; } this.recu(d); };
    ws.onclose = () => { if (this.ws !== ws) return; clearInterval(this.pi); if (this.fini || !this.hub && (!this.code || this.essais > 8)) { this.ev.coupe(); return; } this.essais++; this.ev.note('Connexion perdue, on se raccroche…'); setTimeout(() => { if (!this.fini) this.ouvrir(this.hub || { a: 'rejoindre', code: this.code, jeton: this.jeton, nom: this.nom }); }, 500 * Math.min(8, this.essais)); };
  }
  dire(o) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(o)); }
  quitter() { this.fini = true; this.dire({ a: 'quitter' }); this.code = null; this.ws?.close(); }
  recu(d) {
    if (d.a === 'pong') { const r = (performance.now() - d.i) / 1000; this.lag += (Math.min(.2, r / 2) - this.lag) * .3; }
    else if (d.a === 'erreur') { this.fini = true; this.code = null; this.ev.erreur(d.t); this.ws.close(); }
    else if (d.a === 'fini') window.hub?.fini(d.r);
    else if (d.a === 'prix') this.prix = d.b;
    else if (d.a === 'note') this.ev.note(d.t);
    else if (d.a === 'salle') { const neuf = this.code !== d.code; if (d.graine !== this.level.graine) { this.level = this.ev.tour(d.graine); this.sim = null; } /* même numéro, même tour chez tout le monde */ Object.assign(this, { code: d.code, moi: d.toi, jeton: d.jeton, joueurs: d.joueurs, lg: d.lg }); this.refaire = true; this.ev.salle(neuf); }
    else if (d.a === 'e' && this.code) this.etat(d);
  }
  etat(d) {
    const n = d.p.length; let net = false;
    if (!this.sim || this.sim.players.length !== n || this.refaire) { net = true; this.refaire = false; if (!this.sim || this.sim.players.length !== n) { this.sim = new Sim(this.level.cols, n, i => [d.p[i][0], d.p[i][1], d.p[i][2], d.p[i][6]], this.lg, this.level); for (const p of this.sim.players) { let m = 1e9; this.level.route.forEach((r, k) => { const e = Math.abs(r.top - p.y) * 3 + Math.hypot(r.c.x - p.x, r.c.z - p.z); if (e < m) { m = e; p.k = k; } }); } /* où l'on est sur le chemin, pour orienter la caméra */ this.sim.client = true; this.ev.sim(); } this.sim.lmax = this.lg; }
    const s = this.sim, L = this.lag, et = d.t + L - s.t; if (net || Math.abs(et) > .25) s.t = d.t + L; else s.t += et * .1;
    d.p.forEach((q, i) => {
      const p = s.players[i], tx = q[0] + q[3] * L, ty = q[1] + q[4] * L, tz = q[2] + q[5] * L, e = Math.hypot(tx - p.x, ty - p.y, tz - p.z), k = net || e > 2.2 ? 1 : i === this.moi ? .12 : .25;
      p.x += (tx - p.x) * k; p.y += (ty - p.y) * k; p.z += (tz - p.z) * k; p.vx += (q[3] - p.vx) * k; p.vy += (q[4] - p.vy) * k; p.vz += (q[5] - p.vz) * k;
      if (i === this.moi) { const g = q[10]; if (g && !p.grab && !p.in.grab && s.cols[g[0]]) p.grab = { c: s.cols[g[0]], l: g.slice(1, 4), n: g.slice(4, 7), aide: true }; } else { const I = p.in, b = q[9]; I.x = q[7]; I.z = q[8]; I.run = !!(b & 1); I.jump = !!(b & 2); I.grab = !!(b & 4); I.haul = !!(b & 8); I.brace = !!(b & 16); I.frappe = !!(b & 32); p.yaw += ((q[6] - p.yaw + 9.4248) % 6.2832 - 3.1416) * .3; const g = q[10]; if (g && !p.grab && s.cols[g[0]]) p.grab = { c: s.cols[g[0]], l: g.slice(1, 4), n: g.slice(4, 7), aide: !I.grab }; else if (!g) p.grab = null; }
      const x = q[11]; if (x) { if (x[0] > 0 && !(p.ko > 0)) p.grab = null; p.ko = x[0]; p.batte = x[1]; if (i !== this.moi || p.coup <= 0) p.coup = x[2]; p.sur = x[3]; p.abri = x[4]; } else { p.ko = p.batte = 0; p.sur = -1; } const bord = x ? x[5] : -1, vol = x ? x[7] - L : 0; if (bord >= 0) { p.grab = null; p.vol = 0; p.place = x[6]; } else if (vol > 0) p.vol = vol; else if (p.vol > .15 && !(x && x[7])) p.vol = 0; p.siege = bord;
    });
    s.players.forEach(p => p.par = -1); s.players.forEach(p => { if (p.sur >= 0 && s.players[p.sur]) s.players[p.sur].par = p.i; });
    s.battes = new Map(d.b || []); const vus = new Map((d.w || []).map(e => [e[0], e])); for (const c of s.etats) { const e = vus.get(c.i); if (!e) { if (c.s || c.v) c.s = c.v = c.w8 = 0; if (c.course) c.cp = 0; continue; } if (c.course) { const k = net || c.v !== e[2] || Math.abs(e[1] + e[5] * L - c.s) > 3 ? 1 : .25; c.s += (e[1] + e[5] * L - c.s) * k; ROUTE.forEach((q, j) => c[q] += (e[4 + j] - c[q]) * k); c.v = e[2]; c.w8 = e[3]; continue; } if (c.vole) { const k = net ? 1 : .2; c.s += (Math.min(c.L, Math.max(0, e[1] + e[2] * L)) - c.s) * k; c.v += (e[2] - c.v) * k; c.w8 += (e[3] - c.w8) * k; continue; } if (c.balance || c.duo) { const k = net ? 1 : .25; c.s += (e[1] - c.s) * k; c.v += (e[2] - c.v) * k; c.w8 = e[3]; continue; } if (c.danse) { c.vies = e[4]; if (c.v !== e[2]) { if (e[2] === 1) { c.juge = -1; for (const p of s.players) { p.bon = -1; p.da = 1; p.hop = 0; p.avis = ''; } } else if (e[2] === 3 && c.v === 1) { c.w8 = 0; const m = s.players[this.moi]; if (m) m.dit = c.s > .96 ? 'bravo' : 'balaye'; } c.v = e[2]; c.w8 = -9; } const w = e[3] + 2 * L; if (Math.abs(w - c.w8) > .25) c.w8 = w; else c.w8 += (w - c.w8) * .1; if (c.v !== 1) c.s = e[1]; continue; } /* l'horloge du rythme avance d'un aller-retour : la touche arrive au serveur au bon moment */ if (c.kind === 'canon' && c.v === 2 && e[2] === 2) { c.s += (e[1] - c.s) * .25; c.w8 += ((e[3] - c.w8 + 9.4248) % 6.2832 - 3.1416) * .25; continue; } if (!c.geante && c.mv?.f !== 'port') { if (c.v !== e[2] || Math.abs(c.s - e[1]) > .3) c.s = e[1]; c.v = e[2]; c.w8 = e[3]; continue; } const ds = e[1] + (c.geante ? e[2] * L : e[2] === 1 ? L / c.mv.V : e[2] === 3 ? -L / c.mv.V : 0) - c.s; c.s += Math.abs(ds) > (c.geante ? 1 : .15) ? ds : ds * .2; c.v = e[2]; c.w8 = e[3]; }
     s.links.forEach((l, i) => { l.L += ((d.l[i] ?? l.L) - l.L) * (net ? 1 : .3); });
    deballer(s, d.f, d.p); s.players.forEach((p, i) => p.roi = i === d.r);
  }
  touches(I) { const b = (I.run ? 1 : 0) | (I.jump ? 2 : 0) | (I.grab ? 4 : 0) | (I.haul ? 8 : 0) | (I.brace ? 16 : 0) | (I.frappe ? 32 : 0), k = [I.x.toFixed(2), I.z.toFixed(2), b].join(), t = performance.now(), bb = b !== this.bb; if ((k !== this.der && (bb || t - this.te > 33)) || t - this.te > 500) { this.der = k; this.bb = b; this.te = t; this.dire({ a: 'in', x: +I.x.toFixed(2), z: +I.z.toFixed(2), b }); } }
}
