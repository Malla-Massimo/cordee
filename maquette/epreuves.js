// Les épreuves du chantier suspendu : grues, manèges, ventilateurs flottants, engrenages, ponts qui lâchent…
// Chacune pose ses plateformes devant la précédente. X donne accès au chantier en cours dans level.js (cap, hauteur, dernière plateforme).
import { Calcul as Math } from './calcul.js';
export const TAILLES = { suspendu: [1.9, 1.7, 1.9], brique: [2.6, .5, 1.5], planche: [1.55, .18, 2.3], etage: [6.6, .24, 4.4], marche: [1.8, .34, 2.2], conteneur: [5.2, 2.25, 2.5], nacelle: [5, .5, 3.2], balance: [3.1, 1.5, 2.3], broyeur: [9.2, .7, 9.2], godet: [2.3, .5, 2], ventilo: [3.1, .5, 3.1], danse: [5.2, .5, 3.6], cage: [3.1, .4, 3.1], bascule: [11, .45, 1.9], cuve: [5, 12, 5] };
export const NEUVES = ['fleche', 'ventilos', 'granderoue', 'rouages', 'balancoires', 'pont', 'danse', 'broyeur', 'godets', 'tuyaux', 'bascule', 'silo', 'suspendus', 'echafaud', 'contrepoids', 'corniche', 'murs', 'fil', 'danse', 'filet', 'conteneurs', 'rondins'];

export function epreuves(X) {
  const { put, poser, plus, reserve, route, vols } = X, dir = () => [Math.cos(X.cap), Math.sin(X.cap)];
  const etape = (c, top, o) => { route.push({ c, top, ...o }); X.av = c; return c; };
  // Repère posé au centre de la plateforme de départ : l en avant, z sur le côté.
  const depart = (Z, e, dy = .8) => { const A = put('big', Z, 1.3, dy, e), [C, S] = dir(); return { A, y: X.y, u: A.hx, P: (l, z = 0) => [A.x + C * l - S * z, A.z + S * l + C * z] }; };
  const arrivee = (Z, e, D, l, z, top) => { const p = D.P(l + 2.7, z), c = poser('big', Z, p[0], p[1], X.cap, top, e); X.y = top; return etape(c, top); };
  // Un cylindre couché dont l'axe suit la direction h, incliné de t.
  const couche = (kind, Z, x, y, z, h, t, r, L, e, o) => {
    const C = Math.cos(h), S = Math.sin(h), a = Math.cos(t), b = Math.sin(t), c = plus({ t: 'c', couche: 1, x, y, z, r, hx: r, hz: r, hy: L / 2, w: L, h: r * 2, d: r * 2, m: [S, C * a, C * b, 0, b, -a, -C, S * a, S * b], yaw: -h, axe: h, incl: t, kind, zone: Z.id, e, route: route.length, gl: Z.glisse || 1, g: Z.grav || 1, ...o });
    reserve(c, L / 2 * a, r, y - r - b * L / 2, y + r + b * L / 2, y + r + b * L / 2 + 3, route.length); return c;
  };
  const tour = (Z, e, pas, larg, prof, monte, n, trous, pousse) => { // un escalier ou une corniche autour d'une cuve
    const D = depart(Z, e), sg = e % 4 < 2 ? 1 : -1, r = 2.5, R = r + .1 + prof / 2, o = D.P(D.u + 1.2 + R + larg * .3), a0 = X.cap + 3.1416, h = monte * n + 12;
    const cuve = plus({ t: 'c', x: o[0], y: D.y + h / 2 - 3.5, z: o[1], r, hx: r, hy: h / 2, hz: r, w: r * 2, h, d: r * 2, kind: 'cuve', zone: Z.id, e, plein: monte < .5 }); reserve(cuve, r, r, D.y - 3.5, D.y + h - 3, D.y + h - 3, route.length);
    let a = a0, y = D.y; for (let j = 0; j < n; j++) { if (j) a += sg * pas * (trous.includes(j) ? 1.45 : 1); y += monte || (j % 2 ? .12 : -.12); const c = etape(poser('marche', Z, o[0] + Math.cos(a) * R, o[1] + Math.sin(a) * R, a + sg * 1.5708, y, e, { w: larg, d: prof }), y);
      if (pousse?.includes(j)) { const q = r - .75, b = plus({ t: 'b', x: o[0] + Math.cos(a) * q, y: y + .75, z: o[1] + Math.sin(a) * q, hx: .55, hy: .6, hz: .7, w: 1.1, h: 1.2, d: 1.4, m: c.m, yaw: c.yaw, kind: 'piston', cote: sg > 0 ? 1 : -1, nu: 1, e, zone: Z.id, mv: { f: 'nav', x: Math.cos(a) * 1.35, y: 0, z: Math.sin(a) * 1.35, A: 1.9, V: .3, ph: j * 1.3, sec: 1 } }); c.pousse = b.mv; } }
    X.cap = a; X.y = y; put('big', Z, 1.2, .9, e);
  };
  const boucle = (Z, e, w, H, n, V, kind, taille, sortie) => { // des nacelles qui tournent sans arrêt : on monte en bas, on saute en haut
    const D = depart(Z, e), roue = !H, l = D.u + 1.25 + taille[0] / 2, z = roue ? 0 : -w, o = D.P(l, roue ? 0 : 0), y0 = roue ? D.y + .1 + w : D.y - .4, G = [], C = Math.cos(X.cap), S = Math.sin(X.cap), k = route.length, sg = e % 4 < 2 ? 1 : -1;
    for (let j = 0; j < n; j++) G.push(plus({ t: 'b', x: o[0], y: y0 - taille[1] / 2, z: o[1], hx: taille[0] / 2, hy: taille[1] / 2, hz: taille[2] / 2, w: taille[0], h: taille[1], d: taille[2], r: taille[0] / 2, m: X.mat(-X.cap), yaw: -X.cap, kind, e, zone: Z.id, gl: Z.glisse || 1, g: Z.grav || 1, route: k, rg: j, tete: !j, mv: { f: 'boucle', x: -S * sg, y: 0, z: C * sg, w, H, V, n, ph: j / n, bas: -w, haut: H + w } }));
    route.push({ c: G[0], top: y0, groupe: G, boucle: 1 }); reserve({ x: o[0], z: o[1], yaw: -X.cap }, taille[0] / 2, w + 1.1, y0 - w - .6, y0 + H + w + 3, y0 + H + w + 3, k);
    if (!roue) { const m = plus({ t: 'b', x: o[0], y: y0 + H / 2, z: o[1], hx: .5, hy: H / 2 + .6, hz: .45, m: X.mat(-X.cap), yaw: -X.cap, w: 1, h: H + 1.2, d: .9, kind: 'colonne', e, zone: Z.id }); G[0].colonne = m; }
    const top = y0 + sortie; return arrivee(Z, e, D, l + taille[0] / 2 + 1.2, roue ? 0 : z * sg, top);
  };
  return {
    // Trois tuyaux ronds et glissants, celui du milieu est cassé.
    tuyaux(Z, e) { const D = depart(Z, e), L = 11, r = .62, l = D.u + 1.1 + L / 2, s0 = e % 4 < 2 ? 1 : -1, k = route.length; let bon; for (const s of [-1, 1]) { const p = D.P(l, s * 1.25), c = couche('tuyau', Z, p[0], D.y + .35 - r, p[1], X.cap, 0, r, L, e, { gl: .62 }); if (s === s0) bon = c; }
      for (const s of [-1, 1]) { const p = D.P(l + s * (L / 4 + .8), 0); couche('tuyau', Z, p[0], D.y + .75 - r, p[1], X.cap, 0, r, L / 2 - 1.6, e, { gl: .62, casse: s }); } route.push({ c: bon, top: D.y + .35 }); X.av = bon; arrivee(Z, e, D, D.u + 2.2 + L, 0, D.y + 1.1); },
    // De gros troncs inclinés qui tournent sur eux-mêmes, chacun dans l'autre sens : il faut marcher à contresens pour rester dessus.
    rondins(Z, e) { const D = depart(Z, e), L = 8.6, r = 1.35, t = .2, cx = Math.cos(t) * L, dy = Math.sin(t) * L, [C, S] = dir(), s = e % 4 < 2 ? 1 : -1; let l = D.u + .55, y = D.y + .1; for (let j = 0; j < 2; j++) { const v = (j % 2 ? -s : s) * (1.1 + j * .25), p = D.P(l + cx / 2, (j % 2 ? -s : s) * .4), c = couche('tronc', Z, p[0], y + dy / 2 - r * Math.cos(t), p[1], X.cap, t, r, L, e, { tronc: 1, rg: j, sens: v, sx: -S, sz: C, tx: -S * v, tz: C * v }); y += dy; etape(c, y); y -= .5; l += cx + .55; } arrivee(Z, e, D, l + .1, 0, y + 1); },
    // Quatre étages d'échafaudage, percés d'un bout puis de l'autre.
    echafaud(Z, e) { const D = depart(Z, e), l0 = D.u + 1.2 + 4.5, p = D.P(l0), pas = 2.3; let y = D.y + .4; const b = etape(poser('etage', Z, p[0], p[1], X.cap, y, e, { w: 9 }), y); b.niveaux = 4; b.pas = pas;
      for (let j = 0; j < 3; j++) { const s = j % 2 ? -1 : 1, q = D.P(l0 + s * 1.2), n = D.P(l0 - s * 3.45); y += pas; const c = etape(poser('etage', Z, q[0], q[1], X.cap, y, e), y); c.entree = [n[0], n[1]]; } arrivee(Z, e, D, l0 + 4.5 + 1.2, 0, y + .9); },
    // Une poutre qui bascule sous le poids de la cordée.
    bascule(Z, e) { const D = depart(Z, e), p = D.P(D.u + 1 + 5.5), c = etape(poser('bascule', Z, p[0], p[1], X.cap, D.y + .4, e), D.y + .4, { vif: 1 }); c.balance = 1; c.mv = { f: 'bascule', x: 0, y: 0, z: 0, bas: -2, haut: 2 }; arrivee(Z, e, D, D.u + 2 + 11, 0, D.y + 1); },
    // De mur en mur : des panneaux de grillage de chaque côté. On s'accroche, on saute en arrière, on se raccroche en face.
    murs(Z, e) { const D = depart(Z, e), l = D.u + 1.35, s = e % 4 < 2 ? 1 : -1, n = 5, W = 2.1, k0 = route.length; for (let j = 0; j < n; j++) { const t = j % 2 ? -s : s, q = D.P(l, t * W), fin = j === n - 1, y = D.y + 1.7 + j * 2 + (fin ? .2 : 0), h = X.cap + 1.5708, c = plus({ t: 'b', x: q[0], y, z: q[1], hx: .07, hy: fin ? 1.3 : 1.1, hz: 1.3, m: X.mat(-h), yaw: -h, kind: 'grillage', grimpe: 1, mur: 1, saute: 1, e, zone: Z.id, route: route.length }); if (fin) c.haut0 = 1; route.push({ c, top: y + c.hy }); }
      reserve({ ...D.A, ...(q => ({ x: q[0], z: q[1] }))(D.P(l)), yaw: -X.cap }, 1.5, 2.3, D.y - .4, D.y + 11.4, D.y + 14, k0); const y = D.y + 1.9 + (n - 1) * 2 + 1.3, q = D.P(l, s * (W + .12 + 4)); X.cap += s * 1.5708; X.y = y; const c = poser('long', Z, q[0], q[1], X.cap, y, e); etape(c, y); put('big', Z, 1.3, .8, e); },
    // De longs tuyaux, à peine plus larges qu'un pied, qui tournent d'un côté puis de l'autre.
    fil(Z, e) { const D = depart(Z, e), s = e % 4 < 2 ? 1 : -1, L = 5.6; let p = D.P(D.u + .15), y = D.y + .05; for (let j = 0; j < 3; j++) { const h = X.cap + [.42, -.5, .2][j] * s, a = Math.cos(h), b = Math.sin(h), c = X.fil(Z, p[0], p[1], h, y, L, e); etape(c, y); p = [p[0] + a * (L + .05), p[1] + b * (L + .05)]; y += .12; } const C = Math.cos(X.cap), S = Math.sin(X.cap); y += .5; etape(poser('big', Z, p[0] + C * 3.2, p[1] + S * 3.2, X.cap, y, e), y); X.y = y; },
    // Un grand grillage à traverser accroché, entre des rideaux de lasers qui s'allument et s'éteignent.
    filet(Z, e) { const D = depart(Z, e), s = e % 4 < 2 ? 1 : -1, H = 5, l = D.u + .55, q = D.P(l, s * 4.6), c = plus({ t: 'b', x: q[0], y: D.y + 2.2, z: q[1], hx: .07, hy: 2.8, hz: 5.6, m: X.mat(-X.cap), yaw: -X.cap, kind: 'grillage', grimpe: 1, mur: 1, e, zone: Z.id, route: route.length, sortie: s * 3.9, rayons: [] }); route.push({ c, top: D.y + H });
      X.rayon(c, s * -1.7, 0, 0, 2.9, .06, 3.1, 1.35, e); X.rayon(c, s * .4, 0, 0, 2.9, .06, 2.8, 1.3, e * 1.7 + 1); X.rayon(c, s * 2.3, 0, 0, 2.9, .06, 2.6, 1.25, e * .9 + 2);
      const r = D.P(l + .1, s * 3.2); plus({ t: 'b', x: r[0], y: D.y + H + .35, z: r[1], hx: .8, hy: .22, hz: 4, w: 1.6, h: .44, d: 8, m: c.m, yaw: c.yaw, kind: 'auvent', lisse: 1, e, zone: Z.id }); reserve(c, 1, 5.7, D.y - .7, D.y + H + .6, D.y + H + 1, c.route); arrivee(Z, e, D, l + .15, s * 8.7, D.y + H); },
    // Un pont suspendu dont une planche sur trois lâche quand on traîne.
    pont(Z, e) { const D = depart(Z, e), n = 7, g = .42; let l = D.u + .8; for (let j = 0; j < n; j++) { const t = (j + .5) / n, top = D.y + .2 - 1.15 * 4 * t * (1 - t) + .5 * t, q = D.P(l + .78, 0), c = etape(poser('planche', Z, q[0], q[1], X.cap, top, e), top); c.rg = j; if (j % 3 === 1) { c.fragile = 1; c.mv = { f: 'tombe', x: 0, y: 0, z: 0, bas: -15, haut: 0 }; } l += 1.55 + g; } const b = arrivee(Z, e, D, l + .4, 0, D.y + 1.4); route[route.length - 1 - n].c.corde = { a: [D.A.x, D.A.y + D.A.hy, D.A.z], n }; },
    silo(Z, e) { tour(Z, e, .56, 1.7, 2.2, .95, 9, []); },
    corniche(Z, e) { tour(Z, e, .62, 1.9, 1.15, 0, 7, [3, 5], [2, 4]); },
    conteneurs(Z, e) { const D = depart(Z, e), s = e % 4 < 2 ? 1 : -1; let y = D.y, l = D.u + .5 + 2.6; for (let j = 0; j < 4; j++) { const q = D.P(l, (j % 2 ? -s : s) * .7); y += j ? 2.25 : 1.6; const c = etape(poser('conteneur', Z, q[0], q[1], X.cap, y, e), y); c.rg = j; l += 2.1; } arrivee(Z, e, D, l + 1.6, 0, y + 1); },
    // Des blocs pendus à des câbles, qui se balancent de gauche à droite.
    suspendus(Z, e) { for (let j = 0; j < 6; j++) { const c = put('suspendu', Z, 1.35, .95, e), s = j % 2 ? 1 : -1; c.mv = { x: c.m[2] * .75, y: 0, z: c.m[8] * .75, T: 5.5, ph: j * 1.9 }; X.cap += s * .32; } put('big', Z, 1.3, .8, e); },
    // La grue tourne avec toute la cordée sur sa nacelle, et ne s'arrête que quelques secondes à chaque quai.
    fleche(Z, e) { const D = depart(Z, e), sg = e % 4 < 2 ? 1 : -1, R = 6.6, th = 2.5, H = 6.2, l = D.u + 1 + 2.5, o = D.P(l), M = D.P(l, sg * R), y0 = D.y + .1, k = route.length, c = poser('nacelle', Z, o[0], o[1], X.cap, y0, e);
      const vx = o[0] - M[0], vz = o[1] - M[1]; c.mv = { f: 'fleche', x: M[0] - o[0], y: H, z: M[1] - o[1], th: th * sg, R, A: 4, V: 4.4, ph: e * 1.7, bas: 0, haut: H }; c.quai = 1; etape(c, y0, { vif: 1 });
      for (let j = 0; j <= 7; j++) { const f = j / 7, a = th * sg * f, C = Math.cos(a), S = Math.sin(a); reserve({ x: M[0] + C * vx - S * vz, z: M[1] + S * vx + C * vz, yaw: -X.cap - a }, 2.6, 1.7, y0 + H * Math.max(0, f - .2) - .6, y0 + H * Math.min(1, f + .2), y0 + H * Math.min(1, f + .2) + 4, k); }
      const h = H + 5, m = plus({ t: 'c', x: M[0], y: y0 - 3 + h / 2, z: M[1], r: .55, hx: .55, hy: h / 2, hz: .55, h, w: 1.1, d: 1.1, kind: 'mat', e, zone: Z.id }); c.mat = m; reserve(m, .6, .6, y0 - 3, y0 + h - 3, y0 + h - 3, k);
      const a = th * sg, C = Math.cos(a), S = Math.sin(a), x = M[0] + C * vx - S * vz, z = M[1] + S * vx + C * vz; X.cap += a; const g = 2.5 + 1 + 2.7; X.y = y0 + H + .8; etape(poser('big', Z, x + Math.cos(X.cap) * g, z + Math.sin(X.cap) * g, X.cap, X.y, e), X.y); },
    // Conteneurs qui se balancent dans le sens de la marche.
    balancoires(Z, e) { const D = depart(Z, e), [C, S] = dir(); let l = D.u + 2.4; for (let j = 0; j < 3; j++) { const q = D.P(l + 1.55), y = D.y + .3 + j * .6, c = etape(poser('balance', Z, q[0], q[1], X.cap, y, e), y); c.mv = { f: 'pend', T: 5.2, ph: j * 2.4 + e, L: 8, amp: .2, ux: C, uz: S, x: 0, y: 0, z: 0, bas: 0, haut: 1 }; c.swing = 1; l += 3.1 + 3.7; } arrivee(Z, e, D, l - 1.4, 0, D.y + 2.3); },
    // De gros engrenages debout, qui tournent chacun dans leur sens.
    rouages(Z, e) { const D = depart(Z, e), [C, S] = dir(), r = 1.95, L = 3.8; let l = D.u + .35 + r, y = D.y + .2; for (let j = 0; j < 4; j++) { const p = D.P(l), v = (j + (e >> 1)) % 2 ? 1.35 : -1.35, c = plus({ t: 'c', couche: 1, rouage: 1, x: p[0], y: y - r, z: p[1], r, hx: r, hz: r, hy: L / 2, w: r * 2, h: r * 2, d: L, m: [C, -S, 0, 0, 0, 1, S, C, 0], yaw: -X.cap, tx: C * v, tz: S * v, sens: v, rg: j, kind: 'rouage', zone: Z.id, e, route: route.length, gl: Z.glisse || 1, g: Z.grav || 1 }); reserve(c, r, L / 2, y - r * 2, y, y + 4, route.length); etape(c, y); l += r * 2 + .18; y += .55; } arrivee(Z, e, D, l - r + .3, 0, y + .4); },
    // Un grand disque balayé par quatre pales : saute, ou laisse-toi pousser vers la sortie.
    broyeur(Z, e) { const D = depart(Z, e), p = D.P(D.u + 1.2 + 4.6), y = D.y + .7, c = etape(poser('broyeur', Z, p[0], p[1], X.cap, y, e), y), om = (e % 4 < 2 ? 1 : -1) * 1.05; for (let j = 0; j < 4; j++) { const a = j * 1.5708, b = plus({ punch: 9, t: 'b', x: p[0] + Math.sin(a) * 2.7, y: y + .48, z: p[1] + Math.cos(a) * 2.7, hx: .13, hy: .42, hz: 1.6, w: .26, h: .84, d: 3.2, m: X.mat(a), yaw: a, kind: 'pale', e, zone: Z.id, mv: { f: 'orbite', x: Math.sin(a) * 2.7, y: 0, z: Math.cos(a) * 2.7, R: 2.7, ph: a, om } }); if (!j) c.pale = b; } const h = plus({ t: 'c', x: p[0], y: y + .7, z: p[1], r: .75, hx: .75, hy: .7, hz: .75, w: 1.5, h: 1.4, d: 1.5, kind: 'moyeu', e, zone: Z.id }); arrivee(Z, e, D, D.u + 2.4 + 9.2, 0, y + 1); },
    godets(Z, e) { boucle(Z, e, 1.75, 7.6, 8, 1.35, 'godet', [2.3, .5, 2], 6.9); },
    granderoue(Z, e) { boucle(Z, e, 4.3, 0, 7, 1.25, 'cabine', [2.9, .45, 2.3], 4.5); },
    // Des ventilateurs qui flottent : on plane au-dessus de chacun et on passe de l'un à l'autre.
    ventilos(Z, e) { const s = e % 4 < 2 ? 1 : -1; for (let j = 0; j < 4; j++) { const c = put('ventilo', Z, j ? 2.15 : 1.4, j ? .75 : -.4, e); c.souffle = 3.5; c.plane = 1; c.rg = j; X.cap += (j % 2 ? -s : s) * .3; } put('big', Z, 1.6, 2.1, e); },
    // La plateforme à rythme : elle monte d'un cran à chaque bonne touche. Une seule erreur et toute la cordée est balayée.
    danse(Z, e) { const D = depart(Z, e), y = D.y + .1, l = D.u + .7 + 2.6, q = D.P(l), H = 8.4, c = etape(poser('danse', Z, q[0], q[1], X.cap, y, e), y, { vif: 1 }), p = D.P(l + 2.6 + 1.1 + 2.7); X.y = y + H - .2; const b = etape(poser('big', Z, p[0], p[1], X.cap, X.y, e), X.y); X.danser(c, H, 7, b, e); },
    // Deux cages reliées par un câble : celle où l'on est descend, l'autre monte.
    contrepoids(Z, e) { const D = depart(Z, e), p = D.P(D.u + 1.2 + 1.55), q = D.P(D.u + 2.5 + 4.65), y = D.y + .2, A = etape(poser('cage', Z, p[0], p[1], X.cap, y, e), y, { vif: 1 }), B = etape(poser('cage', Z, q[0], q[1], X.cap, y + .4, e), y + .4, { vif: 1 }); for (const c of [A, B]) c.mv = { f: 'duo', x: 0, y: .85, z: 0, bas: -.9, haut: .9 }; A.duo = B; B.duo2 = 1; arrivee(Z, e, D, D.u + 3.8 + 6.2, 0, y + 1.5); }
  };
}
// Place à garder libre autour de chacune.
export const place = (reserve, k0) => {
  const haut = (c, dl, dz, b, h) => reserve(c, c.hx + dl, c.hz + dz, c.y + c.hy + b, c.y + c.hy + h, c.y + c.hy + h, c.route ?? k0);
  return { danse: L => { for (const c of L) if (c.danse) haut(c, .2, .2, 0, 12); }, ventilos: L => { for (const c of L) if (c.souffle) haut(c, .2, .2, 0, 5.5); }, suspendus: L => { for (const c of L) if (c.mv) haut(c, 0, .8, -1.8, 3); }, broyeur: L => { for (const c of L) if (c.pale) haut(c, .1, .1, 0, 4); }, contrepoids: L => { for (const c of L) if (c.mv) haut(c, .1, .1, -1.6, 5); }, bascule: L => { for (const c of L) if (c.balance) haut(c, 0, .1, -2.4, 5); }, balancoires: L => { for (const c of L) if (c.swing) haut(c, 1.6, .1, -1.6, 4); } };
};
