import type { Copy, Lang } from "@/i18n";
import { Agents } from "./agents";
import { Demo } from "./demo";
import { Faq } from "./faq";
import { Features } from "./features";
import { Footer } from "./footer";
import { ANCHORS, Header } from "./header";
import { Hero } from "./hero";
import { Install } from "./install";
import { OpenSource } from "./open-source";
import { SelfHost } from "./self-host";
import { Stages } from "./stages";
import { WidgetTour } from "./widget-tour";

/** The words that name the sections in the live report ("Reached …"). */
const SECTIONS: Copy<{
	demo: string;
	widget: string;
	stages: string;
	install: string;
	self: string;
}> = {
	en: {
		demo: "Demo",
		widget: "The widget",
		stages: "From report to fix",
		install: "Plug it in",
		self: "Self-host",
	},
	fr: {
		demo: "La démo",
		widget: "Le widget",
		stages: "Du signalement au correctif",
		install: "Brancher",
		self: "Auto-hébergement",
	},
};

/** The landing, in one language. */
export function Home({ lang }: { lang: Lang }) {
	const a = ANCHORS[lang];
	const s = SECTIONS[lang];
	return (
		<>
			<Header lang={lang} />
			<main id="main" className="sheet">
				<Hero lang={lang} />
				<section className="sec" data-step-section={s.demo} data-reveal>
					<div className="in" data-reveal-item>
						<Demo lang={lang} />
					</div>
				</section>
				<section className="sec alt" id="widget" data-step-section={s.widget}>
					<div className="in">
						<WidgetTour lang={lang} />
					</div>
				</section>
				<section className="sec" data-step-section={s.stages}>
					<div className="in">
						<Stages lang={lang} />
					</div>
				</section>
				<Features lang={lang} id={a.features} />
				<Agents lang={lang} id={a.agents} />
				<section className="sec" data-step-section={s.install} data-reveal>
					<div className="in" data-reveal-item>
						<Install lang={lang} />
					</div>
				</section>
				<section className="sec alt" id={a.self} data-step-section={s.self}>
					{/* The old French address of this section, /#deployer. */}
					{lang === "fr" && <span id="deployer" />}
					<SelfHost lang={lang} />
				</section>
				<OpenSource lang={lang} />
				<Faq lang={lang} />
			</main>
			<Footer lang={lang} />
		</>
	);
}
