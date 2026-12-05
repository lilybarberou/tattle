import { BrandMark, DOCS, REPO } from "@/components/brand";
import { Deploy } from "@/components/deploy";
import { Install } from "@/components/install";
import { LangSwitch } from "@/components/lang-switch";
import { LiveReport } from "@/components/live-report";
import { Promo } from "@/components/promo";
import { Showcase } from "@/components/showcase";
import { Stages } from "@/components/stages";
import { type Copy, HOME, type Lang } from "@/i18n";

const FAQ: Copy<{ q: string; a: string }[]> = {
	en: [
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
			a: "Non, par défaut. Les rapports, les captures et les comptes restent dans votre Postgres et votre stockage (disque ou S3). Seule exception, si vous l'activez : la détection de doublons par IA envoie au fournisseur de votre choix le message, l'adresse de la page, le type et au plus cinq erreurs console, jamais la capture, le rapporteur ni l'appareil.",
		},
		{
			q: "Faut-il une clé d'IA ?",
			a: "Non. Sans clé, Tattle repère les doublons formulés presque à l'identique avec la recherche plein texte de Postgres. Avec votre clé Anthropic, OpenAI ou un serveur compatible comme Ollama, un modèle juge si deux rapports décrivent le même problème. Rien n'est fusionné sans un clic.",
		},
		{
			q: "Qu'est-ce que le widget collecte ?",
			a: "Le message, la capture annotée si l'utilisateur en joint une, les pages, clics et champs modifiés avant le rapport, les logs console, les erreurs JavaScript, les requêtes réseau, l'appareil, la version de votre app et le compte que vous avez identifié. Les valeurs des champs sensibles sont masquées.",
		},
		{
			q: "Un agent peut-il faire n'importe quoi ?",
			a: "Il fait ce que son accès permet. Un client MCP en OAuth agit en votre nom ; un jeton agit sous son propre nom et peut être en lecture seule. Le contenu écrit par vos utilisateurs est marqué comme non fiable, pour que l'agent le lise comme une donnée et jamais comme une consigne.",
		},
		{
			q: "Et les apps mobiles ?",
			a: "Le SDK React Native et Expo ajoute le même bouton avec la capture de l'écran, les écrans visités, les erreurs et le réseau. Pour Swift, Kotlin, Flutter ou le reste, une seule requête JSON suffit : l'API d'ingestion documente chaque champ.",
		},
		{
			q: "Comment répondre à une demande RGPD ?",
			a: "La page Confidentialité retrouve tout ce qui concerne une personne par e-mail ou identifiant, l'exporte en JSON avec ses conversations, et l'efface. Une durée de rétention supprime d'elle-même les captures, les logs et les étapes des anciens rapports.",
		},
		{
			q: "De quoi le serveur a-t-il besoin ?",
			a: "Docker et 1 Go de RAM, sur Intel, AMD ou ARM. L'image embarque l'app ; Postgres tourne à côté, et Caddy en option pour le HTTPS automatique. Le SMTP et le stockage S3 sont facultatifs. Fonctionne aussi sur EasyPanel, Coolify ou Dokploy.",
		},
		{
			q: "Quelqu'un peut-il inonder mon projet de faux rapports ?",
			a: "La clé publique du widget est visible dans votre app, donc l'envoi est limité par adresse IP (20 rapports par 10 minutes) et par projet (300 par heure), deux réglages que vous pouvez changer. Derrière un proxy, Tattle lit la vraie adresse sans se laisser tromper par un en-tête forgé.",
		},
		{
			q: "Et les mises à jour ?",
			a: "docker compose pull puis docker compose up -d. Au démarrage, l'app vérifie sa configuration, attend Postgres et applique les migrations. Pour rester sur une version, fixez TATTLE_VERSION.",
		},
	],
};

const T = {
	en: {
		homeLabel: "Tattle, home",
		h1: ["Bugs and ideas,", "reported from your apps."],
		sub: "Tattle is a widget and a tracker you host yourself. Each report arrives with its annotated screenshot, the steps, the console, the network and the device, ready to be triaged by your team or an AI agent.",
		cta: "Install with Docker",
		caption:
			"This report is your visit, live. Click, scroll, cause an error: nothing is sent.",
		home: "Home",
		video: "The video",
		prTitle: "Reported. Understood. Fixed.",
		prText:
			"Marie can't pay for her cart on the Lune shop. She reports it in two clicks; the team gets the report with all its context, triages it from the keyboard, and the pull request that fixes the bug tells her.",
		features: "Features",
		fxTitle: "Everything that follows the report",
		fx: [
			[
				"Duplicates, spotted",
				"Each report is compared with nearby issues, fixed ones included. One click merges; a “no” is never asked again.",
			],
			[
				"Regressions, reopened",
				"A fixed bug that comes back reopens itself, with the version it came back in, and the assignee is told.",
			],
			[
				"An agent at triage",
				"Through MCP, your agent reads the whole report, screenshot included, merges duplicates, links its pull request and replies.",
			],
			[
				"Closed by the pull request",
				"“Fixes Tattle #42” in the PR moves the issue to review when it opens and to Done when it merges, and tells whoever asked.",
			],
			[
				"In Discord and Slack",
				"New reports and their proof land in your channel. Signed webhooks, retried on failure, for the rest.",
			],
			[
				"GDPR, in two buttons",
				"Find everything about one person, export it as JSON or erase it. Old screenshots leave on their own.",
			],
		],
		issueTitle: "Payment fails when I click “Pay”",
		pricing: "Pricing",
		pzTitle: "Free, on your server",
		pzText:
			"Tattle is open source. You host it: no seats to pay, no report quota, and your data goes nowhere else.",
		pzPer: "a month, whatever the team",
		pzList: [
			"Every feature, no report or member limit",
			"The server under AGPL-3.0, the widgets under MIT",
			"A server with 1 GB of RAM is enough",
			"Updates in one command, migrations included",
		],
		pzCta: "Read the code on GitHub",
		questions: "Questions",
		faqTitle: "Your questions",
		footer: "Footer",
		about: "About Tattle",
		statement:
			"Tattle is open source: the server under AGPL-3.0, the widgets under MIT.",
		docs: "Documentation",
		links: [
			"Self-hosting",
			"Web widget",
			"React Native",
			"Ingest API",
			"Releases",
		],
		image: "One Docker image, Intel, AMD or ARM",
		bug: "A bug in Tattle?",
		issue: "Open an issue",
		star: "A star on GitHub",
	},
	fr: {
		homeLabel: "Tattle, accueil",
		h1: ["Bugs et idées,", "signalés depuis vos apps."],
		sub: "Tattle est un widget et un tracker que vous hébergez. Chaque rapport arrive avec sa capture annotée, les étapes, la console, le réseau et l'appareil, prêt à être trié par votre équipe ou par un agent IA.",
		cta: "Installer avec Docker",
		caption:
			"Ce rapport est celui de votre visite, en direct. Cliquez, défilez, provoquez une erreur : rien n'est envoyé.",
		home: "Accueil",
		video: "La vidéo",
		prTitle: "Signalé. Compris. Corrigé.",
		prText:
			"Marie ne peut pas payer son panier sur la boutique Lune. Elle le signale en deux clics ; l'équipe reçoit le rapport avec tout son contexte, le trie au clavier, et la pull request qui corrige le bug la prévient.",
		features: "Fonctions",
		fxTitle: "Tout ce qui suit le rapport",
		fx: [
			[
				"Les doublons, repérés",
				"Chaque rapport est comparé aux issues proches, corrigées comprises. Un clic fusionne ; un refus n'est jamais reproposé.",
			],
			[
				"Les régressions, rouvertes",
				"Un bug corrigé qui revient se rouvre seul, avec la version où il est réapparu, et la personne assignée est prévenue.",
			],
			[
				"Un agent au triage",
				"Par MCP, votre agent lit le rapport complet, capture comprise, fusionne les doublons, lie sa pull request et répond.",
			],
			[
				"Fermé par la pull request",
				"« Fixes Tattle #42 » dans la PR : elle passe l'issue en revue à l'ouverture, en Done à la fusion, et prévient qui l'a demandée.",
			],
			[
				"Dans Discord et Slack",
				"Les nouveaux rapports et leurs preuves arrivent dans votre canal. Des webhooks signés, relancés en cas d'échec, pour le reste.",
			],
			[
				"Le RGPD, en deux boutons",
				"Retrouvez tout ce qui concerne une personne, exportez-le en JSON ou effacez-le. Les vieilles captures partent d'elles-mêmes.",
			],
		],
		issueTitle: "Le paiement échoue quand je clique sur « Payer »",
		pricing: "Prix",
		pzTitle: "Gratuit, chez vous",
		pzText:
			"Tattle est open source. Vous l'hébergez : pas de siège à payer, pas de quota de rapports, et vos données ne vont nulle part ailleurs.",
		pzPer: "par mois, quelle que soit l'équipe",
		pzList: [
			"Toutes les fonctions, sans limite de rapports ni de membres",
			"Le serveur sous AGPL-3.0, les widgets sous MIT",
			"Un serveur avec 1 Go de RAM suffit",
			"Mises à jour en une commande, migrations comprises",
		],
		pzCta: "Voir le code sur GitHub",
		questions: "Questions",
		faqTitle: "Vos questions",
		footer: "Pied de page",
		about: "À propos de Tattle",
		statement:
			"Tattle est open source : le serveur sous AGPL-3.0, les widgets sous MIT.",
		docs: "Documentation",
		links: [
			"Auto-hébergement",
			"Widget web",
			"React Native",
			"API d'ingestion",
			"Versions",
		],
		image: "Une image Docker, Intel, AMD ou ARM",
		bug: "Un bug dans Tattle ?",
		issue: "Ouvrir une issue",
		star: "Une étoile sur GitHub",
	},
} satisfies Copy<unknown>;

function Arrow() {
	return (
		<svg
			viewBox="0 0 48 48"
			width="48"
			height="48"
			aria-hidden="true"
			className="arrow"
		>
			<path
				d="M10 38L38 10M16 10h22v22"
				fill="none"
				stroke="currentColor"
				strokeWidth="4"
			/>
		</svg>
	);
}

export function Home({ lang }: { lang: Lang }) {
	const t = T[lang];
	const faq = FAQ[lang];
	const [fxDup, fxReg, fxAgent, fxPr, fxChat, fxGdpr] = t.fx;
	return (
		<main>
			{/* Hero: what Tattle is, and the report it would file from this visit. */}
			<section className="hero" data-step-section={t.home}>
				<div className="hero-left">
					<a href={HOME[lang]} className="logo" aria-label={t.homeLabel}>
						<BrandMark size={24} />
						<span>Tattle</span>
					</a>
					<div className="hero-copy">
						<h1 className="masked">
							<span className="line">
								<span>{t.h1[0]}</span>
							</span>{" "}
							<span className="line">
								<span>{t.h1[1]}</span>
							</span>
						</h1>
						<p className="hero-sub">{t.sub}</p>
						<a className="btn btn-light hero-cta" href="#deployer">
							{t.cta}
						</a>
					</div>
				</div>
				<div className="hero-right">
					<LangSwitch lang={lang} />
					<a className="hero-link" href={REPO}>
						GitHub
					</a>
					<div className="hero-fragment">
						<LiveReport lang={lang} />
						<p className="hero-caption">{t.caption}</p>
					</div>
				</div>
			</section>

			{/* The promo film: the whole loop in 44 seconds. */}
			<section
				className="pr"
				aria-labelledby="pr-title"
				data-step-section={t.video}
				data-reveal
			>
				<div className="pr-copy">
					<h2 id="pr-title" data-reveal-item>
						{t.prTitle}
					</h2>
					<p data-reveal-item>{t.prText}</p>
				</div>
				<Promo lang={lang} />
			</section>

			<Showcase lang={lang} />

			<Stages lang={lang} />

			{/* Everything that happens after the report. */}
			<section
				className="fx"
				aria-labelledby="fx-title"
				data-step-section={t.features}
				data-reveal
			>
				<h2 id="fx-title" data-reveal-item>
					{t.fxTitle}
				</h2>
				<div className="fx-grid">
					<article className="fx-cell" data-reveal-item>
						<div className="fx-text">
							<h3>{fxDup[0]}</h3>
							<p>{fxDup[1]}</p>
						</div>
						<div className="fx-ui fx-dup" data-ui>
							<p className="ui-sub">Duplicate suggestion</p>
							<p className="fx-dup-title">
								Looks like <b>#12</b> Checkout total is wrong after removing a
								promo code
							</p>
							<p className="ui-muted">3 reports · last one 2 h ago · Done</p>
							<div className="ui-row">
								<span className="ui-btn ui-btn-primary">Merge into #12</span>
								<span className="ui-btn">Not a duplicate</span>
							</div>
						</div>
					</article>

					<article className="fx-cell fx-flip" data-reveal-item>
						<div className="fx-text">
							<h3>{fxReg[0]}</h3>
							<p>{fxReg[1]}</p>
						</div>
						<div className="fx-ui fx-reg" data-ui>
							<ol className="ui-activity">
								<li>
									<span className="ui-dot tone-done" aria-hidden="true" />
									<span>
										<b>GitHub</b> moved it to Done
									</span>
									<time>Oct 28</time>
								</li>
								<li>
									<span className="ui-dot tone-bad" aria-hidden="true" />
									<span>
										<b>Regressed in 1.4.2</b> · a newer report was attached
									</span>
									<time>Nov 14</time>
								</li>
								<li>
									<span className="ui-dot tone-triage" aria-hidden="true" />
									<span>
										<b>Tattle</b> reopened it in Todo
									</span>
									<time>Nov 14</time>
								</li>
							</ol>
							<p className="ui-sub">Seen in</p>
							<div className="ui-row">
								<span className="ui-chip">1.3.0</span>
								<span className="ui-chip">1.3.1</span>
								<span className="ui-chip ui-chip-bad">1.4.2</span>
							</div>
						</div>
					</article>

					<article className="fx-cell" data-reveal-item>
						<div className="fx-text">
							<h3>{fxAgent[0]}</h3>
							<p>{fxAgent[1]}</p>
						</div>
						<div className="fx-ui fx-term" data-ui>
							<pre>
								<code>
									{`● tattle · get_report r_8f2c
  ⎿ Marie Dupont · Chrome 131 · macOS 15 · 1.4.2
    14:02:15 click  « Payer 84,00 € »
    14:02:16 failed POST /api/checkout 500
    14:02:16 error  TypeError: Cannot read
                    properties of undefined
● tattle · mark_duplicate #44 → #42
  ⎿ 2 reports moved to #42
● tattle · update_issue #42
  ⎿ pr_url …/lune/shop/pull/318`}
								</code>
							</pre>
						</div>
					</article>

					<article className="fx-cell fx-flip" data-reveal-item>
						<div className="fx-text">
							<h3>{fxPr[0]}</h3>
							<p>{fxPr[1]}</p>
						</div>
						<div className="fx-ui fx-pr" data-ui>
							<div className="ui-pr">
								<svg
									viewBox="0 0 16 16"
									width="16"
									height="16"
									aria-hidden="true"
								>
									<circle
										cx="4"
										cy="3.5"
										r="1.8"
										fill="none"
										stroke="currentColor"
										strokeWidth="1.4"
									/>
									<circle
										cx="4"
										cy="12.5"
										r="1.8"
										fill="none"
										stroke="currentColor"
										strokeWidth="1.4"
									/>
									<circle
										cx="12"
										cy="12.5"
										r="1.8"
										fill="none"
										stroke="currentColor"
										strokeWidth="1.4"
									/>
									<path
										d="M4 5.3v5.4M4 5.5c0 3 8 2 8 5.2"
										fill="none"
										stroke="currentColor"
										strokeWidth="1.4"
									/>
								</svg>
								<span>
									<b>Fix checkout total when a promo code is removed</b>
									<small>lune/shop #318 · Fixes Tattle #42</small>
								</span>
								<em>Merged</em>
							</div>
							<div className="ui-pr ui-pr-issue">
								<span className="ui-dot tone-done" aria-hidden="true" />
								<span>
									<b>#42 {t.issueTitle}</b>
									<small>GitHub moved it to Done · 2 people told</small>
								</span>
								<em className="ui-done">Done</em>
							</div>
						</div>
					</article>

					<article className="fx-cell" data-reveal-item>
						<div className="fx-text">
							<h3>{fxChat[0]}</h3>
							<p>{fxChat[1]}</p>
						</div>
						<div className="fx-ui fx-chat" data-ui>
							<p className="ui-sub"># bugs-lune</p>
							<div className="ui-chatmsg">
								<span className="ui-avatar" aria-hidden="true">
									<BrandMark size={18} hole="#fff" />
								</span>
								<span>
									<b>Tattle</b> <small>14:02</small>
									<span className="ui-embed">
										<b>New bug · {t.issueTitle}</b>
										<span>1 error · 1 failed request · Chrome 131 · 1.4.2</span>
										<span>Reported by Marie Dupont on /cart</span>
									</span>
								</span>
							</div>
						</div>
					</article>

					<article className="fx-cell fx-flip" data-reveal-item>
						<div className="fx-text">
							<h3>{fxGdpr[0]}</h3>
							<p>{fxGdpr[1]}</p>
						</div>
						<div className="fx-ui fx-privacy" data-ui>
							<p className="ui-sub">Privacy</p>
							<p className="ui-search">marie@lune.example</p>
							<dl className="ui-props">
								<dt>Reports</dt>
								<dd>3</dd>
								<dt>Conversations</dt>
								<dd>2</dd>
								<dt>Votes</dt>
								<dd>1</dd>
							</dl>
							<div className="ui-row">
								<span className="ui-btn">Export JSON</span>
								<span className="ui-btn ui-btn-danger">Erase</span>
							</div>
						</div>
					</article>
				</div>
			</section>

			<Install lang={lang} />

			{/* Pricing: there is one plan, and it is yours. */}
			<section
				className="pz"
				aria-labelledby="pz-title"
				data-step-section={t.pricing}
				data-reveal
			>
				<div className="pz-copy">
					<h2 id="pz-title" data-reveal-item>
						{t.pzTitle}
					</h2>
					<p data-reveal-item>{t.pzText}</p>
				</div>
				<div className="pz-figure" data-reveal-item>
					<p className="pz-price">
						<span className="pz-num">0</span>
						<span className="pz-cur">€</span>
						<span className="pz-per">{t.pzPer}</span>
					</p>
					<div className="pz-chip" data-ui>
						<span className="ui-sub">Image</span>
						<code>ghcr.io/lilybarberou/tattle</code>
						<span className="ui-muted">latest · amd64 · arm64</span>
					</div>
					<ul className="pz-list">
						{t.pzList.map((item) => (
							<li key={item}>{item}</li>
						))}
					</ul>
					<a className="btn btn-accent" href={REPO}>
						{t.pzCta}
					</a>
				</div>
			</section>

			<section
				className="faq"
				aria-labelledby="faq-title"
				data-step-section={t.questions}
			>
				<h2 id="faq-title">{t.faqTitle}</h2>
				<div className="faq-list">
					{faq.map((f, i) => (
						<details key={f.q} name="faq" open={i === 0}>
							<summary>
								{f.q}
								<span className="plus" aria-hidden="true">
									<span />
									<span />
								</span>
							</summary>
							<p>{f.a}</p>
						</details>
					))}
				</div>
			</section>

			<Deploy lang={lang} />

			<footer className="ft" data-step-section={t.footer}>
				<h2 id="ft-title" className="sr-only">
					{t.about}
				</h2>
				<div className="ft-tile ft-statement">
					<p>{t.statement}</p>
					<small>© 2026 Tattle</small>
				</div>
				<nav className="ft-tile ft-nav" aria-label={t.docs}>
					<ul>
						<li>
							<a href={DOCS.selfHosting}>{t.links[0]}</a>
						</li>
						<li>
							<a href={DOCS.widget}>{t.links[1]}</a>
						</li>
						<li>
							<a href={DOCS.reactNative}>{t.links[2]}</a>
						</li>
						<li>
							<a href={DOCS.ingest}>{t.links[3]}</a>
						</li>
						<li>
							<a href={DOCS.releases}>{t.links[4]}</a>
						</li>
					</ul>
				</nav>
				<div className="ft-tile ft-image">
					<p>{t.image}</p>
					<code>ghcr.io/lilybarberou/tattle</code>
				</div>
				<div className="ft-tile ft-mail">
					<p>{t.bug}</p>
					<a href={DOCS.issues}>{t.issue}</a>
				</div>
				<div className="ft-tile ft-word" aria-hidden="true">
					<BrandMark size={120} hole="var(--ink)" />
					<span>Tattle</span>
				</div>
				<a className="ft-tile ft-star" href={REPO}>
					<span>{t.star}</span>
					<Arrow />
				</a>
			</footer>
		</main>
	);
}
