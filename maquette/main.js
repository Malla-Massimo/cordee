import { Sim, K, mat, brain, rank, chemin, closest } from './sim.js';
import { build, nouvelle, spawnAt, reprise, poserSur } from './level.js';
import { Vue, JOUEURS } from './render.js';
import { Ligne } from './enligne.js';
import { Son } from './son.js';
import { Fete } from './fete.js';
import { TOL as TOLR } from './defis.js'; import { cible, seuil } from './engins.js'; import { vent } from './nouveaux.js';
import { demander, BAGARRE, PODIUM } from './finale.js';
const $ = i => document.getElementById(i), vue = new Vue($('c'));
const ATELIER = window.ATELIER || new URLSearchParams(location.search).has('atelier') ? await import('./atelier.js') : null; let atelier = null; // le banc d'essai des mécaniques
let mem = {}; try { mem = JSON.parse(localStorage.getItem('cordee') || '{}') || {}; } catch { }
const S = { rendu: 'papier', qual: 'auto', n: 4, lg: 5, bots: 'suivent', ...mem, mode: 'grimpe', zi: 0 };
S.style = S.rendu === 'cine' ? 'cine' : 'papier'; S.haut = Math.min(3000, Math.max(0, +S.haut || 0)); S.ici = Math.max(0, S.ici | 0); S.graine |= 0; S.icih = +S.icih || 0; S.n = Math.min(8, Math.max(2, S.n | 0 || 4));
const entre01 = (v, d) => v >= 0 && v <= 1 ? +v : d; S.mus = entre01(S.mus, .7); S.eff = entre01(S.eff, .8); S.muet = !!S.muet; const son = new Son({ musique: S.mus, effets: S.eff, muet: S.muet });
let level = build(ATELIER?.TOUR || +new URLSearchParams(location.search).get('tour') || nouvelle()); // une tour différente à chaque partie, ou celle demandée par ?tour=
function tour(g = nouvelle()) { if (g !== level.graine) { level = build(g); vue.construire(S.style, level); vue.persos(sim.players.length); vue.noeuds = null; } return level; }
const changer = (t, f) => { note(t, 0); setTimeout(() => { f(); peindre(); note(''); }, 40); }; // le message s'affiche avant que la page se fige un instant
const sauve = () => { if (ATELIER) return; try { localStorage.setItem('cordee', JSON.stringify({ rendu: S.style, qual: S.qual, n: S.n, lg: S.lg, bots: S.bots, nom: S.nom, haut: S.haut, ici: S.ici, icih: S.icih, graine: S.graine, mus: S.mus, eff: S.eff, muet: S.muet })); } catch { } };
let sim, lead = 0, demo = true, yaw = 0, pitch = .3, dist = 9, libre = 0, vu = 0, pic = 0, sauv = 0, stag = 0, haute = 0, basse = 0, gagne = false; const cam = { x: 0, y: 5, z: 20, tx: 0, ty: 0, tz: 0 }, T = {}, touch = { x: 0, z: 0 };

const ACT = [['◀ court', -1, 1], ['◀ marche', -1, 0], ['immobile', 0, 0], ['campé', 0, 2], ['marche ▶', 1, 0], ['court ▶', 1, 1]];
const PRE = [['4 contre 4', [1, 1, 1, 1, 4, 4, 4, 4]], ['4 contre 4, un qui court', [1, 1, 1, 1, 4, 4, 4, 5]], ['7 contre 1 immobile', [2, 4, 4, 4, 4, 4, 4, 4]], ['2 contre 1 campé', [3, 4, 4]], ['7 contre 1 campé', [3, 4, 4, 4, 4, 4, 4, 4]]];
let eq = PRE[0][1].slice();

function partir(zi = S.zi, k = null) { // k : reprendre sur cette plateforme
  if (S.mode === 'ligne') { ligne?.dire({ a: 'regler', bas: 1 }); return; } vue.noms = null; pic = 0;
  S.zi = zi; stag = haute = 0; basse = 1e9; gagne = false;
  if (S.mode === 'force') { sim = new Sim([{ t: 'b', x: 0, y: -.5, z: 0, hx: 300, hy: .5, hz: 4.5, m: mat(0) }], eq.length, (i, n) => [(i - (n - 1) / 2) * 2.6, .02, 0, ACT[eq[i]][1] * 1.571], 3.6); cam.x = 0; cam.y = 4; cam.z = 19; }
  else { const roi = sim?.level && sim.players.length === S.n ? sim.players.findIndex(p => p.roi) : -1; sim = new Sim(level.cols, S.n, k == null ? spawnAt(level, zi) : poserSur(level, k), S.lg, level); sim.players.forEach(p => { p.k = k ?? level.etapes[zi].route; p.roi = p.i === roi; }); lead = Math.min(lead, S.n - 1); yaw = yawAuto(); place(1); }
  if (vue.n !== sim.players.length) vue.persos(sim.players.length); vue.noeuds = null;
}
// La caméra se met derrière le grimpeur : face à la suite du chemin, ou face au bord s'il pend dans le vide.
const derriere = p => { if (sim.cols[p.siege].lance) return yaw; const a = sim.cols[p.siege].cap || 0; return Math.atan2(-Math.sin(a), -Math.cos(a)); }; // à bord : derrière le véhicule
const yawAuto = () => {
  const p = sim.players[lead], l = sim.level; if (!l?.route) return yaw; if (p.siege >= 0) return derriere(p); if (p.col?.dalle) return Math.atan2(-p.col.m[0], -p.col.m[6]); const pe = p.pend > .3 && sim.links[p.lien]; let x, z;
  if (pe) { const q = sim.players[p.sauveur], b = pe.P || [q.x, 0, q.z]; x = b[0] - p.x; z = b[2] - p.z; if (Math.hypot(x, z) < .8 && q.col) { x = q.col.x - p.x; z = q.col.z - p.z; } }
  else { const k = Math.max(0, rank(p)), R = l.route, V = p.voie ? chemin(sim, lead, lead) : R; if (R[k]?.c.gare && R[k + 1].c.course) { const P = R[k + 1].c.course.P; x = P.X[3] - p.x; z = P.Z[3] - p.z; } else { x = z = 0; [[1, .8], [2, 1], [3, .5]].forEach(([d, w]) => { const c = (V[k + d] || R[R.length - 1]).c, u = c.x - p.x, v = c.z - p.z, n = Math.hypot(u, v) || 1; x += u / n * w; z += v / n * w; }); } }
  return Math.hypot(x, z) < .2 ? yaw : Math.atan2(-x, -z);
};
// La fin : stats, fête, bagarre, podium.
const fete = new Fete(vue.scene, { son, cadrer: a => { yaw = a; pitch = .34; libre = 0; }, nom: i => nomDe(i), couleur: i => JOUEURS[i][1], pret: () => { prendre(); T.frappe = true; setTimeout(() => T.frappe = false, 150); }, choisir: q => { if (S.mode === 'ligne') ligne.dire({ a: 'fin', q }); else if (q === 'tour') changer('On plie une nouvelle tour…', () => { tour(); partir(0); }); else demander(sim, q); } });
let recul = 99, zoom = 1, vise = false; const FINS = new Set(['dalle', 'etage', 'pale', 'planche', 'godet', 'cabine', 'cage', 'suspendu', 'mat', 'colonne', 'rouage', 'tuyau', 'balance', 'belier', 'surgi', 'piston', 'machoire', 'porte', 'helice', 'bloc', 'os', 'grillage', 'fil', 'roche', 'haie', 'auvent', 'toit', 'grille', 'rayon', 'pics', 'barrage', 'plafond', 'cloture', 'abri', 'pylone', 'branche', 'piques', 'turbine', 'aimant', 'levis', 'volant', 'dallem', 'bicolore', 'rideau']), gene = c => !(c.sol || c.boule || c.prise || c.grimpe || c.fant || FINS.has(c.kind) || c.mv?.f === 'port'); // ce qui peut cacher le grimpeur
function place(k) {
  if (S.mode === 'force') { const m = sim.players.reduce((a, p) => a + p.x, 0) / sim.players.length; cam.tx += (m - cam.tx) * k; const L = innerWidth / innerHeight; cam.x = cam.tx + 2; cam.y = 5; cam.z = Math.max(13, 23 / Math.max(L, .5)); const cache = ($('force').offsetHeight + 24) / innerHeight; cam.ty = 5 - cam.z * Math.tan(Math.atan(4 / cam.z) + Math.atan(cache * Math.tan(vue.cam.fov * .00873))); cam.tz = 0; return; }
  const p = sim.players[fete.oeil(sim, lead)], can = p.siege >= 0 && sim.cols[p.siege], tir = can?.lance && can.v === 2 && !demo ? can.lance.arr : null, mire = tir && cible(can), tx = tir ? tir.x * .55 + mire[0] * .45 : p.x, ty = tir ? tir.y + tir.hy + .4 : p.y + 1, tz = tir ? tir.z * .55 + mire[1] * .45 : p.z;
  if (!!tir !== vise) { vise = !!tir; if (tir) { yaw = Math.atan2(can.x - tir.x, can.z - tir.z); pitch = .95; k = 1; } else { pitch = .3; k = 1; } } if (tir) { k = Math.max(k, .12); libre = 0; pitch = Math.max(pitch, .8); } // dans le canon, on regarde la plateforme d'en haut : la mire se déplace dessus
  cam.tx += (tx - cam.tx) * k; cam.ty += (ty - cam.ty) * k; cam.tz += (tz - cam.tz) * k;
  zoom += ((p.pend > .3 || [sim.players[lead - 1], sim.players[lead + 1]].some(q => q?.pend > .3 && sim.players[q.sauveur] === p) ? .62 : tir ? 2.2 + Math.hypot(tir.x - mire[0], tir.z - mire[1]) * .05 : p.siege >= 0 || p.vol > 0 || p.envol > 0 ? 1.35 : sim.fin?.ph === BAGARRE ? 1.2 : 1) - zoom) * Math.min(1, k * .4); let D = (dist + sim.players.length * .28) * zoom; const cp = Math.cos(pitch), dx = Math.sin(yaw) * cp, dy = Math.sin(pitch), dz = Math.cos(yaw) * cp;
  const ex = cam.tx + dx * D * .5, ey = cam.ty + dy * D * .5, ez = cam.tz + dz * D * .5, C = level.cols.filter(c => gene(c) && !(tir && c.y < tir.y + 1.5) && (c.x - ex) ** 2 + (c.y - ey) ** 2 + (c.z - ez) ** 2 < (c.br + D * .5 + .6) ** 2);
  let L = D; boucle: for (let s = 1.3; s < D; s += .3) for (const c of C) if (closest(c, cam.tx + dx * s, cam.ty + dy * s, cam.tz + dz * s).d < .3) { L = Math.max(1.7, s - .35); break boucle; }
  recul = L < recul ? recul + (L - recul) * Math.min(1, k * 2.2) : recul + (L - recul) * Math.min(1, k * .35); if (k === 1) recul = L; D = Math.min(D, recul);
  cam.x = cam.tx + dx * D; cam.y = cam.ty + dy * D; cam.z = cam.tz + dz * D;
}
function lire(p) {
  const I = p.in; p.robot = false; I.frappe = !!(T.KeyF || T.frappe); rank(p);
  let r = (T.KeyD || T.ArrowRight ? 1 : 0) - (T.KeyA || T.ArrowLeft ? 1 : 0) + touch.x, f = (T.KeyW || T.ArrowUp ? 1 : 0) - (T.KeyS || T.ArrowDown ? 1 : 0) - touch.z; const m = Math.max(1, Math.hypot(r, f)); r /= m; f /= m; const piste8 = p.siege >= 0 && sim.cols[p.siege].danse?.F;
  const y = p.siege >= 0 ? derriere(p) : yaw, s = Math.sin(y), c = Math.cos(y); I.x = piste8 ? r : r * c - f * s; I.z = piste8 ? -f : -r * s - f * c; I.run = !!(T.ShiftLeft || T.ShiftRight) || Math.hypot(touch.x, touch.z) > .95; I.jump = !!(T.Space || T.jump); I.grab = !!(T.KeyE || T.KeyR || T.grab); I.haul = S.mode === 'force' ? I.grab : !sim.fin && sim.tirer(p, I.grab); I.brace = I.grab && !I.haul && p.ground > 0 && Math.hypot(I.x, I.z) < .1; // E sans bouger : on s'accroche au sol et on tient bon
}
function commandes() {
  const P = sim.players; if (S.mode === 'ligne') { lire(P[lead]); ligne.touches(P[lead].in); return; }
  if (S.mode === 'force') { P.forEach((p, i) => { const a = ACT[eq[i]] || ACT[2], I = p.in; I.x = a[1]; I.z = -p.z * 1.5 * Math.abs(a[1]); I.run = a[2] === 1; I.brace = a[2] === 2; }); return; }
  atelier?.avant(); P.forEach((p, i) => { if (demo || (i !== lead && (S.bots === 'suivent' || sim.fin))) brain(sim, i, lead, level.route); });
  if (demo) return; const I = P[lead].in; lire(P[lead]);
  if (S.bots !== 'suivent' && !sim.fin) P.forEach((q, i) => { if (i === lead) return; const J = q.in; J.jump = J.haul = J.run = J.grab = J.frappe = false; q.robot = true; J.x = J.z = 0; J.brace = S.bots === 'campent'; if (S.bots === 'contre') { J.x = -I.x; J.z = -I.z; } });
}
let last = performance.now(), acc = 0, moy = 16, img = 0;
function boucle(now) {
  if (window.cordee?.fige) return; requestAnimationFrame(boucle); const raw = now - last, dt = Math.min(.05, raw / 1000); last = now; acc = Math.min(acc + dt, .05);
  while (acc >= 1 / 60) { commandes(); sim.step(1 / 60); acc -= 1 / 60; }
  son.image(sim, fete.oeil(sim, lead), cam, dt, { zone: S.mode === 'force' ? 'chantier' : level.zones[level.etapes[S.zi].zone].id, jambes: vue.P, sommet: gagne });
  if (S.mode !== 'force') {
    const P = sim.players, p = P[lead], y = Math.max(0, Math.round(p.y)); let e = 0; level.etapes.forEach((E, i) => { if (p.y > E.base - 1) e = i; });
    if (level.etapes[e].zone !== level.etapes[S.zi].zone && p.ground > 0) { const m = e > S.zi; S.zi = e; if (m && S.mode === 'grimpe') note(`Nouveau thème : ${level.zones[level.etapes[e].zone].nom}`); peindre(); } else if (p.ground > 0) S.zi = e;
    if (!demo) { // tout se joue sur la hauteur : on garde le record, et la position pour reprendre plus tard
      if (p.y > S.haut) S.haut = Math.min(3000, p.y); if (p.siege >= 0) pic = p.y; else if (p.ground > 0 || p.grab) { if (pic - p.y > 12 && !sim.fin) note(`Chute de ${Math.round(pic - p.y)} m. On remonte !`, 3500); pic = p.y; }
      if ((sauv += dt) > 3) { sauv = 0; if (S.mode === 'grimpe' && !sim.fin && P.some(q => q.ground > 0)) { const k = reprise(level, Math.max(0, rank(p))); if (k > 6 || S.graine === level.graine) Object.assign(S, { ici: k, icih: level.route[k].top, graine: level.graine }); } sauve(); }
      if (DITS[p.dit]) { note(DITS[p.dit], 3200); p.dit = ''; }
      if (p.dit === 'batte') { p.dit = ''; note('Une batte ! F pour assommer un équipier, 3 coups.', 4500); } if (p.ko > 1.5 && !p.vuKo) note('Assommé ! Tes équipiers peuvent te porter.', 3500); p.vuKo = p.ko > 0; $('b-frappe').hidden = !(p.batte > 0);
      if (p.sur < 0 && !p.ko && p.ground > 0 && P.some(q => q !== p && q.ko > 1.5 && q.par < 0 && Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < 1.7)) { if (!p.vuPorte) note('E pour porter ton équipier'); p.vuPorte = true; } else if (!P.some(q => q.ko > 0)) p.vuPorte = false;
    }
    gagne = !!sim.fin; if (gagne && sim.fin.ph !== PODIUM) stag = 0;
    atelier?.pas(dt); if (demo && !ATELIER) { // la démo suit la même règle que le jeu : une chute se remonte. Elle ne change de tour qu'au sommet, ou si les grimpeurs n'avancent plus du tout
      stag += dt; const R = P.map(rank), m = Math.max(...R), b = Math.min(...R); if (m > haute || b < basse) { haute = m; basse = b; stag = 0; } if (stag > 120 || (gagne && stag > 14)) { const g = gagne; changer(g ? 'Au sommet ! Nouvelle tour…' : 'Démo suivante, nouvelle tour…', () => { if (!demo) return; tour(); partir(0); }); stag = -1e9; } }
    libre += dt; const pd = P[lead].pend > .4; if (pd && libre > 1) pitch += (.12 - pitch) * Math.min(1, dt * 1.5); else if (!pd && libre > 4) pitch += (.3 - pitch) * Math.min(1, dt * .7); const roule = P[lead].siege >= 0 && libre > 1.2; if (roule) pitch += (.34 - pitch) * Math.min(1, dt); if (!sim.fin && (demo || roule || (pd && libre > 1) || (libre > 4 && Math.hypot(P[lead].vx, P[lead].vz) > 1.5))) { let d = (yawAuto() - yaw + 9.4248) % 6.2832 - 3.1416; yaw += d * Math.min(1, dt * (roule ? 3.4 : pd ? 2.2 : demo ? 1.4 : .9)); }
    if (img % 5 === 0) geste(P, p); rythme(P, p); viser(p);
    $('alt').textContent = y + ' m sur 3000'; $('zone').textContent = `Thème ${level.zones[level.etapes[e].zone].nom}` + (S.haut >= 1 ? `, record ${Math.round(S.haut)} m` : '');
  } else {
    let g = 0, d = 0, v = 0; sim.players.forEach((p, i) => { const a = ACT[eq[i]][1]; if (a < 0) g += p.push; else if (a > 0) d += p.push; v += p.vx / sim.players.length; });
    let ig = 0, id = 0; sim.players.forEach((p, i) => { if (!ACT[eq[i]][1]) { if (d > g) ig += p.push; else id += p.push; } }); g += ig; d += id; vu += (v - vu) * .04; barre.g += (g - barre.g) * .1; barre.d += (d - barre.d) * .1;
    if (img % 6 === 0) { const M = 300; $('bg').style.width = Math.min(50, barre.g / M * 50) + '%'; $('bd').style.width = Math.min(50, barre.d / M * 50) + '%'; $('fg').textContent = 'Gauche ' + Math.round(barre.g); $('fd').textContent = 'Droite ' + Math.round(barre.d); const s = Math.abs(vu); $('verdict').textContent = s < .06 ? 'Les forces s’annulent : personne ne bouge.' : `La cordée part à ${vu > 0 ? 'droite' : 'gauche'} à ${s.toFixed(1).replace('.', ',')} m/s${s < 1 ? ', petit à petit.' : '.'}`; }
    if (Math.abs(sim.players.reduce((a, p) => a + p.x, 0) / sim.players.length) > 22) partir();
  }
  fete.image(S.mode === 'force' ? {} : sim, lead, dt, { bilan: ligne?.prix, noms: ligne?.prix?.noms, chef: !ATELIER && (S.mode !== 'ligne' || ligne.moi === 0), suite: S.mode === 'ligne' ? sim.fin && sim.fin.pad?.y < level.haut - 9 : sim.but < level.haut - 1, demo });
  place(1 - Math.exp(-dt * 9)); vue.image(sim, dt, cam, lead, S.mode === 'force'); img++;
  if (raw < 400) moy += (raw - moy) * .04; if (S.qual === 'auto' && img > 90 && moy > 27 && (vue.qual > 0 || vue.ech > .5)) { if (vue.qual > 0) vue.qual--; else vue.ech -= .2; img = 0; moy = 16; vue.taille(innerWidth, innerHeight); }
}
// Dit quoi faire, avec la touche, quand quelqu'un pend dans le vide ou s'agrippe.
const nomDe = i => S.mode === 'ligne' ? ligne.joueurs[i]?.nom : JOUEURS[i][0], doigt = matchMedia('(pointer:coarse)').matches; let gV = '';
function geste(P, p) {
  let t = '', c = '', q = null, part = null; const m = v => v < 1 ? 'presque en haut' : `encore ${Math.ceil(v)} m`;
  const haut = p.pend > .25 && P[p.sauveur], e = haut && sim.links[p.lien], reste = q => Math.max(0, (sim.links[q.lien]?.P?.[1] ?? P[q.sauveur].y) - q.y - 1.9);
  const aBord = p.siege >= 0 && sim.cols[p.siege], L = p.ground > 0 && p.col?.lance;
  if (demo || p.ko > 0 || p.par >= 0) ;
  else if (aBord?.danse) { const n = aBord.danse; if (aBord.v === 1 && aBord.w8 < n.t0) { c = 'attends'; t = n.F ? 'Appuie dans le sens de chaque flèche, en rythme' : 'Écoute le rythme : Espace pile sur chaque note'; q = (n.F ? 'cinq' : 'trois') + ' ratés à vous tous, et la cordée est balayée. Les deux premières notes sont pour essayer'; } }
  else if (p.ground > 0 && p.col?.danse) { const n = P.filter(q => q.col === p.col).length; c = 'attends'; t = p.col.v === 0 ? n < P.length ? `Montez tous dessus : ${n} sur ${P.length}` : 'Prêts ?' : ''; q = p.col.danse.F ? 'puis les flèches, en rythme' : 'puis Espace, en rythme'; }
  else if (aBord?.lance) { const n = P.filter(q => q.siege === p.siege).length; if (aBord.v === 2) { const ok = surPalier(aBord); c = ok ? 'jump ok' : 'volant'; t = ok ? 'C’est bon, tirez !' : ecart(aBord); q = n < P.length ? `${n} sur ${P.length} dans le canon, les autres seront traînés` : ok ? 'la mire est verte, Espace' : 'amène la mire rouge dans le grand anneau jaune, elle devient verte'; } }
  else if (aBord) { const n = P.filter(q => q.siege === p.siege).length, v = aBord, seul = P.length - n;
    if (v.v === 4) { c = 'jump'; t = v.h < seuil(v) ? 'Saute hors de la voiture !' : 'Accrochez-vous, on tombe…'; q = 'garde E : tu sautes et tu attrapes le mur'; }
    else if (v.v === 0) { t = !seul ? 'C’est parti !' : 'Avance pour partir quand tu veux'; q = seul ? `${n} sur ${P.length} à bord, les autres seront traînés au bout de la chaîne` : ''; c = 'volant'; } else if (v.v === 1 && v.s < 60) { if (v.kind === 'train') { c = 'cotes'; t = seulBot(P, lead) ? 'Tu conduis : un appui, une voie' : 'Un appui, une voie : décidez ensemble'; q = 'Espace au-dessus des barrières. Au moindre choc, le train déraille'; } else if (p.place === 0) { c = 'volant'; t = 'Tu conduis !'; q = 'Braque en avançant. Bloqué ? Marche arrière'; } else { c = 'attends'; t = 'Guide le conducteur, l’œil sur la route'; q = `${nomDe(P.find(q => q.siege === p.siege && q.place === 0)?.i ?? lead)} conduit`; } } }
  else if (p.ground > 0 && p.col?.geante) { const g = p.col, o = (p.x - g.x) * g.ux + (p.z - g.z) * g.uz; c = 'volant'; t = g.s > g.L - .3 ? 'Saute en face !' : o > .9 ? 'Trop en avant, recule !' : o < -.35 ? 'Trop en arrière, avance !' : 'Un pas en avant pour le faire rouler'; q = 'puis reviens vers le milieu pour rester dessus'; }
  else if (p.plane > 0 && !p.grab) { c = 'jump'; t = 'Tu flottes ! Saute vers le ventilo suivant'; q = 'avance dans le vide, le souffle te porte'; }
  else if (p.ground > 0 && p.col?.mv?.f === 'fleche') { c = 'attends'; t = 'La grue tourne, reste dessus'; q = 'et saute quand la suite est en face'; }
  else if (p.ground > 0 && p.col?.vole) { c = 'volant'; t = P.length > 1 ? 'Penchez-vous tous du même côté' : 'Avance vers le bord : le tapis te suit'; q = 'il part du côté où vous êtes. Évitez les colonnes'; }
  else if (p.ground > 0 && p.col?.vent) { const n = vent(p.col, sim.t)[0]; c = n === 2 ? 'grab' : 'cours'; t = n === 2 ? 'Ça souffle ! Reste à l’abri ou cramponne-toi' : n ? 'Le vent arrive, à l’abri !' : 'Vite, jusqu’à la prochaine zone verte'; q = n === 2 ? 'garde E, tu ne bouges plus' : 'entre deux ventilos, rien ne t’emporte'; }
  else if (p.ground > 0 && (p.col?.tire || p.col?.kind === 'big' && p.near.some(c => c.aimant && c.k1 === p.k + 1))) { c = 'attends'; t = 'Mets-toi sous l’aimant'; q = 'il s’allume en bleu, te soulève et te dépose plus haut'; }
  else if (p.ground > 0 && (p.col?.tic || sim.level?.route[p.k + 1]?.c.tic)) { c = 'jump'; t = 'Bleu et orange disparaissent chacun leur tour'; q = 'un bloc qui clignote va s’effacer : saute sur l’autre couleur'; }
  else if (p.ground > 0 && (p.col?.memo || sim.level?.route[p.k + 1]?.c.memo)) { const g = (p.col?.memo ? p.col : sim.level.route[p.k + 1].c).seq, ici = p.col === g.A; if (ici && g.v !== 2) { c = 'attends'; t = 'Regarde bien les dalles qui s’allument'; q = 'la barrière s’ouvre quand tout s’est éteint'; } else { c = 'cours'; t = 'À toi : refais le chemin de mémoire'; q = ici ? 'reste là sans bouger et il se rallume' : 'les autres dalles lâchent sous tes pieds'; } }
  else if (p.ground > 0 && sim.level?.route[p.k + 1]?.c.levis && !sim.level.route[p.k + 1].c.v) { c = 'grab'; t = 'Accroche-toi au panneau et grimpe'; q = 'quand la moitié de la cordée est en haut, il bascule et fait un pont'; }
  else if (p.ground > 0 && p.col?.fil) { c = 'volant'; t = 'Un pas après l’autre, bien droit'; q = 'ne saute pas, le tuyau est à peine plus large qu’un pied'; }
  else if (p.ground > 0 && (p.col?.duo || p.col?.duo2)) { c = 'attends'; t = 'La nacelle la plus lourde descend'; q = 'répartissez-vous pour monter les uns les autres'; }
  else if (p.ground > 0 && p.col?.dalle && !p.col.mur) { c = 'cours'; t = 'Continuez à pied jusqu’au bout'; q = 'Gare aux trous, une planche passe à côté des plus grands'; }
  else if (p.ground > 0 && p.col?.tronc) { c = 'volant'; t = 'Le tronc tourne : marche à contresens'; q = 'et avance quand tu es bien au milieu'; }
  else if (p.ground > 0 && p.col?.fragile) { c = 'cours'; t = 'La planche va céder, avance !'; }
  else if (L && p.col.kind === 'catapulte') { c = 'jump'; t = 'Sautez tous en même temps !'; q = 'en tenant la direction de la plateforme, tout là-haut'; }
  else if (p.ground > 0 && sim.level?.route[p.k + 1]?.c.kind === 'catapulte') { c = 'jump'; t = 'Sautez dessus tous en même temps'; q = 'le premier qui touche la toile est lancé. Seul, la chaîne te retient'; }
  else if (L) { c = 'volant'; t = 'Saute dans le canon'; q = 'puis choisissez où tirer'; } else if (haut) { const r = reste(p), aide = haut.in.haul && !(haut.ko > 0); c = 'grab'; t = p.monte ? `Tu grimpes à la chaîne, ${m(r)}` : `Maintiens pour grimper à la chaîne, ${m(r)}`; q = aide ? `${nomDe(p.sauveur)} te remonte aussi` : `${nomDe(p.sauveur)} te retient`; part = 1 - Math.min(1, r / sim.lmax); if (p.monte) c += ' ok'; }
  else if (p.grab) { const g = p.grab.c, bas = [P[lead - 1], P[lead + 1]].find(q => q?.pend > .25 && q.y < p.y - .8); if (g.kind === 'tyro') { if (g.v === 1) { c = 'jump'; t = 'Saute par-dessus les haies, garde E pour te raccrocher'; } else { c = 'grab ok'; t = g.v ? 'Lâche !' : `Accrochez-vous tous : ${P.filter(q => q.grab?.c === g).length} sur ${P.length}`; } } else if (g.prise) ; else if (g.levis) { c = 'grab ok'; t = g.v ? 'Il bascule, tiens bon !' : 'Grimpe jusqu’en haut'; q = 'la moitié de la cordée en haut, et il tombe comme un pont'; } else if (bas) { c = 'grab ok'; t = `Tu tiens ${nomDe(bas.i)}, garde la touche`; q = 'Il ou elle va s’accrocher à côté de toi'; } else if (g.saute && !g.haut0) { c = 'jump'; t = 'Saute vers le mur d’en face'; q = 'et garde E pour t’accrocher. Monte d’abord un peu'; } else if (g.roc) { c = 'jump'; t = g.quatre ? 'Bondis quand tu es face au pilier suivant' : g.dos ? 'Bondis en face quand les deux murs se croisent' : g.prisee ? 'Pousse vers la prise suivante et bondis' : 'Avance de côté, puis bondis vers la roche suivante'; q = g.fragile ? 'Vite, ça se décroche ! Garde E' : 'garde E pour te raccrocher'; } else if (g.rayons) { c = 'volant'; t = 'Déplace-toi sur le grillage'; q = 'laser orange ou pics qui tremblent : ça arrive, recule'; } else if (g.grimpe) { c = 'jump'; t = 'Avance pour grimper, puis saute en haut'; } else { c = 'jump'; t = 'Appuie pour te hisser'; q = 'ou avance vers le bord'; } }
  else if (p.ground > 0) { const v = [P[lead - 1], P[lead + 1]].filter(q => q && q.pend > .25 && !q.grab && P[q.sauveur] === p).sort((a, b) => a.y - b.y)[0]; if (v) { const r = reste(v); c = 'grab'; t = p.in.haul ? `Tu remontes ${nomDe(v.i)}, ${m(r)}` : `Maintiens pour aider ${nomDe(v.i)} à remonter, ${m(r)}`; part = 1 - Math.min(1, r / sim.lmax); if (p.in.haul) c += ' ok'; } else if (Math.hypot(p.in.x, p.in.z) < .1 && !(p.sur >= 0)) { const h = [P[lead - 1], P[lead + 1]].find(q => q && q.y > p.y + 1.6 && (q.ground > 0 || q.grab)); if (h) { c = p.leve ? 'grab ok' : 'grab'; t = `Maintiens pour monter vers ${nomDe(h.i)}`; } } }
  const f = p.ground > 0 && p.col?.raccourci; if (!demo && f && p.fvu !== p.col.i) { p.fvu = p.col.i; note(`Raccourci : +${f.m} m par le tuyau. ${f.type === 'rythme' ? 'Tous en rythme, sans une erreur.' : 'Un mur géant, plein de lasers.'}`, 5500); }
  const cle = [t, c, q].join('|'), k = c.split(' ')[0]; if (part != null) $('gb').style.transform = `scaleX(${part})`; if (cle === gV) return; gV = cle; const G = $('geste'); G.hidden = !t; G.className = c.includes('ok') ? 'ok' : ''; if (t) { $('gk').textContent = doigt ? { grab: 'Saisir', jump: 'Sauter', volant: 'Rond', cotes: 'Rond', cours: 'Rond', attends: '…' }[k] : { grab: 'E', jump: 'Espace', volant: 'ZQSD', cotes: 'Q ou D', cours: 'Maj', attends: '…' }[k]; $('gt').textContent = t; $('gq').textContent = q || ''; $('gq').hidden = !q; $('gr').hidden = part == null; }
  document.querySelectorAll('[data-t]').forEach(b => b.classList.toggle('vif', !!t && b.dataset.t === k));
}
// Les notes glissent vers la cible verte. Sa largeur est exactement la marge permise : dedans, c'est bon.
let ryt = null; const AVIS = { parfait: 'Parfait !', bien: 'Bien', tot: 'Trop tôt', tard: 'Trop tard', rate: 'Raté', sens: 'Mauvais sens' }, FLECHES = ['←', '→', '↑', '↓'];
function rythme(P, p) {
  const c = p.siege >= 0 ? sim.cols[p.siege] : null, B = $('rythme'), D = c?.danse, on = !!D && c.v === 1; B.hidden = !on; if (!on) { ryt = null; return; }
  const V = Math.min(265, B.clientWidth * .4), N = D.T.length, w = c.w8, TOL = D.tol || TOLR; if (ryt !== c) { ryt = c; $('piste').replaceChildren(...D.T.map((_, j) => { const b = document.createElement('b'); if (D.F) { b.textContent = FLECHES[D.F[j]]; b.dataset.f = D.F[j]; } return b; })); $('cible').style.width = 2 * TOL * V + 'px'; $('cible').textContent = D.F ? '' : doigt ? 'Sauter' : 'Espace'; B.classList.toggle('fleches', !!D.F); }
  const L = P.filter(q => q.siege === c.i); let dans = false; [...$('piste').children].forEach((b, j) => { const e = D.T[j] - w, bon = p.bon >= j, ici = Math.abs(e) <= TOL && !bon; if (ici) dans = true; b.style.transform = `translateX(${e * V}px) translate(-50%,-50%) scale(${bon ? 1.25 : 1})`; b.className = bon ? L.every(q => q.bon >= j) ? 'tous' : 'bon' : e < -TOL ? 'non' : ici ? 'ici' : ''; b.style.opacity = e < -.35 ? Math.max(0, 1.7 + e * 2) : 1; });
  $('cible').className = dans ? 'ici' : ''; const av = w - (p.avT ?? -9) < .7 && p.avis, avant = D.T[0] - w; $('avis').textContent = avant > 2.4 * D.pas ? 'Prêts ?' : avant > .4 * D.pas ? String(Math.max(1, Math.round(avant / D.pas))) : AVIS[av] || ''; $('avis').className = av || ''; $('vies').textContent = '♥'.repeat(Math.max(0, c.vies || 0)) + '♡'.repeat(Math.max(0, (D.vies || 3) - (c.vies || 0))); $('reste').textContent = `${Math.max(0, Math.min(N, D.T.filter(t => t < w).length))} sur ${N}`;
}
// Le canon vu du dessus : le palier à atteindre, et la croix là où l'on retombera. Le haut du cadran est devant soi.
const surPalier = c => { const A = c.lance.arr, q = cible(c), x = q[0] - A.x, z = q[1] - A.z; return Math.abs(x * A.m[0] + z * A.m[6]) < A.w / 2 - .4 && Math.abs(x * A.m[2] + z * A.m[8]) < 2.8; };
function viser(p) {
  const c = p.siege >= 0 ? sim.cols[p.siege] : null, on = !!c?.lance && c.v === 2 && !demo && innerWidth < 700; $('visee').hidden = !on; /* le cadran ne sert que sur un petit écran : ailleurs, la mire se voit en vrai */ if (!on) return; const A = c.lance.arr, q = cible(c), s = Math.sin(yaw), o = Math.cos(yaw), k = 74 / c.lance.R, X = (x, z) => (x * o - z * s) * k, Y = (x, z) => (x * s + z * o) * k, x = A.x - c.x, z = A.z - c.z;
  Object.assign($('v-pad').style, { width: A.w * k + 'px', height: 6.4 * k + 'px', transform: `translate(${X(x, z)}px,${Y(x, z)}px) translate(-50%,-50%) rotate(${Math.atan2(Y(A.m[0], A.m[6]), X(A.m[0], A.m[6]))}rad)` }); $('v-croix').style.transform = `translate(${X(q[0] - c.x, q[1] - c.z)}px,${Y(q[0] - c.x, q[1] - c.z)}px) translate(-50%,-50%)`; $('visee').className = surPalier(c) ? 'ok' : '';
}
const ecart = c => { const A = c.lance.arr, q = cible(c), x = A.x - q[0], z = A.z - q[1], s = Math.sin(yaw), o = Math.cos(yaw), d = x * o - z * s, a = -(x * s + z * o), H = Math.abs(d) > Math.abs(a); return `${H ? d > 0 ? 'Plus à droite' : 'Plus à gauche' : a > 0 ? 'Plus loin' : 'Plus près'}, encore ${Math.max(1, Math.round(Math.hypot(x, z)))} m`; };
const seulBot = (P, i) => P.every((q, j) => j === i || q.robot);
const DITS = { rate: 'Note ratée, c’était la dernière vie !', balaye: 'Trop de notes ratées : toute la cordée est balayée !', bravo: 'Parfait ! Accrochez-vous…', coup: 'Boum ! Maintiens E, vite !', grille: 'Le laser t’a fait lâcher !', pics: 'Les pics t’ont poussé dans le vide !', barrage: 'Le laser t’a poussé dehors !', haie: 'La haie t’a fait lâcher !', lache: 'La roche s’est décrochée ! Maintiens E.', laser: 'Laser touché : le gant part !', envol: 'Accrochez-vous !', bloque: 'Bloqué en plein vol ! Visez à côté de l’obstacle.', sortie: 'Trop tard, tout le monde tombe !', rafale: 'La rafale t’emporte ! Garde E pour te cramponner.', gant: 'Le gant ! Toute la cordée s’envole.', gants: 'Le gant emporte toute la cordée !', choc: 'En plein dedans ! Une autre voiture attend plus loin.', crash: 'Le train a déraillé ! Finissez à pied, sur les rails.' };
const barre = { g: 0, d: 0 }; let nt; function note(t, ms = 2600) { const m = $('msg'); m.textContent = t; m.hidden = !t; clearTimeout(nt); if (ms) nt = setTimeout(() => m.hidden = true, ms); }
// ---- en ligne ----
let ligne = null; const HUB = window.hub?.partie ? window.hub : null; // le Hub sait déjà qui joue ensemble : ni nom ni code à demander
if (HUB) document.body.classList.add('hub'); const accueil = v => { $('accueil').hidden = !v; if (v) { $('nom').value ||= S.nom || ''; $('err').textContent = ''; $('nom').focus(); } };
const lien = () => location.href.split(/[?#]/)[0] + '?salle=' + ligne.code;
function rejoindre(msg) {
  S.nom = $('nom').value.trim(); sauve(); if (!S.nom) { $('err').textContent = 'Choisis d’abord un nom.'; $('nom').focus(); return; } if (ligne) ligne.quitter(); $('err').textContent = 'Connexion…';
  const l = ligne = new Ligne(level, { note, erreur: t => { $('err').textContent = t; }, salle: () => { if (l.sim) entrer(); }, sim: () => entrer(true), tour: g => { neuve = true; return tour(g); },
    coupe: () => { if (S.mode === 'ligne' && ligne === l) { S.mode = 'grimpe'; demo = true; partir(0); peindre(); note('Déconnecté du serveur.', 5000); } else if (ligne === l && !$('err').textContent.includes('.')) $('err').textContent = 'Le serveur ne répond pas.'; } });
  l.nom = S.nom; l.ouvrir({ ...msg, nom: S.nom });
}
function rejoindreHub() {
  const cle = sessionStorage.cle ??= crypto.getRandomValues(new Uint32Array(4)).join('-'), o = HUB.options || {}, m = HUB.moi, l = ligne = new Ligne(level, { note, erreur: t => note(t, 0), salle: () => { if (l.sim) entrer(); }, sim: () => entrer(true), tour: g => { neuve = true; return tour(g); }, coupe: () => { } });
  l.nom = m.nom; l.hub = { a: 'hub', partie: String(HUB.partie), id: String(m.id), cle, nom: m.nom, depart: +o.depart || 0, but: +o.but || 0, lg: +o.chaine || 5 }; l.ouvrir(l.hub); note('On s’encorde…', 0);
}
let neuve = false; function entrer() { const prem = S.mode !== 'ligne'; if (ligne.sim && neuve) { neuve = false; sim = ligne.sim; lead = ligne.moi; pic = 0; S.zi = 0; yaw = yawAuto(); place(1); } S.mode = 'ligne'; demo = false; sim = ligne.sim; lead = ligne.moi; const noms = ligne.joueurs.map(j => j.nom); if (sim.players.length !== noms.length) return; if (vue.n !== noms.length || JSON.stringify(vue.noms) !== JSON.stringify(noms)) { vue.noms = noms; vue.persos(noms.length); vue.noeuds = null; } if (prem) { yaw = yawAuto(); place(1); $('regl').hidden = !!HUB || innerWidth < 900; if (!HUB) try { history.replaceState(null, '', '?salle=' + ligne.code); } catch { } } accueil(false); peindre(); if (prem && HUB) note(noms.length > 1 ? 'Vous êtes enchaînés. Grimpez ensemble !' : 'Tu es le premier, les autres arrivent.', 5000); }
$('m-ligne').onclick = () => { if (S.mode !== 'ligne') accueil($('accueil').hidden); }; $('fermer').onclick = () => accueil(false);
$('creer').onclick = () => rejoindre({ a: 'creer' }); $('f-code').onsubmit = e => { e.preventDefault(); rejoindre({ a: 'rejoindre', code: $('salon').value }); };
$('copier').onclick = async () => { try { await navigator.clipboard.writeText(lien()); note('Lien copié, envoie-le à tes amis.'); } catch { note(lien(), 9000); } }; $('quitter').onclick = () => { mode('grimpe'); try { history.replaceState(null, '', './'); } catch { } };
if (!HUB) fetch('./sante').then(r => r.ok ? r.json() : null).then(d => { if (!d?.cordee) return; $('m-ligne').hidden = false; const c = new URLSearchParams(location.search).get('salle'); if (c) { $('salon').value = c.slice(0, 4).toUpperCase(); accueil(true); } }).catch(() => { });
function prendre() { if (!demo || S.mode !== 'grimpe') return; demo = false; note(`À toi : tu joues ${JOUEURS[lead][0]}`); }
const choix = (id, list, cur, f) => { $(id).replaceChildren(...list.map(([k, t]) => { const b = document.createElement('button'); b.textContent = t; b.id = id + '-' + k; b.setAttribute('aria-pressed', String(k === cur)); b.addEventListener('click', () => { f(k); b.blur(); }); return b; })); };
function peindre() {
  choix('styles', [['papier', 'Papier'], ['cine', 'Cinéma']], S.style, k => { S.style = k; note('Changement de style…', 0); peindre(); setTimeout(() => { vue.construire(k, level); note(''); }, 40); });
  choix('qual', [['auto', 'Automatique'], ['haute', 'Haute'], ['legere', 'Légère']], S.qual, k => { S.qual = k; vue.qual = k === 'legere' ? 0 : 2; vue.ech = 1; vue.taille(innerWidth, innerHeight); img = 0; moy = 16; peindre(); });
  const enl = S.mode === 'ligne'; choix('zones', [...level.zones.map((z, i) => [i, z.nom]), ['fin', 'Le sommet']], level.etapes[S.zi].zone, k => { if (k === 'fin') { demo = false; partir(level.etapes.length - 1, level.route.length - 1); peindre(); return; } demo = demo && k < 1; partir(level.zones[k].etape); peindre(); }); $('reprendre').hidden = !S.graine || S.ici < 1; $('reprendre').textContent = `Reprendre ma partie à ${Math.round(S.icih)} m`; $('h-partie').textContent = `Partie, tour n° ${level.graine}`;
  choix('bots', [['suivent', 'Suivent'], ['immobiles', 'Ne font rien'], ['campent', 'Se campent'], ['contre', 'Tirent à l’opposé']], S.bots, k => { S.bots = k; if (k !== 'suivent') prendre(); peindre(); });
  choix('pre', PRE.map((p, i) => [i, p[0]]), PRE.findIndex(p => p[1].join() === eq.join()), k => { eq = PRE[k][1].slice(); partir(); peindre(); });
  $('eq').replaceChildren(...eq.map((a, i) => { const b = document.createElement('button'), n = document.createElement('b'); n.textContent = JOUEURS[i][0]; b.id = 'eq-' + i; b.append(n, ACT[a][0]); b.addEventListener('click', () => { eq[i] = (eq[i] + 1) % ACT.length; peindre(); $('eq-' + i).focus(); }); return b; }));
  const lg = enl ? ligne.lg : S.lg; $('nb').value = S.n; $('nbv').textContent = S.n; $('lg').value = lg; $('lgv').textContent = String(lg).replace('.', ',');
  document.querySelectorAll('.seul').forEach(e => e.hidden = enl); document.querySelectorAll('.chef').forEach(e => e.hidden = enl && ligne.moi > 0); $('salle').hidden = !enl; $('m-ligne').setAttribute('aria-pressed', enl);
  if (enl) { $('code').textContent = HUB ? '' : ligne.code; $('cordee').replaceChildren(...ligne.joueurs.map((j, i) => { const l = document.createElement('li'); l.textContent = j.nom + (i === ligne.moi ? ' (toi)' : '') + (j.la ? '' : ', déconnecté'); l.style.setProperty('--c', JOUEURS[i][1]); return l; })); }
  const f = S.mode === 'force'; $('m-force').setAttribute('aria-pressed', f); $('m-grimpe').setAttribute('aria-pressed', !f && !enl); $('force').hidden = !f; if (f) { $('geste').hidden = $('rythme').hidden = true; gV = ''; } $('tact').hidden = f; $('b-regl').hidden = f; $('alt').hidden = $('zone').hidden = f; if (f) $('regl').hidden = true; $('b-regl').setAttribute('aria-pressed', !$('regl').hidden); sauve();
}
const mode = m => { if (S.mode === 'ligne') { ligne.quitter(); demo = true; } S.mode = m; vu = 0; partir(); peindre(); };
$('m-force').onclick = () => mode('force'); $('m-grimpe').onclick = () => mode('grimpe'); $('b-touches').onclick = () => { const o = $('touches').hidden; $('touches').hidden = !o; $('b-touches').setAttribute('aria-expanded', o); }; $('b-regl').onclick = () => { $('regl').hidden = !$('regl').hidden; peindre(); };
$('nb').oninput = e => { S.n = +e.target.value; partir(); peindre(); }; $('lg').oninput = e => { if (S.mode === 'ligne') { ligne.dire({ a: 'regler', lg: +e.target.value }); return; } S.lg = +e.target.value; sim.lmax = S.lg; sim.links.forEach(l => l.L = Math.min(l.L, S.lg)); peindre(); };
$('demo').onclick = e => { demo = true; S.bots = 'suivent'; partir(); peindre(); e.target.blur(); }; $('reprendre').onclick = e => { e.target.blur(); changer('On retrouve ta tour…', () => { demo = false; tour(S.graine); partir(S.zi, reprise(level, S.ici)); }); }; $('reset').onclick = e => { e.target.blur(); if (S.mode === 'ligne') partir(0); else changer('On plie une nouvelle tour…', () => { tour(); partir(0); }); };
// Le son : il ne peut démarrer qu'après un premier geste, c'est la règle des navigateurs.
for (const n of ['pointerdown', 'keydown', 'touchend']) addEventListener(n, () => son.reveiller(), { capture: true, passive: true });
const peindreSon = () => { for (const [i, v] of [['v-mus', S.mus], ['v-eff', S.eff]]) { $(i).value = Math.round(v * 100); $(i + 'v').textContent = Math.round(v * 100); } $('b-son').setAttribute('aria-pressed', S.muet); $('b-son').textContent = S.muet ? 'Remettre le son' : 'Couper le son'; };
const reglerSon = o => { Object.assign(S, o); son.regler({ musique: S.mus, effets: S.eff, muet: S.muet }); peindreSon(); sauve(); };
$('v-mus').oninput = e => reglerSon({ mus: e.target.value / 100, muet: false }); $('v-eff').oninput = e => reglerSon({ eff: e.target.value / 100, muet: false }); $('b-son').onclick = e => { reglerSon({ muet: !S.muet }); e.target.blur(); }; peindreSon();
addEventListener('keydown', e => { if (e.key?.toLowerCase() !== 'm' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target.matches?.('input') && e.target.type !== 'range')) return; reglerSon({ muet: !S.muet }); note(S.muet ? 'Son coupé. M pour le remettre.' : 'Son remis.'); });
const JEU = /^(Key[WASDERF]|Arrow|Space|Shift|Digit[1-8])/;
// Un bouton cliqué ne garde pas le clavier : Espace doit rester au jeu, pas rouvrir le panneau.
addEventListener('mousedown', e => { if (!e.target.closest?.('button')) return; e.preventDefault(); document.activeElement?.blur?.(); });
addEventListener('keydown', e => { if (S.mode === 'force' || e.ctrlKey || e.metaKey || e.altKey || !JEU.test(e.code) || (e.target.matches?.('input') && e.target.type !== 'range') || (e.code === 'Space' && e.target.matches?.('button'))) return; e.preventDefault(); const d = e.code.match(/Digit(\d)/); if (d) { if (S.mode === 'grimpe' && +d[1] <= S.n && !(sim.fin?.ph === BAGARRE)) { lead = d[1] - 1; demo = false; note(`Tu joues ${JOUEURS[lead][0]}`); } return; } if (e.code !== 'ShiftLeft') prendre(); T[e.code] = true; });
addEventListener('keyup', e => { T[e.code] = false; }); addEventListener('blur', () => { for (const k in T) T[k] = false; });
let drag = null; const tourne = (x, y) => { yaw -= x * .0042; pitch = Math.min(1.25, Math.max(-.7, pitch + y * .0036)); libre = 0; };
$('c').addEventListener('pointerdown', e => { if (S.mode === 'force') return; $('c').focus(); drag = [e.clientX, e.clientY, e.pointerId]; $('c').setPointerCapture(e.pointerId); });
$('c').addEventListener('click', e => { if (S.mode === 'force' || matchMedia('(pointer:coarse)').matches) return; prendre(); try { $('c').requestPointerLock()?.catch?.(() => { }); } catch { } });
addEventListener('pointermove', e => { if (document.pointerLockElement === $('c')) tourne(e.movementX, e.movementY); else if (drag && e.pointerId === drag[2]) { tourne(e.clientX - drag[0], e.clientY - drag[1]); drag[0] = e.clientX; drag[1] = e.clientY; } });
addEventListener('pointerup', e => { if (drag?.[2] === e.pointerId) drag = null; }); addEventListener('pointercancel', () => drag = null);
$('c').addEventListener('wheel', e => { dist = Math.min(18, Math.max(4, dist + e.deltaY * .008)); }, { passive: true });
const J = $('joy'), jm = e => { const r = J.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 46, y = (e.clientY - r.top - r.height / 2) / 46; const m = Math.max(1, Math.hypot(x, y)); touch.x = x / m; touch.z = y / m; J.firstElementChild.style.transform = `translate(${touch.x * 36}px,${touch.z * 36}px)`; }, jf = () => { touch.x = touch.z = 0; J.firstElementChild.style.transform = ''; };
J.addEventListener('pointerdown', e => { J.setPointerCapture(e.pointerId); prendre(); jm(e); }); J.addEventListener('pointermove', e => { if (J.hasPointerCapture(e.pointerId)) jm(e); }); J.addEventListener('pointerup', jf); J.addEventListener('pointercancel', jf);
document.querySelectorAll('[data-t]').forEach(b => { const k = b.dataset.t; b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); prendre(); T[k] = true; }); for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => T[k] = false); });
addEventListener('resize', () => vue.taille(innerWidth, innerHeight));
vue.qual = S.qual === 'legere' ? 0 : 2; vue.taille(innerWidth, innerHeight);
Promise.race([document.fonts.load('700 34px Figtree'), new Promise(r => setTimeout(r, 1500))]).catch(() => { }).then(() => setTimeout(() => { vue.construire(S.style, level); vue.persos(S.n); partir(0); peindre(); if (ATELIER) atelier = ATELIER.ouvrir({ level: () => level, sim: () => sim, lead: () => lead, partir, nombre: n => { S.n = n; peindre(); }, demo: v => { demo = v; }, note, vue: () => { yaw = yawAuto(); place(1); } }), atelier.lancer(); else if (HUB) rejoindreHub(); else note('Démo automatique. Appuie sur une touche ou clique pour jouer.', 6000); requestAnimationFrame(t => { last = t; boucle(t); }); }, 30));
window.cordee = { S, son, boucle, get ligne() { return ligne; }, get sim() { return sim; }, get atelier() { return atelier; }, vue, partir, cam, libre: v => { demo = v; }, joue: v => { demo = !v; }, avance: s => { for (let i = 0; i < s * 60; i++) { commandes(); sim.step(1 / 60); } for (let i = 0; i < 60; i++) { if (!sim.fin) yaw = yawAuto(); place(1); vue.corde(sim, 1 / 60, S.mode === 'force' ? 500 : 0); } } };
