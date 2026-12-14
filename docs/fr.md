# iotty

Pilotez vos interrupteurs, prises et volets iotty depuis Gladys, via le cloud iotty.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **iotty** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

1. Ouvrez l'onglet **Configuration** de l'intégration.
2. Saisissez l'**identifiant client OAuth** et le **secret client** fournis par iotty, puis enregistrez.
3. Cliquez sur **Connecter** à côté de _Compte iotty_ et identifiez-vous avec votre compte iotty.
4. Réglez si besoin l'**intervalle de rafraîchissement** (60 s minimum). **Tester la connexion** vérifie la liaison.

L'intégration passe uniquement par le cloud iotty : une connexion Internet est nécessaire.

## Utilisation

Ouvrez l'onglet **Découverte** : les interrupteurs, prises et volets de votre compte iotty sont listés, prêts à être ajoutés.

- **Interrupteurs et prises** : allumer/éteindre.
- **Volets** : ouvrir, fermer, arrêter, et une position d'ouverture de 0 (fermé) à 100 (ouvert).

Les états sont lus dans le cloud à l'intervalle de rafraîchissement : un changement fait au mur ou dans l'application iotty apparaît à la lecture suivante.

## Scènes et tableaux de bord

- **Déclencheurs** : _Interrupteur ou prise modifié_ (nouvel état allumé/éteint) et _Mouvement de volet_ (ouverture, fermeture, arrêt, avec la position).
- **Actions** : _Rafraîchir les appareils iotty_, _Arrêter un volet_ et _Placer un volet à une position_.
- **Widget** : _Appareils iotty_ affiche l'état de chaque appareil et un bouton de rafraîchissement.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-iotty/issues).
