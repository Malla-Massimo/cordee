// L'atelier : choisir une mécanique, la jouer tout de suite, la recommencer, et noter si elle est bonne. S'ouvre avec ?atelier.
import { rank } from './sim.js';
import { reprise } from './level.js';
import { asseoir, assis, piste, VOIES, LARGE } from './engins.js';
export const TOUR = 173; // une tour où chaque épreuve existe au moins une fois
// [nom technique, titre, ce qu'il faut faire]. Le nom technique « voiture:trou » pose la cordée juste avant cet obstacle.
export const LISTE = [
  ['Rythme et raccourcis', [
    ['danse', 'Plateforme à rythme', 'Montez tous dessus. Écoute la musique : Espace pile quand la note entre dans la cible verte. Trois ratés et tout le monde est balayé.'],
    ['voie:rythme', 'Raccourci : ascenseur à flèches', 'Suis le tuyau fin jusqu’à la piste. Chaque note est une flèche : appuie dans ce sens (flèches ou ZQSD) quand elle entre dans la cible. Cinq vies pour 100 m.'],
    ['voie:mur', 'Raccourci : mur géant', 'Suis le tuyau, puis E pour t’accrocher au grillage. Laser orange ou pics qui tremblent : ça arrive.']]],
  ['Voiture', [
    ['voiture', 'La route entière', 'N’importe qui à bord peut démarrer en avançant. Ceux qui ne sont pas montés se font traîner. Maj pour foncer.'],
    ['voiture:trou', 'Trou dans la route', 'Contourne le trou. Si vous tombez : garde E pour sauter de la voiture et attraper un petit panneau, puis remontez d’un bond à l’autre, entre les lasers.'], ['voiture:bloc', 'Blocs', 'Passe à côté. En rentrant dedans à pleine vitesse, vous passez tous par-dessus le pare-brise.'], ['voiture:glisse', 'Blocs qui traversent', 'Quatre ou cinq blocs à la suite, à contresens les uns des autres. En toucher un vous éjecte.'], ['voiture:rampe', 'Rampe et saut', 'Vise la rampe et prends de la vitesse.'], ['voiture:eol', 'Éolienne', 'Passe entre deux pales. La moindre touche jette la voiture hors de la route : saute et attrape le mur.']]],
  ['Train', [
    ['train', 'La voie entière', 'Avance pour partir. Un appui à gauche ou à droite change de voie.'],
    ['train:trou', 'Rail cassé', 'Change de voie avant le trou. En bas, il faut remonter trois panneaux, d’un bond à l’autre.'], ['train:wagon', 'Wagon à l’arrêt', 'Change de voie avant le wagon.'], ['train:bloc', 'Caisse sur la voie', 'Change de voie.'], ['train:barre', 'Barrière', 'Espace pour faire sauter le train.']]],
  ['Grimper', [
    ['filet', 'Grillage à lasers et à pics', 'E pour t’accrocher, traverse sur le côté, passe au bon moment.'], ['murs', 'De mur en mur', 'Accroché, Espace pour sauter en face, en gardant E.'], ['paroi', 'Cheminée à panneaux', 'E pour t’accrocher. Les panneaux coulissent : en haut de l’un, Espace quand le suivant passe au-dessus, en gardant E.'], ['levis', 'Pont-levis', 'Grimpez en haut du panneau : quand la moitié de la cordée est accrochée, il bascule et devient un pont.'], ['os', 'Treillis d’os', 'Plusieurs chemins d’os partent ensemble, un seul va jusqu’en haut. Un os fendu lâche presque aussitôt : saute sur le chemin d’à côté.'], ['echafaud', 'Échafaudage', 'Trouve le trou de chaque étage.'], ['conteneurs', 'Conteneurs empilés', 'E pour attraper le bord, Espace pour te hisser.'], ['silo', 'Escalier du silo', 'Une porte laser avant chaque marche. Deux portes de suite ne s’ouvrent jamais ensemble : passe-les une par une, et ne traîne pas devant les pointes.']]],
  ['Nouveaux, sans poings ni lasers', [
    ['tapisvolant', 'Tapis volant', 'Il part du côté où vous vous penchez. Tous ensemble, glissez-le entre les colonnes.'],
    ['memoire', 'Chemin de mémoire', 'Sept dalles de large. Regarde d’abord : les bonnes s’allument l’une après l’autre, et la barrière ne s’ouvre qu’après. Refais le chemin de tête : les autres lâchent aussitôt.'],
    ['bicolore', 'Blocs bicolores', 'Bleu et orange ne sont pas solides en même temps. Quand un bloc clignote, il va disparaître.'],
    ['rafale', 'Passerelle à rafales', 'Quand le voyant orange clignote, le vent arrive. Il ne souffle que devant les turbines : arrête-toi entre deux, sur le vert, ou garde E pour te cramponner.'],
    ['aimant', 'Aimants géants', 'Mets-toi sous l’aimant quand il descend : il te soulève et te dépose plus haut.']]],
  ['Escalade, sans jamais se poser', [
    ['falaise', 'Falaise à traverser', 'E pour t’accrocher. Avance de côté, puis Espace en poussant vers la roche suivante. Les pans fissurés se décrochent.'],
    ['prises', 'Mur à prises', 'Garde E et bondis de prise en prise : pousse vers la suivante, puis Espace. Les prises fissurées lâchent.'],
    ['piliers', 'Piliers qui tournent', 'Accroche-toi, laisse-toi emmener de l’autre côté, et bondis quand tu es face au pilier suivant.'],
    ['parois', 'Murs qui montent et descendent', 'Bondis d’un mur à l’autre, vers l’avant, quand ils se croisent.']]],
  ['Équilibre et précision', [
    ['fil', 'Tuyaux très fins', 'Marche bien droit, sans sauter.'], ['tuyaux', 'Gros tuyaux', 'Celui du milieu est cassé.'], ['corniche', 'Corniche à tiroirs', 'Les marches rentrent dans le mur et ressortent, en vague. Suis la vague, et attends sur les marches qui ne bougent pas.'], ['rondins', 'Rondins qui tournent', 'Marche à contresens pour rester dessus, et saute par-dessus les branches qui passent.'], ['geante', 'Rouleau géant', 'Marche dessus pour le faire rouler, sur toute la rampe, jusqu’en haut.'], ['rouages', 'Engrenages', 'Marche à contresens, puis saute.'], ['bascule', 'Bascule', 'Répartissez-vous pour ne pas glisser.'], ['pont', 'Pont qui lâche', 'Saute de planche en planche. Deux sur trois cèdent : ne traîne pas.'], ['vallons', 'Piliers', 'Une suite de petits sauts.']]],
  ['Ça cogne', [
    ['helice', 'Hélices', 'Une seule barre, rapide, et qui envoie très loin. Le bord est à l’abri. Saute au passage de la barre.'], ['broyeur', 'Broyeur', 'Le tapis te ramène en arrière. Cours à contresens et passe quand les mâchoires s’ouvrent.'], ['surgit', 'Blocs qui surgissent', 'Ne reste pas sur les trappes.'], ['pistons', 'Pistons', 'Passe quand ils rentrent.'], ['laser', 'Lasers et gants', 'Couper un laser fait partir le gant, et toute la cordée s’envole avec celui qui le prend.'], ['chicane', 'Chicane', 'Passe chaque porte laser quand elle s’éteint, et évite les blocs.'], ['pendule', 'Pendules', 'Cinq masses, cinq vitesses. Passe quand elle s’éloigne.'], ['boules', 'Pente à boules', 'Change de couloir. Une énorme arrive ? Tous du même côté.'], ['pluie', 'Pluie de boules', 'Ne reste pas dessous.']]],
  ['Ça bouge', [
    ['tyro', 'Tyrolienne à haies', 'E pour t’accrocher. Espace par-dessus chaque haie, en gardant E.'], ['balancoires', 'Conteneurs qui se balancent', 'De longs sauts. Prends ton élan et pars quand le conteneur revient vers toi.'], ['suspendus', 'Blocs suspendus', 'Saute quand le bloc revient.'], ['grues', 'Plateaux de grue', 'Saute au bon moment.'], ['fleche', 'Grue qui tourne', 'Reste dessus jusqu’au quai suivant.'], ['anneaux', 'Anneaux qui tournent', 'Dehors, dedans, dehors, dedans : quatre étages qui tournent.'], ['contrepoids', 'Cages à contrepoids', 'Dès que tu montes, ta cage descend. Passe vite dans l’autre.']]],
  ['Grands sauts', [
    ['granderoue', 'Grande roue géante, 50 m', 'Elle ne s’arrête jamais. Saute dans une nacelle qui passe, change de moitié à chaque laser, sors en haut.'], ['godets', 'Chaîne de godets, 50 m', 'Saute dans un godet qui passe. Les lasers clignotent : change de côté.'], ['navette', 'Navette, 50 m', 'Montez tous, elle décolle. Change de côté à chaque laser.'], ['drone', 'Drone, 50 m', 'E pour vous y accrocher tous, il monte tout droit.'], ['canon', 'Canon, 50 m', 'Saute dedans, vise la plateforme avec les flèches, puis Espace pour tirer.'], ['catapulte', 'Trampoline géant, 50 m', 'Sautez dessus tous en même temps, en tenant la direction de la plateforme.'], ['tremplins', 'Trampolines', 'Saute de l’un à la plateforme suivante.'], ['souffle', 'Soufflerie', 'Laisse-toi porter, puis avance.'], ['ventilos', 'Ventilateurs flottants', 'Plane de l’un à l’autre.']]],
  ['La fin', [
    ['sommet', 'Fête et bagarre au sommet', 'Les stats, puis chacun sa batte : F pour frapper, E pour te rattraper au bord. Le dernier en haut gagne.']]]
];
const TOUT = LISTE.flatMap(g => g[1]), $ = i => document.getElementById(i), el = (n, o = {}, ...f) => { const e = Object.assign(document.createElement(n), o); e.append(...f); return e; };
// Tous les endroits de la tour où l'on trouve une mécanique : d'où partir, et où elle finit.
export function lieux(l, id) {
  const [k, x] = id.split(':'), R = l.route, L = [];
  if (k === 'sommet') L.push({ k: R.length - 1, fin: 1e9 }); else if (k === 'voie') l.voies.forEach((v, q) => { if (v.type === x) L.push({ k: v.a, fin: v.b, voie: q }); });
  else if (['voiture', 'train', 'canon', 'catapulte', 'drone', 'granderoue', 'godets', 'navette'].includes(k)) R.forEach((r, i) => { if (r.c.kind !== ({ granderoue: 'cabine', godets: 'godet' }[k] || k) || r.c.voie) return; if (!x) L.push({ k: i - 1, fin: i + 1 }); else for (const o of r.c.course.obst) if (o.t === x && o.s > 20 && o.s < r.c.course.L - 45) { L.push({ k: i - 1, fin: i + 1, c: r.c, o }); break; } });
  else for (const E of l.etapes) for (const [d, a, b] of E.sous || []) if (d === k) L.push({ k: reprise(l, a - 1), fin: b });
  return [...L.filter(x => R[x.k].top >= 100), ...L.filter(x => R[x.k].top < 100)]; // d'abord ceux d'après le tutoriel, plus durs
}
export function ouvrir(A) { // A : ce que main.js nous prête
  let mem = {}; try { mem = JSON.parse(localStorage.getItem('cordee-atelier') || '{}') || {}; } catch { }
  const sauve = () => { try { localStorage.setItem('cordee-atelier', JSON.stringify(mem)); } catch { } }; if (mem._v !== 6) { for (const k in mem) if (mem[k]?.v === 'ko' || mem[k]?.n && !mem[k].v) delete mem[k]; else if (mem[k]?.n) mem[k].n = ''; mem._v = 6; sauve(); } /* ce qui était à revoir a été refait : à noter de nouveau */ let cur = TOUT[0], n = 0, lieu = null, bas = 0, hors = 0, fait = false, voir = false;
  document.body.classList.add('atelier');
  const liste = el('nav', { id: 'a-liste', ariaLabel: 'Mécaniques' }), compte = el('p', { id: 'a-compte' }), copier = el('button', { id: 'a-copier', textContent: 'Copier mon bilan' }), replier = el('button', { id: 'a-replier', textContent: 'Masquer la liste' });
  const cote = el('aside', { id: 'atelier' }, el('div', { id: 'a-tete' }, compte, copier), liste);
  const titre = el('h2', { id: 'a-titre' }), aide = el('p', { id: 'a-aide' }), note = el('input', { id: 'a-note', placeholder: 'Une remarque ? Écris-la ici', maxLength: 300, ariaLabel: 'Remarque sur cette mécanique' }), b = (id, t, f) => { const x = el('button', { id, textContent: t }); x.onclick = () => { x.blur(); f(); }; return x; };
  const NB = [1, 2, 4, 8], combien = el('div', { className: 'a-b', id: 'a-nb' }, el('span', { textContent: 'Joueurs' }), ...NB.map(k => b('a-n' + k, k === 1 ? 'Seul' : `À ${k}`, () => { mem._n = k; sauve(); A.nombre(k); lancer(); })));
  const barre = el('section', { id: 'a-barre' }, el('div', { id: 'a-haut' }, el('div', {}, titre, aide), combien), el('div', { className: 'a-b' }, b('a-re', 'Recommencer (Entrée)', () => lancer()), b('a-voir', 'Voir faire', () => { voir = !voir; lancer(); }), b('a-autre', 'Autre exemple', () => { n++; lancer(); }), b('a-suite', 'Suivante', () => { const i = TOUT.indexOf(cur); choisir(TOUT[(i + 1) % TOUT.length]); })), el('div', { className: 'a-b' }, b('a-ok', 'Validé', () => noter('ok')), b('a-ko', 'À revoir', () => noter('ko')), note));
  document.body.append(cote, barre, replier); replier.onclick = () => { const f = document.body.classList.toggle('a-ferme'); replier.textContent = f ? 'Voir la liste' : 'Masquer la liste'; replier.blur(); };
  const noter = v => { const m = mem[cur[0]] ||= {}; m.v = m.v === v ? '' : v; sauve(); peindre(); }; note.oninput = () => { (mem[cur[0]] ||= {}).n = note.value; sauve(); peindre(false); };
  const bilan = () => { const T = t => TOUT.filter(x => mem[x[0]]?.v === t || t === '' && !mem[x[0]]?.v && mem[x[0]]?.n).map(x => `- ${x[1]}${mem[x[0]].n ? ` : ${mem[x[0]].n}` : ''}`).join('\n') || '- rien'; return `Validé\n${T('ok')}\n\nÀ revoir\n${T('ko')}\n\nRemarques sans avis\n${T('')}`; };
  copier.onclick = async () => { copier.blur(); const t = bilan(); try { await navigator.clipboard.writeText(t); A.note('Bilan copié, colle-le dans la conversation.', 4000); } catch { const z = el('textarea', { value: t, id: 'a-texte', readOnly: true }), f = el('button', { textContent: 'Fermer' }), d = el('div', { id: 'a-bilan' }, el('p', { textContent: 'Copie ce texte et colle-le dans la conversation :' }), z, f); f.onclick = () => d.remove(); document.body.append(d); z.focus(); z.select(); } };
  function peindre(tout = true) {
    const ok = TOUT.filter(x => mem[x[0]]?.v === 'ok').length, ko = TOUT.filter(x => mem[x[0]]?.v === 'ko').length; compte.textContent = `${ok} validées, ${ko} à revoir, sur ${TOUT.length}`; const m = mem[cur[0]] || {};
    for (const [i, v] of [['a-ok', 'ok'], ['a-ko', 'ko']]) $(i).setAttribute('aria-pressed', m.v === v); $('a-voir').setAttribute('aria-pressed', voir); $('a-voir').textContent = voir ? 'Je joue' : 'Voir faire';
    for (const k of NB) $('a-n' + k).setAttribute('aria-pressed', A.sim().players.length === k);
    if (!tout) return; titre.textContent = cur[1] + (lieu ? `, à ${Math.round(A.level().route[lieu.k].top)} m` : ''); aide.textContent = cur[2]; note.value = m.n || ''; $('a-autre').hidden = lieux(A.level(), cur[0]).length < 2;
    const y = liste.scrollTop; liste.replaceChildren(...LISTE.flatMap(([g, L]) => [el('h3', { textContent: g }), ...L.map(x => { const v = mem[x[0]]?.v, q = el('button', { textContent: x[1], className: v || '' }); q.setAttribute('aria-pressed', x === cur); if (v) q.append(el('span', { textContent: v === 'ok' ? 'validé' : 'à revoir' })); q.onclick = () => { q.blur(); if (innerWidth < 900 && !document.body.classList.contains('a-ferme')) replier.click(); choisir(x); }; return q; })])); liste.scrollTop = y;
  }
  function choisir(x) { cur = x; n = 0; voir = false; lancer(); liste.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' }); }
  function lancer() {
    const l = A.level(), L = lieux(l, cur[0]); lieu = L[n % L.length]; fait = false; bas = hors = 0; const E = l.etapes.findLastIndex(e => e.route <= Math.max(0, lieu.k)); A.partir(Math.max(0, E), Math.max(0, lieu.k)); A.demo(voir); const s = A.sim(), P = s.players, i0 = A.lead();
    if (lieu.o) { const c = lieu.c, o = lieu.o, t = c.kind === 'train', s0 = Math.max(9, o.s - (t ? 46 : 32), ...(t ? [] : c.course.obst.filter(q => q.s < o.s - 3).map(q => q.s + (q.l || 0) + 4))); // déjà à bord et lancé, un peu avant l'obstacle
      for (const p of [P[i0], ...P.filter(p => p.i !== i0)]) { p.robot = p.i !== i0; asseoir(s, p, c); } const av = c.course.obst.filter(q => q.t === 'rang' && q.s < s0).at(-1); Object.assign(c, { v: 1, s: s0, ln: t ? av?.f ?? 1 : 0, u: t ? VOIES[av?.f ?? 1] : libre(c, s0), vs: t ? 11 : 6, vu: 0, rec: 0, choc: 0, h: 0, vh: 0, phi: 0, st: 0, abri: 1, w8: 0, trace: null, su: undefined }); const q = piste(c.course.P, s0, c.u, 0, {}); Object.assign(c, { cap: Math.atan2(q.tx, q.tz), x: q.x, y: q.y, z: q.z }); for (const p of P) assis(s, c, p, 0); }
    s.choix = 0; A.vue(); A.note(voir ? A.sim().players.length > 1 ? 'Regarde, la cordée joue toute seule.' : 'Regarde comment faire.' : `À toi : ${cur[2]}`, 5000); peindre();
  }
  // Où poser la voiture pour ne pas démarrer dans un trou ou un bloc.
  function libre(c, s) { let u = 0; for (const o of c.course.obst) if (o.v != null && o.s - s < 6 && s - o.s < (o.l || 1) + 3) u = o.v; return Math.max(-LARGE.voiture + 1, Math.min(LARGE.voiture - 1, u)); }
  addEventListener('keydown', e => { if (e.code === 'Enter' && !e.target.matches?.('button,textarea')) { e.preventDefault(); e.target.blur?.(); lancer(); } });
  if (NB.includes(mem._n)) A.nombre(mem._n); // le nombre de joueurs choisi la dernière fois
  return { lancer, choisir: id => choisir(TOUT.find(x => x[0] === id)), get lieu() { return lieu; }, get fait() { return fait; },
    avant() { if (lieu?.voie >= 0) { const p = A.sim().players[A.lead()], v = A.level().voies[lieu.voie]; p.fk = v.a; p.fv = lieu.voie; } },
    pas(dt) { // réussi, ou tombé trop bas : on le dit, et on recommence tout seul après une chute
      if (!lieu) return; const s = A.sim(), P = s.players, p = P[A.lead()], R = A.level().route, y = R[Math.max(0, lieu.k)].top, c = lieu.c;
      if (!fait && (s.fin?.ph === 3 || rank(p) >= lieu.fin && !p.voie && p.ground > 0 && p.siege < 0 || lieu.o && c.v === 1 && c.s > lieu.o.s + (lieu.o.suite || lieu.o.l || 0) + 14)) { fait = true; A.note('Réussi ! Donne ton avis, ou passe à la suivante.', 5000); }
      const sort = lieu.o && c.course.P.Y[Math.floor(lieu.o.s)]; if (lieu.o) hors = c.v === 1 || fait ? 0 : hors + dt; const perdu = lieu.o ? !fait && c.v !== 1 && (hors > 40 || P.every(q => q.y < sort - 21 && !(q.siege >= 0))) : P.every(q => q.y < y - 16 && q.siege < 0 && !(q.vol > 0)); bas = perdu ? bas + dt : 0; if (bas > .8) { lancer(); A.note('Raté, on recommence !', 1800); } } };
}
