import { describe, expect, it } from "vitest";
import { initials } from "#/lib/initials";

describe("initials", () => {
	it("takes the first and last words", () => {
		expect(initials("Marie Lefort")).toBe("ML");
		expect(initials("Inès Haddad")).toBe("IH");
		expect(initials("Jean-Pierre de la Fontaine")).toBe("JF");
		expect(initials("  léa   martin ")).toBe("LM");
	});

	it("keeps one for a single word", () => {
		expect(initials("Malik")).toBe("M");
		expect(initials("Triage Bot")).toBe("TB");
	});

	it("reads an email address by its local part", () => {
		expect(initials("marie.lefort@shop.example")).toBe("ML");
		expect(initials("jonas@shop.example")).toBe("J");
	});

	it("skips punctuation and falls back to a question mark", () => {
		expect(initials("(Sofia) Costa")).toBe("SC");
		expect(initials("")).toBe("?");
		expect(initials("   ")).toBe("?");
	});

	it("keeps a whole character outside the basic plane", () => {
		expect(initials("𝒜lice Bob")).toBe("𝒜B");
	});
});
