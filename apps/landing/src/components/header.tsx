import { type Copy, HOME, type Lang } from "@/i18n";
import { AnimatedLogo } from "./animated-logo";
import { DOCS, REPO } from "./brand";
import { GitHubIcon, MenuIcon } from "./icons";
import { LangSwitch } from "./lang-switch";
import { Menu } from "./menu";
import { ThemeCycle, ThemeSwitch } from "./theme-switch";

/** The anchors of the sections, in each language's own words. */
export const ANCHORS: Copy<{ features: string; agents: string; self: string }> =
	{
		en: { features: "features", agents: "agents", self: "self-host" },
		fr: { features: "fonctions", agents: "agents", self: "auto-hebergement" },
	};

const T: Copy<{
	home: string;
	nav: string;
	skip: string;
	menu: string;
	links: [string, string, string, string];
}> = {
	en: {
		home: "Tattle, home",
		nav: "Main",
		skip: "Skip to content",
		menu: "Menu",
		links: ["Features", "Agents", "Self-host", "Docs"],
	},
	fr: {
		home: "Tattle, accueil",
		nav: "Principale",
		skip: "Aller au contenu",
		menu: "Menu",
		links: ["Fonctions", "Agents", "Auto-hébergement", "Docs"],
	},
};

/** The links of the header, `#…` within the page when it is the home page. */
function links(lang: Lang, onHome: boolean) {
	const a = ANCHORS[lang];
	const base = onHome ? "" : HOME[lang];
	const [features, agents, self, docs] = T[lang].links;
	return [
		{ href: `${base}#${a.features}`, label: features },
		{ href: `${base}#${a.agents}`, label: agents },
		{ href: `${base}#${a.self}`, label: self },
		{ href: DOCS.readme, label: docs },
	];
}

export function Header({
	lang,
	onHome = true,
}: {
	lang: Lang;
	/** False on the page not found: the anchors lead to the home page. */
	onHome?: boolean;
}) {
	const t = T[lang];
	const items = links(lang, onHome);
	return (
		<header className="head">
			<a className="skip" href="#main">
				{t.skip}
			</a>
			<a className="head-logo" href={HOME[lang]} aria-label={t.home}>
				<AnimatedLogo size={24} word gesture="arrive" decorative />
			</a>
			<nav className="head-nav" aria-label={t.nav}>
				{items.map((l) => (
					<a key={l.href} href={l.href}>
						{l.label}
					</a>
				))}
			</nav>
			<div className="head-tools">
				<LangSwitch lang={lang} className="seg" />
				<span className="hide-m">
					<ThemeCycle lang={lang} />
				</span>
				<a className="btn out sm hide-m" href={REPO}>
					<GitHubIcon size={16} aria-hidden />
					GitHub
				</a>
				<Menu
					label={
						<summary className="ib" aria-label={t.menu}>
							<MenuIcon size={20} aria-hidden />
						</summary>
					}
				>
					<div className="menu-panel">
						<nav aria-label={t.nav}>
							{items.map((l) => (
								<a key={l.href} href={l.href}>
									{l.label}
								</a>
							))}
							<a href={REPO}>
								<GitHubIcon size={18} aria-hidden />
								GitHub
							</a>
						</nav>
						<ThemeSwitch lang={lang} />
					</div>
				</Menu>
			</div>
		</header>
	);
}
