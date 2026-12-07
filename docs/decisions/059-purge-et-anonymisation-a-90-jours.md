# 059 — Purge des événements et anonymisation des sessions à 90 jours

**Contexte.** #80 : Julie veut que ses renseignements identifiants soient supprimés ou anonymisés 90 jours après chaque visite (Q23, D11). Chaque événement porte déjà sa date de purge (037) ; 051 a tranché qu'aucun sous-ensemble n'est gardé au-delà de 90 jours, Stripe gardant la charge et `metadata.sessionId`. Les sessions WEB (054, 057) portent en plus le hachage du témoin et le client Stripe.

**Décision.**

1. **Tâche `purge_expired_events`** (`domain/retention/purgeExpiredData.ts`, `scheduler/startRetentionPurge.ts`) : quotidienne et au démarrage, sur chaque instance, à l'horloge partagée (l'horloge de test en développement). Une seule lecture de l'horloge ; la limite est `now - EVENT_RETENTION_HOURS` (2 160 h), la même constante que la date de purge des événements. Le journal ne porte que trois compteurs.
2. **Une transaction, sans verrou de stationnement** (`PostgresRetentionRepository`) : une session fermée et réglée n'a plus d'autre écrivain.
3. **Événements** : supprimés quand `purge_after <= now` (037, par événement, même pour une session encore ouverte), et tous ceux d'une session anonymisée dans la même instruction, y compris un événement écrit après la sortie (boucle de sortie) dont la date de purge n'est pas encore passée.
4. **Sessions anonymisées** : `CLOSED_PAID`, `CLOSED_BY_STAFF` et `CANCELLED` sans libération d'autorisation en attente, fermées (`coalesce(exit_at, cancelled_at)`) depuis 90 jours. On efface `user_id`, `vehicle_id`, `plate`, `web_token_hash`, `stripe_customer_id`, `payment_intent_id`, `card_last4` et `consumed_spot_hold_id`, et on pose `anonymized_at`. Une session ouverte (même sans sortie depuis 90 jours, 043) et `CLOSED_CAPTURE_PENDING` ne sont jamais anonymisées : leur paiement a encore besoin de l'intention.
5. **Pas de table d'agrégat** : la ligne anonymisée reste la source de l'occupation quotidienne (parking, heures d'entrée et de sortie, montants, genre d'identité, besoins du véhicule, places). Une table agrégée pourra en être tirée plus tard sans perte.
6. **Migration 0058** : colonne `anonymized_at`, troisième branche du `CHECK parking_session_identity_complete` (une session anonymisée, de l'un ou l'autre genre, ne nomme personne ni aucune carte ; les deux branches existantes exigent `anonymized_at is null`), index partiel `parking_session_awaiting_anonymization_index` sur `coalesce(exit_at, cancelled_at)` tant que `anonymized_at` est nul.
7. **Holds de place** : un hold terminé (non `ACTIVE`) expiré depuis 90 jours et qu'aucune session ne cite plus est supprimé, puisqu'il nomme le conducteur.
8. **Effets visibles** : les reçus se lisent par `user_id`, donc une session anonymisée disparaît de « Reçus » ; la page web cherche par `web_token_hash`, donc son lien répond « Session introuvable ».

**Limites connues.**

- Une visite de plusieurs jours perd ses premiers événements avant que la session soit anonymisée : chaque événement suit sa propre date (037).
- La ligne anonymisée garde les heures exactes et `has_accessible_permit` ; avec la charge Stripe (`metadata.sessionId`, 051), Stripe peut relier la ligne à une carte, ce que 051 accepte.
- `presence_confirmed_by` et `staff_closed_by` (membres du personnel, pas le conducteur) restent ; le `CHECK` de `CLOSED_BY_STAFF` exige le second.
- Le tableau de bord nomme une session de compte anonymisée « Visiteur sans compte », le libellé d'une plaque absente.
- Les holds jamais utilisés plus récents que 90 jours, les comptes et les véhicules eux-mêmes ne relèvent pas de cette purge.

**Preuve.** Tests unitaires `purgeExpiredData.test.ts` et `postgresRetention.test.ts` (exécuteur scripté, 002). Joué le 2026-12-06 sur `palier_l80` migrée en 0058, dans une transaction annulée : Julie payée fermée il y a 91 jours et une session WEB payée fermée il y a 91 jours → anonymisées, 3 événements chacune supprimés (dont la boucle de sortie datée de 90 jours), parking, jour, durée de 2 h et 600 ¢ gardés ; Julie fermée il y a 89 jours → intacte avec ses 3 événements ; session ouverte depuis 120 jours → intacte.
