// À relancer après chaque changement dans maquette/level.js : cherche une tour qui se construit, et note les tirages pour ne plus chercher.
import fs from 'node:fs'; import { build } from '../maquette/level.js';
const f = new URL('../maquette/level.js', import.meta.url), l = build(undefined, null), s = fs.readFileSync(f, 'utf8');
fs.writeFileSync(f, s.replace(/\/\*PISTES\*\/.*?\/\*FIN\*\//, () => `/*PISTES*/${JSON.stringify(l.pistes)}/*FIN*/`)); console.log(l.route.length + ' plateformes, ' + l.haut + ' m');
