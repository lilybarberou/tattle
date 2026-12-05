import * as z from "zod";

/**
 * The widget's look for one project (Settings → Widget), stored in
 * project.widget_appearance and served to the widgets by
 * GET /api/v1/widget/<public key>. Every field is optional: a missing one
 * keeps the widget's default, and whatever the app's code sets (options,
 * data-* attributes, --tattle-* variables, props) wins over it.
 *
 * The web widget (packages/widget/src/appearance.ts) and the React Native SDK
 * (packages/react-native/src/appearance.ts) read the same shape.
 */
export const LAUNCHER_SHAPES = [
	"label",
	"round",
	"small",
	"tab",
	"none",
] as const;
export type LauncherShape = (typeof LAUNCHER_SHAPES)[number];
export const LAUNCHER_SIDES = ["right", "left"] as const;
export const LAUNCHER_ICONS = ["bubble", "bug"] as const;
export const WIDGET_SCHEMES = ["system", "light", "dark"] as const;
export const MAX_LAUNCHER_TEXT = 40;

const HEX = /^#[0-9a-f]{6}$/i;

const launcherText = z
	.string()
	.trim()
	.max(MAX_LAUNCHER_TEXT)
	.optional()
	.transform((value) => value || undefined);

export const widgetAppearanceSchema = z.object({
	launcher: z.enum(LAUNCHER_SHAPES).optional(),
	side: z.enum(LAUNCHER_SIDES).optional(),
	text: z.object({ en: launcherText, fr: launcherText }).partial().optional(),
	accent: z
		.string()
		.regex(HEX)
		.transform((value) => value.toLowerCase())
		.optional(),
	colorScheme: z.enum(WIDGET_SCHEMES).optional(),
	icon: z.enum(LAUNCHER_ICONS).optional(),
	foldOnScroll: z.boolean().optional(),
});
export type WidgetAppearance = z.output<typeof widgetAppearanceSchema>;

/**
 * What is worth storing: the fields that differ from the defaults. Nothing
 * left gives null, the column's "as before" value.
 */
export function compactAppearance(
	input: WidgetAppearance,
): WidgetAppearance | null {
	const out: WidgetAppearance = {};
	if (input.launcher && input.launcher !== "label")
		out.launcher = input.launcher;
	if (input.side === "left") out.side = "left";
	const en = input.text?.en;
	const fr = input.text?.fr;
	if (en || fr) out.text = { ...(en ? { en } : {}), ...(fr ? { fr } : {}) };
	if (input.accent) out.accent = input.accent;
	if (input.colorScheme && input.colorScheme !== "system")
		out.colorScheme = input.colorScheme;
	if (input.icon === "bug") out.icon = "bug";
	if (input.foldOnScroll === false) out.foldOnScroll = false;
	return Object.keys(out).length ? out : null;
}

/** Reads the stored value, dropping anything that is no longer valid. */
export function readAppearance(value: unknown): WidgetAppearance {
	if (!value || typeof value !== "object") return {};
	const out: Record<string, unknown> = {};
	for (const [key, field] of Object.entries(widgetAppearanceSchema.shape)) {
		const parsed = field.safeParse((value as Record<string, unknown>)[key]);
		if (parsed.success && parsed.data !== undefined) out[key] = parsed.data;
	}
	return out as WidgetAppearance;
}

// ---------- Contrast of the text on the accent ----------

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

/** WCAG contrast ratio between two #rrggbb colors, from 1 to 21. */
export function contrastRatio(a: string, b: string): number {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [
		number,
		number,
	];
	return (hi + 0.05) / (lo + 0.05);
}

export const WHITE = "#ffffff";
/** The widget's ink, its default accent by day. */
export const INK = "#18181b";

/**
 * The text the widgets put on a project's accent: white or ink, whichever
 * reads best, with its contrast ratio (4.5:1 or more is WCAG AA).
 */
export function accentText(accent: string): { color: string; ratio: number } {
	const white = contrastRatio(accent, WHITE);
	const ink = contrastRatio(accent, INK);
	return white >= ink
		? { color: WHITE, ratio: white }
		: { color: INK, ratio: ink };
}

export const isHexColor = (value: string) => HEX.test(value);

/** The widget's default words on its button, by language (its i18n.ts). */
export const DEFAULT_LAUNCHER_TEXT = { en: "Feedback?", fr: "Un retour ?" };

/**
 * The widget's own colors (packages/widget/src/theme.ts), for the preview in
 * the settings: the widget is drawn in its colors, not the dashboard's.
 */
export const WIDGET_PALETTE = {
	light: {
		accent: INK,
		accentText: WHITE,
		background: WHITE,
		text: INK,
		mutedText: "#6b6b76",
		border: "#e4e4e7",
		surface: "#f4f4f5",
		page: "#f7f7f8",
	},
	dark: {
		accent: "#f4f4f5",
		accentText: INK,
		background: "#1c1c21",
		text: "#f4f4f5",
		mutedText: "#a1a1aa",
		border: "#33333b",
		surface: "#27272e",
		page: "#111114",
	},
} as const;
