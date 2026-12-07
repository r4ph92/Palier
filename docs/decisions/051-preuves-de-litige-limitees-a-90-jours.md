# 051 — Preuves d'une visite payée limitées à 90 jours

**Contexte.** #171 : une contestation de paiement peut arriver environ 120 jours après la charge, parfois plus (règles des réseaux de cartes, Stripe). Le journal des événements de visite est purgé 90 jours après chaque événement (037) et #80 anonymise la session à 90 jours. Une contestation ouverte entre le 90e et le 120e jour ne trouve donc aucune preuve Palier. Décision prise le 2026-12-06 par l'expert, au nom du responsable produit.

**Décision.** Option B : la durée reste 90 jours, sans sous-ensemble conservé plus longtemps. Une contestation ouverte après le 90e jour se défend avec ce que Stripe détient : montant, heure de capture et `metadata.sessionId`, que `StripePaymentAuthorizer` envoie avec chaque paiement. Ce lien charge-session reste donc chez Stripe après la purge Palier ; #80 doit le savoir.

**Raison.** Garder un sous-ensemble jusqu'à 130 jours (option A) demandait un lien pseudonyme vers la charge au-delà des 90 jours annoncés, donc un changement de `PRIVACY_NOTICE_VERSION` et une nouvelle acceptation par tous les conducteurs, sans fermer l'écart (120 jours « typiquement », parfois plus). B reste réversible.

**Conséquences.** Aucun changement de code ni d'avis. `docs/02-modele-de-donnees.html` le dit à `event_log`. #80 porte le critère : visite capturée il y a 91 jours, événements supprimés, visite anonymisée, aucun sous-ensemble conservé.
