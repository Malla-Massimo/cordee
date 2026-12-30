// Les tours tirées au sort. Un fil à part les plie d'avance, pour que les parties en cours ne s'arrêtent jamais.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { build, nouvelle } from '../maquette/level.js';
if (!isMainThread) parentPort.on('message', g => parentPort.postMessage(build(g)));
const PRET = [], AVANCE = 2; let fil = null, attente = 0;
const commander = () => {
  if (!fil) { fil = new Worker(new URL(import.meta.url)); fil.on('message', l => { attente--; PRET.push(l); }); fil.on('error', e => { console.error('Le fil des tours est tombé :', e.message); fil = null; attente = 0; }); fil.unref(); }
  while (PRET.length + attente < AVANCE) { attente++; fil.postMessage(nouvelle()); }
};
// Une tour neuve : la première prête, sinon on la plie tout de suite.
export function tour() { const l = PRET.shift() || build(nouvelle()); commander(); return l; }
export const preparer = () => { if (isMainThread) commander(); };
