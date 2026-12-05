import type { Locale } from "./types";

const en = {
	launcher: "Send feedback",
	/** The words on the floating button; its accessible name stays `launcher`. */
	launcherText: "Feedback?",
	title: "Send feedback",
	close: "Close",
	bug: "Report a bug",
	feature: "Suggest an idea",
	capture: "Add a screenshot",
	captureHint: "Optional: an annotated screenshot of the screen you were on.",
	capturing: "Capturing…",
	captureFailed: "Could not capture the screen.",
	screenshotAlt: "Screenshot of the app",
	editShot: "Annotate",
	removeShot: "Remove",
	shotLabel: "Screenshot of this screen",
	messageLabelBug: "What went wrong?",
	messageLabelFeature: "What's your idea?",
	placeholderBug: "Describe what happened and what you expected…",
	placeholderFeature: "Describe your idea and what it would help you do…",
	emailLabel: "Your email",
	emailHint: "to get the reply",
	emailPlaceholder: "you@example.com",
	invalidEmail: "Please enter a valid email address.",
	emptyMessage: "Please write a message.",
	send: "Send",
	sending: "Sending…",
	attached: "Sent with the screen, your device and the app version.",
	success: "Thanks, it's sent",
	successReply: "The team will reply in the app.",
	successReplyEmail: "The team will reply in the app, and by email to {email}.",
	genericError: "Something went wrong. Please try again.",
	networkError:
		"Could not reach the server. Check your connection and try again.",
	offlineTitle: "No connection",
	offlineBody: "Your message is kept. Try again once you're back online.",
	retry: "Try again",
	annotateHint: "Circle what's wrong",
	editorLabel: "Annotate screenshot",
	toolRect: "Outline",
	toolEllipse: "Circle",
	toolArrow: "Arrow",
	toolPen: "Pen",
	toolBlur: "Hide",
	colorRed: "Red",
	colorYellow: "Yellow",
	colorBlack: "Black",
	undo: "Undo",
	clear: "Clear all",
	cancel: "Cancel",
	done: "Attach",
	// My reports
	myReports: "My reports",
	back: "Back",
	newReport: "New report",
	progress: "Progress",
	unreadReplies: "New replies from the team",
	typeBug: "Bug",
	typeFeature: "Idea",
	statusReceived: "Received",
	statusPlanned: "Planned",
	statusInProgress: "In progress",
	statusFixed: "Fixed",
	statusShipped: "Available",
	statusWontFix: "Won't fix",
	you: "You",
	team: "Team",
	replyLabel: "Your reply",
	replyPlaceholder: "Write to the team…",
	noReports: "You haven't sent anything yet.",
	loadFailed: "Could not load your reports.",
};

export type Strings = typeof en;

const fr: Strings = {
	launcher: "Envoyer un retour",
	launcherText: "Un retour ?",
	title: "Envoyer un retour",
	close: "Fermer",
	bug: "Signaler un bug",
	feature: "Suggérer une idée",
	capture: "Joindre une capture",
	captureHint: "Facultatif : une capture annotée de l'écran où vous étiez.",
	capturing: "Capture…",
	captureFailed: "Impossible de capturer l'écran.",
	screenshotAlt: "Capture d'écran de l'application",
	editShot: "Annoter",
	removeShot: "Retirer",
	shotLabel: "Capture de cet écran",
	messageLabelBug: "Que s'est-il passé ?",
	messageLabelFeature: "Quelle est votre idée ?",
	placeholderBug: "Décrivez ce qui s'est passé et ce que vous attendiez…",
	placeholderFeature:
		"Décrivez votre idée et ce qu'elle vous permettrait de faire…",
	emailLabel: "Votre e-mail",
	emailHint: "pour recevoir la réponse",
	emailPlaceholder: "vous@exemple.fr",
	invalidEmail: "Veuillez saisir une adresse e-mail valide.",
	emptyMessage: "Veuillez écrire un message.",
	send: "Envoyer",
	sending: "Envoi…",
	attached: "Envoyé avec l'écran, l'appareil et la version de l'app.",
	success: "Merci, c'est envoyé",
	successReply: "L'équipe vous répondra dans l'app.",
	successReplyEmail:
		"L'équipe vous répondra dans l'app, et par e-mail à {email}.",
	genericError: "Une erreur est survenue. Veuillez réessayer.",
	networkError:
		"Impossible de joindre le serveur. Vérifiez votre connexion et réessayez.",
	offlineTitle: "Pas de connexion",
	offlineBody: "Votre message est gardé. Réessayez dès que le réseau revient.",
	retry: "Réessayer",
	annotateHint: "Entourez ce qui ne va pas",
	editorLabel: "Annoter la capture",
	toolRect: "Entourer",
	toolEllipse: "Cercle",
	toolArrow: "Flèche",
	toolPen: "Crayon",
	toolBlur: "Masquer",
	colorRed: "Rouge",
	colorYellow: "Jaune",
	colorBlack: "Noir",
	undo: "Annuler la dernière action",
	clear: "Tout effacer",
	cancel: "Annuler",
	done: "Joindre",
	myReports: "Mes signalements",
	back: "Retour",
	newReport: "Nouveau signalement",
	progress: "Avancement",
	unreadReplies: "Nouvelles réponses de l'équipe",
	typeBug: "Bug",
	typeFeature: "Idée",
	statusReceived: "Reçu",
	statusPlanned: "Prévu",
	statusInProgress: "En cours",
	statusFixed: "Corrigé",
	statusShipped: "Disponible",
	statusWontFix: "Non retenu",
	you: "Vous",
	team: "L'équipe",
	replyLabel: "Votre réponse",
	replyPlaceholder: "Écrire à l'équipe…",
	noReports: "Vous n'avez encore rien envoyé.",
	loadFailed: "Impossible de charger vos signalements.",
};

const STRINGS: Record<Locale, Strings> = { en, fr };

export function detectLocale(): Locale {
	try {
		const locale = Intl.DateTimeFormat().resolvedOptions().locale;
		return locale.toLowerCase().startsWith("fr") ? "fr" : "en";
	} catch {
		return "en";
	}
}

export function getStrings(locale: Locale): Strings {
	return STRINGS[locale] ?? en;
}

/**
 * Texts that replaced older ones: an app that customized the older text and
 * not the newer one keeps its own words, e.g. its `networkError` in the box
 * that says the connection is lost.
 */
const SUCCESSORS: Array<[newer: keyof Strings, older: keyof Strings]> = [
	["launcherText", "launcher"],
	["offlineBody", "networkError"],
];

/** The texts for a locale, with the app's own (`strings`, unknown keys and non-strings left out) on top. */
export function resolveStrings(locale: Locale, custom?: unknown): Strings {
	const base = getStrings(locale);
	const own: Partial<Strings> = {};
	if (custom && typeof custom === "object")
		for (const [key, value] of Object.entries(custom))
			if (typeof value === "string" && key in base)
				own[key as keyof Strings] = value;
	const t = { ...base, ...own };
	for (const [newer, older] of SUCCESSORS)
		if (own[newer] === undefined && own[older] !== undefined)
			t[newer] = own[older];
	return t;
}

/** Replaces each `{name}` with its value. */
export function fill(
	text: string,
	values: Record<string, string | number>,
): string {
	return text.replace(/\{(\w+)\}/g, (match, name: string) =>
		name in values ? String(values[name]) : match,
	);
}
