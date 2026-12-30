// La difficulté d'une étape : 0 pendant les 100 premiers mètres (on apprend), puis tout de suite plus de la moitié, et le maximum à 800 m.
export const dur = e => e < 4 ? 0 : Math.min(1, .55 + .45 * (e - 4) / 28);
