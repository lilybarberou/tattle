import { useCallback, useEffect, useState } from "react";
import {
	COLORS,
	EVENT,
	KEY,
	THEME_PREFERENCES,
	type Theme,
	type ThemePreference,
} from "./theme-script";

export { THEME_PREFERENCES, type ThemePreference };

/** The theme switch's state, kept in step everywhere; Tattle's own widget follows. */
const isPreference = (value: unknown): value is ThemePreference =>
	THEME_PREFERENCES.includes(value as ThemePreference);

/** The choice made on this page, for when storage is blocked. */
let chosen: ThemePreference | null = null;

function read(): ThemePreference {
	try {
		const stored = localStorage.getItem(KEY);
		return isPreference(stored) ? stored : (chosen ?? "system");
	} catch {
		return chosen ?? "system";
	}
}

const systemDark = () => matchMedia("(prefers-color-scheme: dark)").matches;

type TattleGlobal = { setColorScheme?: (scheme: ThemePreference) => void };

function apply(preference: ThemePreference) {
	const theme: Theme =
		preference === "system" ? (systemDark() ? "dark" : "light") : preference;
	const root = document.documentElement;
	root.setAttribute("data-theme", theme);
	root.style.colorScheme = theme;
	for (const meta of document.querySelectorAll<HTMLMetaElement>(
		'meta[name="theme-color"]',
	)) {
		// The system's: one tag per scheme, chosen by their media query.
		if (preference === "system")
			meta.content = meta.media.includes("dark") ? COLORS.dark : COLORS.light;
		else meta.content = COLORS[theme];
	}
	(window as unknown as { Tattle?: TattleGlobal }).Tattle?.setColorScheme?.(
		preference,
	);
}

/** The preference and its setter; every switch on the page stays in step. */
export function useTheme() {
	const [preference, setState] = useState<ThemePreference>("system");

	useEffect(() => {
		setState(read());
		const onChange = () => setState(read());
		window.addEventListener(EVENT, onChange);
		// Following the system: follow it live too.
		const media = matchMedia("(prefers-color-scheme: dark)");
		const onSystem = () => {
			if (read() === "system") apply("system");
		};
		media.addEventListener("change", onSystem);
		return () => {
			window.removeEventListener(EVENT, onChange);
			media.removeEventListener("change", onSystem);
		};
	}, []);

	const setPreference = useCallback((next: ThemePreference) => {
		chosen = next;
		try {
			if (next === "system") localStorage.removeItem(KEY);
			else localStorage.setItem(KEY, next);
		} catch {
			// Storage blocked: the choice lasts for this page.
		}
		apply(next);
		window.dispatchEvent(new Event(EVENT));
	}, []);

	return { preference, setPreference };
}

/** The scheme Tattle's widget starts with: the visitor's choice, or the system. */
export const widgetScheme = (): ThemePreference => read();
