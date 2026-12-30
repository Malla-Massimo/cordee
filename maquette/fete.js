// Ce qu'on voit et ce qu'on entend à la fin : les stats, les feux d'artifice, l'état de la bagarre, le podium. Les règles sont dans finale.js.
import * as THREE from './lib/three.module.min.js';
import { FETE, COMPTE, BAGARRE, PODIUM, VENT, attente, duree, face } from './finale.js';
const $ = i => document.getElementById(i), el = (n, o = {}, ...f) => { const e = Object.assign(document.createElement(n), o); e.append(...f); return e; };
const PAPIERS = ['#f2482f', '#ffc21f', '#1fa3e0', '#3bb54a', '#ff7fb2', '#8b5cd6', '#ff8a1f', '#fffaf0'], N = 900, hasard = (a, b) => a + Math.random() * (b - a);

// Des bouts de papier découpé : fusées, gerbes et confettis.
class Papiers {
  constructor(scene) { const m = this.m = new THREE.InstancedMesh(new THREE.PlaneGeometry(.2, .3), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false }), N); m.frustumCulled = false; m.visible = false; m.setColorAt(0, new THREE.Color()); scene.add(m); this.o = new THREE.Object3D(); this.c = new THREE.Color(); this.L = Array.from({ length: N }, () => ({ v: 0 })); this.k = 0; this.F = []; this.att = 0; }
  un(x, y, z, vx, vy, vz, col, vie, g = 5, s = 1) { const i = this.k = (this.k + 1) % N; Object.assign(this.L[i], { x, y, z, vx, vy, vz, v: vie, v0: vie, g, s, a: hasard(0, 6), b: hasard(0, 6), w: hasard(-7, 7) }); this.m.setColorAt(i, this.c.set(col)); this.m.instanceColor.needsUpdate = true; }
  gerbe(f) { const n = 70, a = f.col, b = PAPIERS[Math.random() * PAPIERS.length | 0], R = hasard(6.5, 9.5); for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), t = i * 2.4, k = R * hasard(.9, 1.1); this.un(f.x, f.y, f.z, Math.cos(t) * r * k, y * k, Math.sin(t) * r * k, i % 3 ? a : b, hasard(1.3, 2.1), 3.2, 1.7); } }
  // Une image de plus. rythme : fusées par seconde ; pluie : confettis par seconde.
  image(c, dt, rythme, pluie, son) {
    if (rythme && (this.att -= dt) <= 0) { this.att = hasard(.6, 1.4) / rythme; const a = hasard(0, 6.283), r = hasard(11, 19); this.F.push({ x: c.x + Math.cos(a) * r, y: c.y - 7, z: c.z + Math.sin(a) * r, vy: hasard(17, 21), t: hasard(.85, 1.1), col: PAPIERS[Math.random() * 7 | 0] }); son?.jouer('envol', { x: c.x, y: c.y, z: c.z }, .16, 1.5); }
    this.F = this.F.filter(f => { f.y += f.vy * dt; f.t -= dt; this.un(f.x, f.y, f.z, hasard(-.4, .4), -2, hasard(-.4, .4), f.col, .45, 1, .8); if (f.t > 0) return true; this.gerbe(f); son?.jouer('canon', { x: c.x + (f.x - c.x) * .6, y: f.y, z: c.z + (f.z - c.z) * .6 }, .5, 1.5); return false; });
    for (let n = pluie * dt + Math.random(); n >= 1; n--) this.un(c.x + hasard(-7, 7), c.y + hasard(6, 9), c.z + hasard(-6, 6), hasard(-.6, .6), -1, hasard(-.6, .6), PAPIERS[Math.random() * 8 | 0], 5, .6, .75);
    let vu = false; this.L.forEach((p, i) => { const o = this.o; if (p.v > 0) { vu = true; p.v -= dt; const f = Math.exp(-dt * (p.g > 2 ? 1.5 : .5)); p.vx *= f; p.vz *= f; p.vy = p.vy * f - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.a += p.w * dt; o.position.set(p.x, p.y, p.z); o.rotation.set(p.a, p.b, p.a * .7); o.scale.setScalar(p.s * Math.min(1, Math.max(0, p.v) / p.v0 * 2.5)); } else o.scale.setScalar(0); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); }); this.m.instanceMatrix.needsUpdate = true; this.m.visible = vu;
  }
  vider() { this.F = []; for (const p of this.L) p.v = 0; this.m.visible = false; }
}

export class Fete {
  // A : { son, nom(i), couleur(i), choisir(quoi), pret(), cadrer(angle) }
  constructor(scene, A) {
    this.A = A; this.pap = new Papiers(scene); this.ph = -1; this.sim = null;
    this.stats = el('section', { id: 'f-stats', hidden: true }); this.gens = el('ul', { id: 'f-gens', hidden: true }); this.gros = el('div', { id: 'f-gros', hidden: true, ariaLive: 'polite' }); this.pod = el('section', { id: 'f-podium', hidden: true }); document.body.append(this.stats, this.gens, this.gros, this.pod);
  }
  // Qui la caméra suit : une fois tombé, on regarde ceux qui se battent encore.
  oeil(sim, lead) { const f = sim.fin, p = sim.players[lead]; if (f?.ph === PODIUM && f.t < 7) return Math.max(0, sim.players.findIndex(q => q.roi)); if (f?.ph !== BAGARRE || p.vie) { this.tombe = null; return lead; } if (f.t - (this.tombe ??= f.t) < 1.6) return lead; const V = sim.players.filter(q => q.vie || f.fini && q.roi); return V.includes(sim.players[this.vu]) ? this.vu : this.vu = V[0]?.i ?? lead; }
  dire(t, c = '') { const g = this.gros; if (g.textContent !== t || g.hidden !== !t) { g.textContent = t; g.className = ''; void g.offsetWidth; g.className = 'pop ' + c; g.hidden = !t; } }
  fermer() { this.ph = -1; this.stats.hidden = this.gens.hidden = this.gros.hidden = this.pod.hidden = true; this.pap.vider(); document.body.classList.remove('finale'); }
  image(sim, lead, dt, { bilan, noms, chef = true, suite = false, demo = false }) {
    const f = sim.fin, A = this.A; if (!f) { if (this.ph >= 0) this.fermer(); return; } if (this.ph !== f.ph || this.sim !== sim) { this.sim = sim; this.entrer(sim, f, lead); }
    const c = f.pad, P = sim.players, moi = P[lead], b = f.bilan || bilan; this.pap.image({ x: c.x, y: c.y + c.hy, z: c.z }, dt, f.ph === FETE ? 1 : f.ph === PODIUM ? f.t < 14 ? 1.5 : .3 : 0, f.ph === FETE ? 14 : f.ph === PODIUM && f.t < 14 ? 40 : 0, A.son);
    if (f.ph === FETE) {
      if (b && this.b !== b) this.ecrire(b, noms || b.noms); if (this.b) { this.lignes.forEach((l, i) => { const v = f.t > 1.2 + i * 1.1; if (v && !l.classList.contains('vu')) { l.classList.add('vu'); if (f.t < 1.6 + i * 1.1) A.son?.jouer('juste', null, .4, 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19][i % 9] / 12)); } }); }
      const H = P.filter(p => !p.robot), n = H.filter(p => p.pret).length, r = b ? Math.max(0, Math.ceil(attente({ bilan: b }) - f.t)) : ''; const t = P.length < 2 ? '' : moi.pret ? `Prêt ! On attend les autres : ${n} sur ${H.length}` : `Bagarre dans ${r} s`; if (this.bas.textContent !== t) this.bas.textContent = t; this.go.hidden = demo || moi.pret || P.length < 2;
    }
    if (f.ph === COMPTE) { const n = Math.ceil(3.2 - f.t), t = n > 0 ? String(n) : ''; if (t && this.gros.textContent !== t) { this.dire(t); A.son?.jouer('tic', null, .7); } }
    if (f.ph === BAGARRE) {
      if (f.t < 1.6 && this.mot !== 1) { this.mot = 1; this.dire('Bagarre !', 'rouge'); A.son?.jouer('toc', null, .8); } if (f.t > 1.6 && this.mot === 1) { this.mot = 2; this.dire(''); }
      if (f.t > VENT && f.t < VENT + 3 && this.mot < 3) { this.mot = 3; this.dire('Le vent se lève !'); } if (f.t > VENT + 3 && this.mot === 3) { this.mot = 4; this.dire(''); }
      P.forEach((p, i) => { const l = this.puces[i]; if (!l) return; if (l.vie !== p.vie) { if (l.vie && !p.vie && !(f.fini && p.roi)) { this.dire(i === lead && !demo ? 'Éliminé !' : `${A.nom(i)} : éliminé !`, 'petit'); A.son?.jouer(i === lead ? 'rate' : 'bonk', null, .5); this.tchute = f.t; } l.vie = p.vie; l.className = p.vie ? '' : 'out'; } const n = p.coups || 0; if (l.n !== n) { l.n = n; l.lastChild.textContent = n; l.lastChild.style.background = `color-mix(in srgb,#c2370f ${Math.min(100, n * 11)}%,#1b1a20)`; } });
      if (this.tchute != null && f.t - this.tchute > 1.7) { this.tchute = null; this.dire(''); }
    }
    if (f.ph === PODIUM) { this.b1.hidden = P.length < 2; this.b2.hidden = !chef; this.b3.hidden = !suite; if (demo) this.b1.hidden = this.b2.hidden = this.b3.hidden = true; const r = P.findIndex(p => p.roi); if (this.roi !== r) { this.roi = r; this.titre.textContent = r < 0 ? 'Bravo, tu es tout en haut !' : r === lead && !demo ? 'Tu as gagné !' : `${A.nom(r)} a gagné !`; this.pod.style.setProperty('--c', r < 0 ? '#ffc21f' : A.couleur(r)); } }
  }
  entrer(sim, f, lead) {
    const neuf = this.ph !== f.ph; this.ph = f.ph; if (neuf) this.A.cadrer(face(f.pad)); document.body.classList.add('finale'); this.stats.hidden = f.ph !== FETE; this.gens.hidden = f.ph !== COMPTE && f.ph !== BAGARRE; this.pod.hidden = f.ph !== PODIUM; if (f.ph === FETE) { this.b = null; this.stats.hidden = true; } this.dire(''); this.mot = 0; this.tchute = null; this.roi = null;
    if (!this.gens.hidden) { this.puces = sim.players.map((p, i) => { const l = el('li', {}, el('i'), el('span', { textContent: this.A.nom(i) }), el('b', { textContent: p.coups || 0, title: 'coups reçus' })); l.style.setProperty('--c', this.A.couleur(i)); l.vie = true; l.n = 0; return l; }); this.gens.replaceChildren(...this.puces); }
    if (f.ph === PODIUM) { const B = (t, q) => { const b = el('button', { textContent: t }); b.onclick = () => { b.blur(); this.A.choisir(q); }; return b; }; this.titre = el('h2'); this.b1 = B('Revanche', 'revanche'); this.b2 = B('Nouvelle tour', 'tour'); this.b3 = B('Continuer à grimper', 'suite'); this.pod.replaceChildren(this.titre, el('div', { className: 'ch' }, this.b1, this.b3, this.b2)); if (neuf && f.t < 1) this.A.son?.jouer('sommet', null, .9); }
    if ((f.ph === PODIUM || f.ph === FETE) && document.pointerLockElement) document.exitPointerLock(); // la souris sert aux boutons
  }
  ecrire(b, noms) {
    this.b = b; const nom = i => noms?.[i] ?? this.A.nom(i); this.lignes = b.prix.map(x => { const l = el('li', {}, el('i'), el('b', { textContent: x.t }), el('span', { textContent: nom(x.i) }), el('small', { textContent: x.d })); l.style.setProperty('--c', this.A.couleur(x.i)); return l; });
    this.bas = el('p'); this.go = el('button', { textContent: matchMedia('(pointer:coarse)').matches ? 'Bagarre !' : 'Bagarre ! (F)' }); this.go.onclick = () => { this.go.blur(); this.A.pret(); };
    this.stats.replaceChildren(el('h2', { textContent: `${b.h} m !` }), el('p', { textContent: `Toute la cordée est en haut${b.t < 60 ? '' : `, en ${duree(b.t)}`}. ${b.chutes ? `${b.chutes} chute${b.chutes > 1 ? 's' : ''}, ${b.perdu} m à remonter.` : 'Pas une seule chute !'}` }), el('ul', {}, ...this.lignes), el('footer', {}, this.bas, this.go)); this.stats.hidden = false;
  }
}
