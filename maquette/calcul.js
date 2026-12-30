// Sinus, cosinus et compagnie, calculés seulement avec + - * / et la racine carrée.
// Ceux du navigateur changent au dernier chiffre d'un moteur à l'autre : la tour, tirée au sort avec, ne serait pas la même chez tout le monde.
const M = globalThis.Math, PI = 3.141592653589793;
function sin(x) { let k = M.floor(x / PI + .5); x -= k * PI; const y = x * x; let s = 0; for (let n = 21; n > 1; n -= 2) s = (1 + s) * -y / (n * (n - 1)); s = x * (1 + s); return k % 2 ? -s : s; }
const cos = x => sin(x + PI / 2);
function atan(x) { if (x < 0) return -atan(-x); if (x > 1) return PI / 2 - atan(1 / x); for (let i = 0; i < 2; i++) x = x / (1 + M.sqrt(1 + x * x)); const y = x * x; let s = 0; for (let n = 21; n > 0; n -= 2) s = 1 / n - y * s; return 4 * x * s; }
const atan2 = (y, x) => x > 0 ? atan(y / x) : x < 0 ? atan(y / x) + (y < 0 ? -PI : PI) : y > 0 ? PI / 2 : y < 0 ? -PI / 2 : 0;
const hypot = (...a) => { let s = 0; for (const v of a) s += v * v; return M.sqrt(s); };
export const Calcul = { PI, sin, cos, atan2, hypot, sqrt: M.sqrt, abs: M.abs, floor: M.floor, round: M.round, sign: M.sign, min: M.min, max: M.max };
