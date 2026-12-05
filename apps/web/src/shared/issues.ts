// Constants and types shared by the server and the browser. Keep this file free
// of server-only imports: route components import it.

export const ISSUE_STATUSES = [
	"triage",
	"backlog",
	"todo",
	"in_progress",
	"in_review",
	"done",
	"canceled",
	"duplicate",
] as const;
export type IssueStatus = (typeof ISSUE_STATUSES)[number];
export type IssueType = "bug" | "feature";

/**
 * How the issue list can be ordered: newest activity first (the default),
 * newest first, most urgent first (no priority last), most reported first.
 */
export const ISSUE_SORTS = [
	"updated",
	"created",
	"priority",
	"reports",
] as const;
export type IssueSort = (typeof ISSUE_SORTS)[number];

/**
 * The person filter of the issue list, as written in the address: `none`,
 * or `user:<id>` / `agent:<id>`. Anything else means no filter.
 */
export const parseAssigneeFilter = (
	value: string | undefined,
): { type: "user" | "agent"; id: string } | null | undefined => {
	if (value === undefined) return undefined;
	if (value === "none") return null;
	const match = value.match(/^(user|agent):(.+)$/);
	return match
		? { type: match[1] as "user" | "agent", id: match[2] as string }
		: undefined;
};

/**
 * The release a bug came back in, when it is still open: its last
 * "regressed" activity, unless it was moved to Done again after. Null when
 * it is closed (done, declined, merged) or never came back. The list
 * applies the same rule on the server.
 */
export const openRegression = (
	status: IssueStatus,
	activity: ReadonlyArray<{
		action: string;
		data: Record<string, unknown> | null;
		createdAt: string;
	}>,
): { release: string | null } | null => {
	if (status === "done" || status === "canceled" || status === "duplicate")
		return null;
	let found: { release: string | null } | null = null;
	for (const entry of [...activity].sort((a, b) =>
		a.createdAt.localeCompare(b.createdAt),
	)) {
		if (entry.action === "regressed")
			found = {
				release:
					typeof entry.data?.release === "string" ? entry.data.release : null,
			};
		else if (entry.action === "updated") {
			const changes = entry.data?.changes as
				| { status?: { to?: unknown } }
				| undefined;
			if (changes?.status?.to === "done") found = null;
		}
	}
	return found;
};

/** How an open regression came about, for the banner of the issue page. */
export type RegressionStory = {
	/** The release the issue came back in, when the report said it. */
	release: string | null;
	/** The report sent after the fix that reopened it. */
	reportId: string | null;
	/** When it came back. */
	regressedAt: string;
	/** The last time it was done before coming back, and who did it. */
	fixedAt: string | null;
	fixedBy: string | null;
	/** The status it was reopened in. */
	reopenedTo: IssueStatus | null;
	/**
	 * The pull request link was changed after the fix: the issue's link may
	 * then not be the one that fixed it.
	 */
	prChangedSinceFix: boolean;
};

/**
 * The story of an open regression (see `openRegression`): when the bug was
 * last done, by whom, and the report that brought it back. Null when no
 * regression is open.
 */
export const regressionStory = (
	status: IssueStatus,
	activity: ReadonlyArray<{
		action: string;
		data: Record<string, unknown> | null;
		createdAt: string;
		actor?: { name: string } | null;
	}>,
): RegressionStory | null => {
	if (!openRegression(status, activity)) return null;
	const sorted = [...activity].sort((a, b) =>
		a.createdAt.localeCompare(b.createdAt),
	);
	let fixed: (typeof sorted)[number] | null = null;
	let story: RegressionStory | null = null;
	let prChangedAt: string | null = null;
	for (const entry of sorted) {
		const changes = entry.data?.changes as
			| { status?: { to?: unknown }; prUrl?: unknown }
			| undefined;
		if (entry.action === "updated" && changes?.prUrl !== undefined)
			prChangedAt = entry.createdAt;
		if (entry.action === "updated" && changes?.status?.to === "done") {
			fixed = entry;
		} else if (entry.action === "regressed") {
			const to = changes?.status?.to;
			story = {
				release:
					typeof entry.data?.release === "string" ? entry.data.release : null,
				reportId:
					typeof entry.data?.reportId === "string" ? entry.data.reportId : null,
				regressedAt: entry.createdAt,
				fixedAt: fixed?.createdAt ?? null,
				fixedBy: fixed?.actor?.name ?? null,
				reopenedTo: (ISSUE_STATUSES as readonly unknown[]).includes(to)
					? (to as IssueStatus)
					: null,
				prChangedSinceFix: false,
			};
		}
	}
	if (story && prChangedAt && (!story.fixedAt || prChangedAt > story.fixedAt))
		story.prChangedSinceFix = true;
	return story;
};

/** The number of a GitHub pull request from its address, if it is one. */
export const pullRequestNumber = (url: string | null | undefined) => {
	const match = url?.match(/\/pull\/(\d+)(?:[/?#]|$)/);
	return match ? Number(match[1]) : null;
};

export const PRIORITY_LABELS = [
	"none",
	"urgent",
	"high",
	"medium",
	"low",
] as const;

export const WEBHOOK_EVENTS = [
	"report.created",
	"issue.created",
	"issue.updated",
	"comment.created",
	"message.created",
] as const;
export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];

/**
 * An issue's status as the person who reported it sees it, in the widget and
 * on the reply page: never the team's internal stages.
 */
export const REPORTER_STATUSES = [
	"received",
	"planned",
	"in_progress",
	"fixed",
	"wont_fix",
] as const;
export type ReporterStatus = (typeof REPORTER_STATUSES)[number];

export const reporterStatus = (status: IssueStatus): ReporterStatus => {
	switch (status) {
		case "todo":
			return "planned";
		case "in_progress":
		case "in_review":
			return "in_progress";
		case "done":
			return "fixed";
		case "canceled":
			return "wont_fix";
		default:
			// Triage and backlog: seen, not promised. A duplicate whose original
			// is unknown stays "received" too.
			return "received";
	}
};

/** Longest message a reporter or the team can send in a conversation. */
export const MAX_MESSAGE_LENGTH = 5000;

export const WEBHOOK_FORMATS = ["json", "discord", "slack"] as const;
export type WebhookFormat = (typeof WEBHOOK_FORMATS)[number];
