// Une musique par thème, écrite ici en toutes notes et jouée par des instruments calculés : rien à télécharger, aucun droit à demander.
// Chaque morceau est rendu d'avance, à part, en deux pistes qui tournent ensemble : l'air, et une rythmique d'action que le jeu fait monter.
//
// Une mesure compte 8 croches. Un chiffre : un degré de la gamme (7 = l'octave). « - » : la note tient. « . » : silence.
export const HZ = 32000;
const GAMMES = { majeur: [0, 2, 4, 5, 7, 9, 11], mixo: [0, 2, 4, 5, 7, 9, 10], lydien: [0, 2, 4, 6, 7, 9, 11], dorien: [0, 2, 3, 5, 7, 9, 10], mineur: [0, 2, 3, 5, 7, 8, 10], phrygien: [0, 1, 3, 5, 7, 8, 10], hijaz: [0, 1, 4, 5, 7, 8, 10] };
export const AIRS = {
  chantier: { bpm: 112, ton: 60, gamme: 'mixo', swing: .08, chant: 'marimba', second: 'flute', arp: 'pizz', basse: 'tuba', nappe: 'orgue', volArp: .5, batterie: 'chantier',
    a: '0 0 3 3 0 0 6 3', A: '0 . 2 4 . 4 2 . | 4 . 2 0 . . . . | 3 . 5 7 . 7 5 . | 5 . 3 5 . . . . | 4 . 4 2 . 4 7 . | 4 . 2 0 . . 2 . | 6 . 8 6 . 8 10 . | 7 . 5 3 . 5 . .',
    b: '5 5 3 3 5 5 6 6', B: '7 - . 5 7 - 9 - | 7 - 5 - . . . . | 5 - . 3 5 - 7 - | 5 - 3 - . . . . | 7 - . 5 7 - 9 - | 9 - 7 - 5 . 7 . | 8 - 8 6 8 - 10 - | 8 - 6 - 8 - - -' },
  egypte: { bpm: 96, ton: 62, gamme: 'hijaz', chant: 'oud', second: 'ney', arp: 'oud', basse: 'ronde', nappe: 'cordes', volArp: .35, batterie: 'darbouka',
    a: '0 0 1 0 0 0 6 0', A: '4 - - 3 2 - 1 - | 2 - 3 2 1 - 0 - | 1 - - 2 3 - 5 - | 4 - - - - . . . | 7 - - 6 5 4 - - | 4 5 4 3 2 - 1 - | 3 - 2 1 3 - 1 - | 0 - - - - . . .',
    b: '3 3 0 0 1 1 6 0', B: '7 - 5 - 3 - 5 - | 7 - 8 7 5 - - - | 4 - 2 - 4 - 7 - | 9 8 7 - - - . . | 8 - 5 - 3 - 5 - | 8 - 7 5 3 - - - | 3 - 1 - 3 - 4 3 | 2 - 1 - 0 - - -' },
  rome: { bpm: 104, ton: 55, gamme: 'majeur', chant: 'cuivre', second: 'cor', arp: 'pizz', basse: 'tuba', nappe: 'cordes', volArp: .5, batterie: 'marche',
    a: '0 3 0 4 5 3 4 0', A: '0 - 0 0 2 - 4 - | 3 - 5 - 7 - - - | 4 - 4 4 2 - 0 - | 1 - - - 4 - - - | 5 - 5 5 7 - 9 - | 10 - 9 - 7 - 5 - | 4 - 6 - 8 - 6 - | 7 - - - - - . .',
    b: '5 2 3 0 5 2 1 4', B: '9 - - - 7 - 5 - | 6 - - - 4 - - - | 5 - - - 3 - 5 - | 4 - - - - - . . | 9 - - - 7 - 9 - | 11 - 9 - 8 - 6 - | 8 - 7 - 5 - 3 - | 4 - 6 - 8 - - -' },
  japon: { bpm: 84, ton: 57, gamme: 'mineur', chant: 'koto', second: 'ney', arp: 'koto', basse: 'ronde', nappe: 'cordes', volArp: .4, batterie: 'taiko', sus: 4,
    a: '0 0 0 5 0 5 4 0', A: '4 - - - 5 - 4 - | 2 - 1 - 0 - - - | 0 - 1 - 2 - 4 - | 5 - - - - - . . | 7 - - - 5 - 4 - | 5 - 4 - 2 - 1 - | 1 - - 2 4 - 1 - | 0 - - - - - . .',
    b: '5 5 0 0 5 5 4 4', B: '7 - 8 - 9 - - - | 8 - 7 - 5 - - - | 4 - 5 - 7 - - - | 9 - 8 - 7 - - - | 5 - 7 - 9 - 7 - | 5 - - 4 2 - - - | 4 - 1 - 4 - 8 - | 7 - 8 - 4 - - -' },
  amerique: { bpm: 122, ton: 55, gamme: 'majeur', swing: .16, chant: 'banjo', second: 'harmonica', arp: 'banjo', basse: 'ronde', nappe: 'orgue', volArp: .42, batterie: 'country',
    a: '0 3 0 4 0 3 4 0', A: '4 2 4 5 7 - 5 4 | 5 - 3 - 5 7 5 3 | 4 2 0 2 4 - 2 0 | 1 - - - 4 - - . | 4 2 4 5 7 - 9 - | 10 9 7 5 7 - 5 - | 8 - 6 - 4 - 6 8 | 7 - - - - . . .',
    b: '3 0 3 0 3 0 1 4', B: '10 - 9 7 5 - 7 - | 9 - 7 - 4 - - - | 10 - 9 7 5 - 7 - | 4 - - - - . 4 . | 5 - 7 - 10 - 9 7 | 9 - 7 4 2 - 4 - | 3 - 5 - 8 - 7 5 | 6 - 8 - 4 - - -' },
  informatique: { bpm: 126, ton: 57, gamme: 'mineur', chant: 'puce', second: 'puce2', arp: 'puce2', basse: 'pucebasse', nappe: 'orgue', volArp: .55, batterie: 'puces', vite: 1,
    a: '0 5 2 6 0 5 2 6', A: '0 . 2 . 4 . 7 4 | 5 . 7 . 9 . 7 5 | 4 . 6 . 9 . 6 4 | 6 . 8 . 10 - 8 - | 7 . 4 . 7 . 9 8 | 7 . 5 . 7 . 9 . | 11 . 9 . 6 . 9 . | 8 - - . 6 - 8 -',
    b: '3 0 4 0 3 0 5 6', B: '10 - . 10 9 - 7 - | 9 - . 7 4 - - - | 8 - . 8 6 - 4 - | 7 - - - . . . . | 10 - . 10 12 - 10 - | 11 - . 9 7 - 9 - | 9 - 7 - 5 - 7 - | 8 - 10 - 8 - - -' },
  glace: { bpm: 80, ton: 64, gamme: 'lydien', chant: 'cloche', second: 'flute', arp: 'celesta', basse: 'ronde', nappe: 'choeur', volArp: .42, batterie: 'givre',
    a: '0 1 0 1 5 1 4 0', A: '4 - - - 6 - - - | 5 - - - 3 - - - | 7 - - - 4 - 2 - | 3 - - - - - - - | 9 - - - 7 - 5 - | 8 - - - 5 - - - | 6 - - - 8 - 4 - | 7 - - - - - - -',
    b: '5 4 1 1 5 4 1 1', B: '9 - - 7 5 - - - | 8 - - 6 4 - - - | 5 - - 8 10 - - - | 8 - - - - - - - | 12 - - - 9 - 7 - | 11 - - - 8 - 6 - | 8 - 7 - 5 - 3 - | 5 - - - - - - -' },
  enfer: { bpm: 132, ton: 52, gamme: 'phrygien', chant: 'braise', second: 'cor', arp: 'pizz', basse: 'lave', nappe: 'cordes', volArp: .4, batterie: 'forge', vite: 1,
    a: '0 0 1 0 0 0 6 1', A: '0 . 0 2 . 2 1 . | 0 . . 4 3 2 1 . | 1 . 3 5 . 5 3 . | 2 . 1 . 0 - - - | 7 . 7 9 . 9 8 . | 7 . 6 5 4 . 2 . | 6 . 8 10 . 8 6 . | 5 . 3 . 1 - - -',
    b: '5 6 0 0 5 6 1 1', B: '7 - - - 5 - 9 - | 8 - - - 6 - - - | 7 - - - 4 - 2 - | 4 - - - - - . . | 9 - - - 7 - 5 - | 10 - - - 8 - 6 - | 8 - - - 5 - 3 - | 1 - 3 - 5 - 8 -' },
  espace: { bpm: 100, ton: 54, gamme: 'dorien', chant: 'laserine', second: 'choeur', arp: 'sequence', basse: 'synthe', nappe: 'nappe', volArp: .5, batterie: 'orbite', vite: 1,
    a: '0 3 0 3 2 6 3 0', A: '4 - - - - - 7 - | 5 - - - 3 - - - | 4 - - 2 4 - 7 - | 7 - - - 5 - - - | 9 - - - 8 - 6 - | 8 - - - 6 - - - | 7 - - 5 3 - 5 - | 4 - - - - - . .',
    b: '2 3 0 0 2 3 6 6', B: '11 - - - 9 - 6 - | 10 - - - 7 - - - | 9 - - - 7 - 4 - | 7 - - - - - - - | 9 - 11 - 13 - 11 - | 12 - - - 10 - 7 - | 8 - - - 10 - 8 - | 6 - 8 - 10 - - -' },
  paradis: { bpm: 78, ton: 62, gamme: 'majeur', chant: 'harpe', second: 'choeur', arp: 'harpe', basse: 'ronde', nappe: 'choeur', volArp: .5, batterie: 'nuages', vite: 1,
    a: '0 4 5 3 0 3 4 0', A: '4 - - 2 4 - 7 - | 6 - - - 4 - - - | 7 - - 5 7 - 9 - | 7 - - - 5 - - - | 9 - - 7 4 - 7 - | 10 - - 9 7 - 5 - | 8 - - - 6 - 8 - | 7 - - - - - - -',
    b: '3 4 2 5 3 4 3 4', B: '10 - - 9 7 - - - | 8 - - 6 4 - - - | 9 - - 8 6 - - - | 7 - - - 5 - - - | 10 - - 12 10 - 7 - | 11 - - 8 6 - 8 - | 7 - 9 - 7 - 5 - | 8 - - - 6 - - -' }
};
// Grosse caisse, caisse claire, charleston… une lettre par double croche, une ligne par instrument. La première case : piste de fond ; la seconde : piste d'action.
const BATTERIES = {
  chantier: [{ boum: 'x.......x.......', enclume: '....o.......o..o', maracas: '..o...o...o...o.' }, { boum: 'x..x..x.x..x....', claque: '....x.......x...', enclume: 'o..o..o...o.o..o', maracas: 'oooooooooooooooo' }],
  darbouka: [{ dum: 'x.......x.......', tek: '....o......o....', maracas: 'o..oo..oo..oo..o' }, { dum: 'x...x...x.....x.', tek: '..x...x...xx.o.o', claque: '............x...', maracas: 'oooooooooooooooo' }],
  marche: [{ timbale: 'x.......o.......', caisse: '....o..oo...o.o.' }, { timbale: 'x...x...x..xx.x.', caisse: 'x..xx.xxx..xx.xx', cymbale: 'x...............' }],
  taiko: [{ taiko: 'x.........o.....', bois: '............o...' }, { taiko: 'x..x..x.x..xx.x.', bois: 'o.o.o.oo..o.o.oo', dum: '....x.......x...' }],
  country: [{ boum: 'x.......x.......', balai: '....x.......x...', maracas: 'o.ooo.ooo.ooo.oo' }, { boum: 'x...x...x...x...', claque: '....x.......x..x', balai: 'x.xxx.xxx.xxx.xx' }],
  puces: [{ boum: 'x.......x.......', charley: '..o...o...o...o.' }, { boum: 'x...x...x...x...', caisse: '....x.......x...', charley: 'o.xoo.xoo.xoo.xo' }],
  givre: [{ grelot: 'o...o...o...o...' }, { boum: 'x.....x...x.....', bois: '....o.......o...', grelot: 'o.ooo.ooo.ooo.oo' }],
  forge: [{ boum: 'x.....x.x.......', enclume: '....o.......o...', charley: 'o.o.o.o.o.o.o.o.' }, { boum: 'x.x.x.x.x.x.x.x.', caisse: '....x.......x.xx', taiko: 'x..x..x...x..x..' }],
  orbite: [{ boum: 'x.......x.......', charley: '..o...o...o...o.' }, { boum: 'x...x...x...x...', claque: '....x.......x...', charley: 'oooooooooooooooo' }],
  nuages: [{ grelot: 'o.......o.......' }, { taiko: 'x.....x.x.......', grelot: 'o.o.o.o.o.o.o.o.', bois: '....o.......o...' }]
};
const lire = t => t.split('|').map(m => m.trim().split(/\s+/)), hauteur = (A, d) => { const g = GAMMES[A.gamme]; return A.ton + 12 * Math.floor(d / 7) + g[(d % 7 + 7) % 7]; };
export const accord = (A, d) => A.sus === d ? [d, d + 3, d + 4] : [d, d + 2, d + 4]; // sus : l'accord qui évite les notes hors de la gamme japonaise
// La partition : des notes { i instrument, m hauteur, t début, d durée, v force, p côté, x piste d'action }. Quatre fois 8 mesures : l'air, l'air à deux voix, le pont, puis un moment calme.
export function partition(id) {
  const A = AIRS[id], c = 30 / A.bpm, N = [], a = A.a.split(' ').map(Number), b = A.b.split(' ').map(Number), parties = [[a, lire(A.A), 0], [a, lire(A.A), 1], [b, lire(A.B), 2], [a, null, 3]], mettre = (i, m, t, d, v, p = 0, x = 0) => N.push({ i, m, t: (t + (t % 1 === 0 && t % 2 === 1 ? A.swing || 0 : 0)) * c, d: d * c, v, p, x });
  parties.forEach(([acc, air, n], s) => { for (let k = 0; k < 8; k++) {
    const T = (s * 8 + k) * 8, d = acc[k], H = accord(A, d), bas = hauteur(A, d) - 12, r = bas > 50 ? bas - 12 : bas, grave = r - (r > 47 ? 12 : 0), Q = hauteur(A, H[2]) - hauteur(A, d);
    if (air) { const M = air[k]; for (let q = 0; q < 8; q++) if (!isNaN(+M[q])) { let l = 1; while (q + l < 8 && M[q + l] === '-') l++; const g = +M[q], v = q % 4 ? .72 : .85; mettre(A.chant, hauteur(A, g), T + q, l, v, -.12); if (n === 1 && l > 1) mettre(A.second, hauteur(A, H.map(h => h + 7 * Math.floor((g - 1 - h) / 7)).sort((x, y) => y - x)[0]), T + q, l, .4, .35); if (n === 2) mettre(A.second, hauteur(A, g), T + q, l, .3, .3); } }
    H.forEach((h, j) => { let m = hauteur(A, h); while (m > 71) m -= 12; while (m < 55) m += 12; mettre(A.nappe, m, T, 8, n === 3 ? .34 : .24, (j - 1) * .5); });
    if (n !== 3) { mettre(A.basse, grave, T, 3, .8); mettre(A.basse, grave, T + 3, 1, .5); mettre(A.basse, grave + Q, T + 4, 3, .7); if (k % 2) mettre(A.basse, grave, T + 7, 1, .5); } else mettre(A.basse, grave, T, 7, .6);
    const E = [0, 1, 2, 1, 3, 2, 1, 2], F = [...H, d + 7], pas = A.vite ? .5 : 1; for (let q = 0; q < 8; q += pas) { if (!A.vite && n !== 3 && q % 2 === 0) continue; const z = E[(q / pas) % 8]; mettre(A.arp, hauteur(A, F[z]) + (A.ton < 58 ? 12 : 0), T + q, pas * 1.6, A.volArp * (q % 2 ? .5 : .65) * (n === 3 ? 1.25 : .8), .4 * Math.sin(q * 1.3)); }
    [0, 1].forEach(x => { if (!x && n === 3 && k < 4) return; for (const [i, l] of Object.entries(BATTERIES[A.batterie][x])) for (let q = 0; q < 16; q++) if (l[q] !== '.') mettre(i, 60, T + q / 2, 1, l[q] === 'x' ? .85 : .42, i === 'boum' || i === 'dum' ? 0 : .25 * (q % 3 - 1), x); if (x) { for (let q = 0; q < 8; q++) mettre(A.basse, grave + (q % 4 === 3 ? Q : q % 2 ? 12 : 0), T + q, .8, .5, 0, 1); if (k === 7) for (let q = 12; q < 16; q++) mettre(A.batterie === 'puces' ? 'caisse' : 'tom', 72 - q * 1.5 + 6, T + q / 2, 1, .5 + (q - 12) * .1, 0, 1); } });
  } });
  return { notes: N, duree: 32 * 8 * c };
}

// ---- les instruments ----
const TAU = Math.PI * 2, f0 = m => 440 * 2 ** ((m - 69) / 12);
let grain = 7; const R = () => (grain = grain * 16807 % 2147483647) / 2147483647;
const faire = (d, f) => { const n = Math.round(d * HZ), s = new Float32Array(n); let m = 0; for (let i = 0; i < n; i++) { s[i] = f(i / HZ, i); m = Math.max(m, Math.abs(s[i])); } for (let i = 0; i < n; i++) s[i] *= .9 / m * Math.min(1, (n - i) / 600); return s; };
// Une corde pincée : un bruit qui tourne dans un tuyau et s'adoucit à chaque tour.
const corde = (doux, tenue, d, creux = 0) => { const P = HZ / f0(60), n = Math.floor(P), fr = P - n, L = new Float32Array(n + 1); grain = 7; let y = 0; for (let i = 0; i <= n; i++) { y += (R() * 2 - 1 - y) * (1 - doux); L[i] = y; } if (creux) for (let i = n; i >= 0; i--) L[i] -= L[(i + Math.round(n * creux)) % (n + 1)] * .8; let k = 0, z = 0; return faire(d, () => { const a = L[k], b = L[(k + 1) % (n + 1)], v = a + (b - a) * (1 - fr); L[k] = tenue * (v * .62 + z * .38); z = v; k = (k + 1) % (n + 1); return v; }); };
const lame = (P, d) => faire(d, t => P.reduce((s, [r, v, e]) => s + v * Math.sin(TAU * f0(60) * r * t) * Math.exp(-t / e), 0) * Math.min(1, t / .002));
const bruit = (d, e, f, passe) => { let y = 0; grain = 11; return faire(d, t => { const x = R() * 2 - 1; y += (x - y) * f; return (passe ? x - y : y) * Math.exp(-t / e); }); };
const peau = (a, b, g, e, cl = .2, d = e * 6) => { let p = 0; grain = 5; return faire(d, t => { p += (b + (a - b) * Math.exp(-t / g)) / HZ; return Math.sin(TAU * p) * Math.exp(-t / e) + (R() - .5) * cl * Math.exp(-t / .008); }); };
const plus = (...L) => faire(Math.max(...L.map(l => l.length)) / HZ, (t, i) => L.reduce((s, l) => s + (l[i] || 0), 0));
// k : un échantillon au do central, qu'on accélère ou ralentit. libre : il sonne jusqu'au bout.
const FRAPPES = {
  marimba: [() => lame([[1, 1, .32], [3.93, .35, .07], [9.2, .12, .03]], 1.4), 1], pizz: [() => corde(.55, .985, .8), .8], oud: [() => corde(.35, .9955, 1.8, .2), .95], koto: [() => corde(.2, .9975, 3, .12), .9], banjo: [() => corde(.05, .989, 1.1, .1), .75], harpe: [() => corde(.62, .9985, 3.4), 1],
  cloche: [() => lame([[1, 1, 1.5], [2.76, .4, .7], [5.4, .18, .3], [.5, .3, 1.8]], 3.6), .75], celesta: [() => lame([[1, 1, .7], [4, .22, .2]], 1.8), .8],
  boum: [() => peau(150, 48, .035, .13), 1.1], dum: [() => peau(130, 72, .05, .16, .35), 1.05], tek: [() => plus(peau(620, 480, .01, .03, .8, .2), bruit(.12, .02, .5, 1)), .6], tom: [() => peau(210, 110, .06, .16), .9], taiko: [() => plus(peau(125, 58, .05, .28, .5), bruit(.3, .03, .2)), 1.2], timbale: [() => plus(peau(120, 98, .03, .4, .2), peau(170, 147, .03, .2, 0)), .95],
  caisse: [() => plus(peau(230, 175, .02, .05, .3, .3), bruit(.3, .06, .35, 1)), .6], balai: [() => bruit(.16, .035, .45, 1), .35], claque: [() => { grain = 3; let y = 0; return faire(.3, t => { const x = R() * 2 - 1; y += (x - y) * .25; const e = t < .03 ? Math.exp(-(t % .01) / .003) : Math.exp(-(t - .03) / .05); return (x - y) * e; }); }, .5], charley: [() => bruit(.09, .018, .75, 1), .32], maracas: [() => bruit(.08, .014, .8, 1), .26], cymbale: [() => bruit(1.6, .45, .8, 1), .3], bois: [() => lame([[3.4, 1, .025], [8.1, .4, .012]], .15), .5], enclume: [() => lame([[4.1, 1, .09], [6.7, .7, .07], [11.3, .5, .05], [15.9, .3, .03]], .5), .3], grelot: [() => lame([[17.1, 1, .05], [21.3, .8, .04], [26.7, .6, .03]], .25), .16]
};
// Les instruments tenus : des ondes filtrées. o : ondes [forme, rapport, volume, désaccord], a attaque, r fin, f filtre [départ, tenue, temps], q, vib vibrato.
const TENUS = {
  flute: { o: [['sine', 1, 1, 0], ['triangle', 2, .12, 0]], a: .06, r: .12, vib: 7, k: .8 }, ney: { o: [['triangle', 1, 1, 0], ['sine', 2, .2, 0]], a: .07, r: .16, f: [900, 2200, .1], vib: 12, k: .8 }, harmonica: { o: [['square', 1, .5, 0], ['sawtooth', 1, .3, 6]], a: .05, r: .1, f: [700, 1900, .08], vib: 9, k: .5 },
  cuivre: { o: [['sawtooth', 1, .6, -4], ['sawtooth', 1, .6, 5]], a: .03, r: .1, f: [500, 2600, .07], vib: 4, k: .55 }, cor: { o: [['sawtooth', 1, .7, 0], ['triangle', 1, .6, 4]], a: .07, r: .16, f: [300, 1100, .12], vib: 3, k: .7 }, tuba: { o: [['triangle', 1, 1, 0], ['sawtooth', 1, .25, 0]], a: .012, r: .08, f: [900, 420, .12], k: .85 },
  ronde: { o: [['sine', 1, 1, 0], ['triangle', 1, .4, 0]], a: .012, r: .1, k: .9 }, synthe: { o: [['sawtooth', 1, .6, -5], ['square', 1, .4, 5]], a: .008, r: .06, f: [1300, 320, .14], q: 5, k: .7 }, lave: { o: [['sawtooth', 1, .7, -9], ['sawtooth', 1, .7, 9], ['square', .5, .3, 0]], a: .006, r: .06, f: [1500, 500, .12], q: 3, k: .6 },
  puce: { o: [['square', 1, .7, 0]], a: .004, r: .03, f: [6000, 3800, .1], vib: 6, k: .36 }, puce2: { o: [['square', 1, .7, 0]], a: .003, r: .03, f: [3200, 1600, .06], k: .3 }, pucebasse: { o: [['triangle', 1, 1, 0], ['square', 1, .16, 0]], a: .004, r: .03, k: .85 }, braise: { o: [['sawtooth', 1, .6, -8], ['sawtooth', 1, .6, 8], ['square', .5, .35, 0]], a: .008, r: .07, f: [3200, 1500, .15], q: 2, vib: 8, k: .5 },
  laserine: { o: [['sawtooth', 1, .6, -7], ['sawtooth', 1, .6, 7]], a: .04, r: .25, f: [700, 2400, .2], q: 2, vib: 7, k: .5 }, sequence: { o: [['sawtooth', 1, .8, 0]], a: .004, r: .05, f: [2600, 500, .07], q: 6, k: .4 },
  orgue: { o: [['triangle', 1, .8, -3], ['sine', 2, .3, 3]], a: .15, r: .3, k: .7 }, cordes: { o: [['sawtooth', 1, .5, -8], ['sawtooth', 1, .5, 7]], a: .35, r: .5, f: [400, 1100, .6], k: .7 }, nappe: { o: [['sawtooth', 1, .5, -11], ['sawtooth', 1, .5, 11], ['triangle', .5, .4, 0]], a: .4, r: .6, f: [350, 1300, 1.4], q: 2, k: .7 }, choeur: { o: [['triangle', 1, .8, -9], ['triangle', 1, .8, 8], ['sine', 2, .25, 0]], a: .3, r: .6, f: [600, 1500, .7], vib: 8, k: .7 }
};
const SALLES = { chantier: .12, egypte: .26, rome: .3, japon: .3, amerique: .1, informatique: .12, glace: .4, enfer: .22, espace: .34, paradis: .42 };
export const INSTRUMENTS = new Set([...Object.keys(FRAPPES), ...Object.keys(TENUS)]);
const echant = new Map(), QUEUE = 3, BOUTS = 16; // un morceau est rendu par bouts de deux mesures : le navigateur traîne quand on lui donne tout d'un coup
function rendreBout(id, notes, duree, action) {
  const C = new OfflineAudioContext(action ? 1 : 2, Math.ceil((duree + QUEUE) * HZ), HZ), sec = C.createGain(), sortie = C.destination; sec.connect(sortie);
  if (!action) { const n = Math.round(2.2 * HZ), ir = C.createBuffer(2, n, HZ); grain = 9; for (let c = 0; c < 2; c++) { const s = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { y += (R() * 2 - 1 - y) * (.5 - .35 * i / n); s[i] = y * Math.exp(-i / HZ / .5) * Math.min(1, i / 300); } } const v = C.createConvolver(), g = C.createGain(); v.buffer = ir; g.gain.value = SALLES[id] * 2; sec.connect(v); v.connect(g); g.connect(sortie); }
  const cotes = new Map(), cote = p => { if (action) return sec; const k = Math.round(p * 5) / 5; if (!cotes.has(k)) { const s = C.createStereoPanner(); s.pan.value = k; s.connect(sec); cotes.set(k, s); } return cotes.get(k); };
  for (const { i, m, t, d, v, p } of notes) {
    const F = FRAPPES[i], g = C.createGain(); g.connect(cote(p));
    if (F) { if (!echant.has(i)) { const s = F[0](), b = new AudioBuffer({ length: s.length, numberOfChannels: 1, sampleRate: HZ }); b.copyToChannel(s, 0); echant.set(i, b); } const s = C.createBufferSource(); s.buffer = echant.get(i); s.playbackRate.value = 2 ** ((m - 60) / 12); g.gain.value = v * F[1] * .5; s.connect(g); s.start(t); continue; }
    const I = TENUS[i], fin = t + Math.max(d * .94, I.a + .02), pic = v * I.k * .32; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pic, t + I.a); g.gain.setTargetAtTime(pic * .75, t + I.a, .2); g.gain.setTargetAtTime(0, fin, I.r / 3); let ou = g;
    if (I.f) { const b = C.createBiquadFilter(); b.type = 'lowpass'; b.Q.value = I.q || .7; b.frequency.setValueAtTime(I.f[0], t); b.frequency.setTargetAtTime(I.f[1], t, I.f[2]); b.connect(g); ou = b; }
    let vib = null; if (I.vib && d > .35) { const l = C.createOscillator(); vib = C.createGain(); l.frequency.value = 5.2; vib.gain.setValueAtTime(0, t); vib.gain.linearRampToValueAtTime(I.vib, t + .5); l.connect(vib); l.start(t); l.stop(fin + I.r * 2); }
    for (const [type, r, vol, des] of I.o) { const o = C.createOscillator(), q = C.createGain(); o.type = type; o.frequency.value = f0(m) * r; o.detune.value = des; vib?.connect(o.detune); q.gain.value = vol; o.connect(q); q.connect(ou); o.start(t); o.stop(fin + I.r * 2); }
  }
  return C.startRendering();
}
// Les bouts se recouvrent : la résonance de l'un sonne sur le suivant, et celle du dernier revient sur le début. La boucle ne s'entend pas.
async function rendrePiste(id, notes, duree, action, garder) {
  const n = Math.round(duree * HZ), o = new AudioBuffer({ length: n, numberOfChannels: action ? 1 : 2, sampleRate: HZ }), S = Array.from({ length: o.numberOfChannels }, (_, c) => o.getChannelData(c)), l = duree / BOUTS;
  for (let k = 0; k < BOUTS; k++) { if (!garder()) return null; const t0 = k * l, L = notes.filter(q => q.t >= t0 - 1e-6 && q.t < t0 + l - 1e-6).map(q => ({ ...q, t: Math.max(0, q.t - t0) })); if (!L.length) continue; const b = await rendreBout(id, L, l, action), d = Math.round(t0 * HZ); S.forEach((s, c) => { const x = b.getChannelData(c); for (let i = 0; i < x.length; i++) s[(d + i) % n] += x[i]; }); }
  let e = 0, m = 0; for (const s of S) for (let i = 0; i < n; i++) { e += s[i] * s[i]; const v = Math.abs(s[i]); if (v > m) m = v; } const k = (action ? .1 : .115) / (Math.sqrt(e / n / S.length) || 1); // même volume pour tous les thèmes, pointes arrondies
  if (m) for (const s of S) for (let i = 0; i < n; i++) { const v = s[i] * k, a = Math.abs(v); s[i] = a < .5 ? v : Math.sign(v) * (.5 + .4 * Math.tanh((a - .5) / .4)); } return o;
}
// garder : dit si l'on a encore besoin de ce morceau. action arrive après l'air, qui peut déjà jouer.
export async function composer(id, garder = () => true) { const { notes, duree } = partition(id), fond = await rendrePiste(id, notes.filter(n => !n.x), duree, false, garder); return fond && { fond, duree, action: () => rendrePiste(id, notes.filter(n => n.x), duree, true, garder) }; }
