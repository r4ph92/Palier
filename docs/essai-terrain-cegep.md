# Essai terrain au Cégep de Sorel-Tracy

Démonstration avec un seul Mac et un seul iPhone. Le Mac sert l'API et l'app sur un partage de connexion ; l'iPhone utilise le build de développement de Palier.

Un agent peut suivre ce fichier tel quel : les commandes partent de la racine du dépôt, et chaque étape dit comment vérifier qu'elle a réussi. Guidage au GPS, question « Êtes-vous bien en … ? » par balise : voir la décision 064.

## 1. Préparer le Mac (la veille, sur n'importe quel réseau)

1. Arrêter toute API ou Metro Palier déjà lancée sur ce Mac : les ports 3000 et 8081 doivent être libres.
   - Vérifier : `lsof -i :3000 -i :8081` n'affiche rien.
2. Prendre `main` à jour :
   ```bash
   git checkout main && git pull && npm install
   ```
   - Vérifier : `git log --oneline -1` montre « Merge pull request #317 » ou un commit plus récent.
3. Fichiers `.env` : `apps/api/.env` et `apps/mobile/.env` doivent exister. S'il en manque un, le copier depuis le `.env.example` voisin. Garder le `DATABASE_URL` déjà en place.
4. Base de données :
   ```bash
   docker compose up -d --wait
   npm run db:migrate
   npm run seed --workspace @palier/api
   ```
   Le seed déconnecte tous les comptes : le relancer seulement avant les connexions de l'étape 3.
5. Vérifier le parking du Cégep :
   ```bash
   docker compose exec -T postgres psql -U palier -d palier -Atc "select name from gate where id='00000000-0000-4000-8000-000000000706'; select count(*) from spot where lot_id='00000000-0000-4000-8000-000000000204' and state='AVAILABLE'; select beacon_major from parking_lot where id='00000000-0000-4000-8000-000000000204';"
   ```
   Résultat attendu, une valeur par ligne : `Entrée Cégep`, `18`, `4`.
6. Gate statique : `npm run gate` doit passer.

## 2. Préparer l'iPhone (la veille)

1. Installer le build de développement de Palier, s'il n'y est pas déjà. Brancher l'iPhone, puis dans `apps/mobile` : `npx expo run:ios --device`. Il faut Xcode et une équipe de développement Apple. `main` n'a pas de nouveau code natif : un build de développement déjà installé convient.
2. Dans Réglages, pour Palier : Localisation sur « Toujours », Bluetooth et Notifications permis.
3. Programmer les 4 balises : UUID `7B8098B8-9525-4406-AB73-4ABD2095EDC3`, major `4`.

   | Balise | Emplacement | Minor |
   |---|---|---|
   | 1 | bout sud de la double rangée ouest (B) | 2 |
   | 2 | bout sud de la double rangée du milieu, avec l'arbre (C) | 3 |
   | 3 | double rangée est (D), quelques places avant le bout sud | 4 |
   | Sortie | ouverture nord-ouest | 0 |

4. Imprimer le QR d'Entrée Cégep, d'au moins 5 cm de large. Il encode ce lien :
   `https://palier.app/q/palier1.00000000-0000-4000-8000-000000000706.Nbww7PNv6lpr_mzenNu9xzHmvxu5lBPKPhVW83-E8so`

   Ce QR reste le même après chaque seed. Aucun QR de sortie : la sortie se fait par la balise nord-ouest.

## 3. Sur place

1. Activer le partage de connexion d'un téléphone et y brancher le Mac **et** l'iPhone de démo. Le plan est dessiné par l'app : aucune donnée cellulaire n'est nécessaire.
2. Sur le Mac, à la racine du dépôt :
   ```bash
   npm run field-test
   ```
   - La commande affiche l'adresse de l'API (`http://<adresse>:3000`) et celle de la console des bornes (`http://<adresse>:3000/demo/console`).
   - Elle prend l'adresse Wi-Fi du Mac (`en0`). Si elle n'en trouve pas, ou n'affiche pas la bonne, la passer à la main : `npm run field-test -- <adresse>`.
   - Elle doit rester ouverte pendant toute la démo.
   - Vérifier : `curl -s -o /dev/null -w '%{http_code}' http://<adresse>:3000/demo/console` répond `200`.
3. Sur l'iPhone :
   1. Ouvrir Palier. Dans la liste des serveurs du build de développement, choisir `http://<adresse>:8081`. Si l'app est déjà ouverte sur un autre serveur, secouer l'iPhone, puis choisir « Go home ».
   2. Se connecter avec Apple ou Google. La « Connexion de test » n'apparaît pas : elle ne répond qu'au Mac lui-même.
   3. Accepter l'avis, puis ajouter une plaque.
4. Sur le Mac, donner la carte simulée 4242 :
   ```bash
   npm run seed:simulated-cards --workspace @palier/api
   ```
   La commande doit nommer le courriel du compte qui vient de se connecter.
5. Vérifier les balises : sur l'iPhone, ouvrir « Compte → Développeur → Diagnostic balises », puis s'approcher de chaque balise. Chacune doit apparaître avec son minor.
6. Ouvrir la console des bornes dans Safari sur le Mac, à `http://localhost:3000/demo/console`. Coller la clé d'Entrée Cégep, `LjiaAvlxYdhgfXfnFBGmk1lhdwFoFozNFxchgICM7GA`. La console signale alors la borne comme en ligne toute seule.

## 4. Déroulé de la démo

1. Dans Palier, onglet « Scanner », scanner le QR imprimé. Ne pas utiliser l'app Appareil photo : elle ouvrirait palier.app sur Internet, qui ne connaît pas cette borne.
2. Appuyer sur « Entrer ».
3. Dans les 60 s, sur la console du Mac : appuyer sur « Véhicule sur la boucle d'armement », puis sur « Boucle d'entrée fermée ». Sans cela, l'entrée est annulée.
4. L'app montre la place attribuée sur un plan du stationnement, avec un point bleu à la position GPS et le trajet depuis l'entrée sud-ouest. Les 18 places libres sont toutes près d'une balise : B-1 à B-6, C-1 à C-6, D-3 à D-8. Les numéros partent du bout sud de chaque rangée.
5. Se garer, **app ouverte à l'écran**. Quand l'iPhone voit la balise de l'allée de la place, l'app demande « Êtes-vous bien en B-5 ? » (avec le numéro de la place). « Oui » marque la visite comme garée. Téléphone verrouillé, rien ne s'affiche ; le conducteur reçoit plutôt « Garé en … » en s'éloignant de la voiture.
6. Sortie : passer devant la balise nord-ouest (minor 0). Le Mac doit être à portée du partage pour recevoir la sortie. Sinon, l'app l'envoie en revenant à portée.

Pour refaire la démo avec un parking neuf : arrêter `npm run field-test`, puis relancer le seed, puis reprendre à l'étape 3.2. Il faut alors se reconnecter et redonner la carte.

## Dépannage

| Symptôme | Cause | Correction |
|---|---|---|
| « QR non reconnu » | L'iPhone parle à un autre serveur, ou la base n'a pas le Cégep | Choisir `http://<adresse>:8081` du Mac sur l'iPhone ; refaire les étapes 1.4 et 1.5 |
| Connexion impossible | L'iPhone n'est pas sur le même réseau que le Mac, ou l'adresse a changé | Relancer `npm run field-test` sur le réseau actuel ; rechoisir le serveur |
| Paiement refusé à l'entrée | Le compte n'a pas de carte | Étape 3.4 |
| Entrée annulée | La boucle n'a pas été signalée dans les 60 s | Étape 4.3, plus vite |
| Aucune question à la place | App pas à l'écran, balise hors de portée, ou balise d'une autre allée | Diagnostic balises (étape 3.5) ; garder l'app ouverte |

## Limites connues

- **Portée du partage :** quelques dizaines de mètres. Garer le Mac près du bout sud, où sont les places libres. Loin du Mac, l'app perd l'API ; elle renvoie ses signaux au retour du réseau.
- **Précision du plan :** il est estimé à partir d'OSM et d'une photo, et les places dessinées peuvent être décalées de quelques mètres. Se fier au numéro compté depuis le bout de la rangée.
- **À ne pas faire :** ne pas lancer le seed contre une base distante (il refuse), ni déployer sur palier.app pour cet essai.
