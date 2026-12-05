import type { settings as en } from "../en/settings";

export const settings: typeof en = {
	title: "Paramètres du projet",
	description: (name, key) => `${name} · clé publique ${key}`,
	ownersAndAdminsOnly:
		"Seuls les propriétaires et les admins peuvent modifier ce réglage.",
	navTitle: "Paramètres",
	navLabel: "Rubriques des paramètres",
	nav: {
		general: "Général",
		install: "Installer le widget",
		widget: "Widget",
		keys: "Clés et identité",
		origins: "Sites autorisés",
		chat: "Discord et Slack",
		webhooks: "Webhooks",
		github: "GitHub",
		portal: "Demandes publiques",
		members: "Membres",
		danger: "Zone sensible",
	},
	general: {
		title: "Général",
		description:
			"Le nom du projet, affiché dans la barre latérale et dans les données des webhooks.",
		name: "Nom",
	},
	install: {
		title: "Installer le widget",
		description1:
			"Ajoute un bouton à votre app. Vos utilisateurs signalent un bug avec une capture d'écran annotée, ou suggèrent une idée.",
		description2:
			"Les étapes avant le signalement, les erreurs de la console, les requêtes en échec et l'appareil sont joints automatiquement.",
		platform: "Plateforme",
		tabWeb: "Site web",
		tabApi: "Apps mobiles et autres (API)",
		releaseBefore: "Renseignez",
		releaseAfter:
			"avec la version de votre app à chaque déploiement : les tickets indiquent les versions où ils ont été vus, et un bug terminé qui est signalé de nouveau est rouvert comme régression.",
		identify: "Puis identifiez l'utilisateur connecté",
		identifyComment:
			"Après la connexion, pour que chaque signalement indique qui l'a envoyé :",
		apiBefore:
			"Swift, Kotlin, Flutter, React Native ou un backend : envoyez les signalements en une requête JSON. La",
		apiLink: "référence de l'API d'ingestion",
		apiAfter: "détaille chaque champ.",
		keyLine: (name) => `${name} · clé publique`,
		copyKey: "Copier la clé publique",
		keyCopied: "Clé publique copiée",
		tabReactNative: "React Native",
		tabOther: "Autre app (API)",
		pasteBefore: "Collez-le avant",
		pasteAfter: "sur chaque page. Ensuite, dites qui est connecté avec",
		rnIntro:
			"Enveloppez votre app dans le provider, autour de la navigation : ce qu'il enveloppe est ce que montrent les captures.",
		rnPackageBefore: "Le paquet n'est pas encore sur npm : le",
		rnPackageLink: "guide du SDK",
		rnPackageAfter: "explique comment l'installer.",
		stepsLabel: "Étapes de l'installation",
		steps: {
			keyTitle: "Clé créée",
			keyText: (name) => `Pour ${name}`,
			originTitle: "Site autorisé",
			originNone:
				"Pour l'instant, n'importe quel site peut envoyer des signalements. Ajoutez le vôtre avant la mise en ligne.",
			originAfterReport:
				"Les signalements arrivent déjà. Ajoutez vos sites pour fermer la porte aux autres.",
			originAdd: "Ajouter un site",
			originList: (first, more) =>
				more > 0 ? `${first} et ${more} de plus` : first,
			waitTitle: "En attente du premier signalement…",
			waitText: "Ouvrez votre site ou votre app et envoyez un essai.",
			reportTitle: "Premier signalement reçu",
			reportFrom: (where) => `Depuis ${where}`,
			openIssue: (number) => `Ouvrir #${number}`,
			openTriage: "Le voir dans le Triage",
		},
	},
	keys: {
		title: "Clés et identité",
		description:
			"La clé publique va dans le code de votre app. Le secret d'identité reste sur votre serveur.",
		publicKey: "Clé publique",
		publicKeyHelp:
			"Elle est publique : elle figure dans le code de vos pages. Elle ne fait qu'accepter des signalements, depuis vos sites autorisés.",
	},
	origins: {
		title: "Sites autorisés",
		anySite:
			"N'importe quel site peut envoyer des signalements avec cette clé. Très bien pendant les tests ; ajoutez l'adresse de votre app avant la mise en ligne.",
		onlyThese:
			"Seuls ces sites peuvent envoyer des signalements avec cette clé.",
		mobile:
			"Les apps mobiles ne sont pas concernées : elles n'envoient pas d'adresse de site.",
		label: "Une adresse par ligne",
		save: "Enregistrer les sites",
		list: "Sites autorisés à envoyer des signalements",
		addLabel: "Ajouter un site",
		addPlaceholder: "boutique.exemple.fr",
		add: "Ajouter",
		hint: "Le https:// est ajouté pour vous. Une adresse de page collée ne garde que son site.",
		remove: (site) => `Retirer ${site}`,
		invalid: (value) => `« ${value} » n'est pas une adresse de site.`,
		already: (site) => `${site} est déjà dans la liste.`,
		added: (site) => `${site} ajouté`,
		removed: (site) => `${site} retiré`,
		removeTitle: (site) => `Retirer ${site} ?`,
		removeDescription: (site) =>
			`Le widget de ${site} n'enverra plus de signalements : ils seront refusés.`,
		removeLastDescription: (site) =>
			`C'est le dernier site de la liste : une fois retiré, n'importe quel site, ${site} compris, pourra envoyer des signalements avec cette clé.`,
		removeConfirm: "Retirer le site",
	},
	identity: {
		title: "Identité vérifiée",
		description1:
			"Les utilisateurs suivent leurs signalements et échangent avec vous depuis le widget. Par défaut, chaque appareil voit les signalements envoyés depuis cet appareil.",
		description2:
			"Activez cette option pour qu'un utilisateur connecté retrouve tous ses signalements, sur tous ses appareils : votre serveur signe son identifiant avec ce secret, et le widget transmet la signature. Un identifiant sans signature valide n'ouvre jamais les signalements de personne.",
		description3:
			"Tant que l'option est active, un signalement envoyé par un utilisateur vérifié n'appartient qu'à lui : l'appareil d'où il vient ne l'affiche plus de lui-même. Remplacer le secret invalide toutes les signatures faites avec l'ancien : tant que votre serveur ne signe pas avec le nouveau, les utilisateurs connectés ne voient que ce que leur appareil a envoyé sans connexion. Désactiver l'option rend à chaque appareil tous les signalements envoyés depuis celui-ci, vérifiés ou non.",
		secret: "Secret d'identité : gardez-le sur votre serveur",
		server: "Sur votre serveur, pour l'utilisateur connecté (Node)",
		serverComment:
			"Envoyez-le à la page avec les autres données de l'utilisateur connecté.",
		otherLanguage:
			"Dans un autre langage : le HMAC-SHA256 de l'identifiant de l'utilisateur avec ce secret, en hexadécimal. En PHP,",
		client: "Puis dans votre app, avec le même identifiant",
		replaced:
			"Nouveau secret. Mettez à jour votre serveur : les signatures faites avec l'ancien ne fonctionnent plus et, d'ici là, les utilisateurs connectés ne voient que ce que leur appareil a envoyé sans connexion.",
		replace: "Remplacer le secret",
		turnedOff:
			"L'identité vérifiée est désactivée. Chaque appareil voit tous les signalements envoyés depuis celui-ci, vérifiés ou non.",
		turnOff: "Désactiver",
		replaceTitle: "Remplacer le secret d'identité ?",
		replaceDescription:
			"Les apps qui signent l'identité de leurs utilisateurs avec le secret actuel ne seront plus reconnues tant que leur serveur ne signera pas avec le nouveau. D'ici là, les utilisateurs connectés ne verront que ce que leur appareil a envoyé sans connexion.",
		replaceConfirm: "Remplacer le secret",
		turnOffTitle: "Désactiver l'identité vérifiée ?",
		turnOffDescription:
			"Le secret est supprimé : les apps qui signent l'identité de leurs utilisateurs avec lui ne seront plus reconnues, et la réactivation crée un nouveau secret dont leur serveur aura besoin. Chaque appareil revoit tous les signalements envoyés depuis celui-ci, vérifiés ou non.",
		turnOffConfirm: "Désactiver l'identité vérifiée",
		turnedOn:
			"L'identité vérifiée est activée. Ajoutez la signature sur votre serveur.",
		turnOn: "Activer l'identité vérifiée",
		state: (on) =>
			`L'identité vérifiée est ${on ? "activée" : "désactivée"}. Seuls les propriétaires et les admins peuvent voir le secret ou modifier ce réglage.`,
	},
	chat: {
		title: "Discord et Slack",
		description1:
			"Publie dans un salon les nouveaux signalements, les changements de statut et de personne assignée, et les commentaires.",
		description2:
			"Discord : paramètres du salon → Intégrations → Webhooks → Nouveau webhook → Copier l'URL. Slack : une URL d'Incoming Webhook.",
		testSent: "Message de test envoyé",
		testFailed: (error) => `Échec du test : ${error}`,
		sendTest: "Envoyer un test",
		remove: "Retirer ce salon",
		removed: "Salon retiré",
		removeTitle: (service) => `Retirer ce salon ${service} ?`,
		removeDescription:
			"Les nouveaux signalements, changements et commentaires ne seront plus publiés dans ce salon. Cette action est irréversible.",
		removeConfirm: "Retirer le salon",
		removing: "Suppression…",
		ownersOnly:
			"Seuls les propriétaires et les admins peuvent ajouter ou retirer des salons.",
		added: (service) => `Salon ${service} ajouté`,
		addFailed: "Impossible d'ajouter le salon",
		url: "URL du webhook",
		add: "Ajouter le salon",
		language: "Langue",
		languageHelp:
			"Les messages Discord et Slack de ce projet sont rédigés dans cette langue.",
	},
	webhooks: {
		title: "Webhooks",
		description1:
			"Nous envoyons chaque événement en JSON (POST) à votre agent ou à votre serveur, avec 5 nouvelles tentatives en cas d'échec.",
		checkBefore: "Vérifiez l'en-tête",
		checkMiddle: ": un HMAC-SHA256 de",
		checkAfter: "avec le secret.",
		eventHelp: {
			"report.created":
				"Un utilisateur a envoyé un signalement depuis le widget",
			"issue.created":
				"Un ticket a été ouvert, depuis un signalement ou à la main",
			"issue.updated":
				"Le statut, la priorité, les étiquettes, la personne assignée ou la PR ont changé",
			"comment.created": "Quelqu'un, ou un agent, a commenté",
			"message.created":
				"Un auteur de signalement a écrit à l'équipe, ou l'équipe lui a répondu",
		},
		pingDelivered: (status) => `Ping reçu (HTTP ${status})`,
		pingFailed: (error) => `Échec du ping : ${error}`,
		delete: "Supprimer ce webhook",
		deleted: "Webhook supprimé",
		deleteTitle: "Supprimer ce webhook ?",
		deleteDescription:
			"Les événements ne seront plus envoyés à cette adresse, et son secret de signature cesse de fonctionner. Cette action est irréversible.",
		deleteConfirm: "Supprimer le webhook",
		deleting: "Suppression…",
		everyEvent: "Tous les événements",
		signingSecret: "Secret de signature",
		ownersOnly:
			"Seuls les propriétaires et les admins peuvent ajouter ou supprimer un webhook, ou voir son secret.",
		added: "Webhook ajouté",
		addFailed: "Impossible d'ajouter le webhook",
		endpoint: "Ajouter une adresse",
		events: "Événements, ou aucun pour tous les recevoir",
		add: "Ajouter le webhook",
		recent: "Envois récents",
		event: "Événement",
		result: "Résultat",
		tries: "Tentatives",
		when: "Date",
		delivered: "Reçu",
		failed: "Échec",
		retrying: "Nouvelle tentative",
		test: "Tester",
		healthOk: (status) => (status ? `Reçu · ${status}` : "Reçu"),
		healthRetrying: (tries) =>
			`Échec, nouvel essai en cours (${tries} essai${tries > 1 ? "s" : ""})`,
		healthFailing: (failures) =>
			failures === 1 ? "1 échec" : `${failures} échecs de suite`,
		healthIdle: "Rien d'envoyé pour l'instant",
		deliveryResult: (status, tries) =>
			`${status ? `${status} · ` : ""}${tries} essai${tries > 1 ? "s" : ""}`,
		eventShort: {
			"report.created": "Signalement reçu",
			"issue.created": "Ticket ouvert",
			"issue.updated": "Ticket modifié",
			"comment.created": "Commentaire",
			"message.created": "Message",
		},
		noneMeansAll: "Aucun coché : tous les événements.",
		recentFor: (url) => `Derniers envois vers ${url}`,
	},
	github: {
		title: "GitHub",
		description1:
			"Passe un ticket à Terminé quand sa pull request est fusionnée dans la branche par défaut du dépôt : personne n'a à le faire à la main. Les auteurs d'une demande livrée reçoivent leur e-mail comme d'habitude.",
		linkedBefore:
			"Une pull request est liée quand c'est la PR du ticket (les agents la renseignent avec",
		linkedMiddle: "), ou quand son titre ou sa description contient",
		linkedOr: "(ou",
		linkedAfter:
			" : fix, close ou resolve sous n'importe quelle forme, juste avant la référence ; une simple mention ne lie rien, et un #12 seul désigne une issue de GitHub). Ouvrir une telle pull request la lie et fait passer le ticket de À faire ou En cours à En revue. Un ticket lié à une autre pull request n'est pas modifié.",
		turnedOn: "Synchronisation GitHub activée",
		turnedOff: "Synchronisation GitHub désactivée",
		toggle:
			"Passer les tickets à Terminé quand leur pull request est fusionnée",
		step1: "Dans votre dépôt sur GitHub :",
		step1Path: "Settings → Webhooks → Add webhook",
		payloadUrl: "Payload URL",
		step2: " : l'adresse ci-dessous.",
		contentType: "Content type",
		colon: " :",
		secret: "Secret",
		step4: " : le secret ci-dessous.",
		selectEvents: "Let me select individual events",
		step5Check: ", cochez seulement",
		pullRequests: "Pull requests",
		step5Then: "puis",
		addWebhook: "Add webhook",
		step5Ping: ". GitHub envoie aussitôt un ping.",
		newSecretCreated: "Nouveau secret créé : collez-le dans GitHub",
		newSecret: "Nouveau secret",
		oldStops: "L'ancien cesse aussitôt de fonctionner.",
		newSecretTitle: "Créer un nouveau secret GitHub ?",
		newSecretDescription:
			"Le secret actuel cesse aussitôt de fonctionner : les envois de GitHub sont refusés tant que vous n'avez pas collé le nouveau dans le webhook du dépôt.",
		newSecretConfirm: "Remplacer le secret",
		lastDelivery: "Dernier envoi",
		toggleShort: "Synchroniser les pull requests",
		connected: "Connecté",
		waiting: "En attente de GitHub",
		off: "Désactivé",
		stepsLabel: "Relier un dépôt",
		stepOpenTitle: "Ouvrir Settings → Webhooks → Add webhook dans le dépôt",
		stepOpenText: "Sur GitHub, dans le dépôt qui reçoit vos pull requests.",
		stepPasteTitle: "Coller l'adresse et le secret",
		stepPasteText: "Content type : application/json.",
		stepEventsTitle: "Cocher seulement « Pull requests »",
		stepEventsText:
			"Sous « Let me select individual events », puis Add webhook. GitHub envoie aussitôt un essai.",
		stepPingWait: "En attente de l'essai de GitHub…",
		stepPingTitle: "Essai reçu",
	},
	widget: {
		title: "Widget",
		description:
			"L’apparence du widget sur vos sites et dans vos apps. Ce que votre code fixe (attributs data-*, options d’init, props) l’emporte toujours sur ces réglages.",
		preview: "Aperçu",
		previewClosed: "Sur une page",
		previewOpen: "Ouvert",
		previewLabel: "Aperçu du widget",
		button: "Bouton",
		shapes: {
			label: {
				name: "Rond et mots",
				description: "La bulle et les mots. On comprend à quoi il sert.",
			},
			round: {
				name: "Rond",
				description: "L’icône seule, 52 px. Discret et connu.",
			},
			small: {
				name: "Petit rond",
				description: "44 px, la taille tactile minimale. Presque invisible.",
			},
			tab: {
				name: "Onglet sur le bord",
				description:
					"Un onglet vertical collé au bord. Ne cache jamais un bouton du site.",
			},
			none: {
				name: "Aucun bouton",
				description: "Votre app ouvre le widget elle-même, avec Tattle.open().",
			},
		},
		position: "Position",
		sides: { right: "En bas à droite", left: "En bas à gauche" },
		edges: { right: "Bord droit", left: "Bord gauche" },
		words: "Texte du bouton",
		wordsHint:
			"Affiché par « Rond et mots » et l’onglet. Vide : le texte par défaut.",
		wordsEnglish: "Anglais",
		wordsFrench: "Français",
		icon: "Icône",
		icons: { bubble: "Bulle", bug: "Insecte" },
		accent: "Couleur",
		accentInk: "Encre (par défaut)",
		accentInkHint:
			"Presque noir le jour, presque blanc la nuit. Va avec tous les sites.",
		accentCustom: "Votre couleur",
		accentValue: "Couleur hexadécimale",
		accentPick: "Choisir une couleur",
		accentInvalid: "Indiquez une couleur hexadécimale, comme #1f7a4d.",
		contrastGood: (text, ratio) =>
			`Texte en ${text} dessus : ${ratio}:1, facile à lire.`,
		contrastLow: (text, ratio) =>
			`Texte en ${text} dessus : ${ratio}:1, difficile à lire. Choisissez une couleur plus foncée ou plus claire (4,5:1 ou plus).`,
		textWhite: "blanc",
		textInk: "encre",
		scheme: "Thème",
		schemes: {
			system: "Auto (suit l’appareil)",
			light: "Clair",
			dark: "Sombre",
		},
		fold: "Se replier en rond au défilement sur téléphone",
		foldHint: "Seulement pour « Rond et mots ».",
		reset: "Revenir aux réglages par défaut",
		saved: "Réglages du widget enregistrés",
		codeWins:
			"Chaque réglage a son option dans le code : data-launcher, data-position, data-icon, data-accent-color, data-color-scheme, data-fold-on-scroll et data-show-button sur la balise script, les mêmes noms dans Tattle.init() et sur TattleProvider.",
		sample: {
			title: "Envoyer un retour",
			bug: "Signaler un bug",
			feature: "Suggérer une idée",
			message: "Que s’est-il passé ?",
			capture: "Capturer l’écran",
			send: "Envoyer",
		},
	},
	portal: {
		title: "Demandes publiques",
		description:
			"Une page publique où chacun peut voir ce que vous prévoyez, voter pour des idées et en proposer de nouvelles. Seules les demandes que vous avez acceptées depuis le Triage y figurent.",
		publish: "Publier la page",
		address: "Adresse",
		open: "Ouvrir la page publique",
	},
	members: {
		title: "Membres",
		description: (organization) =>
			`Tout le monde dans ${organization} voit ce projet, le trie et répond à ses auteurs.`,
		manage: "Inviter ou gérer les membres",
	},
	danger: {
		title: "Supprimer ce projet",
		description:
			"Supprime tous les tickets, signalements, captures d'écran, webhooks et votes de ce projet. Le widget n'accepte plus de signalements. Cette action est irréversible.",
		deleted: (name) => `${name} a été supprimé`,
		delete: (name) => `Supprimer ${name}`,
		open: "Supprimer ce projet…",
		dialogTitle: (name) => `Supprimer ${name} ?`,
		dialogDescription: (name) =>
			`Tous les tickets, signalements, captures d'écran, webhooks et votes de ${name} seront supprimés, et son widget n'acceptera plus de signalements. Cette action est irréversible.`,
		deleting: "Suppression…",
	},
};
