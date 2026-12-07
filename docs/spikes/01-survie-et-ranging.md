# Spike 01 — Survie de l'app et ranging des allées (#14)

**Statut** : mesure 1 faite (3 essais), décision « fallback ». Mesure 2 non faite (voir « Décision »).

**Question.** Sur un vrai iPhone, l'app reste-t-elle vivante écran verrouillé de la lecture du QR jusqu'au passage à pied, et distingue-t-elle deux allées voisines assez vite pour la présomption (Q12, Q13, Q36, Q40, Q41) ?

## Outil

- Module Swift de diagnostic : `apps/mobile/modules/palier-beacon-diagnostic/`. Seul le JavaScript de développement l'appelle, mais l'autolinking d'Expo l'inclut dans tout binaire iOS, release compris : #19 ne doit pas le croire absent. Il ne remplace pas le module natif du contrat (`docs/pont-natif.md`, #19).
  - Ranging de la contrainte UUID de la plateforme + major 1, surveillance de la même région.
  - Mises à jour de localisation en arrière-plan (`allowsBackgroundLocationUpdates`, pause automatique désactivée) pour garder l'app vivante écran verrouillé.
  - Si le ranging démarre avant la réponse à la demande de localisation, il est relancé dès que l'accès est accordé.
  - Chaque rappel de ranging est horodaté par l'appareil, avec, pour chaque balise : major, minor, proximité, distance estimée et RSSI. Le journal note aussi l'autorisation de localisation, l'état de la région, l'arrière-plan, le verrouillage et le déverrouillage de l'écran. « Écran verrouillé » n'apparaît que si l'iPhone a un code, et une dizaine de secondes après le verrouillage réel.
- Écran : **Compte > Développeur > Diagnostic balises**. Boutons « Démarrer » / « Arrêter », « Ligne du milieu », « Fin du passage », « Exporter le journal » (feuille de partage iOS).
- Allée la plus proche : la balise du major 1 de plus petite distance estimée ; une balise de proximité inconnue ou de distance négative est ignorée (`nearestAisle.ts`). Aucun lissage : le spike mesure le signal brut.
- Verdicts calculés par l'écran et repris en tête de l'export :
  - **Survie** (`survivalVerdict.ts`) : session d'au moins 3 min, plus grand écart entre deux rappels avec balise ≤ 10 s, en comptant le début de session jusqu'au premier rappel avec balise et le dernier jusqu'à l'arrêt. Un rappel avec balise entend au moins une balise du major 1 de distance utilisable : écran verrouillé, iOS rappelle encore chaque seconde sans rien entendre (« aucune balise »), et ces rappels ne prouvent pas que le ranging fonctionne.
  - **Passages** (`walkVerdict.ts`) : la dernière allée vue avant « Ligne du milieu » est le minor 1, l'allée la plus proche devient le minor 2 dans les 5 s suivantes, et aucune autre allée (voie de sortie comprise) n'apparaît ensuite avant « Fin du passage » ; critère atteint à 10 passages ou plus, dont au moins 90 % réussis. Un rappel sans balise utilisable ne compte pas comme un retour.
  - Au-delà de 4000 lignes (environ une heure), l'export tronque les plus anciennes et le dit en tête ; les verdicts comptent toute la session.

## Installer le build

Le chemin du dépôt ne doit pas contenir d'accents : CocoaPods échoue sur `hermes-engine.podspec` (« incompatible character encodings »). Le dossier de travail `~/Developer/palier-device` sert à cela.

```bash
cd ~/Developer/palier-device/apps/mobile
npx expo run:ios --device
```

À la première session, accepter la localisation, puis la passer à « Toujours » dans Réglages > Palier > Position.

## Protocole

### Mesure 1 — survie écran verrouillé (5 essais)

1. Les trois balises émettent l'UUID de la plateforme, major 1, minors 1, 2 et 0, à portée du téléphone. L'iPhone a un code de verrouillage.
2. « Démarrer », vérifier un premier rappel avec balise dans le journal (une balise du major 1 avec une distance, pas « aucune balise »), verrouiller l'écran aussitôt.
3. Attendre au moins 3 min 30 s, déverrouiller, « Arrêter », « Exporter le journal ». Le verdict de survie compte depuis « Démarrer » : vérifier aussi dans l'export qu'au moins 3 min séparent « Écran verrouillé » de « Écran déverrouillé », sans écart de plus de 10 s entre deux rappels avec balise dans cet intervalle.
4. Recommencer 5 fois. Joindre les 5 exports.

### Mesure 2 — deux allées voisines (10 passages)

1. Balises minor 1 et minor 2 dans deux allées voisines ; marquer la ligne du milieu au sol. Éteindre ou éloigner la balise minor 0 : vue pendant un passage, elle le fait échouer.
2. « Démarrer », se tenir dans l'allée 1 jusqu'à ce que l'écran affiche « minor 1 ».
3. Marcher vers l'allée 2, toucher « Ligne du milieu » en franchissant la ligne, rester environ 15 s dans l'allée 2, toucher « Fin du passage », revenir dans l'allée 1.
4. Recommencer jusqu'à 10 passages, « Arrêter », « Exporter le journal ».

## Montage

| Élément | Valeur |
|---|---|
| iPhone | iPhone 14 |
| iOS | 27.2.1 |
| Balises | DX-SMART DX-CP27MINI, trame iBeacon |
| Réglages des balises | trame iBeacon seule (UID, URL et TLM désactivées), sans déclencheur ; intervalle 300 ms ; puissance 2,5 dBm ; RSSI à 1 m -57 dBm. Avec les trames Eddystone actives et un déclencheur « Device Move », la trame iBeacon n'arrivait qu'environ toutes les 5 s. |
| Lieu | _à remplir_ (critère « real garage » de #14 à réécrire selon le lieu, commentaire OQ3 sur #13) |
| Balises utilisées | minors 1, 2 et 3 ; la balise minor 0 n'était pas disponible (écart au protocole) |
| Distance téléphone – balises | essai 1 : environ 1 m ; essai 3 : 4–5 m, téléphone face contre la table ; essai 2 : en marche, parfois plus de 30 m |
| Distance minor 1 – minor 2 | sans objet (mesure 2 non faite) |
| Hauteur et fixation des balises | _à remplir_ |
| Testeur | Nicolas |

## Résultats bruts

### Mesure 1

Exports bruts des 3 essais, tels que l'app les a produits, réunis dans un fichier avec une ligne de séparation ajoutée à la main avant chacun : [`01-exports.txt`](01-exports.txt). Toutes les heures ci-dessous sont relatives à la ligne « Écran verrouillé » du journal, qui peut arriver jusqu'à une dizaine de secondes après le verrouillage réel.

Rappels : rappels avec balise (voir « Survie » plus haut). Les 3 essais ont eu lieu le 2026-12-06 ; dans chacun, le journal indique « Autorisation de localisation : toujours ».

| Essai | Date et heure | Rappels | Durée | Plus grand écart | Verdict |
|---|---|---|---|---|---|
| 1 | 2026-12-06 16:13 | 61 | 294,9 s | 211,0 s | échoué |
| 2 | 2026-12-06 16:45 | 6 | 235,9 s | 188,0 s | non valable |
| 3 | 2026-12-06 17:00 | 10 | 241,5 s | 203,0 s | échoué |
| 4 | | | | | non fait |
| 5 | | | | | non fait |

- **Essai 1** : téléphone posé à environ 1 m des balises, précision de localisation 100 m. Avant le verrouillage, un rappel avec balise par seconde (`near`, -50 à -60 dBm). Écran verrouillé à 16:14:02 : les balises passent en `unknown -1.0 m 0 dBm` puis, dès 16:14:11, chaque rappel dit « aucune balise », jusqu'au déverrouillage à 16:17:32, où elles reviennent dans la seconde. Un second verrouillage (16:17:38 à 16:18:02) donne le même résultat. L'export de cet essai, produit avant le correctif du verdict, affichait « Survie : réussie, 294 rappels » : il comptait aussi les rappels sans balise. Les valeurs du tableau recomptent, dans cet export, les seuls rappels dont l'allée la plus proche n'est pas « aucune allée » ; l'écart de 211,0 s va du dernier rappel avec balise avant le verrouillage (16:14:02.401) au premier après (16:17:33.358).
- **Essai 2** : marche avec le téléphone en poche, parfois à plus de 30 m des balises, et huit déverrouillages involontaires par Face ID en regardant l'heure. Non valable comme mesure de survie. Il montre deux fois « Hors de la région du parking » écran verrouillé (16:45:24, 5 s après le verrouillage ; 16:46:57, 7 s après).
- **Essai 3** : même protocole que l'essai 1, précision de localisation `kCLLocationAccuracyBest` au lieu de 100 m (une ligne changée dans `PalierBeaconDiagnosticModule.swift`, build d'essai non fusionné : `main` garde 100 m), balises à 4–5 m, téléphone face contre la table. Les balises ne sont plus utilisables dès le verrouillage, disparaissent tout à fait 10 s après et ne reviennent qu'au déverrouillage. Seule exception : « Dans la région du parking » à 17:03:31, écran verrouillé, suivi de 2 rappels avec balise, puis plus rien. La précision ne change donc rien.

Observations :

- Écran verrouillé, l'app reste vivante : les rappels arrivent chaque seconde, sans écart, dans les 3 essais. Mais iOS n'y rapporte plus aucune balise utilisable : dans la seconde qui suit « Écran verrouillé », puis plus aucune balise du tout une dizaine de secondes après.
- Des changements d'état de la région arrivent écran verrouillé : deux « Hors de la région » à l'essai 2 et un « Dans la région » à l'essai 3, ce dernier suivi de 2 rappels avec balise (observé une fois). **Observé, pas validé** : le module journalise `didDetermineState`, pas des transitions d'entrée et de sortie confirmées ; l'essai 2 ne permet pas de distinguer une vraie sortie d'une fausse : le premier « Hors de la région » arrive alors qu'aucune balise utilisable n'avait été entendue depuis le début, et après le second le téléphone n'entend plus aucune balise même déverrouillé, donc il était peut-être vraiment sorti ; les deux arrivent 5 et 7 s après le verrouillage, au moment où iOS cesse de rapporter les balises ; enfin, l'app tournait toujours avec la localisation en arrière-plan, alors qu'en vrai la sortie à pied arrive après l'arrêt de `keepAlive`.
- Les « Dans la région du parking » vus juste avant la plupart des déverrouillages viennent probablement de `notifyEntryStateOnDisplay` : iOS revérifie la région quand l'écran s'allume. Ils ne prouvent pas une détection écran verrouillé.
- Les distances affichées sont estimées par iOS à partir du RSSI et du réglage « RSSI à 1 m ». À l'essai 3, des balises à 4–5 m apparaissaient à 17–40 m (-79 à -86 dBm). Elles ne mesurent pas la portée réelle, qui reste à mesurer.

### Mesure 2

| Passage | Délai après la ligne | Retour en arrière | Verdict |
|---|---|---|---|
| 1 à 10 | | | non fait |

Non faite. La mesure 1 montre que le ranging ne fonctionne pas écran verrouillé : la mesure 2 ne peut plus servir la présomption. Elle reste utile écran déverrouillé, pour savoir si le plan guide le conducteur qui regarde son téléphone ; elle se fera avec la balise minor 3 éteinte et la portée réelle mesurée d'abord.

## Décision

**Fallback : notification différée à la sortie de la région du parking (Q41).**

Écran verrouillé, l'app survit mais iOS ne rapporte pas les balises : l'allée ne peut pas être suivie entre la lecture du QR et le passage à pied. Passer la précision de 100 m à `Best` n'y change rien. Deux essais valables sur deux échouent, le critère « 5 sur 5 » ne peut plus être atteint, et Q41 prévoit ce repli si l'une des deux preuves échoue.

Ce verdict lit le premier critère de #14 plus strictement que son texte : « ranging callbacks at least every 10 seconds » passe à la lettre, puisque les rappels arrivent chaque seconde, mais ces rappels ne contiennent aucune balise. Seuls les rappels avec balise comptent ici ; il est proposé de reformuler le critère de #14 dans ce sens. Reformulation acceptée le 2026-12-07 : critère 1 « échoué, repli », critère 2 « non fait, reporté à #19 » (`docs/decisions/055`).

Le fallback suppose que la sortie de région du parking réveille l'app de façon fiable. Ce n'est pas encore démontré (voir « Observations ») : la vérification ci-dessous est à faire avant tout travail sur #19 et #25.

## Si une mesure échoue

Changements proposés, à valider avec le chef d'équipe avant tout travail sur ces stories. Ils demandent aussi d'amender Q36 et Q41 dans `DECISIONS.md`.

Vérification requise avant #19 et #25 : avec le téléphone verrouillé, (1) aucune sortie de région n'est signalée tant que le téléphone reste dans le parking, y compris dans les secondes qui suivent le verrouillage ; (2) une sortie de région est bien reçue quand le conducteur quitte le parking à pied après l'arrêt de `keepAlive`, app suspendue. Le diagnostic devra journaliser `didEnterRegion` et `didExitRegion`, pas seulement `didDetermineState`.

Chef d’équipe informé le : 2026-12-07 (décision `docs/decisions/055`).

| Story | Changement |
|---|---|
| #18 | Fermée, pas de code à changer. Écran verrouillé, aucune allée ne sera détectée avant « Stationné » : la présomption passera presque toujours par son deuxième critère (aucune allée détectée, présomption sur la place assignée). |
| #19 | Le troisième critère (changements d'allée reçus en arrière-plan jusqu'à la présomption) est à retirer : le ranging ne sert qu'app ouverte et écran déverrouillé. Le quatrième critère (voie de sortie, minor 0) et la sortie par balise (#49, `docs/decisions/029`, séquence C de `docs/03`) ne marchent qu'écran déverrouillé : téléphone verrouillé, la sortie passe par le geste, qui devient le cas normal. `onLotExit` et la surveillance de région restent, sous réserve de la vérification ci-dessus. Le gap « #14 must have concluded go » est à remplacer par ce fallback. |
| #20 | Les mises à jour de localisation en arrière-plan (ce que fera `keepAlive`) gardent l'app vivante écran verrouillé (vu dans les 3 essais) ; la détection de mouvement par CoreMotion n'a pas été mesurée. L'allée au moment de la présomption sera en général inconnue. Le gap « #14 must have concluded go » est à remplacer par ce fallback. |
| #25 | La mauvaise allée (#21) ne peut pas être détectée écran verrouillé, faute de ranging. Proposé : une notification locale envoyée par l'app sur `onLotExit`, au lieu d'un push APNs déclenché par l'API sur #21. Elle irait à tous les conducteurs, y compris ceux garés à la bonne place, ce qui contredit « aucun geste au cas nominal » (Q36) : formulation « Confirmez votre place » plutôt que « Où êtes-vous garé ? », à trancher avec le chef d'équipe. À ce moment la session est déjà `PARKED_PRESUMED` sur la place assignée : la réponse passe par la correction tardive (#22), pas par le chemin `ENTRY_CONFIRMED` de #21. Risque à traiter : tant que le conducteur n'a pas répondu, la place réellement occupée reste `AVAILABLE` et peut être assignée à un autre. |
