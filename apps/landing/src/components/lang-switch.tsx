"use client";

import { HOME, LANGS, type Lang, rememberLang } from "@/i18n";

const NAMES: Record<Lang, string> = { en: "English", fr: "Français" };

/**
 * EN / FR: plain links to the other page, which also keep the choice, so a
 * French browser that picks English is not sent back to French.
 */
export function LangSwitch({
	lang,
	className,
}: {
	lang: Lang;
	className?: string;
}) {
	return (
		<nav
			className={className ?? "lang-switch"}
			aria-label={lang === "fr" ? "Langue" : "Language"}
		>
			{LANGS.map((l) => (
				<a
					key={l}
					href={HOME[l]}
					hrefLang={l}
					lang={l}
					title={NAMES[l]}
					aria-current={l === lang ? "page" : undefined}
					onClick={() => rememberLang(l)}
				>
					{l.toUpperCase()}
				</a>
			))}
		</nav>
	);
}
