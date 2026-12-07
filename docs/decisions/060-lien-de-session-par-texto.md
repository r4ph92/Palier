# 060 — Lien de session par texto

**Contexte.** #59 : le visiteur entré sans l'app (054) ne retrouve sa session que depuis le navigateur qui a servi à entrer (057). Il veut le lien dans ses messages. OQ6 (fournisseur, numéro demandé ou non) est tranchée par l'expert au nom du responsable produit (2026-12-07), pour #58 (courriel) et #59 ensemble ; Q42 fait du temps à la barrière le risque, donc rien n'est saisi à la barrière.

**Décision.**

1. **Ports `TextMessageSender`** (`domain/messages/`), puis `EmailSender` pour #58 sur le même modèle. Fournisseurs par défaut, réversibles : Twilio (texto) et Postmark (courriel), par `fetch`, sans SDK. Aucun adaptateur réel maintenant : le responsable ouvre les comptes.
2. **`MESSAGE_DELIVERY=none|captured`**, partagé par #58 et #59. `none` (défaut) : rien ne part et la page n'offre aucun texto. `captured` : accepté seulement si `NODE_ENV` vaut `development` ou `test`, comme `PAYMENTS_SIMULATION` (sinon le serveur refuse de démarrer) ; `MessageCapture` (`infrastructure/messages/`) garde en mémoire les 50 derniers messages, canal `text` ou `email`, montrés du plus récent au plus ancien à `GET /demo/messages`. Cette route n'existe qu'en `captured` ; elle n'est pas réservée à la machine locale, pour que la démonstration l'ouvre sur le téléphone.
3. **Le lien** est `<WEB_ORIGIN>/session#<jeton>`, le même jeton que le témoin. Le fragment n'est jamais envoyé à un serveur : aucune ligne de requête ni aucun journal ne le porte. `WEB_ORIGIN` est un réglage (origine http(s) seulement), jamais l'en-tête Host : un Host forgé ne met pas un autre site dans le lien. `captured` sans `WEB_ORIGIN` refuse de démarrer.
4. **`POST /v1/web/session/claim`** `{ token }` : la page lit le fragment, le retire aussitôt de l'adresse et de l'historique (`/session`), puis l'envoie dans le corps. Jeton inconnu, modifié ou mal formé : 404 `SESSION_NOT_FOUND`, aucun témoin. Sinon 204 et le témoin habituel (057), sauf si le navigateur porte déjà un témoin qui nomme une **autre session ouverte** : il est gardé, pour qu'un lien hostile n'efface pas la preuve d'un visiteur garé, et la page montre alors sa propre session. Sans limite par adresse (057.8).
5. **`POST /v1/web/session/link-text`** `{ phone, language }`, témoin requis. Refus dans cet ordre : `TEXTS_UNAVAILABLE` (503, `none`), `SESSION_NOT_FOUND` (404), `SESSION_NOT_TEXTABLE` (409 : `CREATED` ou session fermée), `INVALID_PHONE` (400 : numéro du Canada ou des États-Unis, 10 chiffres, indicatif et central de 2 à 9, `1` ou `+1` permis devant), `TOO_MANY_TEXTS` (429). Réponse 202 ; le texto part après la réponse (crochet `onResponse`), en `+1` et 10 chiffres : « Palier : votre place A-1 à Parking Démo » ou « Palier: your spot A-1 at Parking Démo », puis le lien, dans la langue de la page.
6. **Limites en mémoire** : 3 textos par hachage du jeton par 24 h, 5 par adresse par 10 min ; un refus par adresse rend le compte de la session. Jamais compté par numéro.
7. **Zéro jour pour le numéro** : ni base, ni journal des événements, ni journal du serveur. Le journal inscrit `sessionId` et le canal (`session link sent` ou `session link not sent`), jamais l'erreur du fournisseur (elle peut citer le numéro), et aucun refus de cette route n'est journalisé. `WebSessionRecord` porte désormais `sessionId`, pour ce journal seulement ; la vue de la page n'en porte toujours aucun. Journaux du fournisseur plafonnés à 90 jours.
8. **Page** : `GET /v1/web/session` répond `textLink` (vrai pour une session entrée, encore ouverte, en `captured`). Le formulaire « Recevoir le lien par texto » vit sous les chiffres de la session ouverte, jamais sur la page de paiement ; le champ se vide après l'envoi. La ligne « Votre numéro sert à envoyer ce texto une seule fois. Palier ne le conserve pas. » est sous le champ et dans `docs/privacy-notice.md`.

**Écartés.** Jeton dans le chemin ou la requête (journaux), numéro demandé sur la page de paiement, coordonnées gardées sur la session.

**Avant la production (responsable).** Comptes Twilio et Postmark, vérification du numéro sans frais, permissions géographiques Canada/É.-U., suivi des clics désactivé, lecture de la Loi 25.

**Limites connues.**

- Les limites et la capture vivent dans la mémoire de chaque processus.
- Quiconque lit `/demo/messages` peut ouvrir les sessions qui y figurent : c'est un outil de développement et de démonstration.
- Le lien vaut le témoin : qui reçoit le texto retrouve la session pendant 30 jours.
