# Tattle — vidéo de présentation

44 s · 30 fps · 1920×1080 (`TattlePromo`) et 1080×1920 (`TattlePromoVertical`).
Fond sombre (`--ground` #0c0c0d du thème sombre), accent teal #4fb3c8 / #1b6c80,
IBM Plex Sans + IBM Plex Mono, logo bulle-épingle (`apps/web/src/components/brand.tsx`),
glyphes de statut et de priorité repris de `issue-meta.tsx`, textes du widget
repris de `packages/widget/src/i18n.ts` (locale `fr`). Le tableau de bord n'est
qu'en anglais dans l'app : ses libellés restent en anglais, la narration est en français.

| # | Scène | Temps | Texte à l'écran | Image et mouvement |
|---|---|---|---|---|
| 1 | Accroche | 0–4 s | « Vos utilisateurs voient les bugs. » puis « Vous, rarement. » | Typo cinétique, mots qui montent du flou. En profondeur, une erreur console et un toast flous dérivent. |
| 2 | Logo | 3,7–7 s | **Tattle** · « Bugs et idées, signalés depuis vos apps. » | La bulle se pose (ressort), l'épingle apparaît, le mot glisse à côté. Halo teal. |
| 3 | Signaler | 6,7–19 s | 01 — Signaler · « Un bug ? Deux clics. » · « Capture annotée, message, envoi. Sans quitter l'app. » | Fenêtre de navigateur inclinée qui se redresse sur une boutique fictive (« Lune ») en erreur. Le curseur ouvre le widget, écrit « Le paiement échoue quand je clique sur Payer. », capture l'écran, entoure l'erreur dans l'éditeur d'annotation, envoie → « Merci ! C'est bien reçu. » |
| 4 | Contexte | 18,7–27 s | 02 — Comprendre · « Le rapport arrive avec tout son contexte. » | La carte du rapport au centre ; six cartes arrivent en profondeur, reliées par des traits : étapes avant le signalement, erreur console, requête en échec, appareil, compte, version. |
| 5 | Trier | 26,7–36 s | 03 — Trier · « Votre équipe trie en quelques touches. » · « Ou confiez le tri à un agent, via MCP. » | Le tableau de bord (thème sombre). Le rapport entre dans Triage, le compteur passe à 3, la ligne est sélectionnée, priorité Urgent, assignation, touche A → « #42 accepted into Backlog ». Une puce agent MCP apparaît. |
| 6 | Corriger | 35,7–41 s | 04 — Corriger · « Pull request fusionnée, bug corrigé. » · « Et l'utilisateur le sait. » | Carte de pull request « Fixes Tattle #42 » qui passe à Merged ; l'issue #42 passe de In review à Done (« GitHub moved it to Done ») ; dans le widget, « Mes signalements » affiche « Corrigé » et la réponse de l'équipe. |
| 7 | Fin | 40,7–44 s | **Tattle** · « Signalé. Compris. Corrigé. » · Auto-hébergé · Open source · Prêt pour les agents · `ghcr.io/lilybarberou/tattle` | Logo, accroche en trois temps, puces, commande Docker. Fondu au noir. |

Audio : aucune musique fournie. Déposer un fichier dans `public/audio/` et passer
`soundtrack: "audio/<fichier>"` dans les props (voir `README.md`).
