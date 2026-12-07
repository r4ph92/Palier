# 054 — Entrée sans l'app par Apple Pay, Google Pay ou carte

**Contexte.** #55 : un visiteur sans l'app scanne le QR de la borne avec l'appareil photo, autorise 25,00 $ et entre, sans compte. Il faut une page publique, un paiement sans le SDK de l'app, une session sans conducteur et le même enchaînement que l'entrée de l'app (boucle #37, annulation à 60 s #39, complet #40).

**Décision.**

1. **Page servie par l'API** à `/q/:token`, le lien même du QR (`gateQrLink`). HTML, CSS et modules JS sans build, sous `apps/api/src/http/web/page/`, typés par JSDoc et testés sous jsdom. Langue : la première de `navigator.languages`, anglais quand elle est anglaise, français sinon.
2. **Autorisation avant la place.** Flux à intention différée de Stripe : Elements en `mode: 'payment'`, `captureMethod: 'manual'`, `setupFutureUsage: 'off_session'`. Au toucher, `POST /v1/web/entries/payment` crée un client et une PaymentIntent non confirmée (plafond du tarif, `transfer_data` vers l'opérateur, `metadata.kind = web-entry` et `gateId`). La page confirme, puis `POST /v1/web/entries` relit l'intention chez Stripe et vérifie chaque terme (statut `requires_capture`, montant, devise, capture manuelle, `off_session`, destination, borne) avant d'attribuer la place sous le verrou du stationnement. Raison : attribuer d'abord tiendrait une place pendant une feuille de paiement qu'on peut fermer sans fin ; ici seul un paiement autorisé prend une place.
3. **Complet après le paiement** : l'intention est annulée tout de suite et la page lit « Complet — aucun montant retenu » ; si Stripe refuse l'annulation, la réponse porte `holdReleased: false` et l'autorisation expire chez Stripe. Même annulation quand le stationnement sort de service sous le verrou, quand le verrou reste occupé ou quand la commande d'ouverture échoue (la session est alors annulée aussi).
4. **Rejeu par intention.** Un second `POST /v1/web/entries` avec la même intention rend la même place, sans nouvelle ouverture ni nouveau témoin (index unique sur `payment_intent_id` des sessions WEB). Une intention dont la session a été annulée est refusée (`PAYMENT_NOT_AUTHORIZED`) : une autorisation libérée n'ouvre jamais une seconde entrée. La page renvoie la même intention jusqu'à 3 fois si la réponse se perd, jamais un second paiement.
5. **Session sans compte.** Migration 0057 : `identity_kind` (`ACCOUNT` par défaut, `WEB`), `user_id` et `plate` nullables, `stripe_customer_id`, `web_token_hash`, et un `CHECK` qui exige pour WEB l'intention, le client et le hachage du témoin, et pour ACCOUNT le conducteur et la plaque. Le témoin (32 octets aléatoires) n'est gardé qu'en SHA-256 ; le visiteur le reçoit dans le cookie `palier_web_session` (HttpOnly, SameSite=Lax, `Path=/v1/web`, 30 jours, Secure hors développement), pour #56.
6. **Moyen de paiement gardé pour plus tard** (Q44) : `setup_future_usage = off_session` sur l'intention, vérifié à la lecture, prouvé par `stripeWalletPayments.test.ts`. Sans lui, rien au-delà du plafond ne pourrait être prélevé (#51).
7. **Portefeuille d'abord.** L'Express Checkout Element montre Apple Pay ou Google Pay ; le formulaire de carte (Payment Element, carte seulement) n'apparaît que si le navigateur n'offre aucun portefeuille.
8. **Surface publique.** Routes sans jeton conducteur, classées `EXEMPT`. Limites par adresse IP et par processus (`createSlidingWindowLimiter`) : devis 30, paiement 5, entrée 5 par 10 minutes (429 `TOO_MANY_ENTRIES`) ; un rejeu rend son crédit. Tout contenu de QR invalide donne `QR_NOT_RECOGNIZED` sans dire pourquoi ; un identifiant d'intention mal formé donne `PAYMENT_NOT_AUTHORIZED` avant tout appel à Stripe. En-têtes de la page : CSP limitée à soi et aux domaines de Stripe, `frame-ancestors 'none'`, `Referrer-Policy: no-referrer`.
9. **Clés.** `STRIPE_PUBLISHABLE_KEY` n'accepte qu'une clé `pk_test_`, comme la clé secrète de test. Sans les deux clés, les trois routes répondent 503 `PAYMENTS_UNAVAILABLE` ; `PAYMENTS_SIMULATION=success` remplace Stripe par des intentions `pi_sim_web_…` en mémoire et un bouton de test sur la page.
10. **Tableau de bord.** Une session WEB n'a pas de plaque : la liste, la page de session et les sessions sans sortie la nomment « Visiteur sans compte ».

**Limites connues.**

- Si l'état de la borne change entre le paiement et l'entrée (borne muette, tarif modifié, opérateur plus payable), l'entrée est refusée sans annuler l'autorisation : elle expire chez Stripe après 7 jours. Seuls les refus sous le verrou annulent tout de suite.
- Apple Pay exige un domaine HTTPS public vérifié auprès de Stripe (OQ2) ; en local, seul le formulaire de carte ou la simulation s'affiche.
- ~~La page n'affiche pas l'avis de confidentialité~~ : limite levée le 2026-12-07, voir l'addendum.
- Le témoin ne sert encore à rien côté serveur : #56 le lira pour retrouver la session.

**Addendum (2026-12-07, #297) : l'avis s'affiche sur la page.**

Question laissée par #55, tranchée par l'expert au nom du responsable produit. Stripe demande, pour un moyen de paiement conservé pendant le paiement, des conditions affichées sur la page.

1. Un bloc dans `#payment`, au-dessus du portefeuille et du bouton de carte : une ligne (Stripe conserve le moyen de paiement pour facturer le temps réel à la sortie, même au-delà de 24 h ; Palier garde la visite 90 jours) et un `<details>` « Vos renseignements » (heures, place, référence de paiement, témoin de 30 jours ; ni plaque ni compte ; finalités et anonymisation après 90 jours).
2. Aucun bouton d'acceptation, aucune acceptation enregistrée, aucune migration : le paiement vaut accord. `PRIVACY_NOTICE_VERSION` est inchangée ; l'avis de l'app ne change pas.
3. Complet ou QR refusé : `#payment` est caché, donc aucun avis.
4. Les textes sont dans `docs/privacy-notice.md`, section « Visiteurs sans compte (page web) ».
5. Reste avant la production, pour le responsable : le texte final, l'éventuelle trace écrite de l'accord exigée par Stripe, la lecture de la Loi 25.
