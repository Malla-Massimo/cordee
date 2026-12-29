# Cordée

Jeu d'escalade en 3D dans le navigateur : 2 à 8 grimpeurs enchaînés montent une tour de papier de 3000 m, à travers dix thèmes. Pas de point de reprise, on peut retomber jusqu'en bas.

## Le mettre sur le Hub

Dans [le Hub](https://github.com/KevinJordil/hub) : « Admin », « Gérer les jeux », coller l'adresse de ce dépôt, puis « Ajouter ce jeu ». Si le dépôt est privé, le compte GitHub du serveur doit y avoir accès.

Le maître du salon choisit la hauteur à grimper, le départ et la longueur de chaîne. La fiche est dans `hub/jeu.json`, l'image dans `hub/vignette.webp`.

## Le lancer seul

```sh
npm ci
npm test
npm start      # http://localhost:3000
```

Sur un serveur sans le Hub : voir [LISEZMOI.md](LISEZMOI.md).

Pour l'essayer dans le Hub sans Docker, depuis le dossier du Hub : `npm run essayer -- ../cordee http://localhost:3000`.

## Comment c'est rangé

- `maquette/` : la page du jeu. `sim.js` (physique) et `level.js` (tour) servent aussi au serveur.
- `serveur/` : les parties en ligne. Le serveur décide de tout, les joueurs n'envoient que leurs touches.
- `test/` : les contrôles du serveur.

Si quelqu'un perd la connexion, sa place l'attend 20 secondes. Après, il revient à côté des autres. Une cordée que tout le monde a quittée garde sa hauteur 6 heures.

Licences : three.js et ws (MIT), N8AO (CC0), polices Dela Gothic One et Figtree (SIL OFL).
