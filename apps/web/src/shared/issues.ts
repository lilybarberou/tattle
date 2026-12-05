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
