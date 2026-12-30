// Les bruitages de Cordée, fabriqués par le calcul : aucun fichier son, rien à télécharger, aucun droit à demander.
// Chaque recette rend une liste d'échantillons entre -1 et 1. Aucun accès au navigateur ici : les tests les écoutent aussi.
export const HZ = 32000;
const TAU = Math.PI * 2, cl = (v, a, b) => v < a ? a : v > b ? b : v, exp = Math.exp, sin = Math.sin, pow = Math.pow;
// Le même hasard à chaque lancement : un bruit réglé reste réglé.
const de = g => () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const rendre = (d, f) => { const n = Math.round(d * HZ), s = new Float32Array(n); for (let i = 0; i < n; i++) s[i] = f(i / HZ, i); return s; };
// Filtre à deux pôles, dont la fréquence peut bouger à chaque instant. m : b passe-bas, p passe-bande, h passe-haut.
const filtre = (m, q = .8) => { let a = 0, b = 0; return (x, f) => { const g = Math.tan(Math.PI * Math.min(f, HZ * .45) / HZ), k = 1 / q, a1 = 1 / (1 + g * (g + k)), v3 = x - b, v1 = a1 * a + g * a1 * v3, v2 = b + g * v1; a = 2 * v1 - a; b = 2 * v2 - b; return m === 'b' ? v2 : m === 'p' ? v1 * k : x - k * v1 - v2; }; };
const osc = () => { let p = 0; return f => { p += f / HZ; p -= Math.floor(p); return p; }; }; // une phase de 0 à 1
const scie = p => p * 2 - 1, carre = p => p < .5 ? 1 : -1, tri = p => 1 - 4 * Math.abs(p - .5);
const env = (t, a, d) => t < 0 ? 0 : t < a ? t / a : exp(-(t - a) / d);
const mix = (...L) => { const n = Math.max(...L.map(l => l.length)), s = new Float32Array(n); for (const l of L) for (let i = 0; i < l.length; i++) s[i] += l[i]; return s; };
const tard = (s, d, v = 1) => { const n = Math.round(d * HZ), r = new Float32Array(s.length + n); for (let i = 0; i < s.length; i++) r[i + n] = s[i] * v; return r; };
export function caler(s, pic = .9) { let m = 0, c = 0; for (const v of s) c += v; c /= s.length; for (let i = 0; i < s.length; i++) { s[i] -= c; m = Math.max(m, Math.abs(s[i])); } const k = pic / (m || 1), a = Math.min(48, s.length), f = Math.min(400, s.length); for (let i = 0; i < s.length; i++) s[i] *= k; for (let i = 0; i < a; i++) s[i] *= i / a; for (let i = 0; i < f; i++) s[s.length - 1 - i] *= i / f; return s; }
// Une boucle sans couture : la fin se fond dans le début. note : pour un son qui a une hauteur, dont la boucle dure un nombre entier de périodes.
const boucler = (s, r = .25, note = 0) => { const k = Math.round(r * HZ), n = s.length - k, o = s.slice(0, n); for (let i = 0; i < k; i++) { const a = i / k; o[i] = note ? s[i] * a + s[n + i] * (1 - a) : s[i] * Math.sqrt(a) + s[n + i] * Math.sqrt(1 - a); } let m = 0; for (const v of o) m = Math.max(m, Math.abs(v)); for (let i = 0; i < n; i++) o[i] *= .85 / m; return o; };

// Choc grave et sourd, dont la note tombe.
const sourd = (f0, f1, d, g) => { const o = osc(), R = de(g), b = filtre('b'); return rendre(d * 5, t => sin(TAU * o(f1 + (f0 - f1) * exp(-t / .03))) * env(t, .002, d) + b(R() * 2 - 1, 900) * env(t, .001, .02) * .5); };
// Souffle coloré.
const souffle = (d, g, a, dec, f, q = 1, m = 'p') => { const R = de(g), F = filtre(m, q); return rendre(d, t => F(R() * 2 - 1, typeof f === 'function' ? f(t / d) : f) * env(t, a, dec)); };
// Métal : des partiels qui ne sont pas des multiples.
const metal = (f, d, g, P = [1, 2.76, 5.4, 8.93, 13.3], bruit = .4) => { const R = de(g), ph = P.map(() => R() * TAU), de2 = P.map(() => 1 + (R() - .5) * .03), h = filtre('h'); return rendre(d * 5, t => { let s = 0; for (let i = 0; i < P.length; i++) if (f * P[i] < HZ * .45) s += sin(TAU * f * P[i] * de2[i] * t + ph[i]) * exp(-t / (d / (1 + i * .55))) / (1 + i * .6); return s * .5 + h(R() * 2 - 1, 3000) * exp(-t / .006) * bruit; }); };
const etouffe = (s, f) => { const A = filtre('b', .7), B = filtre('b', .7); return s.map(v => B(A(v, f), f)); }; // enlève l'aigu
const froisse = (d, g, dens, f) => { const R = de(g), F = filtre('p', 1.2), H = filtre('h'); let e = 0; return rendre(d, t => { if (R() < dens / HZ * exp(-t / d * 2.5)) e = .4 + R() * .6; e *= .994; return H(F((R() * 2 - 1) * e, f * (.8 + e * .6)), 400); }); }; // papier, neige, gravier : une pluie de petits craquements
// Une voix de bande dessinée : une corde vocale, deux résonances.
const voix = (d, g, hauteur, F1, F2, vol) => { const o = osc(), R = de(g), a = filtre('p', 6), b = filtre('p', 8), c = filtre('p', 5); return rendre(d, t => { const x = t / d, p = o(hauteur(x) * (1 + sin(t * 38) * .02)), s = scie(p) * .7 + (R() - .5) * .25; return (a(s, F1(x)) + b(s, F2(x)) * .6 + c(s, 2700) * .16) * vol(x); }); };
const note = (f, d, h = [1, .4, .2, .1]) => rendre(d * 4, t => { let s = 0; h.forEach((v, i) => s += v * sin(TAU * f * (i + 1) * t) * exp(-t * (1 + i * .8) / d)); return s * Math.min(1, t / .004); });
const midi = m => 440 * pow(2, (m - 69) / 12), suite = (L, pas, f) => mix(...L.map((m, i) => tard(f(midi(m), i), i * pas)));
const cuivre = (f, d) => { const o = [osc(), osc()], b = filtre('b', 1.1); return rendre(d, t => { const e = Math.min(1, t / .035) * Math.min(1, (d - t) / .12); return b(scie(o[0](f)) + scie(o[1](f * 1.005)), 500 + 3200 * e * exp(-t * 1.2)) * e * .4; }); };

// Les pas, selon le sol du thème.
const PAS = {
  chantier: g => mix(sourd(150, 90, .025, g), metal(410 + g * 23, .035, g, [1, 2.3, 4.1, 6.7], .25)),
  egypte: g => mix(froisse(.13, g, 2600, 3000), sourd(110, 70, .02, g)),
  rome: g => mix(sourd(210, 130, .018, g), souffle(.07, g, .001, .012, 2300, 1.5)),
  japon: g => { const f = 260 + g * 14; return mix(sourd(190, 120, .025, g), rendre(.12, t => sin(TAU * f * t) * exp(-t / .022) + sin(TAU * f * 2.7 * t) * exp(-t / .009) * .5)); },
  amerique: g => mix(sourd(170, 95, .024, g), souffle(.06, g, .001, .014, 1300, 1)),
  informatique: g => mix(sourd(200, 140, .016, g), note(midi(74 + g * 2), .018, [1, 0, .3])),
  glace: g => mix(froisse(.19, g, 4200, 4300), sourd(120, 80, .018, g)),
  enfer: g => mix(sourd(140, 70, .03, g), froisse(.12, g, 1500, 1500)),
  espace: g => mix(metal(620 + g * 31, .05, g, [1, 1.51, 2.9, 4.2], .1), sourd(160, 110, .02, g)),
  paradis: g => mix(souffle(.16, g, .012, .035, 800, .7, 'b'), note(midi(79 + [0, 3, 5][g % 3]), .03, [.25]))
};
const tirage = (n, f) => () => Array.from({ length: n }, (_, i) => f(i + 1));

// nom : une recette, ou plusieurs variantes tirées au sort à chaque fois.
export const BRUITS = {
  ...Object.fromEntries(Object.entries(PAS).map(([k, f]) => ['pas-' + k, tirage(4, f)])),
  saut: tirage(4, g => souffle(.2, g, .05, .045, x => 320 + 420 * x + g * 25, .7, 'b')), // un souffle de tissu, sans voix : on saute sans arrêt
  pose: tirage(5, g => mix(souffle(.16, g, .008, .03, 420 + g * 30, .7, 'b'), rendre(.14, t => sin(TAU * (66 + g * 3) * t) * env(t, .012, .03) * .35))), // des semelles qui se posent, sans claquement
  chute: tirage(2, g => mix(sourd(130, 38, .16, g), sourd(260, 90, .05, g + 3), froisse(.55, g, 3400, 1500), tard(froisse(.4, g + 9, 900, 2600), .12, .5))),
  cri: tirage(3, g => voix(1.25, g, x => 480 - 270 * pow(x, .8), x => 780 - 260 * x, x => 1250 - 380 * x, x => Math.min(1, x * 14) * pow(1 - x, .7))),
  ouf: tirage(2, g => voix(.2, g, x => 210 - 80 * x, x => 520 - 150 * x, () => 950, x => Math.min(1, x * 9) * (1 - x))),
  ressort: () => { const o = osc(), o2 = osc(); return rendre(.6, t => { const f = 150 + 270 * (1 - exp(-t / .12)) + sin(t * TAU * 17) * 60 * exp(-t / .2); return (sin(TAU * o(f)) + .35 * tri(o2(f * 2.01))) * env(t, .004, .17); }); },
  envol: () => mix(souffle(1.5, 3, .12, .45, x => 350 + 2300 * sin(Math.PI * Math.min(1, x * 1.2)), 1.4), (() => { const o = osc(); return rendre(.9, t => sin(TAU * o(120 + 520 * t)) * env(t, .02, .25) * .5); })()),
  canon: () => mix(sourd(170, 32, .3, 4), sourd(70, 28, .45, 5), souffle(1.4, 6, .002, .22, x => 2600 * exp(-x * 5) + 160, .7, 'b')),
  vlan: () => mix(sourd(120, 45, .12, 8), metal(180, .16, 8, [1, 1.47, 2.1, 3.3, 4.7])),
  saisir: tirage(2, g => mix(souffle(.09, g, .002, .018, 1700, 1), sourd(240, 150, .016, g))),
  grille: tirage(3, g => metal(520 + g * 70, .06, g, [1, 1.7, 2.4, 3.9, 5.2], .3)),
  mousqueton: () => etouffe(mix(metal(980, .03, 2), tard(metal(1240, .045, 3), .05)), 2200),
  hisse: tirage(3, g => mix(souffle(.22, g, .05, .06, x => 700 + 600 * x, 1), voix(.24, g, x => 170 + 50 * x + 10 * g, () => 480, () => 900, x => sin(Math.PI * x) * .6))),
  maillon: tirage(6, g => etouffe(mix(metal(470 + g * 38, .028, g, [1, 1.52, 2.4, 3.3], .1), tard(metal(410 + g * 47, .034, g + 7, [1, 1.47, 2.3], .05), .03 + g * .004, .6), sourd(170, 110, .012, g)), 1700)), // de gros maillons qui s'entrechoquent, sourds
  tension: tirage(3, g => etouffe(mix(sourd(150, 72, .07, g), ...[0, 1, 2].map(i => tard(metal(300 + i * 55 + g * 30, .05, g + i, [1, 1.52, 2.4], .05), i * .045, .7 - i * .2))), 950)),
  batte: () => souffle(.24, 5, .07, .05, x => 500 + 1700 * sin(Math.PI * x), 1.6),
  bonk: () => mix(note(410, .06, [1, .1, .5]), sourd(300, 120, .05, 3), tard(suite([88, 91, 86, 90], .11, f => note(f, .07, [.22])), .12)),
  choc: tirage(2, g => mix(sourd(210, 55, .09, g), souffle(.18, g, .001, .03, 1100, .8))),
  prise: () => suite([67, 72, 76, 79], .06, f => note(f, .1)),
  zap: () => { const o = osc(), R = de(7), h = filtre('p', 1.2); return rendre(.36, t => (carre(o(900 * exp(-t * 7) + 90 + (R() < .3 ? 300 : 0))) * .5 + h(R() * 2 - 1, 3200) * .8) * env(t, .002, .09)); },
  alerte: () => rendre(.26, t => { const u = t % .1; return t < .2 ? sin(TAU * 1320 * t) * env(u, .004, .022) : 0; }), pics: tirage(2, g => mix(metal(880 + g * 60, .07, g, [1, 1.34, 2.2, 3.4, 5.1], .5), souffle(.12, g, .002, .025, 3400, .8), sourd(170, 80, .03, g))),
  alarme: () => { const o = osc(); return rendre(.34, t => tri(o(t % .17 < .085 ? 1180 : 880)) * Math.min(1, t / .005) * Math.min(1, (.34 - t) / .03)); },
  verin: tirage(2, g => mix(souffle(.3, g, .004, .07, 2600, .8), sourd(120, 60, .05, g))),
  craque: tirage(2, g => { const R = de(g), F = filtre('p', 5); let e = 0; return rendre(.5, t => { if (R() < (20 + 160 * t) / HZ) e = 1; e *= .985; return F((R() * 2 - 1) * e, 700 + 500 * sin(t * 19)); }); }),
  casse: () => mix(sourd(200, 80, .05, 2), froisse(.4, 3, 1800, 1200), ...[0, 1, 2].map(i => tard(sourd(420 - i * 60, 210, .02, i), .05 + i * .06, .6))),
  // Voiture et train.
  demarre: () => { const o = osc(), b = filtre('b', 1), R = de(2); return rendre(1.1, t => { const l = t < .45, f = l ? 14 + 3 * sin(t * 40) : 34 + 60 * exp(-(t - .45) / .25); return b(scie(o(f)) + (R() - .5) * .6, l ? 700 : 1100) * (l ? .5 : 1) * Math.min(1, (1.1 - t) / .3); }); },
  klaxon: () => { const A = [osc(), osc()], b = filtre('b', 1); return rendre(.42, t => { const v = (t < .13 || t > .2 ? 1 : 0) * Math.min(1, t / .01) * Math.min(1, (.42 - t) / .04); return b(scie(A[0](392)) + scie(A[1](494)), 2300) * v * .5; }); },
  tole: tirage(3, g => mix(sourd(130, 50, .08, g), metal(230 + g * 40, .11, g, [1, 1.59, 2.3, 3.1, 4.6, 6.2]))),
  frein: () => mix(souffle(1.1, 4, .03, .3, x => 5200 - 2200 * x, .8), (() => { const o = osc(); return rendre(.8, t => tri(o(1500 - 300 * t + sin(t * 90) * 25)) * env(t, .05, .22) * .22); })()),
  sifflet: () => { const P = [523, 659, 784, 932], O = P.map(osc), R = de(5), F = filtre('p', 1.5); return rendre(1.6, t => { const e = (t < .32 ? Math.min(1, t / .04) * Math.min(1, (.32 - t) / .05) : t < .42 ? 0 : Math.min(1, (t - .42) / .05) * Math.min(1, (1.6 - t) / .5)), g = .95 + .05 * Math.min(1, e * 2); let s = 0; P.forEach((f, i) => s += tri(O[i](f * g * (1 + sin(t * 31) * .004)))); return (s * .22 + F(R() * 2 - 1, 1900) * .25) * e; }); },
  rail: tirage(3, g => { const un = mix(sourd(160, 75, .035, g), metal(340 + g * 25, .028, g, [1, 2.1, 3.7, 5.9], .3)); return mix(un, tard(un, .085, .75)); }),
  aiguille: () => mix(metal(760, .09, 6, [1, 1.31, 2.2, 3.6]), souffle(.35, 6, .03, .08, x => 3600 + 900 * x, 5)),
  deraille: () => mix(sourd(120, 30, .35, 1), ...[0, .11, .26, .37, .55, .8, 1.05].map((d, i) => tard(metal(150 + (i * 73) % 190, .2, i + 2, [1, 1.41, 2.13, 3.07, 4.5, 6.3]), d, 1 - d * .55)), souffle(2, 9, .01, .5, x => 3300 - 2500 * x, .7), froisse(1.6, 4, 2600, 2100)),
  // Rythme et petites fanfares.
  tic: () => note(1050, .022, [1, .3]), toc: () => note(1575, .03, [1, .3]),
  juste: () => mix(note(523.25, .16, [1, .5, .25, .3]), rendre(.05, t => sin(TAU * 2093 * t) * exp(-t / .01) * .4)),
  bravo: () => suite([72, 76, 79, 84], .09, (f, i) => note(f, i === 3 ? .35 : .14)),
  rate: () => mix(...[58, 57, 56, 53].map((m, i) => tard(cuivre(midi(m), i === 3 ? .8 : .24), i * .25))),
  theme: () => mix(suite([62, 69, 74, 78, 81, 86], .085, f => note(f, .4, [1, .3, .2, .15, .05])), tard(note(midi(98), .4, [.15]), .5)),
  sommet: () => { const S = [[67, 0, .18], [67, .2, .1], [67, .32, .1], [72, .44, .4], [67, .88, .18], [72, 1.1, .18], [76, 1.32, .18], [79, 1.54, 1.6]], B = [[60, 1.54, 1.6], [64, 1.54, 1.6], [72, 1.54, 1.6], [48, 1.54, 1.6], [48, .44, .4]]; return mix(...[...S, ...B].map(([m, t, d]) => tard(cuivre(midi(m), d), t)), tard(souffle(1.6, 4, .01, .5, 6500, .7, 'h'), 1.54, .4)); }
};
// Les fonds continus. Le jeu en règle le volume et la vitesse pendant qu'ils tournent.
export const FONDS = {
  vent: () => { const R = de(1), F = filtre('p', 1.1), G = filtre('b', .8); return boucler(rendre(5, t => { const x = R() * 2 - 1; return F(x, 520 + 230 * sin(t * 1.3) + 130 * sin(t * 3.1)) * (.75 + .25 * sin(t * 2.1)) + G(x, 180) * .8; }), 1); },
  moteur: () => { const n = 32, R = de(3), b = filtre('b', .9), p = filtre('p', 2.5), A = Array.from({ length: n }, () => .82 + R() * .3); return boucler(rendre((n + 4) / 42, t => { const u = t * 42, k = Math.floor(u) % 4, x = u - Math.floor(u), s = exp(-x * 5) * sin(TAU * x * 2.2) * [1, .86, .95, .8][k] * A[Math.floor(u) % n] + (R() - .5) * .22 * exp(-x * 6); return b(s, 1500) + p(s, 240) * .8 + sin(TAU * u * .5) * .18; }), 4 / 42, 1); }, // quatre temps, 42 explosions par seconde
  pneus: () => { const R = de(4), F = filtre('p', 3), o = osc(); return boucler(rendre(1.4, t => F(R() * 2 - 1, 1500 + 180 * sin(t * 27)) + tri(o(820 + 35 * sin(t * 41) + 20 * sin(t * 13))) * .22), .3); },
  roulement: () => { const R = de(5), G = filtre('b', .8), F = filtre('p', 2); return boucler(rendre(2.6, t => { const x = R() * 2 - 1; return G(x, 170) * 1.6 + F(x, 620) * .35 * (.7 + .3 * sin(t * 23)); }), .5); },
  vapeur: () => { const R = de(6), F = filtre('p', .8); return boucler(rendre(2.25, t => { const x = t * 4 % 1; return F(R() * 2 - 1, 1000 - 400 * x) * (x < .06 ? x / .06 : exp(-(x - .06) * 5)) * [1, .7, .85, .7][Math.floor(t * 4) % 4]; }), .25); }, // quatre bouffées par seconde
  helice: () => { const R = de(7), F = filtre('p', .8), o = osc(); return boucler(rendre(1.25, t => F(R() * 2 - 1, 900) * (.55 + .45 * sin(TAU * 16 * t)) + tri(o(96)) * .25), .25, 1); },
  drone: () => { const O = [osc(), osc(), osc(), osc()], b = filtre('b', 1); return boucler(rendre(1.5, t => b(O.reduce((s, o, i) => s + scie(o([186, 189, 193, 185][i])), 0) * .25, 1300)), .5, 1); },
  poulie: () => { const R = de(8), F = filtre('p', 6), G = filtre('p', 2); return boucler(rendre(1.6, t => { const x = R() * 2 - 1; return F(x, 2100 + 160 * sin(TAU * 7.5 * t)) + G(x, 700) * .5 * (.6 + .4 * sin(TAU * 15 * t)); }), .4); },
  laser: () => { const A = [osc(), osc()]; return boucler(rendre(1.25, t => (tri(A[0](220)) + .5 * tri(A[1](443)) + .2 * sin(TAU * 1760 * t)) * (.8 + .2 * sin(TAU * 12 * t))), .25, 1); },
  treuil: () => { const o = osc(), b = filtre('b', 1), R = de(9); return boucler(rendre(1.5, t => b(scie(o(72)) * .6 + scie(o(72)) * (R() - .5) * .3, 620) + (t * 12 % 1 < .08 ? (R() - .5) * .35 : 0)), .25, 1); },
  roule: () => { const R = de(10), G = filtre('b', 1); return boucler(rendre(2, t => G(R() * 2 - 1, 210 + 60 * sin(TAU * 2.5 * t)) * (.7 + .3 * sin(TAU * 5 * t))), .4); },
  frotte: () => { const R = de(11), F = filtre('p', .9); return boucler(rendre(1.2, t => F(R() * 2 - 1, 1700) * (.7 + .3 * sin(TAU * 9 * t))), .3); }
};
export const fabriquer = nom => { if (FONDS[nom]) return [FONDS[nom]()]; const r = BRUITS[nom](); return (Array.isArray(r) ? r : [r]).map(s => caler(s)); };
