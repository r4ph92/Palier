# Essai terrain au Cégep de Sorel-Tracy

Le portable sert l'API et l'app sur le partage de connexion d'un téléphone ; les téléphones d'essai le rejoignent. Guidage au GPS, question « Êtes-vous bien en … ? » par balise (décision 064).

## La veille

1. Installer le build de développement sur chaque téléphone d'essai (Xcode, équipe de développement, téléphone branché) : dans `apps/mobile`, `npx expo run:ios --device`.
2. Programmer les balises : UUID `7B8098B8-9525-4406-AB73-4ABD2095EDC3`, major 4.

   | Balise | Emplacement | Minor |
   |---|---|---|
   | 1 | bout sud de la double rangée ouest (B) | 2 |
   | 2 | bout sud de la double rangée du milieu, avec l'arbre (C) | 3 |
   | 3 | double rangée est (D), quelques places avant le bout sud | 4 |
   | Sortie | ouverture nord-ouest | 0 |

## Sur place

1. Base de données démarrée, puis `npm run db:migrate` et `npm run seed --workspace @palier/api`. Le réensemencement déconnecte tout le monde : le faire avant les connexions.
2. Brancher le portable sur le partage de connexion, puis `npm run field-test`. La commande affiche l'adresse de l'API et celle de la console des bornes.
3. Sur chaque téléphone d'essai : rejoindre le même partage, ouvrir Palier, choisir le serveur affiché par la commande (port 8081), se connecter avec Apple ou Google, accepter l'avis, ajouter une plaque. La « Connexion de test » n'apparaît pas : elle ne répond qu'au portable lui-même.
4. Une fois tout le monde connecté, sur le portable : `npm run seed:simulated-cards --workspace @palier/api`. Chaque conducteur sans carte reçoit la carte simulée 4242.

## Pendant l'essai

- Le conducteur scanne le QR d'Entrée Cégep (`docs/demo-console.md`), puis appuie sur « Entrer ».
- Pas de barrière : dans les 60 s, une autre personne ouvre la console des bornes sur son téléphone, colle la clé d'Entrée Cégep et appuie sur « Véhicule sur la boucle d'armement » puis « Boucle d'entrée fermée ». Sinon l'entrée est annulée.
- Seules 18 places sont libres, toutes à portée d'une balise : B-1 à B-6, C-1 à C-6, D-3 à D-8. Les numéros partent du bout sud.
- La question « Êtes-vous bien en … ? » s'affiche dans l'app quand le téléphone voit la balise de l'allée de sa place, application ouverte.

## Limites connues

- Portée du partage : quelques dizaines de mètres. Garer le portable près du bout sud, où sont les places libres. Loin du portable, l'app perd l'API ; elle renvoie ses signaux au retour du réseau.
- Le plan est estimé à partir d'OSM et d'une photo : les places dessinées peuvent être décalées de quelques mètres. Se fier au numéro compté depuis le bout de la rangée.
- La carte satellite vient d'Apple Plans : le partage de connexion doit avoir des données cellulaires.
