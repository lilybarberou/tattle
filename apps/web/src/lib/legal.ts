/**
 * The server's terms of service and privacy policy (TERMS_URL, PRIVACY_URL),
 * for a public server. When set, the sign-up form says that creating an
 * account accepts them, and the login page links them. Only http(s) URLs.
 */
export type LegalLinks = { terms: string | null; privacy: string | null };

const NAMES = { terms: "TERMS_URL", privacy: "PRIVACY_URL" } as const;

const httpUrl = (value: string) => {
	try {
		const url = new URL(value);
		return url.protocol === "https:" || url.protocol === "http:";
	} catch {
		return false;
	}
};

const read = (name: string) => {
	const value = process.env[name]?.trim();
	return value && httpUrl(value) ? value : null;
};

export const legalLinks = (): LegalLinks => ({
	terms: read(NAMES.terms),
	privacy: read(NAMES.privacy),
});

export const hasLegalLinks = (links: LegalLinks = legalLinks()) =>
	links.terms !== null || links.privacy !== null;

/** What is wrong with TERMS_URL or PRIVACY_URL, for the startup check. */
export function legalLinksProblems(): string[] {
	return Object.values(NAMES).flatMap((name) => {
		const value = process.env[name]?.trim();
		return value && !httpUrl(value)
			? [`${name} must be an http(s) URL, not "${value}".`]
			: [];
	});
}
