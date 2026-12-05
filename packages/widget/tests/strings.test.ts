import { describe, expect, it } from "vitest";
import { fill, getStrings, resolveStrings } from "../src/i18n";
import { initials, STEPS, stepOf } from "../src/progress";

describe("strings", () => {
	it("has every text in English and French", () => {
		const en = getStrings("en");
		const fr = getStrings("fr");
		expect(Object.keys(fr).sort()).toEqual(Object.keys(en).sort());
		for (const [key, value] of Object.entries(fr))
			expect(value, key).not.toBe("");
	});

	it("says the same words as the mobile SDK", () => {
		const fr = getStrings("fr");
		expect(fr.launcherText).toBe("Un retour ?");
		expect(fr.editShot).toBe("Annoter");
		expect(fr.removeShot).toBe("Retirer");
		expect(fr.done).toBe("Joindre");
		// No exclamation mark (the charter).
		expect(fr.success).toBe("Merci, c'est envoyé");
		expect(getStrings("en").success).not.toContain("!");
	});

	it("puts the app's own texts on top", () => {
		const t = resolveStrings("fr", { title: "Un souci ?" });
		expect(t.title).toBe("Un souci ?");
		expect(t.send).toBe("Envoyer");
	});

	it("keeps an app's older text where a newer one took its place", () => {
		const t = resolveStrings("fr", {
			networkError: "Pas de réseau, réessaie.",
			launcher: "Donner mon avis",
		});
		expect(t.offlineBody).toBe("Pas de réseau, réessaie.");
		expect(t.launcherText).toBe("Donner mon avis");
		const both = resolveStrings("en", {
			networkError: "Offline.",
			offlineBody: "Kept here.",
		});
		expect(both.offlineBody).toBe("Kept here.");
		expect(resolveStrings("en").offlineBody).toBe(getStrings("en").offlineBody);
	});

	it("fills {placeholders} and leaves unknown ones", () => {
		expect(
			fill(getStrings("fr").successReplyEmail, { email: "marie@exemple.fr" }),
		).toBe("L'équipe vous répondra ici, et par e-mail à marie@exemple.fr.");
		expect(fill("{a} {b}", { a: 1 })).toBe("1 {b}");
	});
});

describe("progress", () => {
	it("places each status on the four steps", () => {
		expect(STEPS).toEqual(["received", "planned", "in_progress", "fixed"]);
		expect(stepOf("received")).toBe(0);
		expect(stepOf("planned")).toBe(1);
		expect(stepOf("in_progress")).toBe(2);
		expect(stepOf("fixed")).toBe(3);
		expect(stepOf("wont_fix")).toBe(-1);
	});

	it("takes up to two initials of a name", () => {
		expect(initials("Camille Roux")).toBe("CR");
		expect(initials("camille")).toBe("C");
		expect(initials("Jean-Pierre Martin Dupont")).toBe("JP");
		expect(initials("L'équipe")).toBe("É");
		expect(initials("  ")).toBe("?");
	});
});
