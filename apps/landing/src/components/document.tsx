import "../styles/base.css";
import "../styles/chrome.css";
import "../styles/hero.css";
import "../styles/demo.css";
import "../styles/story.css";
import "../styles/agents.css";
import "../styles/install.css";
import "../styles/widget.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { FeedbackWidget } from "@/components/feedback-widget";
import { Reveal } from "@/components/reveal";
import {
	alternates,
	type Copy,
	HOME,
	LANG_REDIRECT_SCRIPT,
	LANG_REMEMBER_SCRIPT,
	type Lang,
	SITE,
} from "@/i18n";
import { THEME_SCRIPT } from "@/lib/theme-script";

export const META: Copy<{ title: string; description: string; og: string }> = {
	en: {
		title: "Tattle · Bug reports that arrive with their proof",
		description:
			"Tattle is a widget and a tracker you host yourself. Each report comes with an annotated screenshot, the steps, the console, the network and the device, ready for your team or an AI agent. Open source, in development.",
		og: "A widget and a tracker you host yourself. Each report comes with its screenshot, steps, console, network and device. Open source, in development.",
	},
	fr: {
		title: "Tattle · Des signalements qui arrivent avec leur preuve",
		description:
			"Tattle est un widget et un tracker que vous hébergez. Chaque signalement arrive avec sa capture annotée, les étapes, la console, le réseau et l’appareil, prêt pour votre équipe ou un agent IA. Open source, en développement.",
		og: "Un widget et un tracker que vous hébergez. Chaque signalement arrive avec sa capture, ses étapes, la console, le réseau et l’appareil. Open source, en développement.",
	},
};

/** The page's metadata in its language, with the other one as alternate. */
export function siteMetadata(lang: Lang): Metadata {
	const m = META[lang];
	return {
		// Resolves the social images and the canonical address against the
		// public domain instead of localhost.
		metadataBase: new URL(SITE),
		alternates: alternates(lang),
		title: m.title,
		description: m.description,
		openGraph: {
			title: m.title,
			description: m.og,
			url: HOME[lang],
			siteName: "Tattle",
			locale: lang === "fr" ? "fr_FR" : "en_US",
			alternateLocale: lang === "fr" ? "en_US" : "fr_FR",
			type: "website",
		},
		twitter: { card: "summary_large_image", title: m.title, description: m.og },
	};
}

export const viewport: Viewport = {
	themeColor: [
		{ media: "(prefers-color-scheme: light)", color: "#f4f6f8" },
		{ media: "(prefers-color-scheme: dark)", color: "#0c0c0d" },
	],
};

/** The fonts of the first screen: the title's and the text's. */
const FIRST_FONTS = [
	"/fonts/ibm-plex-sans-latin-600-normal.woff2",
	"/fonts/ibm-plex-sans-latin-400-normal.woff2",
];

/** The <html> of every page: one root layout per language, this same document. */
export function Document({
	lang,
	children,
	head,
}: {
	lang: Lang;
	children: ReactNode;
	/** The page not found picks its language itself. */
	head?: string;
}) {
	const script =
		head ??
		`document.documentElement.classList.add('js');${THEME_SCRIPT}${lang === "en" ? LANG_REDIRECT_SCRIPT : LANG_REMEMBER_SCRIPT}`;
	return (
		<html lang={lang} suppressHydrationWarning>
			{/* biome-ignore lint/style/noHeadElement: the App Router's root document, not next/head */}
			<head>
				{/* Before the first paint: the `js` class (hidden-until-revealed
				    styles apply only once script runs), the theme (no white flash
				    at night) and the visitor's language. */}
				<script
					// biome-ignore lint/security/noDangerouslySetInnerHtml: constants, set before paint
					dangerouslySetInnerHTML={{ __html: script }}
				/>
				{FIRST_FONTS.map((href) => (
					<link
						key={href}
						rel="preload"
						href={href}
						as="font"
						type="font/woff2"
						crossOrigin=""
					/>
				))}
			</head>
			<body>
				{children}
				<Reveal />
				<FeedbackWidget />
			</body>
		</html>
	);
}
