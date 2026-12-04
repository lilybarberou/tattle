import { describe, expect, it } from "vitest";
import { fill, getStrings, resolveStrings } from "../src/i18n";
import { initials, STEPS, stepOf } from "../src/progress";
import { buildTheme } from "../src/ui/theme";

describe("the default ink", () => {
	it("is near black by day and near white by night", () => {
		const light = buildTheme(undefined, "light");
		expect(light.accent).toBe("#18181b");
		expect(light.accentFg).toBe("#ffffff");
		expect(light.defaultAccent).toBe(true);
		const dark = buildTheme(undefined, "dark");
		expect(dark.accent).toBe("#f4f4f5");
		expect(dark.accentFg).toBe("#18181b");
	});

	it("gives way to the app's accent, which keeps white text at night", () => {
		for (const theme of [
			buildTheme({ accent: "#e11d48" }, "dark"),
			buildTheme({ dark: { accent: "#e11d48" } }, "dark"),
			buildTheme(undefined, "dark", "#e11d48"),
		]) {
			expect(theme.accent).toBe("#e11d48");
			expect(theme.accentFg).toBe("#ffffff");
			expect(theme.defaultAccent).toBe(false);
		}
		expect(
			buildTheme({ accent: "#fde047", accentText: "#111" }, "dark").accentFg,
		).toBe("#111");
		// accentColor and theme.accent keep their order: the theme wins.
		expect(buildTheme({ accent: "red" }, "light", "blue").accent).toBe("red");
	});
});

describe("strings", () => {
	it("has every text in English and French", () => {
		const en = getStrings("en");
		const fr = getStrings("fr");
		expect(Object.keys(fr).sort()).toEqual(Object.keys(en).sort());
	});

	it("says the same words as the web widget", () => {
		const fr = getStrings("fr");
		expect(fr.launcherText).toBe("Un retour ?");
		expect(fr.editShot).toBe("Annoter");
		expect(fr.removeShot).toBe("Retirer");
		expect(fr.done).toBe("Joindre");
		expect(fr.toolRect).toBe("Entourer");
		expect(fr.toolBlur).toBe("Masquer");
		expect(fr.annotateHint).toBe("Entourez ce qui ne va pas");
		expect(fr.success).toBe("Merci, c'est envoyé");
	});

	it("keeps the app's texts, drops unknown keys and non-strings", () => {
		const t = resolveStrings("en", { send: "Go", nope: "x", title: 3 });
		expect(t.send).toBe("Go");
		expect(t.title).toBe(getStrings("en").title);
		expect("nope" in t).toBe(false);
	});

	it("keeps an app's older text where a newer one took its place", () => {
		const t = resolveStrings("fr", { networkError: "Pas de réseau." });
		expect(t.offlineBody).toBe("Pas de réseau.");
		expect(
			resolveStrings("fr", { launcher: "Donner mon avis" }).launcherText,
		).toBe("Donner mon avis");
	});

	it("fills {placeholders}", () => {
		expect(fill(getStrings("en").successReplyEmail, { email: "a@b.co" })).toBe(
			"The team will reply in the app, and by email to a@b.co.",
		);
	});
});

describe("progress", () => {
	it("places each status on the four steps", () => {
		expect(STEPS.map(stepOf)).toEqual([0, 1, 2, 3]);
		expect(stepOf("wont_fix")).toBe(-1);
	});

	it("takes up to two initials", () => {
		expect(initials("Camille Roux")).toBe("CR");
		expect(initials("")).toBe("?");
	});
});
