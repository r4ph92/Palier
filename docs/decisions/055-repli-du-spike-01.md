# 055 — Repli après le spike 01 : ni ranging écran verrouillé, ni sortie de région

**Contexte.** Spike #14 (`docs/spikes/01-survie-et-ranging.md`). Écran verrouillé, l'app survit mais iOS ne rapporte aucune balise (3 essais). App suspendue, téléphone immobile parmi les balises : iOS déclare une sortie de région après 91 s et ne redéclare pas l'entrée (1 essai valable). Le repli de Q41, la notification à la sortie de région, est infirmé. Décision du 2026-12-07 par l'expert, au nom du chef d'équipe et du responsable produit.

**Décision.**
- Écran verrouillé, la place assignée est présumée sans allée (#18) et l'app notifie à la présomption, sans demander de réponse (#25, décision 056). Rien ne dépend d'une entrée ou d'une sortie de région.
- `onLotExit` reste au contrat, émis par #19, sans utilisateur avant une revérification réussie. Si #20 échoue sur l'appareil, aucune réserve : le garde-fou de 30 minutes présume sans notification, et une nouvelle décision est prise.
- Revérification à la demande seulement (#27 prête ou #20 en échec) : balises à 100 ms, intervalle recommandé par Apple, au lieu de 300 ms, puis 2 essais téléphone verrouillé avec sortie à pied. Écartés : mesurer la fréquence sans changer les réglages, filtrer les sorties côté app.
- Écran allumé, le ranging continue en arrière-plan tant que la localisation y est active : #19 ne l'arrête pas. Son critère 3 est retiré ; écran verrouillé, la sortie passe par le geste (#49).
- #14 : essais 4 et 5 et mesure 2 abandonnés. #20 passe en premier.

**Conséquences.** Q36 et Q41 de `DECISIONS.md` sont amendés. La décision 056 n'a plus de réserve par la sortie de région. Le critère en arrière-plan de #27 attend la revérification et tombe si elle échoue.
