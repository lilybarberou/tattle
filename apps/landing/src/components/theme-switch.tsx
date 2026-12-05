"use client";

import type { Copy, Lang } from "@/i18n";
import { THEME_PREFERENCES, type ThemePreference, useTheme } from "@/lib/theme";
import { MoonIcon, SunIcon, SystemIcon } from "./icons";

const T: Copy<{
	group: string;
	names: Record<ThemePreference, string>;
	cycle: (current: string) => string;
}> = {
	en: {
		group: "Theme",
		names: { system: "System", light: "Light", dark: "Dark" },
		cycle: (current) => `Theme: ${current}. Change`,
	},
	fr: {
		group: "Thème",
		names: { system: "Système", light: "Clair", dark: "Sombre" },
		cycle: (current) => `Thème : ${current}. Changer`,
	},
};

const ICONS = { system: SystemIcon, light: SunIcon, dark: MoonIcon };

/** System, Light, Dark: three buttons side by side (footer, menu). */
export function ThemeSwitch({ lang }: { lang: Lang }) {
	const t = T[lang];
	const { preference, setPreference } = useTheme();
	return (
		// biome-ignore lint/a11y/useSemanticElements: a group of toggle buttons, not a form fieldset
		<div className="seg theme-seg" role="group" aria-label={t.group}>
			{THEME_PREFERENCES.map((p) => {
				const Icon = ICONS[p];
				return (
					<button
						key={p}
						type="button"
						aria-pressed={preference === p}
						title={t.names[p]}
						onClick={() => setPreference(p)}
					>
						<Icon size={16} aria-hidden />
						<span className="sr-only">{t.names[p]}</span>
					</button>
				);
			})}
		</div>
	);
}

/** One button in the header: System, then Light, then Dark. */
export function ThemeCycle({ lang }: { lang: Lang }) {
	const t = T[lang];
	const { preference, setPreference } = useTheme();
	const Icon = ICONS[preference];
	const next =
		THEME_PREFERENCES[
			(THEME_PREFERENCES.indexOf(preference) + 1) % THEME_PREFERENCES.length
		];
	return (
		<button
			type="button"
			className="ib"
			aria-label={t.cycle(t.names[preference])}
			title={t.names[preference]}
			onClick={() => setPreference(next)}
		>
			<Icon size={18} aria-hidden />
		</button>
	);
}
