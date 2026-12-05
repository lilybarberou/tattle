import type { ReactNode } from "react";
import type { Copy, Lang } from "@/i18n";
import { DOCS } from "./brand";
import { FeedbackButton } from "./feedback-button";
import { ArrowRightIcon, BugIcon, CodeIcon, FlaskIcon } from "./icons";

/** Open source: the licences, where the project is at, and how to report a bug in it. */
const T: Copy<{
	section: string;
	title: string;
	cards: { h: string; p: ReactNode; link: string; href: string }[];
}> = {
	en: {
		section: "Open source",
		title: "Open code, work in progress",
		cards: [
			{
				h: "Licences",
				p: "The server under AGPL-3.0, the widgets under MIT. No paid edition, no quota.",
				link: "Read the licence",
				href: DOCS.licence,
			},
			{
				h: "Where Tattle is at",
				p: "In development. It runs every day for two apps of the same team. No stable version and no date yet.",
				link: "The releases",
				href: DOCS.releases,
			},
			{
				h: "A bug in Tattle?",
				p: (
					<>
						The <FeedbackButton type="bug">“Feedback?”</FeedbackButton> button,
						bottom right of this page, sends it to our own Tattle. Or open an
						issue on GitHub.
					</>
				),
				link: "Open an issue",
				href: DOCS.newIssue,
			},
		],
	},
	fr: {
		section: "Open source",
		title: "Le code est ouvert, le projet avance",
		cards: [
			{
				h: "Licences",
				p: "Le serveur sous AGPL-3.0, les widgets sous MIT. Pas d’édition payante, pas de quota.",
				link: "Lire la licence",
				href: DOCS.licence,
			},
			{
				h: "Où en est Tattle",
				p: "En développement. Il sert chaque jour deux apps de la même équipe. Pas encore de version stable, ni de date.",
				link: "Les versions",
				href: DOCS.releases,
			},
			{
				h: "Un bug dans Tattle ?",
				p: (
					<>
						Le bouton{" "}
						<FeedbackButton type="bug">« Un retour ? »</FeedbackButton>, en bas
						à droite de cette page, l’envoie à notre propre Tattle. Ou ouvrez
						une issue sur GitHub.
					</>
				),
				link: "Ouvrir une issue",
				href: DOCS.newIssue,
			},
		],
	},
};

const ICONS = [CodeIcon, FlaskIcon, BugIcon];

export function OpenSource({ lang }: { lang: Lang }) {
	const t = T[lang];
	return (
		<section className="sec tight" data-step-section={t.section} data-reveal>
			<div className="in">
				<span className="kick">
					<CodeIcon size={18} aria-hidden />
					Open source
				</span>
				<h2 className="h2">{t.title}</h2>
				<div className="grid3">
					{t.cards.map((c, i) => {
						const Icon = ICONS[i];
						return (
							<article className="card os" key={c.h} data-reveal-item>
								<h3>
									<Icon size={20} aria-hidden />
									{c.h}
								</h3>
								<p>{c.p}</p>
								<a className="link" href={c.href}>
									{c.link}
									<ArrowRightIcon size={16} aria-hidden />
								</a>
							</article>
						);
					})}
				</div>
			</div>
		</section>
	);
}
