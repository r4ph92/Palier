# 057 — Page de session retrouvée par le témoin du navigateur

**Contexte.** #56 : le visiteur entré sans l'app (#55, décision 054) veut revoir sa place et le montant à ce jour depuis le même navigateur, sans compte. #55 a posé le témoin `palier_web_session` (32 octets, SHA-256 en base, `Path=/v1/web`, 30 jours) sans encore le lire. Q45 : le numéro de place seul n'est jamais une preuve.

**Décision.**

1. **Une adresse pour tous** : la page est servie à `/session` (et `/session/:ignored`, la même page). Elle ne lit rien de son adresse ; elle appelle `GET /v1/web/session`, qui ne lit que le témoin. Aucun paramètre de chemin ou de requête n'existe sur la route : une place ou un identifiant dans le lien ne trouve rien.
2. **Le témoin seul prouve.** Un témoin absent, mal formé (autre chose que 43 caractères base64url) ou modifié donne 404 `SESSION_NOT_FOUND`, le même corps que les autres routes de session, sans rien dire d'aucune session. La recherche passe par l'index unique sur `web_token_hash` et exige `identity_kind = 'WEB'`.
3. **30 jours aussi côté serveur** : une session entrée il y a plus de 30 jours n'est plus trouvée, même si le témoin est rejoué au-delà de son `Max-Age`. `WEB_SESSION_LIFETIME_DAYS` règle les deux.
4. **Trois vues** : `open` (place, heure d'entrée, durée, montant à ce jour au tarif figé à l'entrée et à l'horloge de l'API, plafond du jour), `receipt` (le reçu de `receiptOf`, le même que la sortie de l'app) et `ended` (annulée avant la barrière, fermée par le personnel ou prélèvement en attente : aucun reçu à montrer). La vue ne porte aucun identifiant de session. Réponse `Cache-Control: no-store`.
5. **QR rescanné** : le devis (`POST /v1/web/entries/quote`, sous `/v1/web`, donc avec le témoin) répond `openSessionHere: true` quand le témoin nomme une session ouverte dans le stationnement de cette borne ; la page d'entrée remplace alors l'adresse par `/session` au lieu d'offrir un paiement. Une session ouverte dans un autre stationnement n'empêche pas l'entrée.
6. **Lien après l'entrée** : la page d'entrée admise montre « Voir ma session » vers `/session`.
7. **Rafraîchissement** : la page relit la session chaque minute tant qu'elle est ouverte.
8. **Sans limite par adresse** sur `GET /v1/web/session` : un jeton de 256 bits ne se devine pas, la lecture est indexée, et une limite bloquerait la page qui se rafraîchit.

**Limites connues.**

- Seul le navigateur qui a servi à entrer retrouve la session : un autre navigateur, une navigation privée fermée ou des témoins effacés la perdent (les deux autres preuves de Q45 restent à faire).
- `POST /v1/web/entries` ne refuse pas une seconde entrée au même navigateur : seule la page l'évite, en montrant la session.

**Addendum (#59, 2026-12-07).** Un second chemin pose le témoin : le lien envoyé par texto, `<WEB_ORIGIN>/session#<jeton>`. La page lit le fragment, le retire de l'adresse et l'envoie dans le corps de `POST /v1/web/session/claim`, qui le cherche par `findWebSession` et pose le témoin habituel, sauf si le navigateur en porte déjà un qui nomme une autre session ouverte. Le point 1 tient toujours : aucune route serveur ne lit une adresse, et le jeton n'apparaît dans aucune ligne de requête. La première limite connue tombe pour qui a reçu le lien. Détails : `docs/decisions/060`.
