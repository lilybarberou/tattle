import type { ReactNode } from "react";
import type { Copy, Lang } from "@/i18n";
import { Pill, StateGlyph } from "./dashboard";
import {
	DownloadIcon,
	DuplicateIcon,
	HistoryIcon,
	IdeaIcon,
	MergeIcon,
	PullRequestIcon,
	ShieldIcon,
	SparkleIcon,
	TrashIcon,
	VoteIcon,
	WebhookIcon,
} from "./icons";

/**
 * Everything that follows the report: six cards, each with a fragment of
 * the dashboard drawn in HTML, in the visitor's language.
 */
type Words = {
	section: string;
	kick: string;
	title: string;
	cells: [string, string][];
	dup: {
		sub: string;
		looks: ReactNode;
		meta: string;
		merge: string;
		no: string;
	};
	reg: {
		github: string;
		regressed: string;
		tattle: string;
		dates: [string, string];
	};
	pr: { title: string; merged: string; issue: string; told: string };
	chat: { title: string; meta: string };
	gdpr: {
		sub: string;
		rows: [string, string, string];
		exp: string;
		erase: string;
	};
	ideas: { sub: string; rows: [string, number, string][] };
};

const T: Copy<Words> = {
	en: {
		section: "Features",
		kick: "After the report",
		title: "Everything that follows the report",
		cells: [
			[
				"Duplicates, spotted",
				"Each report is compared with nearby issues, fixed ones included. One click merges; a “no” is never asked again.",
			],
			[
				"Regressions, reopened",
				"A fixed bug that comes back reopens itself, with the version it came back in, and the assignee is told.",
			],
			[
				"Closed by the pull request",
				"“Fixes Tattle #42” in a pull request moves the issue to review when it opens and to Done when it merges, and tells whoever asked.",
			],
			[
				"In Discord and Slack",
				"New reports and their proof land in your channel. Signed webhooks, retried on failure, for the rest.",
			],
			[
				"GDPR, in two buttons",
				"Find everything about one person, export it as JSON or erase it. Old screenshots leave on their own.",
			],
			[
				"Ideas, voted in public",
				"A public page to vote and suggest. People who voted with their email hear when it ships.",
			],
		],
		dup: {
			sub: "Possible duplicate",
			looks: (
				<>
					Looks like <b>#12</b> Cart total is wrong after removing a promo code
				</>
			),
			meta: "3 reports · last one 2 h ago",
			merge: "Merge into #12",
			no: "Not a duplicate",
		},
		reg: {
			github: "moved it to Done",
			regressed: "Regressed in 1.4.2",
			tattle: "reopened it in Todo",
			dates: ["Oct 28", "Nov 14"],
		},
		pr: {
			title: "Fix the cart total when a promo code is removed",
			merged: "Merged",
			issue: "Payment fails…",
			told: "Done · 2 people told",
		},
		chat: {
			title: "New bug · Payment fails when I click “Pay”",
			meta: "1 error · 1 failed request · Chrome 131 · 1.4.2",
		},
		gdpr: {
			sub: "Privacy",
			rows: ["Reports", "Conversations", "Votes"],
			exp: "Export JSON",
			erase: "Erase",
		},
		ideas: {
			sub: "Lune · ideas",
			rows: [
				["Duplicate an order", 48, "Planned"],
				["Pay in three instalments", 31, ""],
				["Back-in-stock alert", 17, "In progress"],
			],
		},
	},
	fr: {
		section: "Fonctions",
		kick: "Après le signalement",
		title: "Tout ce qui suit le signalement",
		cells: [
			[
				"Les doublons, repérés",
				"Chaque signalement est comparé aux tickets proches, terminés compris. Un clic fusionne ; un refus n’est jamais reproposé.",
			],
			[
				"Les régressions, rouvertes",
				"Un bug corrigé qui revient se rouvre seul, avec la version où il est réapparu, et la personne assignée est prévenue.",
			],
			[
				"Fermé par la pull request",
				"« Fixes Tattle #42 » dans une pull request passe le ticket en revue à l’ouverture, en Terminé à la fusion, et prévient qui l’a demandé.",
			],
			[
				"Dans Discord et Slack",
				"Les nouveaux signalements et leurs preuves arrivent dans votre canal. Des webhooks signés, relancés en cas d’échec, pour le reste.",
			],
			[
				"Le RGPD, en deux boutons",
				"Retrouvez tout ce qui concerne une personne, exportez-le en JSON ou effacez-le. Les vieilles captures partent d’elles-mêmes.",
			],
			[
				"Les idées, votées en public",
				"Une page publique pour voter et proposer. Qui a voté avec son e-mail est prévenu à la livraison.",
			],
		],
		dup: {
			sub: "Doublon probable",
			looks: (
				<>
					Ressemble à <b>#12</b> Le total du panier est faux après retrait d’un
					code promo
				</>
			),
			meta: "3 signalements · le dernier il y a 2 h",
			merge: "Fusionner dans #12",
			no: "Pas un doublon",
		},
		reg: {
			github: "l’a terminé",
			regressed: "Régression en 1.4.2",
			tattle: "l’a rouvert dans À faire",
			dates: ["28 oct.", "14 nov."],
		},
		pr: {
			title: "Corriger le total quand un code promo est retiré",
			merged: "Fusionnée",
			issue: "Le paiement échoue…",
			told: "Terminé · 2 personnes prévenues",
		},
		chat: {
			title: "Nouveau bug · Le paiement échoue quand je clique sur « Payer »",
			meta: "1 erreur · 1 requête échouée · Chrome 131 · 1.4.2",
		},
		gdpr: {
			sub: "Confidentialité",
			rows: ["Signalements", "Conversations", "Votes"],
			exp: "Exporter en JSON",
			erase: "Effacer",
		},
		ideas: {
			sub: "Lune · idées",
			rows: [
				["Dupliquer une commande", 48, "Prévu"],
				["Payer en trois fois", 31, ""],
				["Alerte de retour en stock", 17, "En cours"],
			],
		},
	},
};

const ICONS = [
	DuplicateIcon,
	HistoryIcon,
	PullRequestIcon,
	WebhookIcon,
	ShieldIcon,
	IdeaIcon,
];

/** The tile of a Discord or Slack message: Tattle's mark on its accent. */
function Avatar() {
	return (
		<span className="fx-avatar" aria-hidden="true">
			<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
				<path
					d="M4 2.5h12A2.5 2.5 0 0 1 18.5 5v7.5A2.5 2.5 0 0 1 16 15h-6.2L6 18.2V15H4a2.5 2.5 0 0 1-2.5-2.5V5A2.5 2.5 0 0 1 4 2.5Z"
					fill="currentColor"
				/>
				<circle cx="10" cy="8.75" r="2.4" fill="var(--accent)" />
			</svg>
		</span>
	);
}

function fragments(t: Words): ReactNode[] {
	return [
		<>
			<p className="ui-sub">
				<DuplicateIcon size={12} aria-hidden /> {t.dup.sub}
			</p>
			<p>{t.dup.looks}</p>
			<p className="ui-meta">
				{t.dup.meta} · <StateGlyph state="done" />
			</p>
			<div className="ui-row">
				<span className="ui-b">
					<MergeIcon size={14} aria-hidden />
					{t.dup.merge}
				</span>
				<span className="ui-b out">{t.dup.no}</span>
			</div>
		</>,
		<>
			<ol className="ui-act">
				<li>
					<StateGlyph state="done" />
					<span>
						<b>GitHub</b> {t.reg.github}
					</span>
					<time>{t.reg.dates[0]}</time>
				</li>
				<li>
					<HistoryIcon
						size={14}
						aria-hidden
						style={{ color: "var(--negative)" }}
					/>
					<span>
						<b>{t.reg.regressed}</b>
					</span>
					<time>{t.reg.dates[1]}</time>
				</li>
				<li>
					<StateGlyph state="todo" />
					<span>
						<b>Tattle</b> {t.reg.tattle}
					</span>
					<time>{t.reg.dates[1]}</time>
				</li>
			</ol>
			<div className="ui-row">
				<span className="ui-chip">1.3.0</span>
				<span className="ui-chip">1.3.1</span>
				<span className="ui-chip bad">1.4.2</span>
			</div>
		</>,
		<>
			<div className="ui-line">
				<PullRequestIcon
					size={16}
					aria-hidden
					style={{ color: "var(--state-review)" }}
				/>
				<span className="ui-grow">
					<b>{t.pr.title}</b>
					<br />
					<span className="ui-meta">lune/shop #318 · Fixes Tattle #42</span>
				</span>
				<Pill tone="pos">{t.pr.merged}</Pill>
			</div>
			<div className="ui-line ui-sep">
				<StateGlyph state="done" />
				<span className="ui-grow">
					<b>#42</b> {t.pr.issue}
					<br />
					<span className="ui-meta">{t.pr.told}</span>
				</span>
			</div>
		</>,
		<>
			<p className="ui-sub"># bugs-lune</p>
			<div className="ui-line ui-top">
				<Avatar />
				<span>
					<b>Tattle</b> <span className="ui-meta">14:02</span>
					<span className="ui-embed">
						<b>{t.chat.title}</b>
						<br />
						<span className="ui-meta">{t.chat.meta}</span>
					</span>
				</span>
			</div>
		</>,
		<>
			<p className="ui-sub">{t.gdpr.sub}</p>
			<p className="ui-search">marie@lune.example</p>
			<dl className="ui-props">
				<dt>{t.gdpr.rows[0]}</dt>
				<dd className="num">3</dd>
				<dt>{t.gdpr.rows[1]}</dt>
				<dd className="num">2</dd>
				<dt>{t.gdpr.rows[2]}</dt>
				<dd className="num">1</dd>
			</dl>
			<div className="ui-row">
				<span className="ui-b out">
					<DownloadIcon size={14} aria-hidden />
					{t.gdpr.exp}
				</span>
				<span className="ui-b neg">
					<TrashIcon size={14} aria-hidden />
					{t.gdpr.erase}
				</span>
			</div>
		</>,
		<>
			<p className="ui-sub">{t.ideas.sub}</p>
			{t.ideas.rows.map(([title, n, status], i) => (
				<div className="ui-line ui-vote" key={title}>
					<span className={i === 0 ? "vote on" : "vote"}>
						<VoteIcon size={12} aria-hidden />
						<span className="num">{n}</span>
					</span>
					<span className="ui-grow">{title}</span>
					{status && <span className="ui-meta">{status}</span>}
				</div>
			))}
		</>,
	].map((f, i) => (
		<div className="ui" key={t.cells[i][0]} aria-hidden="true">
			{f}
		</div>
	));
}

export function Features({ lang, id }: { lang: Lang; id: string }) {
	const t = T[lang];
	const frags = fragments(t);
	return (
		<section className="sec" id={id} data-step-section={t.section} data-reveal>
			<div className="in">
				<span className="kick">
					<SparkleIcon size={18} aria-hidden />
					{t.kick}
				</span>
				<h2 className="h2">{t.title}</h2>
				<div className="grid3">
					{t.cells.map(([h, p], i) => {
						const Icon = ICONS[i];
						return (
							<article className="card fx" key={h} data-reveal-item>
								<h3>
									<span className="fx-ic">
										<Icon size={18} aria-hidden />
									</span>
									{h}
								</h3>
								<p>{p}</p>
								{frags[i]}
							</article>
						);
					})}
				</div>
			</div>
		</section>
	);
}
