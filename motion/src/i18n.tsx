import { createContext, useContext } from "react";
import { light } from "./theme";

/**
 * Every word on screen, in French and English. The French film is the
 * original; the English one takes the words of the real widget in English
 * (packages/widget/src/i18n.ts) and of the English landing
 * (apps/landing/src/components), so the film and the page say the same thing.
 * The dashboard only exists in English: its labels stay in the scenes.
 */
export type Lang = "fr" | "en";

const fr = {
	/** The report Marie sends, and the issue it becomes. */
	report: "Le paiement échoue quand je clique sur « Payer ».",
	/** What she adds in the thread, and the issue's description. */
	detail: "Le bouton tourne sans fin, puis une erreur s'affiche.",
	email: "marie@exemple.fr",
	url: {
		cart: "lune.example/panier",
		cartPath: "/panier",
		account: "lune.example/compte",
	},
	/** The step "click" of the timeline. */
	clickPay: "« Payer 84,00 € »",
	hook: {
		line1: "Vos utilisateurs | voient les bugs.",
		line2: "Vous, *rarement.*",
		toast: "Une erreur est survenue",
		pay: "Payer · · ·",
	},
	logo: { tagline: "Bugs et idées, signalés depuis vos apps." },
	shop: {
		nav: ["Luminaires", "Ampoules", "Journal"],
		cart: "Votre panier",
		count: "2 articles",
		items: [
			{ name: "Lampe Orbe", meta: "Laiton · 1", price: "64,00 €" },
			{ name: "Ampoule E27 ambrée", meta: "Lot de 2", price: "20,00 €" },
		],
		subtotal: "Sous-total",
		shipping: "Livraison",
		free: "Offerte",
		total: "Total",
		amount: "84,00 €",
		pay: "Payer 84,00 €",
		errorTitle: "Une erreur est survenue",
		errorBody: "Le paiement n'a pas pu aboutir.",
	},
	widget: {
		eyebrow: "Signaler",
		title: "Un bug ? *Signalé* sans quitter l'app.",
		sub: "Capture annotée, message, envoi. Le widget tient en une balise <script>.",
		panelTitle: "Envoyer un retour",
		bug: "Signaler un bug",
		idea: "Suggérer une idée",
		messageLabel: "Que s'est-il passé ?",
		placeholder: "Décrivez ce qui s'est passé et ce que vous attendiez…",
		capture: "Capturer l'écran",
		captureHint: "Facultatif : joignez une capture annotée de la page.",
		edit: "Modifier",
		remove: "Supprimer",
		emailLabel: "Votre e-mail (facultatif)" as React.ReactNode,
		send: "Envoyer",
		sending: "Envoi…",
		success: "Merci ! C'est bien reçu.",
		cancel: "Annuler",
		done: "Terminer",
	},
	context: {
		eyebrow: "Comprendre",
		title: "Le rapport arrive avec *tout* son contexte.",
		sub: "Étapes, erreurs, requêtes, appareil et compte : joints automatiquement.",
		steps: "Étapes avant l'envoi",
		console: "Console",
		network: "Réseau",
		device: "Appareil",
		account: "Compte",
		release: "Version",
		browser: "Navigateur",
		system: "Système",
		screen: "Écran",
		badge: "Nouveau · Bug",
		shot: "Capture annotée",
	},
	triage: {
		eyebrow: "Trier",
		title: "Votre équipe trie en *quelques* *touches.*",
		sub: "Priorité, assignation, accepter : tout se fait au clavier.",
		agent: "Ou confiez le tri à un agent, via MCP.",
		/** The two reports already in Triage, and the description of the CSV one. */
		csv: "L'export CSV est vide sur Safari",
		duplicate: "Pouvoir dupliquer une commande",
		csvDetail: "Le fichier se télécharge mais il ne contient que l'en-tête.",
	},
	fix: {
		eyebrow: "Corriger",
		title: "Pull request fusionnée, bug *corrigé.*",
		sub: "Et la personne qui l'a signalé le sait.",
		myReports: "Mes signalements",
		fixed: "Corrigé",
		inProgress: "En cours",
		you: "Vous",
		team: "L'équipe",
		reply: "C'est corrigé dans la 1.4.3. Merci pour le signalement !",
	},
	outro: {
		line: "Signalé. Compris. *Corrigé.*",
		lineVertical: "Signalé. | Compris. | *Corrigé.*",
		pills: ["Auto-hébergé", "Open source", "Prêt pour les agents (MCP)"],
	},
};

export type Copy = typeof fr;

const en: Copy = {
	report: "Payment fails when I click “Pay”.",
	detail: "The button spins forever, then an error shows up.",
	email: "marie@lune.example",
	url: {
		cart: "lune.example/cart",
		cartPath: "/cart",
		account: "lune.example/account",
	},
	clickPay: "“Pay €84.00”",
	hook: {
		line1: "Your users | see the bugs.",
		line2: "You *rarely* do.",
		toast: "Something went wrong",
		pay: "Pay · · ·",
	},
	logo: { tagline: "Bugs and ideas, reported from your apps." },
	shop: {
		nav: ["Lamps", "Bulbs", "Journal"],
		cart: "Your cart",
		count: "2 items",
		items: [
			{ name: "Orb lamp", meta: "Brass · 1", price: "€64.00" },
			{ name: "Amber E27 bulb", meta: "Pack of 2", price: "€20.00" },
		],
		subtotal: "Subtotal",
		shipping: "Shipping",
		free: "Free",
		total: "Total",
		amount: "€84.00",
		pay: "Pay €84.00",
		errorTitle: "Something went wrong",
		errorBody: "Payment failed. Try again.",
	},
	widget: {
		eyebrow: "Report",
		title: "A bug? *Reported* without leaving the app.",
		sub: "Annotated screenshot, message, send. The widget is a single <script> tag.",
		panelTitle: "Send feedback",
		bug: "Report a bug",
		idea: "Suggest an idea",
		messageLabel: "What went wrong?",
		placeholder: "Describe what happened and what you expected…",
		capture: "Capture the screen",
		captureHint: "Optional: add an annotated screenshot of this page.",
		edit: "Annotate",
		remove: "Remove",
		emailLabel: (
			<>
				Your email{" "}
				<span style={{ fontWeight: 400, color: light.muted }}>
					to get the reply
				</span>
			</>
		),
		send: "Send",
		sending: "Sending…",
		success: "Thanks, it's sent",
		cancel: "Cancel",
		done: "Attach",
	},
	context: {
		eyebrow: "Understand",
		title: "The report arrives with *all* its context.",
		sub: "Steps, errors, requests, device and account: attached automatically.",
		steps: "Steps before sending",
		console: "Console",
		network: "Network",
		device: "Device",
		account: "Account",
		release: "Release",
		browser: "Browser",
		system: "System",
		screen: "Screen",
		badge: "New · Bug",
		shot: "Annotated screenshot",
	},
	triage: {
		eyebrow: "Triage",
		title: "Your team triages in a *few* *keystrokes.*",
		sub: "Priority, assignee, accept: all from the keyboard.",
		agent: "Or hand triage to an agent, over MCP.",
		csv: "CSV export is empty on Safari",
		duplicate: "Duplicate an order",
		csvDetail: "The file downloads, but only the header row is in it.",
	},
	fix: {
		eyebrow: "Fix",
		title: "Pull request merged, bug *fixed.*",
		sub: "And the person who reported it knows.",
		myReports: "My reports",
		fixed: "Fixed",
		inProgress: "In progress",
		you: "You",
		team: "Team",
		reply: "Fixed in 1.4.3. Thanks for the report!",
	},
	outro: {
		line: "Reported. Understood. *Fixed.*",
		lineVertical: "Reported. | Understood. | *Fixed.*",
		pills: ["Self-hosted", "Open source", "Agent-ready (MCP)"],
	},
};

export const COPY: Record<Lang, Copy> = { fr, en };

export const LangContext = createContext<Lang>("fr");

/** The words of the film's language (the `lang` prop of the composition). */
export function useCopy(): Copy {
	return COPY[useContext(LangContext)];
}
