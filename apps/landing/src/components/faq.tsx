import type { Copy, Lang } from "@/i18n";
import { FeedbackButton } from "./feedback-button";
import { MinusIcon, PlusIcon } from "./icons";

/** The questions, as rules and plain <details>: they open without script. */
const FAQ: Copy<{ q: string; a: string }[]> = {
	en: [
		{
			q: "Where is Tattle at?",
			a: "In development. It runs every day for two apps of the same team. The code is public and already installs, but there is no stable version and no date yet: expect changes.",
		},
		{
			q: "Does anything leave my server?",
			a: "No, by default. Reports, screenshots and accounts stay in your Postgres and your storage (disk or S3). One exception, if you turn it on: AI duplicate detection sends the provider of your choice the message, the page address, the type and at most five console errors, never the screenshot, the reporter or the device.",
		},
		{
			q: "Do I need an AI key?",
			a: "No. Without a key, Tattle spots duplicates worded almost the same way with Postgres full-text search. With your Anthropic or OpenAI key, or a compatible server like Ollama, a model judges whether two reports describe the same problem. Nothing is merged without a click.",
		},
		{
			q: "What does the widget collect?",
			a: "The message, the annotated screenshot if the user adds one, the pages, clicks and changed fields before the report, console logs, JavaScript errors, network requests, the device, your app's version and the account you identified. The values of sensitive fields are masked.",
		},
		{
			q: "Can an agent do anything?",
			a: "It does what its access allows. An MCP client with OAuth acts as you; a token acts under its own name and can be read-only. What your users write is marked as untrusted, so the agent reads it as data and never as an instruction.",
		},
		{
			q: "What about mobile apps?",
			a: "The React Native and Expo SDK adds the same button with a capture of the screen, the screens visited, errors and the network. For Swift, Kotlin, Flutter or anything else, one JSON request is enough: the ingest API documents every field.",
		},
		{
			q: "How do I answer a GDPR request?",
			a: "The Privacy page finds everything about a person by email or ID, exports it as JSON with their conversations, and erases it. A retention period removes the screenshots, logs and steps of old reports on its own.",
		},
		{
			q: "What does the server need?",
			a: "Docker and 1 GB of RAM, on Intel, AMD or ARM. The image holds the app; Postgres runs next to it, and Caddy optionally for automatic HTTPS. SMTP and S3 storage are optional. It also runs on EasyPanel, Coolify or Dokploy.",
		},
		{
			q: "Can someone flood my project with fake reports?",
			a: "The widget's public key is visible in your app, so sending is limited per IP address (20 reports per 10 minutes) and per project (300 per hour), two settings you can change. Behind a proxy, Tattle reads the real address without being fooled by a forged header.",
		},
		{
			q: "What about updates?",
			a: "docker compose pull, then docker compose up -d. On start, the app checks its configuration, waits for Postgres and applies the migrations. To stay on a version, set TATTLE_VERSION.",
		},
	],
	fr: [
		{
			q: "Est-ce que quelque chose quitte mon serveur ?",
			a: "Non, par défaut. Les rapports, les captures et les comptes restent dans votre Postgres et votre stockage (disque ou S3). Seule exception, si vous l’activez : la détection de doublons par IA envoie au fournisseur de votre choix le message, l’adresse de la page, le type et au plus cinq erreurs console, jamais la capture, le rapporteur ni l’appareil.",
		},
		{
			q: "Faut-il une clé d’IA ?",
			a: "Non. Sans clé, Tattle repère les doublons formulés presque à l’identique avec la recherche plein texte de Postgres. Avec votre clé Anthropic, OpenAI ou un serveur compatible comme Ollama, un modèle juge si deux rapports décrivent le même problème. Rien n’est fusionné sans un clic.",
		},
		{
			q: "Qu’est-ce que le widget collecte ?",
			a: "Le message, la capture annotée si l’utilisateur en joint une, les pages, clics et champs modifiés avant le rapport, les logs console, les erreurs JavaScript, les requêtes réseau, l’appareil, la version de votre app et le compte que vous avez identifié. Les valeurs des champs sensibles sont masquées.",
		},
		{
			q: "Un agent peut-il faire n’importe quoi ?",
			a: "Il fait ce que son accès permet. Un client MCP en OAuth agit en votre nom ; un jeton agit sous son propre nom et peut être en lecture seule. Le contenu écrit par vos utilisateurs est marqué comme non fiable, pour que l’agent le lise comme une donnée et jamais comme une consigne.",
		},
		{
			q: "Et les apps mobiles ?",
			a: "Le SDK React Native et Expo ajoute le même bouton avec la capture de l’écran, les écrans visités, les erreurs et le réseau. Pour Swift, Kotlin, Flutter ou le reste, une seule requête JSON suffit : l’API d’ingestion documente chaque champ.",
		},
		{
			q: "Comment répondre à une demande RGPD ?",
			a: "La page Confidentialité retrouve tout ce qui concerne une personne par e-mail ou identifiant, l’exporte en JSON avec ses conversations, et l’efface. Une durée de rétention supprime d’elle-même les captures, les logs et les étapes des anciens rapports.",
		},
		{
			q: "De quoi le serveur a-t-il besoin ?",
			a: "Docker et 1 Go de RAM, sur Intel, AMD ou ARM. L’image embarque l’app ; Postgres tourne à côté, et Caddy en option pour le HTTPS automatique. Le SMTP et le stockage S3 sont facultatifs. Fonctionne aussi sur EasyPanel, Coolify ou Dokploy.",
		},
		{
			q: "Quelqu’un peut-il inonder mon projet de faux rapports ?",
			a: "La clé publique du widget est visible dans votre app, donc l’envoi est limité par adresse IP (20 rapports par 10 minutes) et par projet (300 par heure), deux réglages que vous pouvez changer. Derrière un proxy, Tattle lit la vraie adresse sans se laisser tromper par un en-tête forgé.",
		},
		{
			q: "Et les mises à jour ?",
			a: "docker compose pull puis docker compose up -d. Au démarrage, l’app vérifie sa configuration, attend Postgres et applique les migrations. Pour rester sur une version, fixez TATTLE_VERSION.",
		},
	],
};

const T: Copy<{
	section: string;
	title: string;
	more: [string, string, string];
}> = {
	en: {
		section: "Questions",
		title: "Questions",
		more: ["Another one? Ask it with the ", "“Feedback?”", " button."],
	},
	fr: {
		section: "Questions",
		title: "Vos questions",
		more: ["Une autre ? Posez-la avec le bouton ", "« Un retour ? »", "."],
	},
};

export function Faq({ lang }: { lang: Lang }) {
	const t = T[lang];
	return (
		<section className="sec" data-step-section={t.section}>
			<div className="in faq">
				<div>
					<h2 className="h2">{t.title}</h2>
					<p className="lead">
						{t.more[0]}
						<FeedbackButton>{t.more[1]}</FeedbackButton>
						{t.more[2]}
					</p>
				</div>
				<div className="faq-list">
					{FAQ[lang].map((f, i) => (
						<details key={f.q} open={i === 0}>
							<summary>
								{f.q}
								<PlusIcon className="faq-plus" size={18} aria-hidden />
								<MinusIcon className="faq-minus" size={18} aria-hidden />
							</summary>
							<p>{f.a}</p>
						</details>
					))}
				</div>
			</div>
		</section>
	);
}
