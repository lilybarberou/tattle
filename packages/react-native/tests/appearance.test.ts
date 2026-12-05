import { afterEach, describe, expect, it, vi } from "vitest";
import {
	appearanceUrl,
	codeAppearance,
	fetchAppearance,
	resolveAppearance,
	sanitizeAppearance,
} from "../src/appearance";
import type { ProjectAppearance } from "../src/types";
import { buildTheme, resolveScheme } from "../src/ui/theme";

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

const KEY = "pk_0123456789abcdef0123456789abcdef";
const PROJECT: ProjectAppearance = {
	launcher: "tab",
	side: "left",
	text: { en: "Help", fr: "Aide" },
	accent: "#1f7a4d",
	colorScheme: "dark",
	icon: "bug",
};

describe("the project's appearance in the app", () => {
	it("keeps what is valid", () => {
		expect(sanitizeAppearance(PROJECT)).toEqual(PROJECT);
		expect(sanitizeAppearance({ launcher: "square", accent: "red" })).toEqual(
			{},
		);
	});

	it("applies where the props say nothing", () => {
		expect(resolveAppearance(codeAppearance({}), PROJECT, "fr")).toEqual({
			launcher: "tab",
			side: "left",
			icon: "bug",
			text: "Aide",
			accent: "#1f7a4d",
			colorScheme: "dark",
		});
		expect(resolveAppearance(codeAppearance({}), null, "en")).toMatchObject({
			launcher: "label",
			side: "right",
			icon: "bubble",
		});
	});

	it("gives way to the props, old and new", () => {
		const wins = (props: Parameters<typeof codeAppearance>[0]) =>
			resolveAppearance(codeAppearance(props), PROJECT, "en");
		expect(wins({ buttonStyle: "round" }).launcher).toBe("round");
		expect(wins({ buttonStyle: "label", launcher: "small" }).launcher).toBe(
			"small",
		);
		expect(wins({ buttonSide: "right" }).side).toBe("right");
		expect(wins({ position: "right", buttonSide: "left" }).side).toBe("right");
		expect(wins({ icon: "bubble" }).icon).toBe("bubble");
		expect(wins({ showButton: false }).launcher).toBe("none");
		expect(
			resolveAppearance(
				codeAppearance({ showButton: true }),
				{ launcher: "none" },
				"en",
			).launcher,
		).toBe("label");
	});

	it("colors the widget with the project's accent and readable text", () => {
		const green = buildTheme(undefined, "dark", undefined, "#1f7a4d");
		expect(green.accent).toBe("#1f7a4d");
		expect(green.accentFg).toBe("#ffffff");
		expect(green.defaultAccent).toBe(false);
		expect(buildTheme(undefined, "light", undefined, "#fde047").accentFg).toBe(
			"#18181b",
		);
		expect(resolveScheme(undefined, undefined, "light", "dark")).toBe("dark");
		expect(resolveScheme("light", undefined, "dark", "dark")).toBe("light");
	});

	it("asks the server at the project's address", async () => {
		const fetchMock = vi.fn(async (_url: string) =>
			Response.json({ appearance: { launcher: "small" } }),
		);
		vi.stubGlobal("fetch", fetchMock);
		expect(await fetchAppearance("https://t.example/", KEY)).toEqual({
			launcher: "small",
		});
		expect(fetchMock.mock.calls[0]?.[0]).toBe(
			appearanceUrl("https://t.example", KEY),
		);
		expect(appearanceUrl("https://t.example/", KEY)).toBe(
			`https://t.example/api/v1/widget/${KEY}`,
		);
	});
});

describe("Wokinu and Ruban, which hide the button and set their colors in props", () => {
	// Wokinu: showButton false, theme.accent, colorScheme from the app.
	// Ruban: showButton false, theme.accent, colorScheme "system".
	const theme = { accent: "#c2410c", accentText: "#fff7ed" };

	it("keep their hidden button, colors and scheme whatever the project sets", () => {
		for (const project of [null, {}, PROJECT]) {
			const appearance = resolveAppearance(
				codeAppearance({ showButton: false }),
				project,
				"fr",
			);
			expect(appearance.launcher).toBe("none");
			for (const scheme of ["light", "dark"] as const) {
				const built = buildTheme(theme, scheme, undefined, appearance.accent);
				// Everything but `font`, a new function each time.
				const { font: _a, ...colors } = built;
				const { font: _b, ...before } = buildTheme(theme, scheme);
				expect(colors).toEqual(before);
				expect(built.accent).toBe("#c2410c");
				expect(built.accentFg).toBe("#fff7ed");
			}
			expect(
				resolveScheme("system", theme, "light", appearance.colorScheme),
			).toBe("light");
			expect(
				resolveScheme("light", theme, "dark", appearance.colorScheme),
			).toBe("light");
		}
	});
});
