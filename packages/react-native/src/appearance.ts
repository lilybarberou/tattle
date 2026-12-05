import { persistentStore } from "./optional";
import type {
	ColorScheme,
	LauncherIcon,
	LauncherShape,
	Locale,
	ProjectAppearance,
	Side,
	TattleOptions,
} from "./types";

/**
 * The widget's look comes from three places, the first one that says
 * something wins: the app's props, the project's settings in the dashboard
 * (fetched from the server and kept on the device), then the defaults. The
 * web widget reads the same settings (packages/widget/src/appearance.ts).
 */

const SHAPES: readonly LauncherShape[] = [
	"label",
	"round",
	"small",
	"tab",
	"none",
];
const ICONS: readonly LauncherIcon[] = ["bubble", "bug"];
export const MAX_LAUNCHER_TEXT = 40;
const HEX = /^#[0-9a-f]{6}$/i;

export const isLauncherShape = (value: unknown): value is LauncherShape =>
	typeof value === "string" && (SHAPES as readonly string[]).includes(value);
const isIcon = (value: unknown): value is LauncherIcon =>
	typeof value === "string" && (ICONS as readonly string[]).includes(value);
const isSide = (value: unknown): value is Side =>
	value === "left" || value === "right";

/** Keeps what is valid in the project's appearance, from the server or the cache. */
export function sanitizeAppearance(input: unknown): ProjectAppearance {
	const out: ProjectAppearance = {};
	if (!input || typeof input !== "object") return out;
	const raw = input as Record<string, unknown>;
	if (isLauncherShape(raw.launcher)) out.launcher = raw.launcher;
	if (isSide(raw.side)) out.side = raw.side;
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
	if (isIcon(raw.icon)) out.icon = raw.icon;
	if (typeof raw.foldOnScroll === "boolean")
		out.foldOnScroll = raw.foldOnScroll;
	return out;
}

/** What the props say about the look. Each field set wins. */
export interface CodeAppearance {
	showButton?: boolean;
	launcher?: LauncherShape;
	side?: Side;
	icon?: LauncherIcon;
}

/** What the props leave to the project. */
export function codeAppearance(
	props: Pick<
		TattleOptions,
		| "showButton"
		| "launcher"
		| "buttonStyle"
		| "position"
		| "buttonSide"
		| "icon"
	>,
): CodeAppearance {
	const code: CodeAppearance = {};
	if (typeof props.showButton === "boolean") code.showButton = props.showButton;
	if (isLauncherShape(props.launcher)) code.launcher = props.launcher;
	else if (props.buttonStyle === "round" || props.buttonStyle === "label")
		code.launcher = props.buttonStyle;
	const side = isSide(props.position)
		? props.position
		: isSide(props.buttonSide)
			? props.buttonSide
			: undefined;
	if (side) code.side = side;
	if (isIcon(props.icon)) code.icon = props.icon;
	return code;
}

export interface Appearance {
	launcher: LauncherShape;
	side: Side;
	icon: LauncherIcon;
	/** The project's words on the button for this locale, if any. */
	text: string | undefined;
	/** The project's accent: the app's own accent wins over it. */
	accent: string | undefined;
	/** The project's scheme: the app's own wins over it. */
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
	if (code.showButton === true && launcher === "none") launcher = "label";
	return {
		launcher,
		side: code.side ?? p.side ?? "right",
		icon: code.icon ?? p.icon ?? "bubble",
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

function luminance(hex: string): number {
	const n = Number.parseInt(hex.slice(1), 16);
	return (
		0.2126 * channel((n >> 16) & 255) +
		0.7152 * channel((n >> 8) & 255) +
		0.0722 * channel(n & 255)
	);
}

export function contrastRatio(a: string, b: string): number {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [
		number,
		number,
	];
	return (hi + 0.05) / (lo + 0.05);
}

/** White or ink, whichever reads best on the project's accent. */
export function accentTextFor(accent: string): string {
	return contrastRatio(accent, "#ffffff") >= contrastRatio(accent, "#18181b")
		? "#ffffff"
		: "#18181b";
}

// ---------- Fetch and cache ----------

export const appearanceUrl = (apiUrl: string, projectKey: string) =>
	`${apiUrl.replace(/\/+$/, "")}/api/v1/widget/${encodeURIComponent(projectKey)}`;

const cacheKey = (projectKey: string) =>
	`tattle.appearance.${projectKey.replace(/[^A-Za-z0-9._-]/g, "_")}`;

/** Known this session, by project: no flash when the provider mounts again. */
const memory = new Map<string, ProjectAppearance>();

export function rememberedAppearance(
	projectKey: string,
): ProjectAppearance | null {
	return memory.get(projectKey) ?? null;
}

/** The appearance kept on the device from the last launch, or null. */
export async function readCachedAppearance(
	projectKey: string,
): Promise<ProjectAppearance | null> {
	const known = memory.get(projectKey);
	if (known) return known;
	const store = persistentStore()?.store;
	if (!store) return null;
	try {
		const raw = await store.getItem(cacheKey(projectKey));
		return raw === null ? null : sanitizeAppearance(JSON.parse(raw));
	} catch {
		return null;
	}
}

export async function cacheAppearance(
	projectKey: string,
	appearance: ProjectAppearance,
): Promise<void> {
	memory.set(projectKey, appearance);
	try {
		await persistentStore()?.store.setItem(
			cacheKey(projectKey),
			JSON.stringify(appearance),
		);
	} catch {
		// The next launch asks again.
	}
}

/** Asks the server for the project's appearance. Throws when it cannot. */
export async function fetchAppearance(
	apiUrl: string,
	projectKey: string,
	signal?: AbortSignal,
): Promise<ProjectAppearance> {
	const response = await fetch(appearanceUrl(apiUrl, projectKey), { signal });
	if (!response.ok) throw new Error(`HTTP ${response.status}`);
	const body = (await response.json()) as { appearance?: unknown };
	return sanitizeAppearance(body?.appearance);
}
