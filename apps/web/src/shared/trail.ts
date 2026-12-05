// The steps before a report, interleaved with its errors and failed requests:
// what the dashboard shows as one timeline and what agents read through MCP.
// Shared by the server and the browser: keep it free of server-only imports.

type Breadcrumb = {
	category: string;
	message: string;
	timestamp: number;
	data?: { [key: string]: string | number | boolean | null };
};
type ConsoleEntry = {
	level: string;
	message: string;
	timestamp: number;
	stack?: string;
};
type NetworkEntry = {
	method: string;
	url: string;
	status: number;
	durationMs: number;
	timestamp: number;
	error?: string;
};

export type TrailItem =
	| ({ kind: "step" } & Breadcrumb)
	| { kind: "error"; timestamp: number; message: string; stack?: string }
	| {
			kind: "request";
			timestamp: number;
			method: string;
			url: string;
			status: number;
			durationMs?: number;
			error?: string;
	  };

export const isFailedRequest = (entry: { status: number }) =>
	entry.status === 0 || entry.status >= 400;

/** Oldest first; on the same millisecond, the step comes before what it caused. */
export const buildTrail = (report: {
	breadcrumbs: ReadonlyArray<Breadcrumb>;
	console: ReadonlyArray<ConsoleEntry>;
	network: ReadonlyArray<NetworkEntry>;
}): TrailItem[] =>
	[
		...report.breadcrumbs.map((b): TrailItem => ({ kind: "step", ...b })),
		...report.console
			.filter((c) => c.level === "error")
			.map(
				(c): TrailItem => ({
					kind: "error",
					timestamp: c.timestamp,
					message: c.message,
					...(c.stack ? { stack: c.stack } : {}),
				}),
			),
		...report.network.filter(isFailedRequest).map(
			(n): TrailItem => ({
				kind: "request",
				timestamp: n.timestamp,
				method: n.method,
				url: n.url,
				status: n.status,
				durationMs: n.durationMs,
				error: n.error,
			}),
		),
	].sort((a, b) => a.timestamp - b.timestamp);

const shorten = (value: string, max: number) => {
	const line = value.replace(/\s+/g, " ").trim();
	return line.length > max ? `${line.slice(0, max - 1)}…` : line;
};

/** "14:03:05", in UTC so every reader gets the same time. */
const clock = (timestamp: number) =>
	Math.abs(timestamp) <= 8.64e15
		? new Date(timestamp).toISOString().slice(11, 19)
		: "--:--:--";

/** One line per item, e.g. `14:03:05 click: button “Pay now”`. */
export const trailLine = (item: TrailItem) => {
	const at = clock(item.timestamp);
	if (item.kind === "error")
		return `${at} console error: ${shorten(item.message, 300)}`;
	if (item.kind === "request")
		return `${at} failed request: ${item.method} ${shorten(item.url, 200)} → ${item.status || item.error || "no response"}`;
	const data = item.data
		? ` (${Object.entries(item.data)
				.map(([key, value]) => `${key}: ${value}`)
				.join(", ")})`
		: "";
	return `${at} ${item.category}: ${item.message}${data}`;
};

/**
 * What a step says, for a sentence: "Opens /cart", "Clicks “Pay”", "Fills in
 * “Postcode”". The SDKs write `button “Pay now” #pay` for a click and
 * `Changed “Email” (email)` for a field; anything else is told as it is.
 */
export type StepAction =
	| { action: "open"; target: string }
	| { action: "click"; target: string; named: boolean }
	| { action: "fill"; target: string }
	| { action: "leave"; app: boolean }
	| { action: "return"; app: boolean }
	| { action: "other"; category: string; target: string };

const quoted = (message: string) => message.match(/“([^”]+)”/)?.[1]?.trim();

export const describeStep = (step: {
	category: string;
	message: string;
}): StepAction => {
	const message = step.message.trim();
	switch (step.category) {
		case "navigation":
			return { action: "open", target: message };
		case "click": {
			const name = quoted(message);
			return name
				? { action: "click", target: name, named: true }
				: { action: "click", target: message, named: false };
		}
		case "input": {
			const name = /^Changed “/.test(message) ? quoted(message) : undefined;
			return name
				? { action: "fill", target: name }
				: { action: "other", category: step.category, target: message };
		}
		case "app":
			if (/^Left the (tab|app)$/.test(message))
				return { action: "leave", app: message.endsWith("app") };
			if (/^Came back to the (tab|app)$/.test(message))
				return { action: "return", app: message.endsWith("app") };
			return { action: "other", category: step.category, target: message };
		default:
			return { action: "other", category: step.category, target: message };
	}
};

/** "checkout.js:212": the first file and line of a stack, when there is one. */
export const errorPlace = (stack?: string) => {
	const match = stack?.match(/([\w.-]+\.[a-z]{1,4}):(\d+)(?::\d+)?/i);
	return match ? `${match[1]}:${match[2]}` : undefined;
};

/** The first line of an error message, without its run of spaces. */
export const errorHeadline = (message: string) =>
	shorten(message.split("\n")[0] ?? message, 200);

/** The address without its origin when the request went to the page's own site. */
export const requestPath = (url: string, pageUrl?: string) => {
	try {
		const target = new URL(url, pageUrl);
		const page = pageUrl ? new URL(pageUrl) : null;
		if (page && target.origin === page.origin)
			return `${target.pathname}${target.search}` || "/";
		return url;
	} catch {
		return url;
	}
};
