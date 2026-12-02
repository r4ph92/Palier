# Spike 01 — Survie de l'app et ranging des allées (#14)

**Statut** : outil prêt, mesures à faire.

**Question.** Sur un vrai iPhone, l'app reste-t-elle vivante écran verrouillé de la lecture du QR jusqu'au passage à pied, et distingue-t-elle deux allées voisines assez vite pour la présomption (Q12, Q13, Q36, Q40, Q41) ?

## Outil

- Module Swift de diagnostic : `apps/mobile/modules/palier-beacon-diagnostic/`, chargé en build de développement seulement. Il ne remplace pas le module natif du contrat (`docs/pont-natif.md`, #19).
  - Ranging de la contrainte UUID de la plateforme + major 1, surveillance de la même région.
  - Mises à jour de localisation en arrière-plan (`allowsBackgroundLocationUpdates`, pause automatique désactivée) pour garder l'app vivante écran verrouillé.
  - Chaque rappel de ranging est horodaté par l'appareil, avec, pour chaque balise : major, minor, proximité, distance estimée et RSSI. Le journal note aussi l'autorisation de localisation, l'état de la région, l'arrière-plan, le verrouillage et le déverrouillage de l'écran.
- Écran : **Compte > Développeur > Diagnostic balises**. Boutons « Démarrer » / « Arrêter », « Ligne du milieu », « Fin du passage », « Exporter le journal » (feuille de partage iOS).
- Allée la plus proche : la balise du major 1 de plus petite distance estimée ; une balise de proximité inconnue ou de distance négative est ignorée (`nearestAisle.ts`). Aucun lissage : le spike mesure le signal brut.
- Verdicts calculés par l'écran et repris en tête de l'export :
  - **Survie** (`survivalVerdict.ts`) : session d'au moins 3 min, plus grand écart entre deux rappels ≤ 10 s, en comptant le début de session jusqu'au premier rappel et le dernier rappel jusqu'à l'arrêt.
  - **Passages** (`walkVerdict.ts`) : l'allée la plus proche change dans les 5 s suivant « Ligne du milieu » et ne revient pas à l'allée de départ avant « Fin du passage » ; critère atteint à 10 passages ou plus, dont au moins 90 % réussis. Un rappel sans balise utilisable ne compte pas comme un retour.

## Installer le build

Le chemin du dépôt ne doit pas contenir d'accents : CocoaPods échoue sur `hermes-engine.podspec` (« incompatible character encodings »). Le dossier de travail `~/Developer/palier-device` sert à cela.

```bash
cd ~/Developer/palier-device/apps/mobile
npx expo run:ios --device
```

À la première session, accepter la localisation, puis la passer à « Toujours » dans Réglages > Palier > Position.

## Protocole

### Mesure 1 — survie écran verrouillé (5 essais)

1. Les trois balises émettent l'UUID de la plateforme, major 1, minors 1, 2 et 0, à portée du téléphone.
2. « Démarrer », vérifier un premier rappel dans le journal, verrouiller l'écran.
3. Attendre au moins 3 min, déverrouiller, « Arrêter », « Exporter le journal ».
4. Recommencer 5 fois. Joindre les 5 exports.

### Mesure 2 — deux allées voisines (10 passages)

1. Balises minor 1 et minor 2 dans deux allées voisines ; marquer la ligne du milieu au sol.
2. « Démarrer », se tenir dans l'allée 1 jusqu'à ce que l'écran affiche « minor 1 ».
3. Marcher vers l'allée 2, toucher « Ligne du milieu » en franchissant la ligne, rester environ 15 s dans l'allée 2, toucher « Fin du passage », revenir dans l'allée 1.
4. Recommencer jusqu'à 10 passages, « Arrêter », « Exporter le journal ».

## Montage

| Élément | Valeur |
|---|---|
| iPhone | iPhone 14 |
| iOS | 27.2.1 |
| Balises | DX-SMART DX-CP27MINI, trame iBeacon |
| Réglages des balises | intervalle : _à remplir_ ; puissance : _à remplir_ ; autres trames : _à remplir_ |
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

| Story | Changement |
|---|---|
| #18 | |
| #19 | |
| #20 | |
| #25 | |
