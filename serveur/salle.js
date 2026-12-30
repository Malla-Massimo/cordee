// Une salle = une cordée. Le serveur fait foi : les joueurs n'envoient que leurs touches.
import { Sim, near, rank } from '../maquette/sim.js';
import { reprise, poserSur } from '../maquette/level.js';
import { tour } from './tours.js';
import { asseoir } from '../maquette/engins.js';
import { demander, emballer, PODIUM } from '../maquette/finale.js';
const ROUTE = ['u', 'vs', 'vu', 'h', 'vh', 'choc', 'cp', 'abri', 'ln', 'phi', 'st']; // l'état d'un véhicule, lu dans le même ordre par enligne.js
const r2 = v => Math.round(v * 1000) / 1000;
export const nomPropre = n => String(n ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '').trim().slice(0, 14) || 'Grimpeur';
export class Salle {
  constructor(code, hub, level = tour()) { // chaque partie a sa propre tour
    this.code = code; this.hub = !!hub; this.level = level; this.membres = []; this.k = 0; this.theme = 0; this.lg = 5; this.tic = 0; this.vide = 0; this.sim = null; this.salon = hub; this.regles(); }
  regles() { const hub = this.salon; this.k = this.theme = 0; this.but = this.level.haut; this.fete = this.gagne = false;
    if (hub) { const Z = this.level.zones, z = Z[Math.max(0, Math.min(Z.length - 1, hub.depart | 0))], b = +hub.but, l = +hub.lg; this.k = z.route; this.theme = z.t; if (b > 0) this.but = Math.min(this.level.haut, z.base + b); if (l >= 3 && l <= 8) this.lg = l; } } // réglages choisis dans le salon du Hub
  envoyer(o, sauf) { const s = JSON.stringify(o); for (const m of this.membres) if (m.ws && m !== sauf && m.ws.readyState === 1 && m.ws.bufferedAmount < 2e5) m.ws.send(s); }
  prix(b = this.sim?.fin?.bilan, m = null) { if (!b) return; if (!b.noms) b.noms = this.membres.map(q => q.nom); const o = { a: 'prix', b }; if (!m) this.envoyer(o); else if (m.ws?.readyState === 1) m.ws.send(JSON.stringify(o)); }
  infos() { this.membres.forEach((m, i) => { if (m.ws?.readyState === 1) m.ws.send(JSON.stringify({ a: 'salle', code: this.code, graine: this.level.graine, toi: i, jeton: m.jeton, lg: this.lg, joueurs: this.membres.map(q => ({ nom: q.nom, la: !!q.ws })) })); }); this.etat(); }
  // Reconstruit la chaîne quand quelqu'un arrive ou part, sans déplacer ceux qui grimpent déjà.
  refaire() {
    const n = this.membres.length, old = this.sim; if (!n) { this.sim = null; return; } old?.players.forEach(p => { if (p.sur >= 0) old.poser(p); });
    const base = poserSur(this.level, this.k), av = this.membres.map(m => m.p); this.pris = [];
    this.sim = new Sim(this.level.cols, n, (i, k) => { const p = av[i]; if (p) return [p.x, p.y, p.z, p.yaw]; const v = av.findLast?.(q => q); return v ? this.aCote(v) : base(i, k); }, this.lg, this.level, !!old);
    this.sim.but = this.but; if (old) this.sim.reprendre(old, av); this.sim.players.forEach((p, i) => { if (!av[i]) { p.k = this.k; const v = av.findLast?.(q => q); if (v?.siege >= 0) asseoir(this.sim, p, this.level.cols[v.siege]); else if (v && v.vol > 0) Object.assign(p, { vol: v.vol, vx: v.vx, vy: v.vy, vz: v.vz, g: v.g }); } this.membres[i].p = p; if (this.membres[i].roi) p.roi = true; }); // on monte directement à bord si la cordée roule
  }
  aCote(v) { // à côté du dernier de la cordée s'il est posé, sinon juste au-dessus de lui
    const c = v.ground > 0 && v.col, P = this.sim?.players || [], pris = this.pris ||= [];
    if (c && !c.mv && !c.geante) for (const d of [.8, 1.6, 2.4]) for (let a = 0; a < 12; a++) { const q = near({ c }, { x: v.x + Math.cos(a * .524) * d, z: v.z + Math.sin(a * .524) * d }, .4); if ([...P, ...pris].every(o => Math.hypot(q[0] - o.x, q[1] - o.z) > .72 || Math.abs(o.y - v.y) > 1.6)) { pris.push({ x: q[0], y: v.y, z: q[1] }); return [q[0], v.y + .05, q[1], v.yaw]; } }
    return [v.x, v.y + 1.6, v.z, v.yaw];
  }
  entrer(m) { this.membres.push(m); this.vide = 0; this.refaire(); this.infos(); this.prix(undefined, m); this.envoyer({ a: 'note', t: `${m.nom} rejoint la cordée` }, m); }
  // La dernière plateforme de la cordée : si tout le monde part, la partie reprend là.
  noter() { const P = this.sim?.players; if (P?.length) this.k = reprise(this.level, Math.max(0, rank(P[0]))); }
  sortir(m) { this.noter(); const i = this.membres.indexOf(m); if (i < 0) return; this.membres.splice(i, 1); if (!this.membres.length) this.vide = Date.now(); m.p = null; this.refaire(); this.infos(); this.envoyer({ a: 'note', t: `${m.nom} a quitté la cordée` }); }
  couper(m) { m.ws = null; m.depuis = Date.now(); if (m.p) Object.assign(m.p.in, { x: 0, z: 0, run: false, jump: false, grab: false, haul: false, brace: false, frappe: false }); this.infos(); }
  touches(m, d) { const f = v => Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0, I = m.p?.in; if (!I) return; let x = f(d.x), z = f(d.z); const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } const b = d.b | 0; I.x = x; I.z = z; I.run = !!(b & 1); I.jump = !!(b & 2); I.grab = !!(b & 4); I.haul = !!(b & 8); I.brace = !!(b & 16); I.frappe = !!(b & 32); }
  enBas() { this.level = tour(); this.regles(); for (const m of this.membres) m.p = null; this.sim = null; this.refaire(); this.infos(); this.envoyer({ a: 'note', t: 'Nouvelle tour, on repart !' }); }
  // Au podium : la revanche est ouverte à tous, le premier de la cordée peut lancer une nouvelle tour.
  choisir(m, q) { if (this.sim?.fin?.ph !== PODIUM) return; if (q === 'tour') { if (this.membres[0] === m) this.enBas(); } else if (demander(this.sim, q)) { if (q === 'suite') { this.but = this.sim.but; this.fete = false; } this.envoyer({ a: 'note', t: q === 'suite' ? 'On se rattache, et on continue à grimper !' : `${m.nom} demande une revanche !` }); } }
  regler(m, d) { // le premier de la cordée règle la partie
    if (this.hub || this.membres[0] !== m) return; // dans le Hub, tout se règle au salon
    if (Number.isFinite(d.lg)) { this.lg = Math.max(3, Math.min(8, d.lg)); if (this.sim) { this.sim.lmax = this.lg; this.sim.links.forEach(l => l.L = Math.min(l.L, this.lg)); } }
    if (d.bas) return this.enBas();
    this.infos();
  }
  avancer() {
    for (const m of this.membres.slice()) if (!m.ws && Date.now() - m.depuis > 20000) this.sortir(m);
    if (!this.sim) return; this.sim.step(1 / 60); const P = this.sim.players, L = this.level, f = this.sim.fin; let t = 0; L.zones.forEach((Z, i) => { if (P[0].y > Z.base - .3) t = i; });
    if (t > this.theme && P[0].ground > 0) { this.theme = t; this.envoyer({ a: 'note', t: `Nouveau thème : ${L.zones[t].nom}` }); }
    if (f && !this.fete) { this.fete = true; this.prix(); } // tout en haut : place à la fête
    if (f?.ph === PODIUM) { this.membres.forEach(m => m.roi = !!m.p?.roi); if (this.hub && !this.gagne && f.t > 6) { this.gagne = true; const h = Math.round(this.but); this.envoyer({ a: 'fini', r: this.membres.map(m => ({ id: m.id, score: h })) }); } }
    if (++this.tic % 2 === 0) this.etat();
  }
  etat() { const s = this.sim; if (!s) return; this.envoyer({ a: 'e', t: r2(s.t), p: s.players.map(p => { const I = p.in; return [r2(p.x), r2(p.y), r2(p.z), r2(p.vx), r2(p.vy), r2(p.vz), r2(p.yaw), r2(I.x), r2(I.z), (I.run ? 1 : 0) | (I.jump ? 2 : 0) | (I.grab ? 4 : 0) | (I.haul ? 8 : 0) | (I.brace ? 16 : 0) | (I.frappe ? 32 : 0), p.grab ? [p.grab.c.i, ...p.grab.l.map(r2), ...p.grab.n.map(r2)] : 0, p.ko > 0 || p.batte || p.coup > 0 || p.sur >= 0 || p.abri > 0 || p.siege >= 0 || p.vol > 0 ? [r2(p.ko), p.batte, r2(p.coup), p.sur, r2(p.abri), p.siege, p.place, r2(Math.max(0, p.vol))] : 0]; }), b: [...s.battes].filter(e => e[1] > s.t).map(e => [e[0], r2(e[1])]), w: s.etats.filter(c => c.course ? c.v || c.w8 || c.cp > 3 : c.s || c.v || c.w8).map(c => c.course ? [c.i, r2(c.s), c.v, r2(c.w8), ...ROUTE.map(k => r2(c[k]))] : [c.i, r2(c.s), r2(c.v), r2(c.w8), c.vies || 0]), l: s.links.map(l => r2(l.L)), f: emballer(s), r: s.players.findIndex(p => p.roi) }); }
}
