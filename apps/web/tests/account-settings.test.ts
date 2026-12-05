import { afterEach, describe, expect, it, vi } from "vitest";
import { codeDigits } from "#/components/verification-code-field";
import {
	emailVerificationProblem,
	emailVerificationRequired,
} from "#/lib/email-verification";
import { hasLegalLinks, legalLinks, legalLinksProblems } from "#/lib/legal";

afterEach(() => {
	vi.unstubAllEnvs();
});

describe("EMAIL_VERIFICATION", () => {
	it("is off unless set to true", () => {
		expect(emailVerificationRequired()).toBe(false);
		vi.stubEnv("EMAIL_VERIFICATION", "false");
		expect(emailVerificationRequired()).toBe(false);
		vi.stubEnv("EMAIL_VERIFICATION", "true");
		expect(emailVerificationRequired()).toBe(true);
	});

	it("refuses to start without SMTP, or with a value that is not a boolean", () => {
		expect(emailVerificationProblem()).toBeNull();
		vi.stubEnv("EMAIL_VERIFICATION", "true");
		expect(emailVerificationProblem()).toMatch(/needs SMTP/);
		vi.stubEnv("SMTP_HOST", "smtp.example.org");
		expect(emailVerificationProblem()).toBeNull();
		vi.stubEnv("EMAIL_VERIFICATION", "yes");
		expect(emailVerificationProblem()).toMatch(/"true" or "false"/);
	});
});

describe("TERMS_URL and PRIVACY_URL", () => {
	it("are nothing when unset", () => {
		expect(legalLinks()).toEqual({ terms: null, privacy: null });
		expect(hasLegalLinks()).toBe(false);
		expect(legalLinksProblems()).toEqual([]);
	});

	it("are linked when they are http(s) URLs, and refused otherwise", () => {
		vi.stubEnv("TERMS_URL", "https://example.org/terms");
		expect(legalLinks()).toEqual({
			terms: "https://example.org/terms",
			privacy: null,
		});
		expect(hasLegalLinks()).toBe(true);
		vi.stubEnv("PRIVACY_URL", "javascript:alert(1)");
		expect(legalLinks().privacy).toBeNull();
		expect(legalLinksProblems()).toEqual([
			'PRIVACY_URL must be an http(s) URL, not "javascript:alert(1)".',
		]);
	});
});

describe("the code field", () => {
	it("keeps the digits of a pasted code, whatever surrounds them", () => {
		expect(codeDigits("123 456", 6)).toBe("123456");
		expect(codeDigits("Code: 123-456", 6)).toBe("123456");
		expect(codeDigits("123456 expires in 10", 6)).toBe("123456");
		expect(codeDigits("12a", 6)).toBe("12");
	});

	it("lets a suggested code replace digits already typed", () => {
		expect(codeDigits("12654321", 6, "last")).toBe("654321");
	});
});
