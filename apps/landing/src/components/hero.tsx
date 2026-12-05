import type { ReactNode } from "react";
import type { Copy, Lang } from "@/i18n";
import { DOCS, REPO } from "./brand";
import {
	BookIcon,
	CodeIcon,
	GitHubIcon,
	LanguagesIcon,
	NoTrackerIcon,
	PackageIcon,
} from "./icons";
import { LiveReport } from "./live-report";

/**
 * The top of the page: where Tattle is at, the promise, the two ways in
 * (the code, the self-hosting guide), four facts anyone can check, then the
 * report of this very visit, large, under the title.
 */
const T: Copy<{
	section: string;
	status: string;
	title: string;
	sub: string;
	code: string;
	guide: string;
	facts: string;
	proof: [ReactNode, ReactNode, ReactNode, ReactNode];
	caption: string;
}> = {
	en: {
		section: "Home",
		status: "In development · open source",
		title: "Bug reports that arrive with their proof.",
		sub: "Tattle is a widget and a tracker you host yourself. Each report comes with an annotated screenshot, the steps, the console, the network and the device, ready for your team or an AI agent.",
		code: "Read the code",
		guide: "Self-hosting guide",
		facts: "Facts",
		proof: [
			<>
				One Docker image, <b>1 GB</b> of RAM
			</>,
			<>
				<b>No</b> tracker
			</>,
			"English and French",
			"AGPL-3.0 · MIT",
		],
		caption:
			"This report is your visit, live. Click, scroll, cause an error: nothing leaves your browser.",
	},
	fr: {
		section: "Accueil",
		status: "En développement · open source",
		title: "Des signalements qui arrivent avec leur preuve.",
		sub: "Tattle est un widget et un tracker que vous hébergez. Chaque signalement arrive avec sa capture annotée, les étapes, la console, le réseau et l’appareil, prêt pour votre équipe ou un agent IA.",
		code: "Voir le code",
		guide: "Guide d’auto-hébergement",
		facts: "Les faits",
		proof: [
			<>
				Une image Docker, <b>1 Go</b> de RAM
			</>,
			<>
				<b>Aucun</b> traceur
			</>,
			"Anglais et français",
			"AGPL-3.0 · MIT",
		],
		caption:
			"Ce rapport est celui de votre visite, en direct. Cliquez, défilez, provoquez une erreur : rien ne quitte votre navigateur.",
	},
};

const PROOF_ICONS = [PackageIcon, NoTrackerIcon, LanguagesIcon, CodeIcon];

export function Hero({ lang }: { lang: Lang }) {
	const t = T[lang];
	return (
		<section className="hero" data-step-section={t.section}>
			<div className="hero-copy">
				<p className="status">
					<i aria-hidden="true" />
					{t.status}
				</p>
				<h1 className="h1">{t.title}</h1>
				<p className="hero-sub">{t.sub}</p>
				<div className="ctas">
					<a className="btn" href={REPO}>
						<GitHubIcon size={18} aria-hidden />
						{t.code}
					</a>
					<a className="btn out" href={DOCS.selfHosting}>
						<BookIcon size={18} aria-hidden />
						{t.guide}
					</a>
				</div>
				<ul className="proof" aria-label={t.facts}>
					{t.proof.map((fact, i) => {
						const Icon = PROOF_ICONS[i];
						return (
							// biome-ignore lint/suspicious/noArrayIndexKey: four fixed facts
							<li key={i}>
								<Icon size={17} aria-hidden />
								<span>{fact}</span>
							</li>
						);
					})}
				</ul>
			</div>
			<div className="hero-media">
				<LiveReport lang={lang} />
				<p className="caption">{t.caption}</p>
			</div>
		</section>
	);
}
