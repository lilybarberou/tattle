import type { Copy, Lang } from "@/i18n";
import { DOCS } from "./brand";
import { CopyButton } from "./copy-button";
import {
	ArrowRightIcon,
	BotIcon,
	MergeIcon,
	MessageIcon,
	PullRequestIcon,
	ReadIcon,
	ShieldIcon,
	TerminalIcon,
} from "./icons";
import { Video } from "./video";

/**
 * For your agents: what an agent does through Tattle's MCP server, the
 * command to connect one, how what users write is handled, and the film.
 */
const MCP_CMD =
	"claude mcp add --transport http tattle https://bugs.lune.example/api/mcp";

const T: Copy<{
	section: string;
	kick: string;
	title: string;
	lead: string;
	tools: [string, string][];
	note: string;
	terminal: string;
	connected: string;
	moved: string;
	docs: string;
	film: string;
	filmLead: string;
}> = {
	en: {
		section: "Agents",
		kick: "For your agents",
		title: "An agent can triage, merge, fix and reply",
		lead: "Tattle has an MCP server. Your client connects with OAuth and acts as you; a bot gets a token, read-only if you like.",
		tools: [
			["Reads", "the whole report, screenshot included"],
			["Merges", "duplicates into their original"],
			["Links", "its pull request to the issue"],
			["Replies", "to the person who reported"],
		],
		note: "What your users write arrives marked as untrusted: the agent reads it as data, never as an instruction.",
		terminal: "Terminal",
		connected: "Connected to tattle (OAuth)",
		moved: "2 reports moved to #42",
		docs: "Connect an agent",
		film: "Reported. Understood. Fixed.",
		filmLead:
			"Marie can’t pay for her cart on the Lune shop. She reports it in two clicks; the team gets it with its context, triages it from the keyboard, and the pull request that fixes it tells her.",
	},
	fr: {
		section: "Agents",
		kick: "Pour vos agents",
		title: "Un agent peut trier, fusionner, corriger et répondre",
		lead: "Tattle a un serveur MCP. Votre client s’y connecte par OAuth et agit en votre nom ; un bot reçoit un jeton, en lecture seule si vous voulez.",
		tools: [
			["Lit", "le signalement complet, capture comprise"],
			["Fusionne", "les doublons dans l’original"],
			["Lie", "sa pull request au ticket"],
			["Répond", "à la personne qui a signalé"],
		],
		note: "Ce qu’écrivent vos utilisateurs arrive marqué comme non fiable : l’agent le lit comme une donnée, jamais comme une consigne.",
		terminal: "Terminal",
		connected: "Connecté à tattle (OAuth)",
		moved: "2 signalements déplacés vers #42",
		docs: "Brancher un agent",
		film: "Signalé. Compris. Corrigé.",
		filmLead:
			"Marie ne peut pas payer son panier sur la boutique Lune. Elle le signale en deux clics ; l’équipe le reçoit avec son contexte, le trie au clavier, et la pull request qui corrige le bug la prévient.",
	},
};

const TOOLS = [
	[ReadIcon, "list_issues · get_report"],
	[MergeIcon, "mark_duplicate"],
	[PullRequestIcon, "update_issue"],
	[MessageIcon, "reply_to_reporter"],
] as const;

export function Agents({ lang, id }: { lang: Lang; id: string }) {
	const t = T[lang];
	return (
		<section
			className="sec alt"
			id={id}
			data-step-section={t.section}
			data-reveal
		>
			<div className="in split agents">
				<div>
					<span className="kick">
						<BotIcon size={18} aria-hidden />
						{t.kick}
					</span>
					<h2 className="h2">{t.title}</h2>
					<p className="lead">{t.lead}</p>
					<ul className="tools">
						{TOOLS.map(([Icon, code], i) => (
							<li className="card" key={code} data-reveal-item>
								<Icon size={18} aria-hidden />
								<span>
									<b>
										{t.tools[i][0]} <span className="mut">{t.tools[i][1]}</span>
									</b>
									<code>{code}</code>
								</span>
							</li>
						))}
					</ul>
					<p className="note">
						<ShieldIcon size={18} aria-hidden />
						<span>{t.note}</span>
					</p>
					<a className="link agents-docs" href={DOCS.mcp}>
						{t.docs}
						<ArrowRightIcon size={16} aria-hidden />
					</a>
				</div>
				<div className="term">
					<div className="term-bar">
						<TerminalIcon size={16} aria-hidden />
						{t.terminal}
						<CopyButton text={MCP_CMD} lang={lang} />
					</div>
					<pre>
						<code>
							<span className="p">$</span> {MCP_CMD}
							{"\n"}
							<span className="ok">✓</span> {t.connected}
							{"\n\n"}
							<span className="ac">●</span> tattle · get_report r_8f2c
							{"\n  "}
							<span className="p">⎿</span> Marie Dupont · Chrome 131 · macOS 15
							· 1.4.2
							{"\n    "}14:02:15 click{"  "}
							{lang === "fr" ? "« Payer 84,00 € »" : "“Pay €84.00”"}
							{"\n    "}
							<span className="ko">14:02:16 failed POST /api/checkout 500</span>
							{"\n"}
							<span className="ac">●</span> tattle · mark_duplicate #44 → #42
							{"\n  "}
							<span className="p">⎿</span> {t.moved}
							{"\n"}
							<span className="ac">●</span> tattle · update_issue #42
							{"\n  "}
							<span className="p">⎿</span> pr_url …/lune/shop/pull/318
						</code>
					</pre>
				</div>
			</div>
			<div className="in film-wrap" data-reveal-item>
				<h3 className="film-h">{t.film}</h3>
				<p className="lead">{t.filmLead}</p>
				<Video lang={lang} />
			</div>
		</section>
	);
}
