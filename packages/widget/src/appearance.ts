import type {
	ColorScheme,
	InitOptions,
	LauncherIcon,
	LauncherShape,
	Locale,
	ProjectAppearance,
	Side,
} from "./types";

/**
 * The widget's look comes from three places, the first one that says
 * something wins: the app's code (options, data-* attributes, the page's
 * --tattle-* variables), the project's settings in the dashboard (fetched
 * from the server and kept in localStorage), then the defaults.
 */

export const LAUNCHER_SHAPES: readonly LauncherShape[] = [
	"label",
	"round",
	"small",
	"tab",
	"none",
];
const ICONS: readonly LauncherIcon[] = ["bubble", "bug"];
/** Longest launcher text kept, as the dashboard allows. */
export const MAX_LAUNCHER_TEXT = 40;
const HEX = /^#[0-9a-f]{6}$/i;

export const isLauncherShape = (value: unknown): value is LauncherShape =>
	typeof value === "string" &&
	(LAUNCHER_SHAPES as readonly string[]).includes(value);
export const isLauncherIcon = (value: unknown): value is LauncherIcon =>
	typeof value === "string" && (ICONS as readonly string[]).includes(value);

/** "left", "right", "bottom-left" or "bottom-right" → the side. */
export function sideOf(value: unknown): Side | undefined {
	if (value === "left" || value === "bottom-left") return "left";
	if (value === "right" || value === "bottom-right") return "right";
	return undefined;
}

/** Keeps what is valid in the project's appearance, from the server or the cache. */
export function sanitizeAppearance(input: unknown): ProjectAppearance {
	const out: ProjectAppearance = {};
	if (!input || typeof input !== "object") return out;
	const raw = input as Record<string, unknown>;
	if (isLauncherShape(raw.launcher)) out.launcher = raw.launcher;
	if (raw.side === "left" || raw.side === "right") out.side = raw.side;
	if (raw.text && typeof raw.text === "object") {
		const text: ProjectAppearance["text"] = {};
		for (const locale of ["en", "fr"] as const) {
			const value = (raw.text as Record<string, unknown>)[locale];
			if (typeof value === "string" && value.trim())
				text[locale] = value.trim().slice(0, MAX_LAUNCHER_TEXT);
		}
		if (text.en || text.fr) out.text = text;
	}
	if (typeof raw.accent === "string" && HEX.test(raw.accent))
		out.accent = raw.accent.toLowerCase();
	if (
		raw.colorScheme === "light" ||
		raw.colorScheme === "dark" ||
		raw.colorScheme === "system"
	)
		out.colorScheme = raw.colorScheme;
	if (isLauncherIcon(raw.icon)) out.icon = raw.icon;
	if (typeof raw.foldOnScroll === "boolean")
		out.foldOnScroll = raw.foldOnScroll;
	return out;
}

/** What the app's code says about the look. Each field set wins. */
export interface CodeAppearance {
	/** `showButton`: false hides the button, true keeps one even if the project hides it. */
	showButton?: boolean;
	/** `launcher`, or `buttonStyle` ("label" or its alias "round"). */
	launcher?: LauncherShape;
	side?: Side;
	icon?: LauncherIcon;
	foldOnScroll?: boolean;
}

/** What the options say about the look; what they leave out, the project decides. */
export function codeAppearance(options: InitOptions): CodeAppearance {
	const code: CodeAppearance = {};
	if (typeof options.showButton === "boolean")
		code.showButton = options.showButton;
	if (isLauncherShape(options.launcher)) code.launcher = options.launcher;
	else if (options.buttonStyle === "round" || options.buttonStyle === "label")
		code.launcher = options.buttonStyle;
	const side = sideOf(options.position);
	if (side) code.side = side;
	if (isLauncherIcon(options.icon)) code.icon = options.icon;
	if (typeof options.foldOnScroll === "boolean")
		code.foldOnScroll = options.foldOnScroll;
	return code;
}

/** The look in use. */
export interface Appearance {
	launcher: LauncherShape;
	side: Side;
	icon: LauncherIcon;
	foldOnScroll: boolean;
	/** The project's words on the button for this locale, if any. */
	text: string | undefined;
	/** The project's accent, if any: the app's own accent wins over it. */
	accent: string | undefined;
	/** The project's color scheme, if any: the app's own wins over it. */
	colorScheme: ColorScheme | undefined;
}

export function resolveAppearance(
	code: CodeAppearance,
	project: ProjectAppearance | null | undefined,
	locale: Locale,
): Appearance {
	const p = project ?? {};
	let launcher: LauncherShape;
	if (code.showButton === false) launcher = "none";
	else if (code.launcher) launcher = code.launcher;
	else launcher = p.launcher ?? "label";
	// The app asked for a button: the project cannot take it away.
	if (code.showButton === true && launcher === "none") launcher = "label";
	return {
		launcher,
		side: code.side ?? p.side ?? "right",
		icon: code.icon ?? p.icon ?? "bubble",
		foldOnScroll: code.foldOnScroll ?? p.foldOnScroll ?? true,
		text: p.text?.[locale],
		accent: p.accent,
		colorScheme: p.colorScheme,
	};
}

// ---------- Contrast ----------

function channel(value: number): number {
	const c = value / 255;
	return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Relative luminance of a #rrggbb color (WCAG). */
export function luminance(hex: string): number {
	const n = Number.parseInt(hex.slice(1), 16);
	return (
		0.2126 * channel((n >> 16) & 255) +
		0.7152 * channel((n >> 8) & 255) +
		0.0722 * channel(n & 255)
	);
}

/** WCAG contrast ratio between two #rrggbb colors, from 1 to 21. */
export function contrastRatio(a: string, b: string): number {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [
		number,
		number,
	];
	return (hi + 0.05) / (lo + 0.05);
}

const WHITE = "#ffffff";
const INK = "#18181b";

/** White or ink, whichever reads best on the project's accent. */
export function accentTextFor(accent: string): string {
	return contrastRatio(accent, WHITE) >= contrastRatio(accent, INK)
		? WHITE
		: INK;
}

// ---------- Fetch and cache ----------

/** The project's public widget settings on the server. */
export const appearanceUrl = (apiUrl: string, projectKey: string) =>
	`${apiUrl}/api/v1/widget/${encodeURIComponent(projectKey)}`;

const cacheKey = (apiUrl: string, projectKey: string) =>
	`tattle:appearance:${projectKey}@${apiUrl}`;

/** The appearance kept from the last visit, or null. */
export function readCachedAppearance(
	apiUrl: string,
	projectKey: string,
): ProjectAppearance | null {
	try {
		const raw = localStorage.getItem(cacheKey(apiUrl, projectKey));
		return raw === null ? null : sanitizeAppearance(JSON.parse(raw));
	} catch {
		return null;
	}
}

export function cacheAppearance(
	apiUrl: string,
	projectKey: string,
	appearance: ProjectAppearance,
): void {
	try {
		localStorage.setItem(
			cacheKey(apiUrl, projectKey),
			JSON.stringify(appearance),
		);
	} catch {
		// Private mode or storage full: the next visit asks again.
	}
}

/** Asks the server for the project's appearance. Throws when it cannot. */
export async function fetchAppearance(
	apiUrl: string,
	projectKey: string,
	signal?: AbortSignal,
): Promise<ProjectAppearance> {
	const response = await fetch(appearanceUrl(apiUrl, projectKey), {
		signal,
		credentials: "omit",
	});
	if (!response.ok) throw new Error(`HTTP ${response.status}`);
	const body = (await response.json()) as { appearance?: unknown };
	return sanitizeAppearance(body?.appearance);
}
