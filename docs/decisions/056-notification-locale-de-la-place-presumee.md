# 056 — Notification locale de la place présumée

**Contexte.** #25 demandait « Où êtes-vous garé ? » sur l'écran verrouillé, envoyé par l'API via APNs à la sortie du stationnement. Après le spike #14, l'expert a amendé la carte au nom du responsable produit (2026-12-07) : `onLotExit` n'a pas d'utilisateur, la sortie n'est pas validée et joint Julie loin de sa voiture. L'app est vivante à la présomption (Q41) : c'est le moment de notifier.

**Options.**
- **Notification distante par APNs à la sortie du stationnement.** Jetons d'appareil, envoi par l'API, compte Apple Developer avec la capacité Push. Écartée : la sortie n'est pas un signal fiable, et la surface d'attaque grandit pour rien.
- **Notification locale à la présomption, sans allée détectée (retenue).** `expo-notifications`, déclenchement immédiat (`trigger: null`), aucun jeton ne quitte l'iPhone, aucune route d'API.

**Décision.**
- **Quand.** Quand `WalkAwayWatch` voit Palier accepter une marche sans allée (`aisleMinor` nul), l'API a présumé la place assignée sur la seule marche : c'est là que Julie peut être ailleurs. Une allée détectée, celle de la place (présumée) ou une autre (question de #21), ne notifie rien. La marche gardée hors ligne et envoyée plus tard suit la même règle.
- **Seulement en arrière-plan.** `AppState.currentState` à `active` : rien, l'écran dit déjà « Garé en A-1 ». Aucun gestionnaire de premier plan n'est installé, donc iOS ne l'afficherait pas non plus.
- **Texte.** « Garé en A-1 — Ailleurs ? Touchez pour corriger. » / « Parked in A-1 — Somewhere else? Tap to correct. », dans la langue de l'app au moment de la présomption (`session.whereParked.presumedNotification`). Le texte ne demande pas de réponse : le « aucun geste » de Q36 tient.
- **Toucher.** La notification porte `{ kind: 'presumedSpot', sessionId }`. Le toucher (y compris celui qui relance l'app, lu par `getLastNotificationResponse`) ramène l'onglet Session et ouvre « Ce n'est pas ma place » (#22) pour cette session, une fois : la demande est effacée dès que le formulaire s'ouvre, et un retour sur l'onglet ne le rouvre pas. Une session qui n'est plus présumée garde ses détails.
- **Permission.** Demandée une fois, quand la barrière du scanner s'ouvre (après l'explication « Toujours »), donc avant le premier scan. Refusée, rien ne s'affiche ; la session reste présumée et « Ce n'est pas ma place » reste offert.
- **Configuration.** Plugin `['expo-notifications', { enableRemoteNotifications: false }]` : pas d'entitlement `aps-environment`, donc pas de capacité Push sur l'App ID `ca.palier.app`. Nouveau build de développement requis (décision 049).
- **Panneau de signaux.** « Stationné dans 10 s (passez l'app en arrière-plan) » envoie la marche 10 secondes plus tard, le temps de quitter l'app dans le simulateur.

**Conséquences.** Une place libre présumée à tort reste un risque accepté, couvert par « Place prise » (022). La sortie du stationnement reste la réserve si #20 échoue (décision 055). La preuve est unitaire (décision 002) : le module `expo-notifications` est simulé ; l'affichage réel sur l'écran verrouillé et le toucher se vérifient dans le build de développement. S'écarte de la lettre de Q41, qui prévoyait une notification différée à la sortie de région.
