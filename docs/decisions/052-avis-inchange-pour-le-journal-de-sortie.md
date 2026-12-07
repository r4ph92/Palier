# 052 — Avis de confidentialité inchangé pour le journal de sortie

**Contexte.** #177 : depuis #157, le journal des événements d'une visite inscrit aussi le mode de sortie (app, plaque, transpondeur, balise) et les montants capturés. Fallait-il une nouvelle ligne dans l'avis et un changement de `PRIVACY_NOTICE_VERSION` ? Décision prise le 2026-12-06 par l'expert, au nom du responsable produit.

**Décision.** Option B : l'avis et sa version restent tels quels. `docs/privacy-notice.md` note sous « Hors du texte affiché » ce qui est inscrit, à confirmer par le responsable avant la mise en production.

**Raison.** Le journal ajoute le nom du mode de sortie, jamais la plaque lue ni l'identifiant du transpondeur, et les montants, sous la finalité de facturation et la durée de 90 jours déjà déclarées, comme tranché pour #156. L'avis est un brouillon en attente d'approbation : changer la version maintenant ferait accepter l'avis deux fois. B peut devenir A plus tard ; une nouvelle acceptation ne se défait pas.

**Conséquences.** Aucun conducteur n'est renvoyé vers l'avis. Si #177 ou #171 (`docs/decisions/051`) est rouvert, le changement d'avis se regroupe avec celui fait à la validation du texte final, en un seul changement de version.
