# 055 — Repli après le spike 01 : survie oui, ranging écran verrouillé non

**Contexte.** Spike #14 (`docs/spikes/01-survie-et-ranging.md`, iPhone 14, 3 essais) : écran verrouillé, l'app survit (un rappel par seconde) mais iOS ne rapporte aucune balise. L'allée ne peut pas être suivie entre la lecture du QR et le passage à pied. Le rapport proposait des changements à #18, #19, #20 et #25, à valider par le chef d'équipe. Décision prise le 2026-12-07 par l'expert, au nom du chef d'équipe et du responsable produit.

**Décision.**
- Repli accepté ; essais 4 et 5 et mesure 2 abandonnés. Critère 1 de #14 reformulé (« rappels contenant au moins une balise utilisable ») et noté « échoué, repli » ; critère 2 « non fait, reporté à #19 ».
- #18 : inchangée ; son cas « aucune allée détectée » devient le chemin normal téléphone verrouillé.
- #19 : ranging seulement app ouverte et écran déverrouillé (critère 3 retiré) ; sortie par balise écran déverrouillé seulement, le geste (#49) devient le cas normal. Vérification préalable des entrées et sorties de région, téléphone verrouillé, avant tout utilisateur de `onLotExit` (#27).
- #20 : la survie écran verrouillé est acquise ; CoreMotion reste à mesurer en premier, car il décide du déclencheur de #25.
- #25 : notification locale au moment de la place présumée, seulement si aucune allée n'a été détectée ; texte qui ne demande pas de réponse (« Garé en A-1 — Ailleurs ? Touchez pour corriger. »), correction par #22. Pas d'APNs. La sortie du stationnement reste la réserve si #20 échoue.

**Conséquences.** Q36 et Q41 de `DECISIONS.md` sont amendés par cette décision. #25 s'écarte de la lettre de Q41 (notification à la présomption plutôt qu'à la sortie de la région). Le risque d'une place libre à tort tant que le conducteur ne corrige pas est accepté, couvert par « Place prise » (022). #19, #20 et #27 demandent un iPhone et des balises (Nicolas).
