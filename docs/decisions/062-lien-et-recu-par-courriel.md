# 062 — Lien de session et reçu par courriel

**Contexte.** #58 : le visiteur entré sans l'app (054) veut son lien de session et son reçu par courriel, pour sortir même s'il perd le témoin de son navigateur. L'expert a tranché au nom du responsable produit (2026-12-07), avec les décisions communes de 060 (fournisseur, `MESSAGE_DELIVERY`, lien en fragment, zéro jour).

**Décision.**

1. **Port `EmailSender`** (`domain/messages/`), à côté de `TextMessageSender`. Postmark par défaut, aucun adaptateur réel : en `MESSAGE_DELIVERY=captured`, `CapturedEmailSender` met le courriel (canal `email`, avec `subject`) dans la même capture que les textos, à `GET /demo/messages`. En `none`, rien ne part.
2. **L'adresse vient de Stripe, jamais de Palier.** Le portefeuille la demande (`emailRequired: true`, et `billingAddressRequired: true` gardé explicitement, sinon Stripe le passerait à faux) ; le formulaire de carte a un champ « Courriel (facultatif) ». La page la passe en `payment_method_data.billing_details.email` à la confirmation. L'API la relit chez Stripe (`payment_method.billing_details.email`, port `VisitorContacts` porté par `WalletPayments`) à chaque envoi ; ni base, ni journal des événements, ni journal du serveur.
3. **Langue.** `POST /v1/web/entries/payment` reçoit `language` (`fr` ou `en`, français s'il manque), gardé dans `metadata.language` de l'intention : une seule lecture donne l'adresse et la langue.
4. **Courriel d'entrée** seulement quand l'admission ouvre la barrière (`kind === 'opened'`), jamais sur une réponse rejouée : « Votre place A-1 à Parking Démo » ou « Your spot A-1 at Parking Démo », puis le lien `<WEB_ORIGIN>/session#<jeton>` de 060.
5. **Reçu** sans lien : stationnement, heures d'entrée et de sortie (heure de Montréal), durée, montant payé, quatre derniers chiffres, reste dû s'il y en a. Envoyé par la sortie web quand elle prend le paiement (pas sur un scan répété), et par `retryCaptures` quand `markPaid` fait passer une session WEB à `CLOSED_PAID` (`markPaid` répond maintenant s'il l'a fait, pour qu'une deuxième instance n'en envoie pas un deuxième).
6. **Envoi après la réponse** (crochet `onResponse`, `AfterResponse` partagé avec le texto) ; un échec de Stripe ou du fournisseur n'empêche ni l'entrée, ni la sortie, ni la tâche. Le journal n'inscrit que `sessionId` et le canal (`session link email sent`, `receipt email sent`, ou `not sent`).
7. **Texte brut, aucune promotion** (LCAP). Simulation (`PAYMENTS_SIMULATION`) : adresse fixe `visiteur@palier.test`.

**Non vérifié.** Si Stripe copie lui-même l'adresse du portefeuille sur le moyen de paiement (OQ2) ; la page la passe de toute façon à la confirmation. Le comportement d'Apple Pay et de Google Pay réels n'a pas été essayé.
