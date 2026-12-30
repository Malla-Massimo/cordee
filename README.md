# Cordée

Jeu d'escalade en 3D dans le navigateur : 2 à 8 grimpeurs enchaînés montent une tour de papier de 3000 m, à travers dix thèmes. Lasers, blocs qui tournent, treillis d'os, soufflerie, canon, trampolines géants, et des trajets en voiture ou en train. Chaque partie a sa propre tour, tirée au sort : l'ordre des thèmes, le chemin, les épreuves et les routes changent. Tout en haut : les stats de la montée, puis tout le monde est détaché et se tape dessus à la batte, le dernier debout gagne une couronne. Pas de point de reprise : après une chute, on remonte de là où l'on est tombé.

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

Pour rejouer une tour précise en solo, ajouter `?tour=1234` à l'adresse. Son numéro est affiché dans les réglages.

Pour l'essayer dans le Hub sans Docker, depuis le dossier du Hub : `npm run essayer -- ../cordee http://localhost:3000`.

## Comment c'est rangé

- `maquette/` : la page du jeu. `sim.js` (physique) et `level.js` (tour) servent aussi au serveur.
- `maquette/engins.js` : voiture, train, canon, lasers. `maquette/dessins.js` : leur apparence.
- `maquette/epreuves.js` : grues, ventilos flottants, grande roue, rouages, bascules… `maquette/decors.js` : leur apparence.
- `maquette/nouveaux.js` : pont-levis, tapis volant, chemin de mémoire, blocs bicolores, rafales, aimants. `maquette/decors2.js` : leur apparence.
- `maquette/finale.js` : la fin de partie. Il compte les stats pendant la montée, puis enlève les chaînes et arbitre la bagarre à la batte. `maquette/fete.js` : son affichage, avec les feux d'artifice et le podium.
- `maquette/son.js` : écoute la partie et décide quoi faire entendre. `maquette/bruits.js` : les bruitages. `maquette/musiques.js` : une musique par thème. Tout est calculé, il n'y a aucun fichier son.
- `serveur/tours.js` : prépare les tours des prochaines parties dans un fil à part.
- `serveur/` : les parties en ligne. Le serveur décide de tout, les joueurs n'envoient que leurs touches.
- `test/` : les contrôles du serveur et des épreuves.

Si quelqu'un perd la connexion, sa place l'attend 20 secondes. Après, il revient à côté des autres. Une cordée que tout le monde a quittée garde sa hauteur 6 heures.

Licences : three.js et ws (MIT), N8AO (CC0), polices Dela Gothic One et Figtree (SIL OFL).

## L'atelier

Ajoute `?atelier` à l'adresse du jeu pour essayer chaque mécanique seule : on la choisit dans la liste, on la recommence avec Entrée, on la valide ou on la note « à revoir ».
