import { getRequest, getRequestIP } from "@tanstack/react-start/server";

/**
 * Fixed-window counters kept in memory. Enough for one server process; the
 * public project key is visible in every app that embeds the widget, so this
 * is what stops a script from flooding Triage.
 */
const windows = new Map<string, { count: number; resetAt: number }>();

const hit = (key: string, limit: number, windowMs: number) => {
	const now = Date.now();
	const current = windows.get(key);
	if (!current || current.resetAt <= now) {
		windows.set(key, { count: 1, resetAt: now + windowMs });
		return { ok: true, retryAfter: 0 };
	}
	current.count += 1;
	return {
		ok: current.count <= limit,
		retryAfter: Math.ceil((current.resetAt - now) / 1000),
	};
};

// Drop expired windows now and then so the map does not grow forever.
let lastSweep = 0;
const sweep = () => {
	const now = Date.now();
	if (now - lastSweep < 60_000) return;
	lastSweep = now;
	for (const [key, value] of windows)
		if (value.resetAt <= now) windows.delete(key);
};

const numberFromEnv = (name: string, fallback: number) => {
	const value = Number(process.env[name]);
	return Number.isFinite(value) && value > 0 ? value : fallback;
};

/**
 * How many reverse proxies sit in front of Tattle: none by default, one with
 * TRUST_PROXY=true, or the number TRUST_PROXY holds (a CDN in front of nginx
 * is 2).
 */
export const trustedProxyHops = (value = process.env.TRUST_PROXY) =>
	value === "true" ? 1 : /^[1-9]\d?$/.test(value ?? "") ? Number(value) : 0;

/**
 * The client's IP in an X-Forwarded-For header that `hops` trusted proxies
 * appended to. Each proxy adds the address it got the request from at the
 * end, so the client is `hops` entries from the right; anything before it was
 * written by the client and could be anything.
 */
export const forwardedClientIp = (
	header: string | null | undefined,
	hops: number,
) => {
	if (!header || hops < 1) return undefined;
	const entries = header
		.split(",")
		.map((entry) => entry.trim())
		.filter(Boolean);
	return entries[Math.max(0, entries.length - hops)];
};

/** The caller's IP; X-Forwarded-For is trusted only with TRUST_PROXY set. */
export const clientIp = () => {
	const hops = trustedProxyHops();
	const forwarded =
		hops > 0
			? forwardedClientIp(getRequest().headers.get("x-forwarded-for"), hops)
			: undefined;
	return forwarded ?? getRequestIP() ?? "unknown";
};

/** The header Better Auth reads the client IP from. Only this server sets it. */
export const CLIENT_IP_HEADER = "x-tattle-client-ip";

/**
 * Better Auth limits sign-in attempts per IP but would trust X-Forwarded-For
 * from anyone, so a script could change it on every try. The request it gets
 * carries the IP worked out by clientIp() instead, under the TRUST_PROXY rule.
 */
export const withClientIp = (request: Request) => {
	const headers = new Headers(request.headers);
	headers.set(CLIENT_IP_HEADER, clientIp());
	// Nitro's request is not a native Request, so it is rebuilt field by field.
	const hasBody = request.method !== "GET" && request.method !== "HEAD";
	return new Request(request.url, {
		method: request.method,
		headers,
		body: hasBody ? request.body : undefined,
		signal: request.signal,
		...(hasBody ? { duplex: "half" } : {}),
	} as RequestInit);
};

/** Reports per IP: default 20 per 10 minutes. Checked before the body is read. */
export const limitIngestIp = (ip: string) => {
	sweep();
	return hit(`ip:${ip}`, numberFromEnv("INGEST_LIMIT_PER_IP", 20), 10 * 60_000);
};

/** Reports per project key: default 300 per hour. */
export const limitIngestProject = (projectKey: string) => {
	sweep();
	return hit(
		`project:${projectKey}`,
		numberFromEnv("INGEST_LIMIT_PER_PROJECT", 300),
		60 * 60_000,
	);
};

/**
 * The widget's settings, asked for once per page load: default 300 per IP per
 * 10 minutes. Above it the widget keeps the settings it already has.
 */
export const limitWidgetConfig = (ip: string) => {
	sweep();
	return hit(
		`widget-config:${ip}`,
		numberFromEnv("WIDGET_CONFIG_LIMIT_PER_IP", 300),
		10 * 60_000,
	);
};

/** Votes, emails and suggestions on the public portal: 30 per IP per 10 minutes. */
export const limitPortal = (ip: string) => {
	sweep();
	return hit(
		`portal:${ip}`,
		numberFromEnv("PORTAL_LIMIT_PER_IP", 30),
		10 * 60_000,
	);
};

/**
 * GitHub deliveries per IP and project: 300 per 10 minutes. Keyed by IP too,
 * so someone flooding a project's URL does not block GitHub's own deliveries.
 */
export const limitGithub = (ip: string, projectId: string) => {
	sweep();
	const limit = numberFromEnv("GITHUB_LIMIT_PER_IP", 300);
	// Every project together too, at a few times the limit: a new project id
	// in the URL on each request would otherwise never be limited.
	const perIp = hit(`github-ip:${ip}`, limit * 4, 10 * 60_000);
	if (!perIp.ok) return perIp;
	return hit(`github:${ip}:${projectId}`, limit, 10 * 60_000);
};

/**
 * Reporters following their reports (widget and reply page), per IP: reading
 * (default 120 per 10 minutes) and sending messages (default 20 per 10 minutes).
 */
export const limitReporter = (ip: string, write: boolean) => {
	sweep();
	return write
		? hit(
				`reporter-write:${ip}`,
				numberFromEnv("REPORTER_MESSAGE_LIMIT_PER_IP", 20),
				10 * 60_000,
			)
		: hit(
				`reporter-read:${ip}`,
				numberFromEnv("REPORTER_READ_LIMIT_PER_IP", 120),
				10 * 60_000,
			);
};
