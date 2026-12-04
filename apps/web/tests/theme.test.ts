import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import {
	isThemePreference,
	resolveTheme,
	THEME_COLORS,
	THEME_SCRIPT,
	THEME_STORAGE_KEY,
} from "#/lib/theme";

/** Runs the <head> script against a stand-in page, as a browser would. */
function runScript({
	stored,
	systemDark,
	storageThrows = false,
}: {
	stored: string | null;
	systemDark: boolean;
	storageThrows?: boolean;
}) {
	const attributes: Record<string, string> = {};
	const style: Record<string, string> = {};
	const metas = [
		{ media: "(prefers-color-scheme: light)", content: THEME_COLORS.light },
		{ media: "(prefers-color-scheme: dark)", content: THEME_COLORS.dark },
	];
	runInNewContext(THEME_SCRIPT, {
		document: {
			documentElement: {
				setAttribute: (name: string, value: string) => {
					attributes[name] = value;
				},
				style,
			},
			querySelectorAll: () => metas,
		},
		localStorage: {
			getItem: (key: string) => {
				if (storageThrows) throw new Error("SecurityError");
				return key === THEME_STORAGE_KEY ? stored : null;
			},
		},
		window: { matchMedia: () => ({ matches: systemDark }) },
	});
	return {
		theme: attributes["data-theme"],
		scheme: style.colorScheme,
		metas: metas.map((m) => m.content),
	};
}

describe("theme", () => {
	it("follows the system unless a theme is chosen", () => {
		expect(resolveTheme("system", true)).toBe("dark");
		expect(resolveTheme("system", false)).toBe("light");
		expect(resolveTheme("light", true)).toBe("light");
		expect(resolveTheme("dark", false)).toBe("dark");
	});

	it("knows its three choices", () => {
		expect(isThemePreference("system")).toBe(true);
		expect(isThemePreference("dark")).toBe(true);
		expect(isThemePreference("sepia")).toBe(false);
		expect(isThemePreference(null)).toBe(false);
	});
});

describe("the <head> script", () => {
	it("applies the stored choice before the first paint", () => {
		const dark = runScript({ stored: "dark", systemDark: false });
		expect(dark.theme).toBe("dark");
		expect(dark.scheme).toBe("dark");
		expect(dark.metas).toEqual([THEME_COLORS.dark, THEME_COLORS.dark]);

		const light = runScript({ stored: "light", systemDark: true });
		expect(light.theme).toBe("light");
		expect(light.metas).toEqual([THEME_COLORS.light, THEME_COLORS.light]);
	});

	it("follows the system with no choice, or an unknown one", () => {
		expect(runScript({ stored: null, systemDark: true }).theme).toBe("dark");
		expect(runScript({ stored: "sepia", systemDark: false }).theme).toBe(
			"light",
		);
		// The browser chrome keeps following the system too.
		expect(runScript({ stored: null, systemDark: true }).metas).toEqual([
			THEME_COLORS.light,
			THEME_COLORS.dark,
		]);
	});

	it("never throws when storage is blocked", () => {
		expect(() =>
			runScript({ stored: "dark", systemDark: true, storageThrows: true }),
		).not.toThrow();
	});
});
