# 058 — Sortie sans l'app par le QR de sortie

**Contexte.** #57 : le visiteur entré sans l'app (décisions 054 et 057) scanne le QR de Sortie Démo avec l'appareil photo, dans le navigateur qui a servi à entrer. Palier prend le montant exact, ouvre la barrière et montre le reçu, sans billet ni terminal. Q45 : un témoin perdu à chaque support relève du personnel, comme un billet perdu.

**Décision.**

1. **Même page, même lien.** Chaque QR de borne est `https://palier.app/q/<jeton>` (007) et ouvre la page de `/q/:token`. Le devis répond `NOT_AN_ENTRY_GATE` pour une borne de sortie ; la page appelle alors `POST /v1/web/exits { qrContent }` au lieu d'afficher le refus. Pas de nouvelle adresse imprimée.
2. **La route** est sous `/v1/web`, donc reçoit le témoin `palier_web_session` ; `SameSite=Lax` empêche un autre site d'y poster le témoin. Classée `EXEMPT` : le QR signé et le témoin sont ses seules preuves. Limite par adresse : 30 par 10 minutes (429 `TOO_MANY_EXITS`), comme le devis, car un nouveau scan ne fait que relire le reçu.
3. **Ordre des vérifications**, avant tout argent : QR reconnu (même vérification de signature que l'entrée, `QR_NOT_RECOGNIZED` 400), borne de sortie (`NOT_AN_EXIT_GATE` 409), session du témoin (`findWebSession`, 404 `SESSION_NOT_FOUND`), même stationnement (409 `QR_NOT_THIS_LOT`). Aucun de ces refus ne capture ni n'ouvre.
4. **Les règles de la sortie de l'app.** `leaveSession`, extrait de `exitParking` (023, 026, 027), sert les deux : montant `min(plafond, montant à l'horloge de l'API)`, capture puis fermeture sous le verrou du stationnement et commande `OPEN` dans la même transaction. Une session déjà payée rend son reçu sans nouvelle capture ; une session en attente redit que le reçu suivra. `CREATED` donne `ENTRY_NOT_CONFIRMED`, `CANCELLED` et `CLOSED_BY_STAFF` donnent `SESSION_CLOSED` (409).
5. **La barrière scannée s'ouvre** : la commande vise la borne du QR, pas la première sortie du stationnement par nom.
6. **Identification `APP`.** Aucune valeur nouvelle dans l'énumération `exit_identification` (aucune migration) : le visiteur fait le geste de sortie sur son téléphone. Les sorties web restent distinguables par `identity_kind = 'WEB'`, pour une valeur dédiée plus tard sans perdre l'historique.
7. **Stripe injoignable** : la capture échoue, la session se ferme `CLOSED_CAPTURE_PENDING`, la barrière s'ouvre et `retry_captures` reprend (026). La réponse et `GET /v1/web/session` portent la vue `receipt-pending` : « Barrière ouverte — votre reçu suivra ». La page de session la relit chaque minute jusqu'au reçu. Avant #57, cet état donnait `ended`.
8. **Réponse** : 200 `{ session }`, la vue de 057 (`receipt` ou `receipt-pending`), `Cache-Control: no-store`. La page remplace son adresse par `/session`, qui montre le reçu.
9. **Offre de l'app** sous le reçu et sous le reçu en attente : « Avec l'app : places libres avant de partir, place garantie 15 min, sortie sans geste », lien « Installer l'app Palier » vers `https://palier.app/app`. Une adresse sur le domaine de Palier : elle redirigera vers l'App Store une fois l'app publiée, sans changer la page.
10. **Textes des refus** sur la page de la borne, français puis anglais ; `SESSION_NOT_FOUND` lit « Nous ne retrouvons pas votre session. Utilisez le lien reçu par courriel ou texto, ou appelez le personnel (interphone). »

**Limites connues.**

- Le lien par courriel ou texto que nomme le message n'existe pas encore (les deux autres preuves de Q45) : aujourd'hui, seul le personnel aide le visiteur sans témoin.
- `https://palier.app/app` doit être servi avant la production.
- Le paiement passe par l'autorisateur de l'app (`holds`) : sans clé Stripe ni simulation, la sortie répond 503 `PAYMENTS_UNAVAILABLE`, comme celle de l'app.
