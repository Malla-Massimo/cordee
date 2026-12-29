# Cordée : installer le jeu sur un serveur

Il faut Docker avec Docker Compose. Rien d'autre.

1. Décompresser `cordee.zip` sur le serveur, puis entrer dans le dossier `cordee`.
2. Lancer `docker compose up -d --build`.
3. Ouvrir `http://ADRESSE-DU-SERVEUR:3000`.

Pour jouer : bouton **En ligne**, un nom, **Créer une cordée**, puis **Copier le lien d'invitation**.

## À savoir
- **Changer de port** : dans `docker-compose.yml`, remplacer `"3000:8080"` par `"80:8080"` par exemple.
- **Nombre de parties** : `MAX_SALLES` (30 par défaut).
- **Reprendre plus tard** : une cordée que tout le monde a quittée garde sa hauteur 6 heures (`GARDE_HEURES`). Il suffit de revenir avec le même code.
- **Mettre à jour** : remplacer les fichiers, puis relancer la commande de l'étape 2. Les parties en cours sont perdues.
- **Vérifier que ça tourne** : `http://ADRESSE:3000/sante` répond `{"cordee":true,...}`.
- **Aucune donnée n'est enregistrée** : pas de base de données, pas de volume.

## Derrière un nom de domaine (HTTPS)
Le jeu utilise un WebSocket sur `/ws`, que le proxy doit laisser passer. Avec Caddy :

    jeu.exemple.fr {
        reverse_proxy localhost:3000
    }

Avec nginx :

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 120s;
    }

Le bouton « Copier le lien » a besoin du HTTPS. Sans HTTPS, le lien s'affiche à l'écran pour être recopié.

## Contenu
- `maquette/` : le jeu dans le navigateur (`sim.js` est la physique, partagée avec le serveur).
- `serveur/` : les parties en ligne.
- Bibliothèques : three.js (MIT), N8AO (CC0), ws (MIT).
