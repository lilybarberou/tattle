/**
 * The state of one webhook endpoint, read from its recent deliveries (newest
 * first): what a green or red dot and one line on its row say.
 */
export type Delivery = {
	id: string;
	endpointId: string;
	event: string;
	status: "pending" | "success" | "failed";
	attempts: number;
	responseStatus: number | null;
	lastError: string | null;
	createdAt: string;
};

export type EndpointHealth =
	/** Its last delivery arrived. */
	| { state: "ok"; last: Delivery }
	/** Its last delivery is being tried again. */
	| { state: "retrying"; last: Delivery }
	/** Its last delivery gave up; `failures` in a row, newest first. */
	| { state: "failing"; last: Delivery; failures: number }
	/** Nothing sent yet. */
	| { state: "idle" };

export function endpointHealth(
	endpointId: string,
	deliveries: readonly Delivery[],
): EndpointHealth {
	const mine = deliveries.filter((d) => d.endpointId === endpointId);
	// A delivery still queued says nothing yet: read the one before it.
	const settled = mine.filter((d) => d.status !== "pending" || d.attempts > 0);
	const last = settled[0];
	if (!last) return { state: "idle" };
	if (last.status === "success") return { state: "ok", last };
	if (last.status === "pending") return { state: "retrying", last };
	let failures = 0;
	for (const d of settled) {
		if (d.status !== "failed") break;
		failures += 1;
	}
	return { state: "failing", last, failures };
}

/**
 * A webhook's address as the settings show it, in its card and in the
 * dialog before deleting it. A Discord or Slack URL is a secret too: only
 * its start is shown.
 */
export const shownEndpointUrl = (endpoint: {
	url: string;
	format: string;
}): string =>
	endpoint.format === "json"
		? endpoint.url
		: endpoint.url.replace(/(\/[^/]{6})[^/]*$/, "$1…");
