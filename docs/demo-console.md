# Console de démonstration

La console joue le contrôleur d'une barrière et ses boucles (D13). Chaque
bouton envoie un vrai passage à l'API, qui met à jour le compteur de véhicules
du parking ; l'app affiche ensuite les places libres recalculées.

## Activer le mode démo

La console n'existe que si `DEMO_MODE=true` dans la configuration de l'API
(`apps/api/.env`, déjà présent dans `.env.example`). Toute autre valeur que
`true` ou `false` empêche le serveur de démarrer. Au démarrage en mode démo,
l'API journalise un avertissement. Sans mode démo, `/demo/console` répond 404.

```
npm run start --workspace @palier/api       # avec DEMO_MODE=true dans apps/api/.env
open http://localhost:3000/demo/console
```

## Clés d'appareil semées

Clés de développement seulement (`apps/api/src/seed/fixtures/gates.ts`) ; la
base n'en garde que l'empreinte SHA-256. `npm run seed --workspace @palier/api`
les recrée et remet le compteur à 0.

| Barrière | Parking | Sens | Clé |
|---|---|---|---|
| Entrée Démo | Parking Démo | entrée | `gkXGrHor9PJGFGYu4xrNZ5nMkid18rTHXBmuCuI63as` |
| Sortie Démo | Parking Démo | sortie | `Vlsp0SpmrjrASkf5BViukfAHhaqATVEuKnksWh1tcOw` |
| Entrée Roy | Garage Roy (hors ligne) | entrée | `qwWc90SgLYX15MzN2UBX8lSQA-hKBlaqbIG9v--98tM` |
| Entrée Paliers | Parking Test Paliers | entrée | `sC_lGeu2tZI7I7wrV2XOaNkKqo8r45zbvGOIROUKCPo` |
| Sortie Paliers | Parking Test Paliers | sortie | `CHZWCLzFHXiJ3AnqWnp_hC9M8uMpdr5ier9VvdLQZC0` |
| Entrée Cégep | Cégep de Sorel-Tracy | entrée | `LjiaAvlxYdhgfXfnFBGmk1lhdwFoFozNFxchgICM7GA` |
| Sortie Cégep | Cégep de Sorel-Tracy | sortie | `05deKNe8gO6dX6LXukHOxJI4lsJizVyWvdpAT5HotH0` |
| Entrée Démo, clé **révoquée** | Parking Démo | entrée | `L-xYpKfzUH4NHKxi_r6EKJbBXOIiYvhbawTSt34sgRs` |

## QR des bornes semées

Le contenu de chaque QR imprimé, à coller dans l'onglet « Scanner » de l'app
(champ « Contenu du QR ») tant que la caméra n'existe pas (#45). Les secrets sont
fixes dans `apps/api/src/seed/fixtures/gates.ts`, donc ces liens ne changent pas
d'un seed à l'autre ; `npm run seed --workspace @palier/api` les affiche aussi.
Ne régénérez ni la clé ni le secret du QR d'Entrée Démo et de Sortie Démo depuis
la page « Bornes et QR » : ces liens et la console cesseraient de fonctionner
jusqu'au prochain seed.

| Borne | Contenu du QR | Réponse attendue |
|---|---|---|
| Entrée Démo | `https://palier.app/q/palier1.00000000-0000-4000-8000-000000000701.-Un39K4J0Of87m3s0GAvLuA4iU_WHFQcti4imXHXk6s` | place attribuée, « Barrière ouverte » |
| Sortie Démo | `https://palier.app/q/palier1.00000000-0000-4000-8000-000000000702.5zM0Mh2G5z5103ZlWxTZQpV74SzJzqo4FatczcMHJQ0` | « Ce QR n’est pas une borne d’entrée » |
| Entrée Roy | `https://palier.app/q/palier1.00000000-0000-4000-8000-000000000703.58pH8pV4hMitS9Lj679T9Tw5EDVtxcUQ2aQDqVATUXY` | « Ce parking n’est pas en service » |
| Entrée Paliers | `https://palier.app/q/palier1.00000000-0000-4000-8000-000000000704.nHu8OtBJ2awuTSpBtG713O3Lk8dum-XYZT9gUpmE9P8` | place attribuée à Parking Test Paliers, « Barrière ouverte » |
| Sortie Paliers | `https://palier.app/q/palier1.00000000-0000-4000-8000-000000000705.1z22lIAjzBUjC7L0UvrXdGsbbAFuYvsUsFXyoIRUw-I` | « Ce QR n’est pas une borne d’entrée » |
| Entrée Cégep | `https://palier.app/q/palier1.00000000-0000-4000-8000-000000000706.Nbww7PNv6lpr_mzenNu9xzHmvxu5lBPKPhVW83-E8so` | place attribuée au Cégep de Sorel-Tracy, « Barrière ouverte », carte GPS (064) |
| Sortie Cégep | `https://palier.app/q/palier1.00000000-0000-4000-8000-000000000707.Vnqz80JVLeEPpvBu0OQIWf4YgU_abAsZZLqM1Mu9XqY` | « Ce QR n’est pas une borne d’entrée » |

L'entrée exige `STRIPE_SECRET_KEY` (clé `sk_test_`) dans `apps/api/.env`, puis
un seed, pour que les conducteurs aient une carte ; sans clé, l'entrée répond
503 et l'app affiche « Palier ne répond pas, réessayez dans un instant » à
l'étape du paiement. `DEMO_OPERATOR_STRIPE_ACCOUNT_ID` (`acct_…`, facultatif) dirige l'autorisation vers le compte connecté de test de
Stationnements Lavoie ; sans lui, elle reste sur la plateforme (mode démo
seulement). Une entrée par conducteur et par seed : la deuxième répond « Vous
avez déjà une entrée en cours ».

## Sortie par lecteur de plaque ou de transpondeur (#52)

Sortie Démo est semée avec un lecteur de plaque (`exit_id_kind = 'ANPR'`). Pour
essayer le transpondeur, ajouter un transpondeur au véhicule (Compte >
Véhicules > Modifier > « Transpondeur (facultatif) »), puis changer le lecteur :

```
update gate set exit_id_kind = 'RFID' where name = 'Sortie Démo';
```

Coller la clé de Sortie Démo, écrire la plaque (« abc123 », casse et espaces
sans importance) ou le transpondeur (« T-0042 ») dans « Plaque lue » et appuyer
sur « Envoyer la lecture ». Pour un conducteur dans le parking, la capture se
fait, la barrière s'ouvre (« Ouverture commandée ») et le reçu apparaît dans
Compte > Reçus. Sans session ouverte pour cette plaque, ou avec deux, la console
affiche « Aucune session — repli sur l'app » et rien n'est capturé.

## Sortie par la balise de sortie (#49)

Sans lecteur, la sortie se fait quand l'app d'un conducteur voit la balise de la
voie de sortie **et** que la console signale un véhicule à la sortie, dans les 60
secondes l'un de l'autre, dans l'ordre qu'on veut.

1. Julie est dans le parking. Coller la clé de Sortie Démo dans la console.
2. Dans l'app, Compte > Développeur > « Signaux simulés » : « Voie de sortie
   (minor 0) » (l'app signale la balise).
3. Dans la console, « Véhicule à la sortie » : « Ouverture commandée par la balise
   de sortie. » ; l'app affiche le reçu sans toucher, et l'historique l'identifie
   par balise (`exit_identification = 'BEACON'`).
4. Dans l'autre ordre (console d'abord, puis le signal de l'app), le résultat est
   le même.
5. Deux conducteurs (deux appareils) qui signalent la balise : la console répond
   « Deux apps ont signalé la balise : repli sur « Ouvrir » dans l'app. », rien
   n'est capturé, et les deux apps affichent « Touchez « Ouvrir » pour sortir ».
6. Un signal de balise sans véhicule (un piéton), ou plus de 60 s entre les deux :
   rien ne se passe.

## Temps de présence (#77)

1. Coller la clé d'Entrée Démo dans la console, appuyer sur « Véhicule sur la boucle
   d'armement » (« Boucle armée à 14 h 05 », à la minute comme « Barrière vérifiée à … »), attendre quelques secondes, puis sur
   « Boucle d'entrée fermée ».
2. À une sortie, « Véhicule à la sortie » arme la boucle ; « Boucle de sortie fermée »
   envoie ensuite le passage avec son armement.
3. Sophie ouvre « Équipement » : sous l'état de la barrière, « Temps de présence moyen
   (7 jours) : 9,0 s ». Un passage sans armement (ou rejoué après une panne) n'y compte pas.

Décision : `docs/decisions/044`.

## Utiliser la console

1. Coller une clé dans « Clé d'appareil ». La clé ne quitte jamais la page :
   ni URL, ni stockage du navigateur. Seule la langue choisie est mémorisée
   (`localStorage`), pour qu'un rechargement garde l'anglais.
2. Appuyer sur « Boucle d'entrée fermée » ou « Boucle de sortie fermée ». Au
   premier appui, la console identifie la barrière (`GET /v1/gates/me`), affiche
   son nom, son sens et son parking, puis désactive le bouton de l'autre sens.
3. Chaque passage enregistré s'ajoute à la liste avec son heure et le nombre de
   véhicules dans le parking. Tirer la liste de l'app vers le bas pour voir les
   places libres.
4. Dès qu'une clé bien formée est saisie, la console demande chaque seconde les
   commandes de sa barrière : chaque entrée admise par l'app s'affiche sous
   « Commandes » (« Ouverture commandée · 18 h 02 »), la plus récente en haut.

5. La console envoie aussi un signal de vie (`POST /v1/gates/:id/heartbeat`) dès
   qu'une clé bien formée est saisie, au retour en ligne, puis toutes les 30 s. Le
   tableau de bord montre la borne « En ligne » ; sans signal depuis plus de 2 minutes,
   elle est « Muette » et refuse les entrées (décision 036). Une fois qu'Entrée Démo a
   battu, il faut donc garder la console ouverte pour les entrées suivantes. Un onglet
   caché ralentit les minuteries à environ une fois par minute, ce qui reste sous les
   2 minutes. Sur 401 ou 403, les signaux s'arrêtent jusqu'à la prochaine saisie de la clé.
6. « Passage de test » (`POST /v1/gates/:id/test-passage`) marque la borne vérifiée
   pour la mise en ligne du parking (décision 041), sans compter de véhicule ni
   ouvrir de session. Palier l'accepte seulement si la borne a battu dans les 2
   dernières minutes ; sinon « Palier n'a reçu aucun signal de cette barrière depuis
   2 minutes. » Un changement de câblage, d'adresse ou de boucles de la borne, ou une
   nouvelle clé d'appareil, efface la vérification : refaire le passage de test.

Messages : « Clé d'appareil refusée » (clé inconnue ou révoquée, ou clé que
l'en-tête ne peut pas porter : espace, accent, plus de 512 caractères),
« Accès refusé pour cette barrière » (403), « Cette barrière n'a pas de
boucles. » (409), « Impossible de joindre Palier. » (API arrêtée). Chaque refus
dit quoi faire ensuite. Le bouton « English » passe toute la page en anglais.

Comportements de saisie :

- La console ne vérifie plus la forme de la clé : toute clé que l'en-tête peut porter
  part vers Palier, qui répond 401 si elle est fausse. Une clé collée est identifiée
  après une pause de 400 ms dans la saisie ; une clé refusée l'affiche sans appui,
  marque le champ `aria-invalid` et le relie au message. La saisie efface les deux.
- Le champ de clé reste modifiable pendant un envoi : coller la clé de Sortie Démo
  pendant un appui sur Entrée affiche l'identité de Sortie Démo et active son bouton ;
  la réponse tardive ne change ni l'identité ni le message, mais un passage compté
  par le serveur reste dans la liste.
- Un appui sur la mauvaise boucle nomme le bon bouton et lui donne le focus.
- « Envoi… » remplace le message avant chaque réponse, puis « Passage enregistré à
  14:03:12 · 12 véhicules dans le parking » : le message change donc à chaque passage,
  même identique au précédent, et le lecteur d'écran l'annonce à nouveau.

## Hors ligne (#12)

Le bouton « Hors ligne » joue un contrôleur qui a perdu le contact avec Palier.

1. Avec une clé saisie, appuyer sur « Hors ligne ». La console identifie d'abord la
   barrière (encore en ligne), puis n'envoie plus rien : la clé se verrouille, le
   lecteur, la boucle d'armement et l'interrogation des commandes sont suspendus.
2. À une entrée, la console affiche « Hors service — entrée refusée aux usagers
   Palier » ; à une sortie, « Sortie ouverte sans condition ». Chaque appui sur la
   boucle de la barrière s'ajoute à « N passages en attente », avec son heure.
   Le compteur de l'app ne bouge pas.
3. Appuyer de nouveau sur « Hors ligne » : la console rejoue la file (lots de 500,
   `POST /v1/gates/:id/passages/replay`) avec les heures d'origine. Elle affiche
   « 2 passages rejoués · 3 véhicules dans le parking » et « 0 passage en attente ».
   Rejouer deux fois le même lot ne change le compteur qu'une fois.
4. Si Palier est injoignable ou répond 5xx, la file reste en attente : appuyer de
   nouveau pour réessayer. Si Palier refuse le lot (400, 401, 403, 409) ou si la
   clé est celle d'une autre barrière, « Vider la file » abandonne les passages et
   remet la console en ligne.
5. La file est gardée dans `sessionStorage` (jamais la clé) : après un rechargement
   la console redémarre hors ligne avec sa file (les boucles de la barrière
   continuent de compter) ; saisir la clé de la même barrière puis appuyer sur
   « Hors ligne » rejoue la file. Tant que la clé manque ou est refusée, la console
   le dit et ne rejoue rien. Si la file est bloquée, les boucles sont désactivées et
   la raison reste affichée jusqu'à « Vider la file ». Fermer l'onglet l'efface ; le navigateur prévient avant
   de quitter la page tant que des passages attendent.

Un passage de plus de 7 jours est refusé (400 `CLOSED_AT_TOO_OLD`) et bloque tout le
lot : voir la décision 031.

## Scénarios

- **Entrée par QR** : clé d'Entrée Démo dans la console ; Julie colle le QR
  d'Entrée Démo dans « Scanner » : l'app affiche « Votre place : A-1 · Palier P1
  · Allée A » et « Barrière ouverte », la console « Ouverture commandée », et
  Parking Démo passe à 9 places libres (place attribuée).
- **Entrée** : clé d'Entrée Démo, une entrée : l'app passe de 10 à 9 places libres.
- **Sortie** : clé de Sortie Démo, une sortie : retour à 10.
- **Complet** : 10 entrées : l'app affiche « Complet ». 12 entrées : toujours
  « Complet », jamais de nombre négatif (places affichées =
  `min(capacité − véhicules, places libres)`, plancher 0).
- **Clé refusée** : une clé quelconque ou la clé révoquée : « Clé d'appareil
  refusée », le compteur ne bouge pas.
- **Entrée annulée sans passage** (#39) : sans clé Stripe, l'entrée par l'app
  répond 503 ; on crée donc la session de Julie et sa commande d'ouverture en SQL,
  avec une `issued_at` reculée de `ago` secondes (base de la voie à adapter) :

  ```
  docker exec -i palier-postgres-1 psql -U palier -d palier -v ago=61 <<'SQL'
  with chosen_spot as (
    update spot set state = 'ASSIGNED', state_changed_at = now()
    where id = (select id from spot where lot_id = '00000000-0000-4000-8000-000000000201'
                and state = 'AVAILABLE' order by number limit 1)
    returning id
  ), session as (
    insert into parking_session (user_id, vehicle_id, plate, lot_id, assigned_spot_id, entry_gate_id,
      authorized_cents, pricing_increment_cents, pricing_increment_minutes, pricing_daily_cap_cents,
      payment_intent_id, entry_scan_at)
    select u.id, v.id, v.plate, '00000000-0000-4000-8000-000000000201', chosen_spot.id,
      '00000000-0000-4000-8000-000000000701', 2500, 75, 15, 2500, 'pi_demo_julie', now() - make_interval(secs => :ago)
    from app_user u join vehicle v on v.user_id = u.id, chosen_spot
    where u.email = 'julie.tremblay@palier.test'
    returning id
  ), counted as (
    update gate set last_command_sequence = last_command_sequence + 1
    where id = '00000000-0000-4000-8000-000000000701'
    returning last_command_sequence
  )
  insert into gate_command (gate_id, lot_id, kind, session_id, issued_at, sequence)
  select '00000000-0000-4000-8000-000000000701', '00000000-0000-4000-8000-000000000201', 'OPEN', session.id,
    now() - make_interval(secs => :ago), counted.last_command_sequence
  from session, counted returning session_id;
  SQL
  ```

  Ouverture reculée de 61 s : au passage suivant de la tâche (30 s
  au plus), la session passe à `CANCELLED`, la place revient à `AVAILABLE` et
  Parking Démo retrouve ses places libres ; l'API journalise
  `cancelled an entry nobody drove through`. Ouverture reculée de 59 s puis
  « Boucle d'entrée fermée » aussitôt : la session est confirmée et le reste. Un appui
  sur « Boucle d'entrée fermée » après l'annulation ajoute 1 au compteur
  et la session reste annulée.
- **Mauvaise barrière** (la console poste toujours vers sa propre barrière, donc
  par curl) :

  ```
  curl -i -X POST http://localhost:3000/v1/gates/00000000-0000-4000-8000-000000000702/passage \
    -H 'authorization: Bearer gkXGrHor9PJGFGYu4xrNZ5nMkid18rTHXBmuCuI63as' \
    -H 'content-type: application/json' -d '{"closedAt":"2026-10-27T22:02:00Z"}'
  ```

  Réponse 403 `GATE_FORBIDDEN`, compteur inchangé.

## API utilisée

- `POST /v1/gates/:id/heartbeat` (sans corps) : 204. `POST /v1/gates/:id/beacons/:minor/battery`, corps `{ "percent": 15 }` : 204 ; 404 `BEACON_NOT_FOUND` pour un minor absent du parking de la barrière, 400 `BATTERY_PERCENT_INVALID` hors de 0 à 100. Voir `docs/decisions/036`.
- `POST /v1/gates/:id/test-passage` (sans corps) : `{ verifiedAt }` ; 409 `GATE_NOT_HEARD` sans signal de vie depuis plus de 2 minutes. Ne touche ni au compteur ni aux sessions. Voir `docs/decisions/041`.
- `POST /v1/gates/:id/presence` (clé d'une barrière de sortie, sans corps) : `{ outcome: 'waiting' | 'opened' | 'fallback' }` ; 409 `GATE_NOT_EXIT` pour une barrière d'entrée. Voir `docs/decisions/029`.

- `GET /v1/gates/me` : `{ id, name, kind, lotName }` de la barrière de la clé.
- `POST /v1/gates/:id/passages/replay`, corps `{ "passages": [{ "id": "<uuid>", "kind": "ENTRY" | "EXIT", "closedAt": "<ISO 8601>" }] }` (1 à 500) : `{ counted, duplicates, vehicleCount }`. Compte seulement : aucune session confirmée ni sortie rattachée. 403 `GATE_FORBIDDEN`, 409 `REPLAY_KIND_MISMATCH`, 400 `REPLAY_IDS_REPEATED`, `CLOSED_AT_TOO_OLD`.
- `POST /v1/gates/:id/passage`, corps `{ "closedAt": "<ISO 8601>", "armedAt"?: "<ISO 8601>" }` (`armedAt` : la boucle d'armement, gardé s'il précède `closedAt` d'au plus 7 jours, mal formé : 400, voir `docs/decisions/044`) :
  `{ gateId, lotId, kind, closedAt, vehicleCount, confirmedSessionId, exitedSessionId }`.
  `confirmedSessionId` est la session d'entrée que ce passage a confirmée (la plus
  ancienne ouverture de cette barrière émise dans les 60 secondes (`ENTRY_CONFIRMATION_WINDOW_SECONDS`) avant la réception du passage, mesurées
  sur l'horloge de Postgres seule : la dérive de la console n'y change rien), ou
  `null` s'il n'y en avait aucune ou à une sortie. `exitedSessionId` est, à la
  sortie, la session payée dont l'ouverture de sortie date de moins de 60 secondes
  (même fenêtre) et qui reçoit `exit_passage_at` ; `null` sinon, et toujours à une entrée.
  Le compteur baisse dans les deux cas (jamais sous 0). Le sens et le parking
  viennent de la barrière, jamais du corps. `closedAt` à plus de 5 minutes dans
  le futur : 400.
- `GET /v1/gates/me/commands?afterSequence=<n>` : `[{ id, kind: "OPEN", issuedAt, sequence }]`
  de la barrière de la clé, triées par `sequence`, 50 au plus ;
  strictement après `afterSequence` (la plus grande séquence lue), ou les 50
  dernières sans curseur, de la plus ancienne à la plus récente. La séquence suit
  l'ordre des commits de la barrière : une commande validée après le passage de la
  console arrive quand même (`docs/decisions/048`). Curseur qui n'est pas un entier
  de 0 à 2 147 483 647 ou mêlé à l'ancien `after`/`afterId` : 400
  `CURSOR_INVALID`, aucune commande ; paramètre répété : 400 `FST_ERR_VALIDATION`.
- Authentification : `Authorization: Bearer <clé>` (32 octets en base64url,
  43 caractères). Toute clé absente, mal formée, inconnue ou révoquée reçoit le
  même 401 avec `WWW-Authenticate: Bearer`, avant toute lecture du corps.
