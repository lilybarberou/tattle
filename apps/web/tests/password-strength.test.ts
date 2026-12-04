import { describe, expect, it } from "vitest";
import { passwordStrength, splitSetupCode } from "#/lib/password-strength";

describe("password strength", () => {
	it("is too short under the server's minimum", () => {
		expect(passwordStrength("", 8)).toBe(0);
		expect(passwordStrength("Ab1!xyz", 8)).toBe(0);
	});

	it("grows with length and variety", () => {
		const weak = passwordStrength("aaaaaaaa", 8);
		const plain = passwordStrength("lowercase", 8);
		const mixed = passwordStrength("Lower-case-42", 8);
		const long = passwordStrength("correct-Horse-battery-7", 8);
		expect(weak).toBe(1);
		expect(plain).toBeLessThanOrEqual(mixed);
		expect(mixed).toBeLessThanOrEqual(long);
		expect(long).toBe(4);
	});
});

describe("setup code boxes", () => {
	it("splits a pasted code, whatever its case and dashes", () => {
		expect(splitSetupCode("k7q2-m9xd-b4tw")).toEqual(["K7Q2", "M9XD", "B4TW"]);
		expect(splitSetupCode(" K7Q2 M9XD ")).toEqual(["K7Q2", "M9XD", ""]);
	});

	it("gives up on a code of another shape", () => {
		expect(splitSetupCode("my-own-setup-code-2026")).toBeNull();
	});
});
