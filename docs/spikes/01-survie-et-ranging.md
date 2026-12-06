# Spike 01 — Survie de l'app et ranging des allées (#14)

**Statut** : outil prêt, mesures à faire.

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
| Distance minor 1 – minor 2 | _à remplir_ |
| Hauteur et fixation des balises | _à remplir_ |
| Testeur | Nicolas |

## Résultats bruts

### Mesure 1

| Essai | Date et heure | Rappels | Durée | Plus grand écart | Verdict |
|---|---|---|---|---|---|
| 1 | | | | | |
| 2 | | | | | |
| 3 | | | | | |
| 4 | | | | | |
| 5 | | | | | |

### Mesure 2

| Passage | Délai après la ligne | Retour en arrière | Verdict |
|---|---|---|---|
| 1 | | | |
| 2 | | | |
| 3 | | | |
| 4 | | | |
| 5 | | | |
| 6 | | | |
| 7 | | | |
| 8 | | | |
| 9 | | | |
| 10 | | | |

## Décision

_À remplir après les mesures_ : « go », ou « fallback : notification différée à la sortie de la région du parking (Q41) ».

## Si une mesure échoue

_À remplir seulement en cas de fallback_ : quelles stories changent et comment.

Chef d'équipe informé le : _à remplir_ (avant tout travail sur #18, #19, #20 et #25 ; #15 est déjà fermée).

| Story | Changement |
|---|---|
| #18 | |
| #19 | |
| #20 | |
| #25 | |
