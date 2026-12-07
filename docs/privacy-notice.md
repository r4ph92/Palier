# Avis de confidentialité (brouillon)

**Statut : à valider.** Le texte ci-dessous est un brouillon pour l'équipe ; la version finale doit être approuvée par le responsable de l'organisation avant la mise en production.

Version en vigueur : la version courante, celle de `PRIVACY_NOTICE_VERSION` dans `packages/shared-types/src/privacy.ts`. Changer la version oblige chaque conducteur à accepter à nouveau avant d'utiliser Palier.

## Texte affiché (FR)

**Vos renseignements**

Pour stationner avec Palier, nous recueillons :

- votre plaque d’immatriculation
- les heures d’entrée et de sortie
- l’allée et la place détectées
- la référence de paiement

Ces renseignements servent à trouver votre place, à facturer le stationnement et à assurer la sécurité des lieux.

Les renseignements identifiants sont conservés 90 jours après votre visite, puis anonymisés.

Boutons : « J'accepte » et « Refuser ». Refuser affiche : « Palier ne peut pas être utilisée sans votre consentement. » avec « Se déconnecter ».

## Texte affiché (EN)

**Your information**

To park with Palier, we collect:

- your licence plate number
- your entry and exit times
- the aisle and spot detected
- a payment reference

We use this to find your spot, bill your parking and keep the lot secure.

Identifying information is kept 90 days after your visit, then anonymized.

Buttons: "I accept" and "Decline". Declining shows: "Palier cannot be used without your consent." with "Sign out".

## Visiteurs sans compte (page web)

Texte affiché sur la page `/q/:token`, dans le bloc de paiement, au-dessus du portefeuille et du bouton de carte. Aucun bouton d'acceptation et aucune acceptation enregistrée : la ligne informe, le paiement vaut accord. Rien n'apparaît quand le parking est complet ou le QR refusé. `PRIVACY_NOTICE_VERSION` ne change pas (`docs/decisions/054`, addendum).

### Texte affiché (FR)

En payant, vous acceptez que Stripe conserve votre moyen de paiement pour que Palier facture le temps réel à la sortie, même au-delà de 24 h. Palier garde les renseignements de votre visite 90 jours.

**Vos renseignements** (se déplie sur la page)

Si vous entrez sans l’app, Palier conserve :

- les heures d’entrée et de sortie
- la place attribuée
- la référence de paiement
- un témoin de 30 jours sur ce navigateur, pour retrouver votre session

Palier ne conserve ni plaque ni compte.

Votre adresse courriel, si votre portefeuille ou le formulaire la fournit, sert au lien de votre session et à votre reçu ; elle reste chez Stripe, Palier ne la conserve pas.

Ces renseignements servent à trouver votre place, à facturer le stationnement et à assurer la sécurité des lieux.

Les renseignements identifiants sont conservés 90 jours après votre visite, puis anonymisés.

### Texte affiché (EN)

By paying, you agree that Stripe keeps your payment method so Palier can bill the actual time at the exit, even beyond 24 hours. Palier keeps your visit details for 90 days.

**Your information** (unfolds on the page)

If you enter without the app, Palier keeps:

- your entry and exit times
- the spot assigned to you
- a payment reference
- a 30-day cookie on this browser, so you can find your session again

Palier keeps no licence plate and no account.

Your email address, if your wallet or the form provides it, is used for your session link and your receipt; it stays with Stripe, and Palier does not keep it.

We use this to find your spot, bill your parking and keep the lot secure.

Identifying information is kept 90 days after your visit, then anonymized.

### Page de session : lien par texto (#59)

Sous le champ « Recevoir le lien par texto » de la page `/session`, affiché seulement pour une session entrée et encore ouverte :

- FR : Votre numéro sert à envoyer ce texto une seule fois. Palier ne le conserve pas.
- EN : Your number is used to send this text once. Palier does not keep it.

La clé est `textLinkNote` dans `apps/api/src/http/web/page/sessionText.js` (`docs/decisions/060`).

### Page de session : passe Wallet (#60)

Le bouton « Ajouter à Apple Wallet » (« Passe Wallet (test) » en développement) n'ajoute aucune donnée conservée par Palier. Le passe reste sur le téléphone du visiteur, et dans son iCloud, jusqu'à ce qu'il le supprime ; il porte le stationnement, la place, l'heure d'entrée et le lien de la session, jamais de plaque, de carte ni de montant. Palier ne garde rien de plus : ni le passe, ni son numéro de série. Le lien du passe meurt avec la session : 30 jours après l'entrée, puis la purge de #80. Le texte affiché ne change pas (`docs/decisions/061`).

### Page de paiement : courriel (#58)

La ligne sur l'adresse courriel ci-dessus (clé `noticeEmail`). Sous le champ « Courriel (facultatif) » du formulaire de carte :

- FR : Pour recevoir le lien de votre session et votre reçu.
- EN : To receive your session link and your receipt.

La clé est `cardEmailNote` dans `apps/api/src/http/web/page/entryText.js` (`docs/decisions/062`).

Les clés de texte sont `notice*` dans `apps/api/src/http/web/page/entryText.js`. Chaque story qui ajoute une donnée conservée à la visite web (#58, #59, #60) ajoute sa ligne ici et dans cette liste.

## Hors du texte affiché

- **Position de l'appareil (#5).** Avec la permission « pendant l'utilisation », l'app lit la position du téléphone pour trier les stationnements par distance. Le calcul se fait sur l'appareil ; la position n'est jamais envoyée à Palier ni conservée (`docs/decisions/015`). Le texte affiché et `PRIVACY_NOTICE_VERSION` ne changent pas : à confirmer par le responsable avant la mise en production. La raison montrée par iOS est `NSLocationWhenInUseUsageDescription` dans `apps/mobile/app.config.ts` ; Expo Go montre la sienne.
- **Journal des événements de visite (#156).** Chaque étape d'une visite (scan, ouverture de la barrière, boucle, allée détectée, place présumée ou confirmée, annulation) est inscrite avec la plaque, les heures, l'allée détectée et la place, et purgée 90 jours après chaque événement ; jamais d'adresse courriel, de carte ni d'identifiant de paiement (`docs/decisions/037`). Cela reste dans l'avis actuel (stationnement, plaque, heures) : `PRIVACY_NOTICE_VERSION` ne change pas.
- **Journal de sortie (#157).** Le journal de la visite inscrit aussi le mode de sortie (app, plaque, transpondeur ou balise, jamais la plaque lue ni l’identifiant du transpondeur) et les montants capturés, purgés 90 jours après chaque événement. Couvert par la finalité de facturation et la durée déjà déclarées : le texte affiché et `PRIVACY_NOTICE_VERSION` ne changent pas (`docs/decisions/052`) ; à confirmer par le responsable avant la mise en production.
- **Limite atteinte au journal du serveur (#228).** Quand un conducteur atteint une limite de requêtes, le journal du serveur inscrit une ligne avec son identifiant interne (un UUID, comme le `sessionId` déjà au journal) et le nom de la limite ; jamais de courriel, de plaque, de contenu de QR, de numéro de place ni de donnée de carte. Durée de conservation des journaux à fixer, 90 jours au plus. Le texte affiché et `PRIVACY_NOTICE_VERSION` ne changent pas (`docs/decisions/052`) : à confirmer par le responsable avant la mise en production.
- **Adresse IP au journal du serveur (#297).** Les routes publiques `/v1/web` limitent les requêtes par adresse IP, en mémoire du processus ; le journal du serveur inscrit l'adresse IP de la requête comme pour toute requête HTTP, sans plaque, sans contenu de QR et sans donnée de carte. Durée de conservation des journaux à fixer, 90 jours au plus. Le texte affiché ne la nomme pas : à confirmer par le responsable avant la mise en production.

- **Adresse courriel du lien et du reçu (#58).** Palier garde l'adresse zéro jour : il la lit chez Stripe, sur le moyen de paiement, au moment d'envoyer le courriel d'entrée et le reçu, puis l'oublie ; ni base, ni journal des événements, ni journal du serveur, qui n'inscrit que l'identifiant de session et le canal. Après l'anonymisation de #80, Palier n'y a plus accès. Le fournisseur de courriels (Postmark par défaut) reçoit l'adresse et le texte ; le courriel d'entrée contient le lien de la session. Ses journaux sont plafonnés à 90 jours. À confirmer par le responsable avant la mise en production (`docs/decisions/062`).
- **Numéro de téléphone du lien par texto (#59).** Palier garde le numéro zéro jour : ni base, ni journal des événements, ni journal du serveur, qui n'inscrit que l'identifiant de session et le canal. Le fournisseur de textos (Twilio par défaut) reçoit le numéro et le texte, qui contient le lien de la session ; ses journaux sont plafonnés à 90 jours. À confirmer par le responsable avant la mise en production (`docs/decisions/060`).

## Hors de cet avis

- L'évaluation des facteurs relatifs à la vie privée (Loi 25) est un document distinct.
- La purge après 90 jours (#80) : événements supprimés, sessions fermées depuis 90 jours anonymisées, sans sous-ensemble gardé (`docs/decisions/059`). Elle applique la durée déjà annoncée : le texte affiché et `PRIVACY_NOTICE_VERSION` ne changent pas.
