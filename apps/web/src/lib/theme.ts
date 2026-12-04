import { useCallback, useSyncExternalStore } from "react";

/**
 * Light or dark: the system's (the default), or the one chosen in the
 * account menu. The choice stays on this device (localStorage). A script in
 * the page's <head> (THEME_SCRIPT) applies it before the first paint, so a
 * dark page never flashes white.
 */
export const THEME_PREFERENCES = ["system", "light", "dark"] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];
export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "tattle-theme";

/** The frame colour (--ground) of each theme, for the browser's chrome. */
export const THEME_COLORS: Record<Theme, string> = {
	light: "#f4f6f8",
	dark: "#0c0c0d",
};

export const isThemePreference = (value: unknown): value is ThemePreference =>
	THEME_PREFERENCES.includes(value as ThemePreference);

export const resolveTheme = (
	preference: ThemePreference,
	systemDark: boolean,
): Theme =>
	preference === "system" ? (systemDark ? "dark" : "light") : preference;

/**
 * Runs in <head>, before the body is painted: sets `data-theme` on <html>
 * (read by styles.css) and the browser's theme colour. Inlined, so written
 * in plain ES5 and kept short. Without JavaScript, styles.css follows the
 * system.
 */
export const THEME_SCRIPT = `(function(){try{var d=document.documentElement,p=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)}),m=window.matchMedia("(prefers-color-scheme: dark)").matches,t=p==="light"||p==="dark"?p:m?"dark":"light";d.setAttribute("data-theme",t);d.style.colorScheme=t;if(p===t){var c=${JSON.stringify(THEME_COLORS.dark)},l=${JSON.stringify(THEME_COLORS.light)};document.querySelectorAll('meta[name="theme-color"]').forEach(function(x){x.content=t==="dark"?c:l})}}catch(e){}})();`;

const listeners = new Set<() => void>();
const media = () =>
	typeof window !== "undefined" && typeof window.matchMedia === "function"
		? window.matchMedia("(prefers-color-scheme: dark)")
		: null;

function readPreference(): ThemePreference {
	try {
		const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
		return isThemePreference(stored) ? stored : "system";
	} catch {
		// Storage blocked (private window, strict settings): the system's.
		return "system";
	}
}

/** Sets the resolved theme on <html> and the browser chrome. */
function apply(preference: ThemePreference) {
	const theme = resolveTheme(preference, media()?.matches ?? false);
	const root = document.documentElement;
	root.setAttribute("data-theme", theme);
	root.style.colorScheme = theme;
	for (const meta of document.querySelectorAll<HTMLMetaElement>(
		'meta[name="theme-color"]',
	)) {
		meta.content =
			preference === "system"
				? THEME_COLORS[meta.media.includes("dark") ? "dark" : "light"]
				: THEME_COLORS[theme];
	}
}

function subscribe(listener: () => void) {
	listeners.add(listener);
	const system = media();
	// The system switched (sunset, a setting): follow it unless a theme is chosen.
	const onSystem = () => {
		apply(readPreference());
		listener();
	};
	// Another tab chose a theme.
	const onStorage = (event: StorageEvent) => {
		if (event.key !== THEME_STORAGE_KEY) return;
		apply(readPreference());
		listener();
	};
	system?.addEventListener("change", onSystem);
	window.addEventListener("storage", onStorage);
	return () => {
		listeners.delete(listener);
		system?.removeEventListener("change", onSystem);
		window.removeEventListener("storage", onStorage);
	};
}

export function setThemePreference(preference: ThemePreference) {
	try {
		if (preference === "system")
			window.localStorage.removeItem(THEME_STORAGE_KEY);
		else window.localStorage.setItem(THEME_STORAGE_KEY, preference);
	} catch {
		// Not kept, but still applied to this page.
	}
	apply(preference);
	for (const listener of listeners) listener();
}

const snapshot = () => {
	const preference = readPreference();
	return `${preference}:${resolveTheme(preference, media()?.matches ?? false)}`;
};

/** The chosen preference, the theme it gives, and a way to change it. */
export function useTheme() {
	const value = useSyncExternalStore(subscribe, snapshot, () => "system:light");
	const [preference, theme] = value.split(":") as [ThemePreference, Theme];
	const setPreference = useCallback(
		(next: ThemePreference) => setThemePreference(next),
		[],
	);
	return { preference, theme, setPreference };
}
