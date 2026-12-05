import { afterEach, describe, expect, it, vi } from "vitest";
import {
	accentTextFor,
	appearanceUrl,
	cacheAppearance,
	codeAppearance,
	fetchAppearance,
	readCachedAppearance,
	resolveAppearance,
	sanitizeAppearance,
} from "../src/appearance";
import { readScriptOptions } from "../src/script-options";
import { resolveScheme, themeVariables, usesDefaultAccent } from "../src/theme";
import type { ProjectAppearance } from "../src/types";

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

const KEY = "pk_0123456789abcdef0123456789abcdef";
/** Every setting of the dashboard, away from its default. */
const PROJECT: ProjectAppearance = {
	launcher: "tab",
	side: "left",
	text: { en: "Help", fr: "Aide" },
	accent: "#1f7a4d",
	colorScheme: "dark",
	icon: "bug",
	foldOnScroll: false,
};

const tag = (attributes: Record<string, string>) => ({
	getAttribute: (name: string) => attributes[name] ?? null,
	src: "https://tattle.example.com/widget.js",
});

describe("the project's appearance", () => {
	it("keeps what the widget can use, drops the rest", () => {
		expect(sanitizeAppearance(PROJECT)).toEqual(PROJECT);
		expect(
			sanitizeAppearance({
				launcher: "square",
				side: "top",
				text: { en: "  ", fr: 3 },
				accent: "red",
				colorScheme: "sepia",
				icon: "star",
				foldOnScroll: "no",
			}),
		).toEqual({});
		expect(sanitizeAppearance(null)).toEqual({});
		expect(sanitizeAppearance({ text: { en: "x".repeat(60) } }).text?.en).toBe(
			"x".repeat(40),
		);
	});

	it("is the defaults when the project sets nothing", () => {
		expect(resolveAppearance({}, null, "en")).toEqual({
			launcher: "label",
			side: "right",
			icon: "bubble",
			foldOnScroll: true,
			text: undefined,
			accent: undefined,
			colorScheme: undefined,
		});
	});

	it("applies the project's settings where the code says nothing", () => {
		expect(resolveAppearance({}, PROJECT, "fr")).toEqual({
			launcher: "tab",
			side: "left",
			icon: "bug",
			foldOnScroll: false,
			text: "Aide",
			accent: "#1f7a4d",
			colorScheme: "dark",
		});
	});

	it("gives way to every option set in the code", () => {
		const code = codeAppearance({
			projectKey: KEY,
			launcher: "small",
			position: "bottom-right",
			icon: "bubble",
			foldOnScroll: true,
		});
		expect(resolveAppearance(code, PROJECT, "en")).toMatchObject({
			launcher: "small",
			side: "right",
			icon: "bubble",
			foldOnScroll: true,
		});
		// buttonStyle keeps its meaning, "round" included; launcher wins over it.
		expect(
			resolveAppearance(
				codeAppearance({ projectKey: KEY, buttonStyle: "round" }),
				PROJECT,
				"en",
			).launcher,
		).toBe("round");
		expect(
			resolveAppearance(
				codeAppearance({
					projectKey: KEY,
					buttonStyle: "round",
					launcher: "tab",
				}),
				{},
				"en",
			).launcher,
		).toBe("tab");
		// showButton: false hides it whatever the project says; true keeps one.
		expect(
			resolveAppearance(
				codeAppearance({ projectKey: KEY, showButton: false }),
				{ launcher: "label" },
				"en",
			).launcher,
		).toBe("none");
		expect(
			resolveAppearance(
				codeAppearance({ projectKey: KEY, showButton: true }),
				{ launcher: "none" },
				"en",
			).launcher,
		).toBe("label");
		expect(
			codeAppearance({ projectKey: KEY, position: "bottom-left" }).side,
		).toBe("left");
		expect(codeAppearance({ projectKey: KEY, position: "left" }).side).toBe(
			"left",
		);
	});
});

describe("the project's accent and scheme", () => {
	it("replace the ink, with readable text, in both schemes", () => {
		for (const scheme of ["light", "dark"] as const) {
			const vars = themeVariables({}, scheme, undefined, false, "#1f7a4d");
			expect(vars["--fb-accent"]).toBe("var(--tattle-accent, #1f7a4d)");
			expect(vars["--fb-accent-fg"]).toBe("var(--tattle-accent-text, #ffffff)");
		}
		expect(
			themeVariables({}, "light", undefined, false, "#fde047")[
				"--fb-accent-fg"
			],
		).toBe("var(--tattle-accent-text, #18181b)");
		expect(accentTextFor("#18181b")).toBe("#ffffff");
		expect(usesDefaultAccent({}, undefined, false, "#1f7a4d")).toBe(false);
	});

	it("never win over an accent the app sets", () => {
		const cases: Array<[Parameters<typeof themeVariables>, string]> = [
			[[{}, "light", "#e11d48", false, "#1f7a4d"], "#e11d48"],
			[
				[{ accent: "#e11d48" }, "light", undefined, false, "#1f7a4d"],
				"#e11d48",
			],
			// The page's --tattle-accent: the project's accent is not even a fallback.
			[
				[{}, "light", undefined, true, "#1f7a4d"],
				"var(--tattle-accent, #18181b)",
			],
			// An accent for the night only: the app chose its colors.
			[
				[{ dark: { accent: "#e11d48" } }, "light", undefined, false, "#1f7a4d"],
				"var(--tattle-accent, #18181b)",
			],
		];
		for (const [args, accent] of cases)
			expect(themeVariables(...args)["--fb-accent"]).toBe(accent);
	});

	it("comes after the app's scheme, and after a theme made for one scheme", () => {
		expect(resolveScheme(undefined, {}, "dark")).toBe("dark");
		expect(resolveScheme("light", {}, "dark")).toBe("light");
		expect(resolveScheme(undefined, { background: "#fff" }, "dark")).toBe(
			"light",
		);
		expect(resolveScheme(undefined, {}, undefined)).toBe("system");
	});
});

describe("the script tag", () => {
	it("reads the new attributes and keeps the old ones", () => {
		expect(
			readScriptOptions(
				tag({
					"data-project-key": KEY,
					"data-launcher": "tab",
					"data-position": "left",
					"data-icon": "bug",
					"data-fold-on-scroll": "false",
					"data-show-button": "true",
				}),
			),
		).toEqual({
			projectKey: KEY,
			apiUrl: "https://tattle.example.com",
			launcher: "tab",
			position: "left",
			icon: "bug",
			foldOnScroll: false,
			showButton: true,
		});
		expect(
			readScriptOptions(
				tag({
					"data-project-key": KEY,
					"data-position": "bottom-left",
					"data-button-style": "round",
					"data-show-button": "false",
					"data-accent-color": "#0f766e",
				}),
			),
		).toMatchObject({
			position: "bottom-left",
			buttonStyle: "round",
			showButton: false,
			accentColor: "#0f766e",
		});
	});

	it("defers the requests only when asked", () => {
		expect(
			readScriptOptions(
				tag({ "data-project-key": KEY, "data-defer-requests": "true" }),
			)?.deferRequests,
		).toBe(true);
		expect(
			readScriptOptions(
				tag({ "data-project-key": KEY, "data-defer-requests": "false" }),
			)?.deferRequests,
		).toBe(false);
		expect(
			readScriptOptions(
				tag({ "data-project-key": KEY, "data-defer-requests": "yes" }),
			),
		).not.toHaveProperty("deferRequests");
		expect(
			readScriptOptions(tag({ "data-project-key": KEY })),
		).not.toHaveProperty("deferRequests");
	});

	it("leaves to the project what it does not understand", () => {
		const options = readScriptOptions(
			tag({
				"data-project-key": KEY,
				"data-launcher": "square",
				"data-position": "top",
				"data-icon": "star",
			}),
		);
		expect(options).toEqual({
			projectKey: KEY,
			apiUrl: "https://tattle.example.com",
		});
	});
});

describe("Wokinu and Ruban, which hide the button and set their colors in code", () => {
	// Their init: showButton false, a theme with their own colors (Wokinu)
	// or --tattle-* variables in their stylesheet (Ruban), no colorScheme.
	const wokinuTheme = {
		accent: "var(--brand)",
		accentText: "var(--primary-foreground)",
		background: "var(--popover)",
		text: "var(--foreground)",
	};

	it("see no change with the project's settings left alone", () => {
		const code = codeAppearance({ projectKey: KEY, showButton: false });
		const appearance = resolveAppearance(code, {}, "fr");
		expect(appearance.launcher).toBe("none");
		expect(
			themeVariables(wokinuTheme, "light", undefined, false, appearance.accent),
		).toEqual(themeVariables(wokinuTheme, "light"));
		expect(
			themeVariables({}, "light", undefined, true, appearance.accent),
		).toEqual(themeVariables({}, "light", undefined, true));
	});

	it("keep their hidden button and their colors whatever the project sets", () => {
		const code = codeAppearance({ projectKey: KEY, showButton: false });
		const appearance = resolveAppearance(code, PROJECT, "fr");
		expect(appearance.launcher).toBe("none");
		// Wokinu: the theme's accent.
		expect(
			themeVariables(wokinuTheme, "light", undefined, false, appearance.accent),
		).toEqual(themeVariables(wokinuTheme, "light"));
		expect(
			usesDefaultAccent(wokinuTheme, undefined, false, appearance.accent),
		).toBe(false);
		// Ruban: the page's --tattle-accent.
		expect(
			themeVariables({}, "light", undefined, true, appearance.accent),
		).toEqual(themeVariables({}, "light", undefined, true));
		// Wokinu's theme sets surface colors without `dark`: it stays light.
		expect(resolveScheme(undefined, wokinuTheme, appearance.colorScheme)).toBe(
			"light",
		);
	});
});

describe("fetch and cache", () => {
	it("asks the server at the project's address", async () => {
		const fetchMock = vi.fn(async (_url: string) =>
			Response.json({ appearance: { launcher: "small", extra: 1 } }),
		);
		vi.stubGlobal("fetch", fetchMock);
		expect(await fetchAppearance("https://t.example", KEY)).toEqual({
			launcher: "small",
		});
		expect(fetchMock.mock.calls[0]?.[0]).toBe(
			`https://t.example/api/v1/widget/${KEY}`,
		);
		expect(appearanceUrl("https://t.example", KEY)).toBe(
			`https://t.example/api/v1/widget/${KEY}`,
		);
	});

	it("fails when the server does not know the route (an older Tattle)", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => new Response("Not found", { status: 404 })),
		);
		await expect(fetchAppearance("https://t.example", KEY)).rejects.toThrow();
	});

	it("keeps the last settings for the next visit", () => {
		const store = new Map<string, string>();
		vi.stubGlobal("localStorage", {
			getItem: (key: string) => store.get(key) ?? null,
			setItem: (key: string, value: string) => store.set(key, value),
		});
		expect(readCachedAppearance("https://t.example", KEY)).toBeNull();
		cacheAppearance("https://t.example", KEY, PROJECT);
		expect(readCachedAppearance("https://t.example", KEY)).toEqual(PROJECT);
		// Another server, another cache.
		expect(readCachedAppearance("https://other.example", KEY)).toBeNull();
	});

	it("works without storage", () => {
		vi.stubGlobal("localStorage", {
			getItem: () => {
				throw new Error("denied");
			},
			setItem: () => {
				throw new Error("denied");
			},
		});
		expect(readCachedAppearance("https://t.example", KEY)).toBeNull();
		expect(() => cacheAppearance("https://t.example", KEY, {})).not.toThrow();
	});
});
