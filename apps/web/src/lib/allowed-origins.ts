/**
 * What someone typed as an allowed site, as the origin the server stores:
 * "shop.example.com" becomes "https://shop.example.com" (the scheme is the
 * part people forget), a pasted page address keeps its origin only. "*"
 * stays "*" (any site). Null when it is not a site address.
 */
export function normalizeOrigin(input: string): string | null {
	const value = input.trim();
	if (value === "*") return "*";
	if (!value || /\s/.test(value)) return null;
	const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(value)
		? value
		: // This machine serves plain http while testing.
			/^(localhost|127\.0\.0\.1)(:|$)/.test(value)
			? `http://${value}`
			: `https://${value}`;
	try {
		const url = new URL(withScheme);
		if (url.protocol !== "https:" && url.protocol !== "http:") return null;
		if (!url.hostname || url.username || url.password) return null;
		// A bare word ("shop") is no site, except this machine while testing.
		if (!url.hostname.includes(".") && url.hostname !== "localhost")
			return null;
		return url.origin;
	} catch {
		return null;
	}
}

/** An allowed site as people read it: the host, without "https://". */
export const originLabel = (origin: string) =>
	origin.replace(/^https:\/\//, "");
