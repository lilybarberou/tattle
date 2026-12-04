import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LABEL_COLORS } from "#/shared/labels";

/** WCAG 2.1 contrast of two #rrggbb colours. */
const luminance = (hex: string) => {
	const [r, g, b] = [1, 3, 5].map((i) => {
		const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
		return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	}) as [number, number, number];
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [
		number,
		number,
	];
	return (hi + 0.05) / (lo + 0.05);
};

const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
/** The colour tokens of a block of styles.css, by name. */
const tokens = (block: string) =>
	Object.fromEntries(
		[...block.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6});/g)].map((m) => [
			m[1],
			m[2],
		]),
	) as Record<string, string>;
const light = tokens(
	css.slice(css.indexOf(":root {"), css.indexOf("@variant dark")),
);
const dark = {
	...light,
	...tokens(
		css.slice(css.indexOf("@variant dark"), css.indexOf("@theme static")),
	),
};

const STATES = ["triage", "open", "progress", "review", "done", "closed"];
// Where a glyph or a dot sits: the sheet, the frame, a hovered or selected row.
const BACKGROUNDS = ["surface", "ground", "raised", "active"];

describe.each([
	["light", light],
	["dark", dark],
])("the %s theme", (_, theme) => {
	const get = (name: string) => {
		const value = theme[name];
		if (!value) throw new Error(`--${name} is missing`);
		return value;
	};

	it("keeps each state glyph at 3:1 wherever it sits, 4.5:1 on the sheet", () => {
		for (const state of STATES) {
			for (const bg of BACKGROUNDS) {
				expect(
					contrast(get(`state-${state}`), get(bg)),
					`${state} on ${bg}`,
				).toBeGreaterThanOrEqual(3);
			}
			expect(
				contrast(get(`state-${state}`), get("surface")),
				`${state} on surface`,
			).toBeGreaterThanOrEqual(4.5);
		}
	});

	it("keeps each label colour at 3:1 wherever a chip sits", () => {
		for (const color of LABEL_COLORS) {
			for (const bg of BACKGROUNDS) {
				expect(
					contrast(get(`label-${color}`), get(bg)),
					`${color} on ${bg}`,
				).toBeGreaterThanOrEqual(3);
			}
		}
	});

	it("keeps text and muted text at 4.5:1", () => {
		for (const bg of BACKGROUNDS) {
			expect(contrast(get("text"), get(bg))).toBeGreaterThanOrEqual(4.5);
			expect(
				contrast(get("muted"), get(bg)),
				`muted on ${bg}`,
			).toBeGreaterThanOrEqual(4.5);
		}
	});

	it("keeps signal pills readable", () => {
		for (const [ink, bg] of [
			["pill-negative-ink", "pill-negative-bg"],
			["pill-neutral-ink", "pill-neutral-bg"],
			["accent", "accent-soft"],
		] as const) {
			expect(contrast(get(ink), get(bg)), ink).toBeGreaterThanOrEqual(4.5);
		}
	});
});
