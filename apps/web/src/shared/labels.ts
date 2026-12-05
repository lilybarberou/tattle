/**
 * Label colours: chosen, not drawn from the name. Eight colours, each a
 * token in styles.css (`--label-<colour>`) tuned to keep 3:1 on the sheet
 * and on a selected row, in light and dark. A project keeps the colour of
 * each label it named (project.label_colors); a label without one (made
 * through the API, MCP, or before colours existed) keeps the hue computed
 * from its name, as before.
 */
export const LABEL_COLORS = [
	"red",
	"orange",
	"blue",
	"purple",
	"teal",
	"green",
	"gold",
	"pink",
] as const;
export type LabelColor = (typeof LABEL_COLORS)[number];

export const MAX_LABEL_LENGTH = 50;

export const isLabelColor = (value: unknown): value is LabelColor =>
	LABEL_COLORS.includes(value as LabelColor);

/** Labels are stored trimmed and lower case (see Issues.update). */
export const normalizeLabel = (label: string) => label.trim().toLowerCase();

/**
 * The colour a new label gets unless one is picked: the first one no label
 * of the project uses yet, then round again.
 */
export function nextLabelColor(
	colors: Readonly<Record<string, string>>,
): LabelColor {
	const used = Object.values(colors);
	const free = LABEL_COLORS.find((color) => !used.includes(color));
	return free ?? LABEL_COLORS[used.length % LABEL_COLORS.length] ?? "blue";
}

/** Only the known colours of known shape: what a project row may hold. */
export function readLabelColors(value: unknown): Record<string, LabelColor> {
	if (!value || typeof value !== "object" || Array.isArray(value)) return {};
	const out: Record<string, LabelColor> = {};
	for (const [label, color] of Object.entries(value)) {
		if (isLabelColor(color)) out[normalizeLabel(label)] = color;
	}
	return out;
}

/** A stable hue per name (FNV-1a): a label's colour before colours were chosen. */
export const hueOf = (key: string) => {
	let hash = 0x811c9dc5;
	for (const char of key) {
		hash ^= char.charCodeAt(0);
		hash = Math.imul(hash, 0x01000193) >>> 0;
	}
	return hash % 360;
};
