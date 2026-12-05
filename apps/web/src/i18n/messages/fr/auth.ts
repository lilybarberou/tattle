import type { auth as en } from "../en/auth";

export const auth: typeof en = {
	errorCodes: {
		INVALID_EMAIL_OR_PASSWORD: "E-mail ou mot de passe incorrect",
		INVALID_EMAIL: "Adresse e-mail invalide",
		INVALID_PASSWORD: "Mot de passe incorrect",
		USER_ALREADY_EXISTS: "Un compte utilise déjà cette adresse e-mail.",
		USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
			"Un compte utilise déjà cette adresse e-mail. Utilisez-en une autre.",
		PASSWORD_TOO_SHORT: "Mot de passe trop court",
		PASSWORD_TOO_LONG: "Mot de passe trop long",
		INVALID_TOKEN: "Ce lien n'est pas valide ou a expiré",
		ORGANIZATION_ALREADY_EXISTS: "Cette organisation existe déjà",
		PASSWORD_COMPROMISED:
			"Ce mot de passe figure dans une fuite de données connue. Choisissez-en un autre.",
		ORGANIZATION_LIMIT_REACHED:
			"Vous possédez déjà autant d'espaces de travail que ce serveur l'autorise.",
		MEMBER_LIMIT_REACHED:
			"Cet espace de travail compte déjà autant de membres que ce serveur l'autorise, invitations en attente comprises.",
		BANNED_USER:
			"Ce compte est banni de ce serveur. Contactez son administrateur si vous pensez qu'il s'agit d'une erreur.",
		EMAIL_NOT_VERIFIED:
			"Confirmez d'abord votre adresse e-mail : saisissez le code que nous vous avons envoyé.",
		INVALID_OTP: "Code incorrect. Vérifiez-le et réessayez.",
		OTP_EXPIRED: "Ce code a expiré. Demandez-en un nouveau.",
		TOO_MANY_ATTEMPTS:
			"Trop d'essais incorrects pour ce code. Demandez-en un nouveau.",
	},
	tooManyAttempts: "Trop de tentatives. Réessayez dans quelques minutes.",
	login: {
		signIn: "Se connecter",
		createAdmin: "Créer le compte administrateur",
		createYours: "Créer votre compte",
		firstAccountIntro:
			"C'est le premier compte de ce serveur. Il possède l'espace de travail ; les inscriptions se ferment ensuite, et vous invitez les autres.",
		invitedAs: (email) => `Vous avez été invité avec l'adresse ${email}.`,
		workspaceFullTitle: "Cet espace de travail est complet",
		workspaceFullHelp:
			"Il a atteint le nombre de membres que ce serveur autorise. Votre invitation est conservée : demandez à ses admins de libérer une place, puis rouvrez le lien.",
		wrongAccountTitle: "Cette invitation n'est pas destinée à ce compte",
		signedInAs: "Vous êtes connecté en tant que",
		sentToOther: (email) =>
			` L'invitation a été envoyée à ${email}, ou elle a déjà été utilisée, annulée ou a expiré.`,
		sentToAnother:
			" L'invitation a été envoyée à une autre adresse, ou elle a déjà été utilisée, annulée ou a expiré.",
		wrongAccountHelp: (email) =>
			`Déconnectez-vous, puis rouvrez le lien pour rejoindre l'espace avec l'adresse invitée. Ou demandez une nouvelle invitation pour ${email}.`,
		signOut: "Se déconnecter",
		goToDashboard: "Aller au tableau de bord",
		setupCode: "Code d'installation",
		setupCodeHelpBefore:
			"Dans les journaux du serveur, sur la ligne qui commence par",
		setupCodeHelpAfter: ". Il prouve que c'est vous qui gérez ce serveur.",
		name: "Nom",
		email: "E-mail",
		password: "Mot de passe",
		minLength: (count) => `Au moins ${count} caractères.`,
		forgot: "Mot de passe oublié ?",
		createAccount: "Créer le compte",
		haveAccount: "Vous avez déjà un compte ?",
		noAccount: "Pas encore de compte ?",
		createOne: "Créez-en un",
		showPassword: "Afficher",
		hidePassword: "Masquer",
		setupCodePart: (part) => `Code d'installation, partie ${part} sur 3`,
		setupCodeHowTo: "Comment le trouver",
		strength: {
			label: "Solidité",
			short: (count) => `Trop court : ${count} caractères au moins.`,
			weak: "Faible : plus long, ou mêlez lettres, chiffres et symboles.",
			fair: "Moyen",
			good: "Bon",
			strong: "Solide",
		},
		invitationOnly:
			"Les comptes se créent sur invitation. Demandez à un membre de votre équipe.",
		legal: {
			acceptBefore: "En créant un compte, vous acceptez",
			terms: "les conditions d'utilisation",
			and: "et",
			privacy: "la politique de confidentialité",
			acceptAfter: ".",
			footer: "Mentions légales",
			termsShort: "Conditions d'utilisation",
			privacyShort: "Politique de confidentialité",
		},
	},
	verify: {
		title: "Consultez vos e-mails",
		intro: (p) =>
			`Saisissez le code à 6 chiffres envoyé à ${p.email}. Il est valable ${p.minutes} minutes.`,
		code: "Code de vérification",
		submit: "Vérifier et se connecter",
		resend: "Envoyer un nouveau code",
		resendIn: (seconds) => `Nouveau code dans ${seconds} s`,
		resent: "Nouveau code envoyé.",
		notReceived:
			"Toujours rien ? Regardez dans vos courriers indésirables. Si cette adresse a déjà un compte, nous lui avons écrit pour le signaler : connectez-vous plutôt.",
		useAnother: "Utiliser une autre adresse",
	},
	forgot: {
		checkInbox: "Consultez votre boîte de réception",
		sent: (email) =>
			`Si un compte utilise ${email}, nous lui avons envoyé un lien pour choisir un nouveau mot de passe. Le lien est valable une heure.`,
		backToSignIn: "Retour à la connexion",
		title: "Réinitialiser votre mot de passe",
		intro:
			"Saisissez l'e-mail de votre compte. Nous vous enverrons un lien pour choisir un nouveau mot de passe.",
		notSent: "L'e-mail n'a pas pu être envoyé",
		send: "Envoyer le lien",
	},
	reset: {
		expiredTitle: "Ce lien ne fonctionne plus",
		expiredIntro:
			"Les liens de réinitialisation ne servent qu'une fois, pendant une heure. Demandez-en un nouveau.",
		sendNew: "Envoyer un nouveau lien",
		title: "Choisir un nouveau mot de passe",
		different: "Les deux mots de passe sont différents.",
		notChanged: "Le mot de passe n'a pas été modifié",
		changed:
			"Mot de passe modifié. Connectez-vous avec le nouveau mot de passe.",
		newPassword: "Nouveau mot de passe",
		signedOutElsewhere: "Vous serez déconnecté partout ailleurs.",
		repeat: "Confirmez-le",
		change: "Modifier le mot de passe",
	},
	onboarding: {
		orgNotCreated: "Impossible de créer l'organisation",
		title: "Créer un projet",
		intro:
			"Un projet reçoit les signalements d'une application. Vous obtenez le code du widget juste après.",
		organization: "Organisation",
		organizationPlaceholder: "Atelier Nord",
		projectName: "Nom du projet",
		projectPlaceholder: "Mon application",
		create: "Créer le projet",
		newTitle: "Nouveau projet",
		inOrganization: (organization) =>
			`Dans ${organization}. Un projet reçoit les signalements d'une application ; son installation vient juste après.`,
		cancel: "Annuler",
	},
	consent: {
		scopes: {
			openid: "Savoir qui vous êtes",
			profile: "Voir votre nom",
			email: "Voir votre adresse e-mail",
			offline_access: "Rester connecté jusqu'à ce que vous révoquiez l'accès",
		},
		anMcpClient: "Un client MCP",
		title: (name) => `Autoriser ${name} ?`,
		actsAs: "Il agira en tant que",
		actsAsAfter:
			"via MCP : lire les tickets et les signalements, les trier, les commenter et les mettre à jour dans vos projets.",
		allowing: "Autorisation…",
		allow: "Autoriser",
		deny: "Refuser",
		disconnect:
			"Vous pouvez le déconnecter à tout moment depuis Agents et API.",
	},
};
