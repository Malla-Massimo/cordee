// Le son de Cordée. Il regarde la partie à chaque image et en déduit ce qu'on entend : il ne change jamais rien au jeu.
// La simulation est relue à chaque appel (elle peut être remplacée à tout moment), et rien ne démarre avant le premier geste du joueur.
import { fabriquer, BRUITS, FONDS, HZ } from './bruits.js';
import { composer } from './musiques.js';
import { phase } from './defis.js';
const cl = (v, a, b) => v < a ? a : v > b ? b : v, PORTEE = 34, VOIX = 26, NIVEAU = 1.3;
const PAUSE = 24; // secondes de calme quand un air a été joué deux fois
const TREUILS = new Set(['nacelle', 'asc', 'godet', 'cabine', 'cage']), COUPS = new Set(['piston', 'machoire', 'surgi', 'belier']);
// Quand une action rapproche deux bruits identiques, on n'en garde qu'un.
const REPOS = { tension: 4, maillon: .16, pose: .09, saut: .12, choc: .15, tole: .25, bonk: .3, zap: .25, cri: 1.5, chute: .3, verin: .12, alerte: .2, pics: .12, grille: .15 };

export class Son {
  constructor({ musique = .7, effets = .8, muet = false } = {}) { Object.assign(this, { musique, effets, muet, ctx: null, sons: new Map(), fonds: new Map(), der: new Map(), n: 0, zone: null, air: null, sim: null, faim: [], chute: 0, action: 0, joues: [] }); }
  // À appeler sur un clic ou une touche : les navigateurs refusent tout son avant.
  reveiller() {
    if (this.ctx) { if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume().catch(() => { }); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A || !window.OfflineAudioContext) return;
    let C; try { C = this.ctx = new A({ latencyHint: 'interactive' }); } catch { return; }
    const g = (v, vers) => { const n = C.createGain(); n.gain.value = v; n.connect(vers); return n; }, lim = C.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 8; lim.attack.value = .004; lim.release.value = .16; lim.connect(C.destination);
    this.sortie = g(this.muet ? 0 : NIVEAU, lim); this.busE = g(this.effets ** 2 * 1.1, this.sortie); this.busM = g(this.musique ** 2, this.sortie); this.creux = g(1, this.busM); this.voile = C.createBiquadFilter(); this.voile.type = 'lowpass'; this.voile.frequency.value = 18000; this.voile.connect(this.creux);
    this.faim = [...Object.keys(BRUITS).filter(k => !k.startsWith('pas-')), ...Object.keys(FONDS)]; // fabriqués un par un, entre deux images
    document.addEventListener('visibilitychange', () => { if (document.hidden) C.suspend().catch(() => { }); else C.resume().catch(() => { }); });
    C.resume?.().catch(() => { });
  }
  regler(o) { Object.assign(this, o); if (!this.ctx) return; const t = this.ctx.currentTime; this.sortie.gain.setTargetAtTime(this.muet ? 0 : NIVEAU, t, .03); this.busE.gain.setTargetAtTime(this.effets ** 2 * 1.1, t, .03); this.busM.gain.setTargetAtTime(this.musique ** 2, t, .05); }
  tampons(nom) { let L = this.sons.get(nom); if (!L) { L = fabriquer(nom).map(s => { const b = this.ctx.createBuffer(1, s.length, HZ); b.copyToChannel(s, 0); return b; }); this.sons.set(nom, L); } return L; }
  // Un bruit ponctuel. o : où (un point, ou rien si c'est « dans la tête »). v : volume, r : vitesse.
  jouer(nom, o, v = 1, r = 1) {
    const C = this.ctx; if (!C || C.state !== 'running') return; const t = C.currentTime, R = REPOS[nom]; if (R && t - (this.der.get(nom) ?? -9) < R) return;
    let p = 0; if (o) { const q = this.placer(o); v *= q.v; p = q.p; } if (v < .012 || this.n >= VOIX && v < .5) return; this.der.set(nom, t);
    const L = this.tampons(nom), s = C.createBufferSource(), g = C.createGain(); s.buffer = L[Math.random() * L.length | 0]; s.playbackRate.value = r * (.96 + Math.random() * .08); g.gain.value = v; s.connect(g);
    if (Math.abs(p) > .04 && C.createStereoPanner) { const k = C.createStereoPanner(); k.pan.value = p; g.connect(k); k.connect(this.busE); } else g.connect(this.busE);
    this.n++; s.onended = () => { this.n--; g.disconnect(); }; s.start(); if (this.joues.push(nom) > 400) this.joues.splice(0, 200);
  }
  // Plus c'est loin du grimpeur, plus c'est faible ; et ça vient de la gauche ou de la droite de l'image.
  placer(o) { const E = this.ou, x = o.x - E.x, y = o.y - E.y, z = o.z - E.z, d = Math.hypot(x, y, z); if (!(d < PORTEE)) return { v: 0, p: 0 }; const f = 1 - d / PORTEE; return { v: f * f * (d < 3 ? 1 : 1 / (1 + (d - 3) * .09)), p: cl((x * E.rx + z * E.rz) / (d + 5), -.8, .8) }; }
  // Un fond continu : à redire à chaque image, sinon il s'éteint.
  fond(nom, v, r = 1, o = null) { let p = 0; if (o) { const q = this.placer(o); v *= q.v; p = q.p; } const a = this.voulu.get(nom); if (!a || a.v < v) this.voulu.set(nom, { v, r, p }); }
  melanger() {
    const C = this.ctx, t = C.currentTime;
    for (const [nom, { v, r, p }] of this.voulu) if (v > .01 && !this.fonds.has(nom)) { const s = C.createBufferSource(), g = C.createGain(), k = C.createStereoPanner?.(); s.buffer = this.tampons(nom)[0]; s.loop = true; s.playbackRate.value = r; g.gain.value = 0; s.connect(g); if (k) { k.pan.value = p; g.connect(k); k.connect(this.busE); } else g.connect(this.busE); s.start(0, Math.random() * s.buffer.duration); this.fonds.set(nom, { s, g, k, v: 0, r, p, nul: 0 }); }
    for (const [nom, F] of this.fonds) { const q = this.voulu.get(nom), v = q && q.v > .01 ? q.v : 0; if (Math.abs(v - F.v) > .008 || !v && F.v) { F.v = v; F.g.gain.setTargetAtTime(v, t, .07); } if (q) { if (Math.abs(q.r - F.r) > .008) { F.r = q.r; F.s.playbackRate.setTargetAtTime(q.r, t, .06); } if (F.k && Math.abs(q.p - F.p) > .04) { F.p = q.p; F.k.pan.setTargetAtTime(q.p, t, .08); } }
      if (v) F.nul = t; else if (t - F.nul > 1.5) { F.s.stop(); F.g.disconnect(); this.fonds.delete(nom); } }
  }
  // ---- la musique ----
  async changer(zone) {
    if (this.zone === zone) return; const prem = !this.zone; this.zone = zone; if (!prem) this.jouer('theme', null, .5); const C = this.ctx;
    if (this.air) { const a = this.air, t = C.currentTime; this.air = null; a.g.gain.cancelScheduledValues(t); a.g.gain.setTargetAtTime(0, t, .6); setTimeout(() => { a.S.forEach(s => { try { s.stop(); } catch { } }); a.g.disconnect(); }, 3500); }
    let m; try { m = await composer(zone, () => this.zone === zone); } catch (e) { console.warn('musique', e); return; } if (!m || this.zone !== zone) return; // on a déjà changé de thème pendant l'écriture
    this.air = { m, S: [], g: C.createGain(), ga: C.createGain(), fin: 0 }; this.air.g.connect(this.voile); this.air.ga.gain.value = 0; this.air.ga.connect(this.air.g); this.lancerAir(); const a = this.air; try { a.act = await m.action(); } catch { } if (a.act && this.air === a) this.battre(a);
  }
  lancerAir() { const a = this.air, C = this.ctx, t = a.t0 = C.currentTime + .08; a.fin = t + a.m.duree * 2; a.S = []; const s = this.piste(a, a.m.fond, a.g); s.start(t); s.stop(a.fin + .05); a.g.gain.cancelScheduledValues(t); a.g.gain.setValueAtTime(0, t); a.g.gain.linearRampToValueAtTime(1, t + 1.2); a.g.gain.setValueAtTime(1, a.fin - 5); a.g.gain.linearRampToValueAtTime(0, a.fin); if (a.act) this.battre(a); }
  piste(a, b, g) { const s = this.ctx.createBufferSource(); s.buffer = b; s.loop = true; s.connect(g); a.S.push(s); return s; }
  battre(a) { const t = Math.max(a.t0, this.ctx.currentTime + .05); if (t > a.fin - 1) return; const s = this.piste(a, a.act, a.ga); s.start(t, (t - a.t0) % a.m.duree); s.stop(a.fin + .05); } // la rythmique rejoint l'air en mesure
  // ---- ce qui se passe dans le jeu ----
  // moi : le grimpeur du joueur. zone : l'identifiant du thème. jambes : la foulée dessinée, pour que le pas tombe avec le pied.
  image(sim, moi, cam, dt, { zone = 'chantier', jambes = null, sommet = false } = {}) {
    const C = this.ctx; if (!C || C.state !== 'running' || !sim) return; const P = sim.players, p = P[moi]; if (!p) return;
    const dx = cam.x - cam.tx, dz = cam.z - cam.tz, l = Math.hypot(dx, dz) || 1; this.ou = { x: cam.tx, y: cam.ty - 1, z: cam.tz, rx: dz / l, rz: -dx / l }; this.voulu = new Map();
    if (this.faim.length) { const n = this.faim.shift(); if (!this.sons.has(n)) this.tampons(n); }
    this.changer(zone); if (this.sim !== sim || this.nb !== P.length) this.regarder(sim); // nouvelle partie : on repart de l'état présent, sans rien faire sonner
    P.forEach((q, i) => this.grimpeur(sim, q, this.G[i], i === moi, zone, jambes?.[i]?.ph, dt)); this.chaine(sim); this.engins(sim, p); this.decor(sim, p, dt);
    if (sommet && !this.haut) this.jouer('sommet', null, .9); this.haut = sommet;
    // L'air siffle quand on tombe, et la musique se voile : on l'entend de loin, comme sous l'eau.
    const tombe = p.siege < 0 && !p.grab && p.ground <= 0 && !(p.pend > .1) ? Math.max(0, -p.vy - 9) / 24 : 0; this.chute += (tombe - this.chute) * Math.min(1, dt * 4);
    this.fond('vent', .05 + Math.min(.09, Math.max(0, p.y) / 26000) + Math.min(.75, this.chute * .9) + (p.vol > 0 ? .3 : 0), .85 + this.chute * .75); this.melanger();
    const t = C.currentTime, danse = sim.courses && p.siege >= 0 && sim.cols[p.siege]?.danse, bord = p.siege >= 0 && sim.cols[p.siege]?.v === 1, vif = bord || p.vol > 0 ? 1 : p.in.run && p.ground > 0 && Math.hypot(p.vx, p.vz) > 5 ? .55 : 0;
    this.action += (vif - this.action) * Math.min(1, dt * (vif > this.action ? 1.6 : .22)); const f = 18000 * .035 ** Math.min(1, this.chute * 1.5), k = danse ? .28 : 1 - Math.min(.35, this.chute * .4), a = danse ? 0 : this.action * .75;
    if (Math.abs(f - (this.f0 ?? 0)) > f * .03) this.voile.frequency.setTargetAtTime(this.f0 = f, t, .12); if (Math.abs(k - (this.k0 ?? 0)) > .02) this.creux.gain.setTargetAtTime(this.k0 = k, t, .25); if (this.air) { if (Math.abs(a - (this.air.a0 ?? 0)) > .02) this.air.ga.gain.setTargetAtTime(this.air.a0 = a, t, .2); if (t > this.air.fin + PAUSE) this.lancerAir(); }
  }
  // La plateforme à rythme a son propre air, écrit sur ses notes : grosse caisse sur chaque temps, charleston entre les deux, et la mélodie joue exactement les notes à taper.
  orchestre(sim, p) {
    const c = p.siege >= 0 && sim.cols[p.siege], D = c?.danse, C = this.ctx; if (!D || c.v !== 1) { this.mesure = null; return; }
    if (this.mesure?.c !== c || c.w8 < this.mesure.w - .5) this.mesure = { c, w: c.w8, a: c.w8 + .02 }; const M = this.mesure, fin = c.w8 + .16, t0 = C.currentTime - c.w8, d = D.pas / 2; M.w = c.w8;
    const hz = n => 110 * 2 ** (n / 12), RACINE = [0, -4, 3, -2], GAMME = [12, 15, 19, 22, 24, 19, 15, 17], AIR = [4, 2, 3, 1, 5, 4, 7, 2, 0, 3, 4, 6];
    const son = (t, type, f, v, l, o = {}) => { const s = C.createOscillator(), g = C.createGain(); s.type = type; s.frequency.setValueAtTime(f, t); if (o.f) s.frequency.exponentialRampToValueAtTime(o.f, t + (o.l || l)); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(.001, t + l); s.connect(g); g.connect(this.busM); s.onended = () => g.disconnect(); s.start(t); s.stop(t + l + .02); };
    const souffle = (t, v, l) => { if (!this.gresil) { const b = this.gresil = C.createBuffer(1, HZ / 4 | 0, HZ), a = b.getChannelData(0); let q = 0; for (let i = 0; i < a.length; i++) { const r = Math.random() * 2 - 1; a[i] = (r - q) * .5; q = r; } } const s = C.createBufferSource(), g = C.createGain(); s.buffer = this.gresil; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + l); s.connect(g); g.connect(this.busM); s.onended = () => g.disconnect(); s.start(t); s.stop(t + l); };
    for (let k = Math.ceil((M.a - D.t0) / d - 1e-6); D.t0 + k * d < fin; k++) { const w = D.t0 + k * d, t = Math.max(C.currentTime, t0 + w), b = k >> 1, r = RACINE[(b >> 2) & 3]; if (k < -8 || b > D.n) continue;
      if (k & 1) { souffle(t, .16, .05); son(t, 'triangle', hz(r - 12), .3, d * .8); } else { son(t, 'sine', 150, .95, .26, { f: 44, l: .11 }); souffle(t, b & 1 ? .4 : .07, b & 1 ? .13 : .04); son(t, 'triangle', hz(r - (b & 1 ? 0 : 12)), .42, d * 1.2); } }
    D.T.forEach((w, j) => { if (w < M.a || w >= fin) return; const t = Math.max(C.currentTime, t0 + w), b = Math.round((w - D.t0) / D.pas), r = RACINE[(b >> 2) & 3], f = hz(r + GAMME[AIR[j % 12]]); son(t, 'square', f, .13, .34); son(t, 'triangle', f * 2, .24, .5); son(t, 'sine', f * 1.5, .1, .4); });
    M.a = fin;
  }
  regarder(sim) { // l'état de départ, à comparer aux images suivantes
    this.sim = sim; this.nb = sim.players.length; this.G = sim.players.map(p => ({ x: p.x, y: p.y, z: p.z, sol: p.ground > 0, air: 0, vy: 0, pas: 0, d: 0, grab: p.grab?.c, pend: p.pend, reb: p.rebond, vol: p.vol, ko: p.ko, coup: p.coup, son: p.sonne, ng: p.noGrab, his: p.hisse, bat: p.batte, siege: p.siege, crie: false })); this.L = sim.links.map(e => ({ L: e.L, T: e.T, m: 0 })); this.E = new Map(); const C = sim.cols;
    this.D = { souffle: C.filter(c => c.souffle), laser: C.filter(c => c.eclat || c.laser), boule: C.filter(c => c.boule), treuil: C.filter(c => c.mv && TREUILS.has(c.kind)), coup: C.filter(c => c.mv && COUPS.has(c.kind)), pale: C.filter(c => c.mv && (c.kind === 'pale' || c.kind === 'helice')) };
  }
  grimpeur(sim, p, g, moi, zone, foulee, dt) {
    const k = moi ? 1 : .35, sol = p.ground > 0, libre = p.siege < 0 && p.par < 0, saut = Math.hypot(p.x - g.x, p.y - g.y, p.z - g.z) > 5; // recalé d'un coup par le serveur, ou changement de lieu : on ne fait rien sonner
    if (!saut && libre) {
      const c = p.col, rx = p.vx - (c ? c.vx + (c.tx || 0) : 0), rz = p.vz - (c ? c.vz + (c.tz || 0) : 0), v = Math.hypot(rx, rz), va = Math.hypot(p.in.x, p.in.z) > .05;
      if (sol && va && !(p.ko > 0)) { let n; if (foulee != null) n = Math.floor(foulee / Math.PI - .5); else { g.d += Math.max(1.6, v) * dt; n = Math.floor(g.d / 1.36); } if (n !== g.pas) { g.pas = n; if ((v > .5 || p.in.run) && !(g.dit > 0)) this.jouer('pas-' + zone, p, k * (p.in.run ? .3 : .2) * (c?.kind === 'fil' ? .6 : 1), p.in.run ? 1.05 : .95); } }
      else if (sol && v > 1.4) this.fond('frotte', Math.min(.35, v * .06) * k, .8 + v * .05, p); // entraîné par la chaîne, les semelles raclent
      if (g.sol && !sol && p.vy > 4.5 && p.jumpHeld && p.rebond === g.reb && !p.grab) this.jouer('saut', p, .16 * k, [1, .92, 1.1, .85, 1.18, .97, 1.06, 1.13][p.i % 8]);
      if (p.rebond !== g.reb) this.jouer('ressort', p, .6 * k);
      if (p.vol > (g.vol > 0 ? g.vol : 0) + .25 && p.vy > 9) this.jouer('envol', p, .55 * k);
      if (sol && !g.sol && g.air > .16) { const F = -g.vy; if (F > 15) { this.jouer('chute', p, cl(F / 26, .55, 1) * (moi ? 1 : .6)); this.jouer('ouf', p, .5 * (moi ? 1 : .5)); } else this.jouer('pose', p, cl(.15 + (F - 11) * .08, .1, .45) * k, .9 + Math.random() * .2); g.dit = .16; } g.dit = (g.dit || 0) - dt; // un saut ordinaire se pose sans bruit ou presque, et le premier pas ne double pas la réception
      const T = !sol && !p.grab && !(p.pend > .1) && !(p.vol > 0) && !(p.flotte > 0) && p.vy < -14.5; if (T && !g.crie && !(p.ko > 0)) { g.crie = true; this.jouer('cri', p, .5 * (moi ? 1 : .7), [1, .86, 1.16, .8, 1.24, .92, 1.08, 1.2][p.i % 8]); } if (sol || p.grab) g.crie = false;
      if (p.grab && p.grab.c !== g.grab) { const m = p.grab.c; this.jouer(m.kind === 'grillage' ? 'grille' : m.prise ? 'mousqueton' : 'saisir', p, .3 * k); }
      if (p.grab?.c.kind === 'grillage') { g.d += (Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(p.vz)) * dt; const n = Math.floor(g.d / .62); if (n !== g.pas) { g.pas = n; this.jouer('grille', p, .22 * k); } }
      if (p.hisse > .4 && !(g.his > .4)) this.jouer('hisse', p, .28 * k);
      if (p.pend > .22 && g.pend <= .22) this.jouer('tension', p, .4 * k);
      if (p.noGrab > .6 && g.ng < .3 && g.grab && !p.grab) this.jouer(g.grab.prise || p.sonne > 0 ? 'choc' : 'zap', p, .7 * k); // une haie, des pics, ou un rayon de grillage
      if (p.sonne > .5 && !(g.son > .3)) this.jouer('choc', p, .85 * (moi ? 1 : .6)); if (p.ko > 1 && !(g.ko > 0)) this.jouer('bonk', p, .8);
      if (p.coup > .3 && !(g.coup > .1)) this.jouer('batte', p, .6); if (p.batte > (g.bat || 0)) this.jouer('prise', p, .5);
    }
    Object.assign(g, { x: p.x, y: p.y, z: p.z, air: sol || p.grab ? 0 : g.air + dt, vy: sol || p.grab || saut ? 0 : Math.min(g.air ? g.vy : 0, p.vy), sol: sol && libre || p.siege >= 0, grab: p.grab?.c, pend: p.pend, reb: p.rebond, vol: p.vol, ko: p.ko, coup: p.coup, son: p.sonne, ng: p.noGrab, his: p.hisse, bat: p.batte });
  }
  chaine(sim) { // elle claque quand elle se tend d'un coup, et cliquette quand on la remonte
    const P = sim.players; sim.links.forEach((e, i) => { const q = this.L[i], a = P[i], b = P[i + 1]; if (!q) return; const o = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
      if (e.T > 60 && q.T < 12) this.jouer('tension', o, .18); const tire = a.monte || b.monte || a.in.haul || b.in.haul; if (tire && e.L < q.L - 1e-4 && e.L > q.L - .5) { q.m += q.L - e.L; if (q.m > .42) { q.m = 0; this.jouer('maillon', o, .2); } } q.L = e.L; q.T += (e.T - q.T) * .2; });
  }
  suivi(c) { let e = this.E.get(c); if (!e) this.E.set(c, e = { v: c.v, s: c.s, choc: c.choc || 0, ln: c.ln, bon: 0, x: Math.floor(c.danse ? (c.w8 - c.danse.t0) / c.danse.pas : 0) }); return e; }
  engins(sim, moi) {
    for (const c of sim.courses) { const e = this.suivi(c), bord = moi.siege === c.i, o = bord ? null : c, k = bord ? 1 : .8, train = c.kind === 'train', pris = c.v === 0 && sim.players.some(p => p.siege === c.i);
      if (o && Math.abs(c.y - moi.y) > PORTEE) { e.v = c.v; e.s = c.s; e.ln = c.ln; continue; }
      if (c.v === 1 && e.v === 0) { this.jouer(train ? 'sifflet' : 'demarre', o, .75 * k); if (!train) setTimeout(() => this.jouer('klaxon', o, .4 * k), 600); }
      if (c.v === 2 && e.v === 1) this.jouer('frein', o, .6 * k); if (c.v === 5 && e.v === 1) this.jouer('deraille', o, 1); if (c.v === 4 && e.v === 1) { this.jouer('klaxon', o, .5); this.jouer('envol', o, .5); }
      const V = Math.abs(c.vs || 0);
      if (train) { if (pris) this.fond('vapeur', .16 * k, .45, o); if (c.v === 1) { this.fond('vapeur', (.2 + V * .008) * k, cl(.5 + V * .11, .5, 2.4), o); this.fond('roulement', cl(V / 14, 0, 1) * .5 * (c.h > .05 ? .3 : 1) * k, .7 + V * .035, o);
        if (Math.floor(c.s / 6) !== Math.floor(e.s / 6) && !(c.h > .05)) this.jouer('rail', o, .5 * k, .9 + V * .01); if (c.ln !== e.ln) this.jouer('aiguille', o, .4 * k); } }
      else { if (pris) this.fond('moteur', .24 * k, .42, o); if (c.v === 1 || c.v === 4) { const air = c.h > .3 ? 1.25 : 1, g = V < 5 ? V / 5 : V < 9.5 ? .45 + (V - 5) / 9 : .55 + (V - 9.5) / 13; this.fond('moteur', (.32 + V * .012) * k, (.5 + g * 1.05) * air, o); this.fond('roulement', cl(V / 16, 0, 1) * .22 * (air > 1 ? 0 : 1) * k, .9 + V * .02, o); // trois rapports de boîte
        const der = Math.abs(c.st || 0) * V * (c.h > .1 ? 0 : 1); if (der > 1.9) this.fond('pneus', cl((der - 1.9) * .16, 0, .32) * k, .9 + V * .008, o); } }
      if ((c.choc || 0) > e.choc + .1) this.jouer('tole', o, c.choc > .5 ? .9 : .4);
      if (c.v === 1 && c.vh > 5 && !(e.vh > 1)) this.jouer('ressort', o, .35, .7);
      if (c.v === 1) for (const q of c.course.obst) if (q.t === 'eol') { const d = Math.abs(q.s - c.s); if (d < 22) this.fond('helice', .5 * (1 - d / 22) ** 2 * k, .5, o); }
      e.v = c.v; e.s = c.s; e.choc = c.choc || 0; e.ln = c.ln; e.vh = c.vh; }
    for (const c of sim.lances) { const e = this.suivi(c); if (c.v === 1 && e.v !== 1) this.jouer(c.kind === 'canon' ? 'canon' : 'ressort', c, 1, c.kind === 'canon' ? 1 : .6); e.v = c.v; }
    for (const c of sim.beliers) { const e = this.suivi(c); if (c.v === 1 && e.v === 0) { this.jouer('alarme', c, .5); this.jouer('verin', c, .7); } if (c.v === 1 && c.s >= 1 && e.s < 1) this.jouer('vlan', c, .7); e.v = c.v; e.s = c.s; }
    for (const c of sim.meca) if (c.fragile) { const e = this.suivi(c); if (c.v !== e.v) { if (c.v === 1) this.jouer('craque', c, .8); else if (c.v === 2) this.jouer('casse', c, .8); e.v = c.v; } }
    for (const c of sim.ports) { const v = c.v === 1 || c.v === 3; if (c.kind === 'drone') this.fond('drone', v ? .34 : .2, v ? 1.2 : 1, c); else if (v) this.fond('poulie', c.v === 1 ? .4 : .2, 1, c); }
    for (const c of sim.geants) if (Math.abs(c.v) > .15) this.fond('roule', cl(Math.abs(c.v) * .3, 0, .6), .7 + Math.abs(c.v) * .2, c);
    // Le rythme : un battement par temps, et une note qui monte à chaque touche réussie.
    this.orchestre(sim, moi);
    for (const c of sim.danses) { const e = this.suivi(c), D = c.danse, bord = moi.siege === c.i, o = bord ? null : c; if (c.v === 1) { const x = Math.floor((c.w8 - D.t0) / D.pas); if (x !== e.x && e.v === 1 && x >= -4 && x < D.n) this.jouer(x < 0 ? 'tic' : 'toc', o, bord ? x < 0 ? .5 : this.musique < .1 ? .5 : .12 : .3); e.x = x;
        const G = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], b = moi.siege === c.i ? moi.bon : Math.max(-1, ...sim.players.filter(p => p.siege === c.i).map(p => p.bon)); if (b > e.bon && b >= 0) this.jouer('juste', o, .6, 2 ** (G[Math.min(b, 10)] / 12)); e.bon = b; }
      else if (e.v === 1 && c.v === 3) { this.jouer(c.s > .96 || (e.s > .96) ? 'bravo' : 'rate', o, .8); if (!(e.s > .96)) this.jouer('choc', o, .8); } e.v = c.v; e.s = c.s; }
  }
  decor(sim, moi, dt) { // seulement ce qui est à portée d'oreille : la liste proche est refaite quatre fois par seconde
    if ((this.tri = (this.tri ?? 0) - dt) <= 0 || this.vus !== this.D) { this.tri = .25; this.vus = this.D; this.pres = Object.fromEntries(Object.entries(this.D).map(([k, L]) => [k, L.filter(c => Math.abs(c.y - moi.y) < 24 && Math.hypot(c.x - moi.x, c.z - moi.z) < 30)])); }
    const N = this.pres, t = sim.t; for (const c of N.souffle) this.fond('helice', .4, c.plane ? 1.25 : .9, c); for (const c of N.pale) this.fond('helice', .28, .55, c);
    for (const c of N.laser) { const n = c.eclat ? phase(c, t).n : 2, e = this.suivi(c); if (e.n != null && n !== e.n) { if (n === 1) this.jouer('alerte', c, .3); else if (n === 2 && c.pics) this.jouer('pics', c, .7); } e.n = n; if (n === 2 && !c.pics) this.fond('laser', .16, 1, c); } // il prévient, puis il frappe
    for (const c of N.boule) if (Math.hypot(c.vx, c.vy, c.vz) > 1) this.fond('roule', .5, 1.1, c); for (const c of N.treuil) { const v = Math.hypot(c.vx, c.vy, c.vz); if (v > .25) this.fond('treuil', .16, .8 + Math.min(.6, v * .12), c); }
    for (const c of N.coup) { const e = this.suivi(c), v = Math.hypot(c.vx, c.vz); if (v > 2.2 && !(e.vit > 2.2) && e.vit != null) this.jouer('verin', c, .5); e.vit = v; }
  }
}
