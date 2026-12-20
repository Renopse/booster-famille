# Booster Famille

Jeu de cartes-souvenirs pour la famille : boosters, collection, mini-jeux, duels, marché et échanges.
Il tourne sur GitHub Pages ; les collections sont gardées dans Firebase (gratuit). Pas besoin de compte Claude.

## Connexion des joueurs

- Première visite : **prénom**, **code famille** et un **code à 4 chiffres** choisi par la personne.
- Le téléphone ou l'ordinateur s'en souvient : on arrive directement dans le jeu ensuite.
- Sur un autre appareil : prénom + code à 4 chiffres.
- Code oublié : dans la console Firebase, Firestore, collection `comptes`, supprime le document du prénom.
  La personne se réinscrit avec le même prénom et retrouve sa collection.

## Mise en place (une seule fois, environ 5 minutes)

1. Va sur https://console.firebase.google.com, clique **Créer un projet** (Google Analytics inutile).
2. Dans le projet : **Créer > Firestore Database > Créer une base de données**, région `eur3 (europe-west)`, mode **production**.
3. Onglet **Règles** de Firestore : colle le contenu de `firestore.rules`, puis **Publier**.
4. Roue crantée **Paramètres du projet > Vos applications > icône Web `</>`** : donne un nom, ne coche pas Hosting, valide.
   Firebase affiche un bloc `firebaseConfig = { apiKey: ..., ... }`.
5. Copie ces valeurs dans `config.js` (champs `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`).
6. Dans `config.js`, choisis le **code famille** et mets ton prénom dans `admins` (pour régler les raretés).
7. Sur GitHub : **Settings > Pages > Source : Deploy from a branch**, branche `main`, dossier `/ (root)`.
   Le jeu sera à l'adresse `https://<ton-pseudo>.github.io/<nom-du-dépôt>/`.

## À savoir

- La clé `apiKey` de Firebase n'est pas un secret : elle peut être publique.
- Les règles laissent lire et écrire toute personne qui a l'adresse du jeu. C'est suffisant pour un jeu de famille,
  pas pour des données sensibles. Firebase enverra des e-mails d'avertissement à ce sujet : tu peux les ignorer.
- Les photos du dossier `famileo/` sont visibles par quiconque connaît l'adresse du site si le dépôt est public.

## Passer de l'ancienne version (artefact Claude) au site

Dans l'ancienne version : **Profil > Copier mon code de transfert**.
Sur le site : **Profil > Code de transfert > Récupérer ma collection** (une seule fois par joueur).
