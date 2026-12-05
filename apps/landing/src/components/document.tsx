import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import "../app/globals.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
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

const META: Copy<{ title: string; description: string; og: string }> = {
	en: {
		title: "Tattle — bugs and ideas, reported from your apps",
		description:
			"A self-hosted widget and tracker: each report arrives with its annotated screenshot, the steps, the console, the network and the device, ready to be triaged by your team or an AI agent.",
		og: "Bugs and ideas, reported from your apps. Self-hosted, open source, ready for agents.",
	},
	fr: {
		title: "Tattle — bugs et idées, signalés depuis vos apps",
		description:
			"Un widget et un tracker auto-hébergés : chaque rapport arrive avec sa capture annotée, les étapes, la console, le réseau et l'appareil, prêt à être trié par votre équipe ou par un agent IA.",
		og: "Bugs et idées, signalés depuis vos apps. Auto-hébergé, open source, prêt pour les agents.",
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
			title: "Tattle",
			description: m.og,
			url: HOME[lang],
			siteName: "Tattle",
			locale: lang === "fr" ? "fr_FR" : "en_US",
			alternateLocale: lang === "fr" ? "en_US" : "fr_FR",
			type: "website",
			images: ["/media/promo-poster.jpg"],
		},
		twitter: {
			card: "summary_large_image",
			images: ["/media/promo-poster.jpg"],
		},
	};
}

export const viewport: Viewport = {
	themeColor: "#0c0c0d",
};

/** The <html> of both languages: one root layout each, this same document. */
export function Document({
	lang,
	children,
}: {
	lang: Lang;
	children: ReactNode;
}) {
	return (
		// The inline script below adds the `js` class before React hydrates.
		<html lang={lang} suppressHydrationWarning>
			{/* biome-ignore lint/style/noHeadElement: the App Router's root document, not next/head */}
			<head>
				{/* Hidden-until-revealed styles apply only once this has run, so the
				    page reads in full without script. The second script keeps or
				    finds the visitor's language. */}
				<script
					// biome-ignore lint/security/noDangerouslySetInnerHtml: constants, set before paint
					dangerouslySetInnerHTML={{
						__html: `document.documentElement.classList.add('js');${lang === "en" ? LANG_REDIRECT_SCRIPT : LANG_REMEMBER_SCRIPT}`,
					}}
				/>
			</head>
			<body>
				{children}
				<Reveal />
			</body>
		</html>
	);
}
