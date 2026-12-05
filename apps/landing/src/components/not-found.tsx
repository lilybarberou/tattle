import type { Copy, Lang } from "@/i18n";
import { HOME } from "@/i18n";
import { AnimatedLogo } from "./animated-logo";
import { DOCS } from "./brand";
import { Header } from "./header";
import { BookIcon, HouseIcon } from "./icons";

export const NOT_FOUND: Copy<{
	title: string;
	text: string;
	home: string;
	docs: string;
	page: string;
}> = {
	en: {
		title: "This page doesn’t exist",
		text: "The link may be old. The site fits on one page; the documentation lives on GitHub.",
		home: "Back home",
		docs: "Documentation",
		page: "Page not found · Tattle",
	},
	fr: {
		title: "Cette page n’existe pas",
		text: "Le lien est peut-être ancien. Le site tient sur une page ; la documentation est sur GitHub.",
		home: "Retour à l’accueil",
		docs: "La documentation",
		page: "Page introuvable · Tattle",
	},
};

/** The page not found of one language: the logo tilts its head, two ways out. */
export function NotFound({ lang }: { lang: Lang }) {
	const t = NOT_FOUND[lang];
	return (
		<div data-l={lang} lang={lang}>
			<Header lang={lang} onHome={false} />
			<main className="sheet" id={lang === "en" ? "main" : undefined}>
				<div className="nf">
					<AnimatedLogo size={72} gesture="error" decorative />
					<h1>{t.title}</h1>
					<p>{t.text}</p>
					<div className="ctas">
						<a className="btn" href={HOME[lang]}>
							<HouseIcon size={18} aria-hidden />
							{t.home}
						</a>
						<a className="btn out" href={DOCS.readme}>
							<BookIcon size={18} aria-hidden />
							{t.docs}
						</a>
					</div>
				</div>
			</main>
		</div>
	);
}
