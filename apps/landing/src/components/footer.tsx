import type { Copy, Lang } from "@/i18n";
import { DOCS, REPO } from "./brand";
import { LangSwitch } from "./lang-switch";
import { ThemeSwitch } from "./theme-switch";

/** Three columns of links, the language and the theme, and a fact: no tracker. */
const T: Copy<{
	section: string;
	statement: string;
	cols: [string, [string, string][]][];
	tracker: string;
}> = {
	en: {
		section: "Footer",
		statement: "Bug reports and ideas from your apps, on your own server.",
		cols: [
			[
				"Product",
				[
					["Web widget", DOCS.widget],
					["React Native", DOCS.reactNative],
					["Ingest API", DOCS.ingest],
					["MCP server", DOCS.mcp],
				],
			],
			[
				"Self-host",
				[
					["The guide", DOCS.selfHosting],
					["Releases", DOCS.releases],
					["Docker image", DOCS.image],
				],
			],
			[
				"Project",
				[
					["GitHub", REPO],
					["Open an issue", DOCS.newIssue],
					["Licences", DOCS.licence],
				],
			],
		],
		tracker: "No tracker on this site",
	},
	fr: {
		section: "Pied de page",
		statement: "Signalements et idées de vos apps, sur votre propre serveur.",
		cols: [
			[
				"Produit",
				[
					["Widget web", DOCS.widget],
					["React Native", DOCS.reactNative],
					["API d’ingestion", DOCS.ingest],
					["Serveur MCP", DOCS.mcp],
				],
			],
			[
				"Auto-hébergement",
				[
					["Le guide", DOCS.selfHosting],
					["Les versions", DOCS.releases],
					["L’image Docker", DOCS.image],
				],
			],
			[
				"Projet",
				[
					["GitHub", REPO],
					["Ouvrir une issue", DOCS.newIssue],
					["Licences", DOCS.licence],
				],
			],
		],
		tracker: "Aucun traceur sur ce site",
	},
};

export function Footer({ lang }: { lang: Lang }) {
	const t = T[lang];
	return (
		<footer className="foot" data-step-section={t.section}>
			<div className="foot-top">
				<div>
					<p className="foot-logo">
						<svg viewBox="0 0 20 20" width="24" height="24" aria-hidden="true">
							<path
								d="M4 2.5h12A2.5 2.5 0 0 1 18.5 5v7.5A2.5 2.5 0 0 1 16 15h-6.2L6 18.2V15H4a2.5 2.5 0 0 1-2.5-2.5V5A2.5 2.5 0 0 1 4 2.5Z"
								fill="var(--accent)"
							/>
							<circle cx="10" cy="8.75" r="2.4" fill="var(--surface)" />
						</svg>
						Tattle
					</p>
					<p className="foot-stmt">{t.statement}</p>
				</div>
				{t.cols.map(([h, links]) => (
					<nav key={h} aria-label={h}>
						<h2 className="foot-h">{h}</h2>
						<ul>
							{links.map(([label, href]) => (
								<li key={label}>
									<a href={href}>{label}</a>
								</li>
							))}
						</ul>
					</nav>
				))}
			</div>
			<div className="foot-bot">
				<span>© 2026 Tattle · {t.tracker}</span>
				<span className="foot-tools">
					<LangSwitch lang={lang} className="seg" />
					<ThemeSwitch lang={lang} />
				</span>
			</div>
		</footer>
	);
}
