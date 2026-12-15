import {
	and,
	arrayContains,
	asc,
	desc,
	eq,
	gt,
	ilike,
	inArray,
	isNotNull,
	isNull,
	ne,
	type SQL,
	sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { Context, Effect, Layer } from "effect";
import {
	activity,
	comment,
	duplicateSuggestion,
	issue,
	issueVote,
	type Json,
	type JsonObject,
	project,
	report,
	reportMessage,
} from "#/db/schema";
import { DEFAULT_LOCALE, messages, normalizeLocale } from "#/i18n";
import { portalPath } from "#/i18n/portal-address";
import type { DuplicateSuggestionView } from "#/shared/ai";
import {
	ISSUE_STATUSES,
	type IssueSort,
	type IssueStatus,
	type IssueType,
	PRIORITY_LABELS,
} from "#/shared/issues";
import type { Actor } from "./Access";
import { errorKind, inBackground } from "./background";
import { Database, type Tx } from "./Database";
import { openSuggestion } from "./Duplicates";
import { env } from "./env";
import { type DbError, InvalidInput, localized, NotFound } from "./errors";
import { sendMail } from "./mailer";
import { Notifications } from "./Notifications";
import { Storage } from "./Storage";
import { reporterUnsubscribe } from "./unsubscribe";
import { Webhooks } from "./Webhooks";

const toJson = (value: unknown): Json =>
	JSON.parse(JSON.stringify(value ?? null)) as Json;

export { ISSUE_STATUSES, type IssueStatus, type IssueType, PRIORITY_LABELS };

type IssueRow = typeof issue.$inferSelect;
type ReportRow = typeof report.$inferSelect;

export const issueDto = (row: IssueRow) => ({
	id: row.id,
	number: row.number,
	type: row.type,
	title: row.title,
	description: row.description,
	status: row.status,
	priority: row.priority,
	priorityLabel: PRIORITY_LABELS[row.priority] ?? "none",
	labels: row.labels,
	assignee: row.assigneeType
		? { type: row.assigneeType, id: row.assigneeId, name: row.assigneeName }
		: null,
	duplicateOfId: row.duplicateOfId,
	prUrl: row.prUrl,
	reportCount: row.reportCount,
	voteCount: row.voteCount,
	/** When it was archived (left out of lists, counts and search); null otherwise. */
	archivedAt: row.archivedAt?.toISOString() ?? null,
	createdAt: row.createdAt.toISOString(),
	updatedAt: row.updatedAt.toISOString(),
});
export type IssueDto = ReturnType<typeof issueDto>;

/** The newest report of an issue, enough to show who and what in a list row. */
export type ReportSummary = {
	id: string;
	message: string;
	reporter: { id?: string; email?: string; name?: string } | null;
	hasScreenshot: boolean;
	consoleErrors: number;
	failedRequests: number;
	pageUrl: string;
	release: string | null;
	createdAt: string;
};
export type IssueListItem = IssueDto & {
	lastReport: ReportSummary | null;
	/** A reporter wrote last in one of its conversations: they wait for the team. */
	awaitingReply: boolean;
	/**
	 * Only when the list was asked `withSignals` (the dashboard): the issue it
	 * probably duplicates, still to check, and the release it came back in
	 * after it was done. Agents read both from get_issue.
	 */
	suggestedDuplicate?: number | null;
	regression?: { release: string | null } | null;
};

/** A conversation whose last message is the reporter's: they wait for the team. */
export type AwaitingReplyItem = {
	reportId: string;
	reporter: { id?: string; email?: string; name?: string } | null;
	/** The reporter's last message, the one waiting. */
	message: string;
	waitingSince: string;
	issue: {
		number: number;
		title: string;
		status: IssueStatus;
		type: IssueType;
		priority: number;
	};
};

type MessageRow = typeof reportMessage.$inferSelect;

/** A message of a report's conversation, as the team sees it. */
export const messageDto = (row: MessageRow) => ({
	id: row.id,
	from:
		row.authorType === "reporter" ? ("reporter" as const) : ("team" as const),
	author: { type: row.authorType, id: row.authorId, name: row.authorName },
	body: row.body,
	readAt: row.readAt?.toISOString() ?? null,
	createdAt: row.createdAt.toISOString(),
});
export type MessageDto = ReturnType<typeof messageDto>;

export type IssuePatch = {
	title?: string;
	description?: string;
	status?: IssueStatus;
	priority?: number;
	labels?: string[];
	assignee?: { type: "user" | "agent"; id: string | null; name: string } | null;
	prUrl?: string | null;
};

export type IssueFilter = {
	projectId: string;
	statuses?: ReadonlyArray<IssueStatus>;
	type?: IssueType;
	query?: string;
	/** Issues with at least one report from this release. */
	release?: string;
	limit?: number;
	offset?: number;
	/** Least recently updated first: Triage is a queue. */
	oldestFirst?: boolean;
	/** Newest activity first (default), newest first, most urgent or most reported first. */
	sort?: IssueSort;
	/** Exact priorities, 0 for none. */
	priorities?: ReadonlyArray<number>;
	/** Issues carrying every one of these labels. */
	labels?: ReadonlyArray<string>;
	/** Assigned to this person or agent, or to no one (null). */
	assignee?: { type: "user" | "agent"; id: string } | null;
	/** Add suggestedDuplicate and regression to each item. */
	withSignals?: boolean;
	/** Archived issues: left out (default), listed with the others, or alone. */
	archived?: ArchivedFilter;
};

export type ArchivedFilter = "exclude" | "include" | "only";

/** Why an archived issue came back by itself, as its timeline says it. */
export type UnarchiveReason = "report" | "reporter_message" | "duplicate";

export const titleFromMessage = (message: string) => {
	const firstLine = message.trim().split("\n")[0] ?? "";
	return firstLine.length > 90
		? `${firstLine.slice(0, 87)}…`
		: firstLine || "Untitled";
};

/**
 * The message (a row of report_message, under `message`) is the reporter's
 * and nothing was written after it: they wait for the team. The one rule
 * behind the "Waiting for your reply" pill, the To answer queue and its count.
 */
export const reporterWroteLast = (message = "report_message") =>
	sql.raw(
		`${message}.author_type = 'reporter' and not exists (select 1 from report_message as later where later.report_id = ${message}.report_id and later.created_at > ${message}.created_at)`,
	);

/** The condition for an issue to show up where people and agents browse. */
export const notArchived = () => isNull(issue.archivedAt);

/**
 * Takes an issue out of the archive, inside the transaction that adds what a
 * user sent to it, so the two can never be separated. True when it was
 * archived: the caller then calls `Issues.unarchivedBy` once committed.
 */
export const unarchiveIn = async (tx: Tx, issueId: string) => {
	const rows = await tx
		.update(issue)
		.set({ archivedAt: null })
		.where(and(eq(issue.id, issueId), isNotNull(issue.archivedAt)))
		.returning({ id: issue.id });
	return rows.length > 0;
};

/** Statuses an issue can't regress from: it is closed, or it is the fix. */
const SETTLED: ReadonlyArray<IssueStatus> = ["done", "canceled", "duplicate"];

const suggestedIssue = alias(issue, "suggested");

// The same limits for the dashboard and for agents (MCP).
const MAX_TITLE = 200;
const MAX_DESCRIPTION = 20_000;
const MAX_COMMENT = 20_000;

/** Why a title or description is too long, or null. */
const lengthError = (fields: { title?: string; description?: string }) => {
	if (fields.title !== undefined && fields.title.length > MAX_TITLE)
		return localized("titleTooLong", { max: MAX_TITLE });
	if (
		fields.description !== undefined &&
		fields.description.length > MAX_DESCRIPTION
	)
		return localized("descriptionTooLong", { max: MAX_DESCRIPTION });
	return null;
};

/** Only http(s): a javascript: URL must never become a link. */
const isHttpUrl = (value: string) => {
	try {
		return ["http:", "https:"].includes(new URL(value).protocol);
	} catch {
		return false;
	}
};

export class Issues extends Context.Service<
	Issues,
	{
		readonly list: (
			filter: IssueFilter,
		) => Effect.Effect<IssueListItem[], DbError>;
		readonly counts: (
			projectId: string,
		) => Effect.Effect<Record<IssueStatus, number>, DbError>;
		/** Conversations whose last message is the reporter's, longest waiting first. */
		readonly awaitingReplies: (
			projectId: string,
		) => Effect.Effect<AwaitingReplyItem[], DbError>;
		readonly search: (
			projectId: string,
			query: string,
			limit?: number,
			release?: string,
			/** Archived issues are left out unless this is true. */
			includeArchived?: boolean,
		) => Effect.Effect<IssueDto[], DbError>;
		/** Releases the project's reports came from, most recently seen first. */
		readonly releases: (projectId: string) => Effect.Effect<string[], DbError>;
		readonly get: (
			projectId: string,
			number: number,
		) => Effect.Effect<IssueDetail, NotFound | DbError>;
		readonly getReport: (
			projectId: string,
			reportId: string,
		) => Effect.Effect<ReportDto, NotFound | DbError>;
		readonly create: (
			projectId: string,
			input: {
				type: IssueType;
				title: string;
				description?: string;
				status?: IssueStatus;
				priority?: number;
				labels?: string[];
			},
			actor: Actor,
		) => Effect.Effect<IssueDto, InvalidInput | DbError>;
		readonly createFromReport: (
			projectId: string,
			reportRow: ReportRow,
		) => Effect.Effect<IssueDto, DbError>;
		readonly update: (
			projectId: string,
			number: number,
			patch: IssuePatch,
			actor: Actor,
		) => Effect.Effect<IssueDto, NotFound | InvalidInput | DbError>;
		/**
		 * Archives an issue or takes it out of the archive. Its status, reports,
		 * screenshots and conversations stay. No change, no activity.
		 */
		readonly setArchived: (
			projectId: string,
			number: number,
			archived: boolean,
			actor: Actor,
		) => Effect.Effect<IssueDto, NotFound | DbError>;
		/** Records that something a user sent took the issue out of the archive. */
		readonly unarchivedBy: (
			issueId: string,
			reason: UnarchiveReason,
		) => Effect.Effect<void, DbError>;
		readonly addComment: (
			projectId: string,
			number: number,
			body: string,
			actor: Actor,
		) => Effect.Effect<CommentDto, NotFound | InvalidInput | DbError>;
		readonly markDuplicate: (
			projectId: string,
			number: number,
			duplicateOfNumber: number,
			actor: Actor,
		) => Effect.Effect<IssueDto, NotFound | InvalidInput | DbError>;
		readonly moveReport: (
			projectId: string,
			reportId: string,
			toNumber: number,
			actor: Actor,
		) => Effect.Effect<IssueDto, NotFound | DbError>;
	}
>()("tattle/server/Issues") {
	static readonly layer = Layer.effect(
		Issues,
		Effect.gen(function* () {
			const database = yield* Database;
			const storage = yield* Storage;
			const webhooks = yield* Webhooks;
			const notifications = yield* Notifications;

			const reportDto = (
				row: ReportRow,
				messages: ReadonlyArray<MessageRow> = [],
			): ReportDto => ({
				id: row.id,
				issueId: row.issueId,
				type: row.type,
				message: row.message,
				screenshotUrl: row.screenshotKey
					? storage.signedUrl(row.screenshotKey)
					: null,
				screenshotKey: row.screenshotKey,
				pageUrl: row.pageUrl,
				pageTitle: row.pageTitle,
				reporter: row.reporter,
				context: row.context,
				device: row.device,
				console: row.console,
				network: row.network,
				breadcrumbs: row.breadcrumbs,
				release: row.release,
				identityVerified: row.verifiedUserId !== null,
				reachable: {
					inApp: row.reporterKeyHash !== null || row.verifiedUserId !== null,
					email: Boolean(row.reporter?.email),
				},
				messages: messages.map(messageDto),
				awaitingReply: messages.at(-1)?.authorType === "reporter",
				createdAt: row.createdAt.toISOString(),
			});

			const messagesOf = (reportIds: string[]) =>
				reportIds.length === 0
					? Effect.succeed([] as MessageRow[])
					: database.query((db) =>
							db
								.select()
								.from(reportMessage)
								.where(inArray(reportMessage.reportId, reportIds))
								.orderBy(asc(reportMessage.createdAt)),
						);

			const findIssue = Effect.fn("Issues.findIssue")(function* (
				projectId: string,
				number: number,
			) {
				const [row] = yield* database.query((db) =>
					db
						.select()
						.from(issue)
						.where(
							and(eq(issue.projectId, projectId), eq(issue.number, number)),
						),
				);
				if (!row)
					return yield* new NotFound(
						localized("issueNumberNotFound", { number }),
					);
				return row;
			});

			const logActivity = (
				issueId: string,
				actor: Actor,
				action: string,
				data?: JsonObject,
			) =>
				database.query((db) =>
					db.insert(activity).values({
						issueId,
						actorType: actor.type,
						actorId: actor.id,
						actorName: actor.name,
						action,
						data,
					}),
				);

			const recountReports = (issueIds: string[]) =>
				issueIds.length === 0
					? Effect.void
					: database.query((db) =>
							db
								.update(issue)
								.set({
									reportCount: sql`(select count(*) from ${report} where ${report.issueId} = ${issue.id})::int`,
								})
								.where(inArray(issue.id, issueIds)),
						);

			const seenInRelease = (release: string) =>
				sql`exists (select 1 from ${report} where ${report.issueId} = ${issue.id} and ${report.release} = ${release})`;

			// A bug that was done gets a report sent after it was marked done: it
			// is back. Reopen it, and say in which release it came back.
			const reopenIfRegressed = Effect.fn("Issues.reopenIfRegressed")(
				function* (
					projectId: string,
					target: IssueRow,
					reportIds: string[],
					actor: Actor,
				) {
					if (
						target.status !== "done" ||
						target.type !== "bug" ||
						reportIds.length === 0
					)
						return;
					const [marked] = yield* database.query((db) =>
						db
							.select({ at: activity.createdAt })
							.from(activity)
							.where(
								and(
									eq(activity.issueId, target.id),
									eq(activity.action, "updated"),
									sql`${activity.data}->'changes'->'status'->>'to' = 'done'`,
								),
							)
							.orderBy(desc(activity.createdAt))
							.limit(1),
					);
					// Created as done, from the dashboard or by an agent.
					const doneAt = marked?.at ?? target.createdAt;
					const [newest] = yield* database.query((db) =>
						db
							.select({ id: report.id, release: report.release })
							.from(report)
							.where(
								and(
									inArray(report.id, reportIds),
									gt(report.createdAt, doneAt),
								),
							)
							.orderBy(desc(report.createdAt))
							.limit(1),
					);
					if (!newest) return;
					const [reopened] = yield* database.query((db) =>
						db
							.update(issue)
							.set({ status: "todo" })
							.where(eq(issue.id, target.id))
							.returning(),
					);
					const system: Actor = { type: "system", id: null, name: "Tattle" };
					const regression = { reportId: newest.id, release: newest.release };
					yield* logActivity(target.id, system, "regressed", {
						...regression,
						changes: { status: { from: "done", to: "todo" } },
					});
					yield* webhooks.emit(projectId, "issue.updated", {
						issue: issueDto(reopened as IssueRow),
						changes: { status: { from: "done", to: "todo" } },
						regression,
						actor: system,
					});
					// Whoever merged or moved the report knows already.
					yield* inBackground(
						"Regression email",
						notifications.regressed(target.id, newest.release, actor),
					);
				},
			);

			/**
			 * For each issue: the open duplicate suggestion (as in get_issue),
			 * and the last time it came back after being done, unless it was
			 * done again since.
			 */
			const listSignals = Effect.fn("Issues.listSignals")(function* (
				ids: string[],
			) {
				const duplicates = yield* database.query((db) =>
					db
						.selectDistinctOn([duplicateSuggestion.issueId], {
							issueId: duplicateSuggestion.issueId,
							number: suggestedIssue.number,
						})
						.from(duplicateSuggestion)
						.innerJoin(
							suggestedIssue,
							eq(suggestedIssue.id, duplicateSuggestion.suggestedIssueId),
						)
						.where(
							and(
								inArray(duplicateSuggestion.issueId, ids),
								isNull(duplicateSuggestion.dismissedAt),
								ne(suggestedIssue.status, "duplicate"),
								isNull(suggestedIssue.archivedAt),
							),
						)
						.orderBy(
							duplicateSuggestion.issueId,
							desc(duplicateSuggestion.createdAt),
						),
				);
				const regressions = yield* database.query((db) =>
					db
						.selectDistinctOn([activity.issueId], {
							issueId: activity.issueId,
							release: sql<string | null>`${activity.data}->>'release'`,
						})
						.from(activity)
						.where(
							and(
								inArray(activity.issueId, ids),
								eq(activity.action, "regressed"),
								sql`not exists (select 1 from ${activity} as done where done.issue_id = ${activity.issueId} and done.action = 'updated' and done.data->'changes'->'status'->>'to' = 'done' and done.created_at > ${activity.createdAt})`,
							),
						)
						.orderBy(activity.issueId, desc(activity.createdAt)),
				);
				return {
					duplicates: new Map(duplicates.map((d) => [d.issueId, d.number])),
					regressions: new Map(
						regressions.map((r) => [r.issueId, { release: r.release }]),
					),
				};
			});

			/** Conversations waiting for the team, the longest waiting first. */
			const awaitingReplies = Effect.fn("Issues.awaitingReplies")(function* (
				projectId: string,
			) {
				const rows = yield* database.query((db) =>
					db
						.select({
							reportId: report.id,
							reporter: report.reporter,
							message: reportMessage.body,
							waitingSince: reportMessage.createdAt,
							number: issue.number,
							title: issue.title,
							status: issue.status,
							type: issue.type,
							priority: issue.priority,
						})
						.from(reportMessage)
						.innerJoin(report, eq(report.id, reportMessage.reportId))
						.innerJoin(issue, eq(issue.id, report.issueId))
						.where(
							and(
								eq(report.projectId, projectId),
								notArchived(),
								reporterWroteLast(),
							),
						)
						.orderBy(asc(reportMessage.createdAt))
						.limit(200),
				);
				return rows.map(
					(row): AwaitingReplyItem => ({
						reportId: row.reportId,
						reporter: row.reporter
							? {
									id: row.reporter.id,
									email: row.reporter.email,
									name: row.reporter.name,
								}
							: null,
						message: row.message,
						waitingSince: row.waitingSince.toISOString(),
						issue: {
							number: row.number,
							title: row.title,
							status: row.status,
							type: row.type,
							priority: row.priority,
						},
					}),
				);
			});

			const list = Effect.fn("Issues.list")(function* (filter: IssueFilter) {
				const conditions: SQL[] = [eq(issue.projectId, filter.projectId)];
				if (filter.archived === "only")
					conditions.push(isNotNull(issue.archivedAt));
				else if (filter.archived !== "include") conditions.push(notArchived());
				if (filter.statuses?.length)
					conditions.push(inArray(issue.status, [...filter.statuses]));
				if (filter.type) conditions.push(eq(issue.type, filter.type));
				if (filter.query)
					conditions.push(ilike(issue.title, `%${filter.query}%`));
				if (filter.release) conditions.push(seenInRelease(filter.release));
				if (filter.priorities?.length)
					conditions.push(inArray(issue.priority, [...filter.priorities]));
				if (filter.labels?.length)
					conditions.push(arrayContains(issue.labels, [...filter.labels]));
				if (filter.assignee === null)
					conditions.push(isNull(issue.assigneeType));
				else if (filter.assignee)
					conditions.push(
						eq(issue.assigneeType, filter.assignee.type),
						eq(issue.assigneeId, filter.assignee.id),
					);
				const order: SQL[] = filter.oldestFirst
					? [asc(issue.updatedAt)]
					: filter.sort === "created"
						? [desc(issue.createdAt)]
						: filter.sort === "priority"
							? // Urgent (1) first, no priority (0) last.
								[
									asc(sql`${issue.priority} = 0`),
									asc(issue.priority),
									desc(issue.updatedAt),
								]
							: filter.sort === "reports"
								? [desc(issue.reportCount), desc(issue.updatedAt)]
								: [desc(issue.updatedAt)];
				const rows = yield* database.query((db) =>
					db
						.select()
						.from(issue)
						.where(and(...conditions))
						.orderBy(...order, asc(issue.number))
						.limit(Math.min(filter.limit ?? 50, 200))
						.offset(filter.offset ?? 0),
				);
				if (rows.length === 0) return [];
				const ids = rows.map((r) => r.id);
				// The newest report of each listed issue, one index lookup per issue
				// (report_issue_created_idx). DISTINCT ON read every report of the
				// listed issues first: seconds when one has thousands of reports.
				const latest = yield* database.query((db) => {
					const last = db
						.select({
							id: report.id,
							message: report.message,
							reporter: report.reporter,
							screenshotKey: report.screenshotKey,
							pageUrl: report.pageUrl,
							release: report.release,
							createdAt: report.createdAt,
							consoleErrors:
								sql<number>`(select count(*) from jsonb_array_elements(${report.console}) as e where e->>'level' = 'error')::int`.as(
									"console_errors",
								),
							failedRequests:
								sql<number>`(select count(*) from jsonb_array_elements(${report.network}) as n where (n->>'status')::int = 0 or (n->>'status')::int >= 400)::int`.as(
									"failed_requests",
								),
						})
						.from(report)
						.where(eq(report.issueId, issue.id))
						.orderBy(desc(report.createdAt))
						.limit(1)
						.as("last_report");
					return db
						.select({
							issueId: issue.id,
							id: last.id,
							message: last.message,
							reporter: last.reporter,
							screenshotKey: last.screenshotKey,
							pageUrl: last.pageUrl,
							release: last.release,
							createdAt: last.createdAt,
							consoleErrors: last.consoleErrors,
							failedRequests: last.failedRequests,
						})
						.from(issue)
						.innerJoinLateral(last, sql`true`)
						.where(inArray(issue.id, ids));
				});
				// Issues with a conversation whose last message is the reporter's.
				// Driven from the messages, far fewer than the reports.
				const waiting = yield* database.query((db) =>
					db
						.selectDistinct({ issueId: report.issueId })
						.from(reportMessage)
						.innerJoin(report, eq(report.id, reportMessage.reportId))
						.where(and(inArray(report.issueId, ids), reporterWroteLast())),
				);
				const awaiting = new Set(waiting.map((w) => w.issueId));
				const byIssue = new Map(latest.map((r) => [r.issueId, r]));
				const signals = filter.withSignals ? yield* listSignals(ids) : null;
				return rows.map((row): IssueListItem => {
					const last = byIssue.get(row.id);
					return {
						...issueDto(row),
						...(signals && {
							suggestedDuplicate:
								row.status === "duplicate"
									? null
									: (signals.duplicates.get(row.id) ?? null),
							regression: SETTLED.includes(row.status)
								? null
								: (signals.regressions.get(row.id) ?? null),
						}),
						awaitingReply: awaiting.has(row.id),
						lastReport: last
							? {
									id: last.id,
									message: last.message,
									reporter: last.reporter
										? {
												id: last.reporter.id,
												email: last.reporter.email,
												name: last.reporter.name,
											}
										: null,
									hasScreenshot: last.screenshotKey !== null,
									consoleErrors: last.consoleErrors,
									failedRequests: last.failedRequests,
									pageUrl: last.pageUrl,
									release: last.release,
									createdAt: last.createdAt.toISOString(),
								}
							: null,
					};
				});
			});

			const counts = Effect.fn("Issues.counts")(function* (projectId: string) {
				const rows = yield* database.query((db) =>
					db
						.select({ status: issue.status, count: sql<number>`count(*)::int` })
						.from(issue)
						.where(and(eq(issue.projectId, projectId), notArchived()))
						.groupBy(issue.status),
				);
				const result = Object.fromEntries(
					ISSUE_STATUSES.map((s) => [s, 0]),
				) as Record<IssueStatus, number>;
				for (const row of rows) result[row.status] = row.count;
				return result;
			});

			// Keyword search over issue titles, descriptions and the messages of
			// their reports. Agents use it to find duplicates, then judge themselves.
			const search = Effect.fn("Issues.search")(function* (
				projectId: string,
				query: string,
				limit = 10,
				release?: string,
				includeArchived = false,
			) {
				const words = query
					.toLowerCase()
					.split(/[^\p{L}\p{N}]+/u)
					.filter((w) => w.length >= 3)
					.slice(0, 12);
				if (words.length === 0) return [];
				const score = sql.join(
					words.map(
						(w) =>
							sql`(case when ${issue.title} ilike ${`%${w}%`} then 3 else 0 end
							+ case when ${issue.description} ilike ${`%${w}%`} then 1 else 0 end
							+ case when exists (select 1 from ${report} where ${report.issueId} = ${issue.id} and ${report.message} ilike ${`%${w}%`}) then 2 else 0 end)`,
					),
					sql` + `,
				);
				const rows = yield* database.query((db) =>
					db
						.select({ issue, score: sql<number>`(${score})::int`.as("score") })
						.from(issue)
						.where(
							and(
								eq(issue.projectId, projectId),
								includeArchived ? undefined : notArchived(),
								release ? seenInRelease(release) : undefined,
							),
						)
						.orderBy(desc(sql`score`), desc(issue.updatedAt))
						.limit(Math.min(limit, 50)),
				);
				return rows.filter((r) => r.score > 0).map((r) => issueDto(r.issue));
			});

			const releases = Effect.fn("Issues.releases")(function* (
				projectId: string,
			) {
				const rows = yield* database.query((db) =>
					db
						.select({ release: report.release })
						.from(report)
						.where(
							and(eq(report.projectId, projectId), isNotNull(report.release)),
						)
						.groupBy(report.release)
						.orderBy(desc(sql`max(${report.createdAt})`))
						.limit(100),
				);
				return rows.flatMap((r) => (r.release ? [r.release] : []));
			});

			const get = Effect.fn("Issues.get")(function* (
				projectId: string,
				number: number,
			) {
				const row = yield* findIssue(projectId, number);
				const [reports, comments, events, seenIn] = yield* Effect.all(
					[
						database.query((db) =>
							db
								.select()
								.from(report)
								.where(eq(report.issueId, row.id))
								.orderBy(desc(report.createdAt))
								.limit(50),
						),
						database.query((db) =>
							db
								.select()
								.from(comment)
								.where(eq(comment.issueId, row.id))
								.orderBy(asc(comment.createdAt)),
						),
						database.query((db) =>
							db
								.select()
								.from(activity)
								.where(eq(activity.issueId, row.id))
								.orderBy(asc(activity.createdAt)),
						),
						database.query((db) =>
							db
								.select({
									release: report.release,
									firstSeen: sql`min(${report.createdAt})`.mapWith(
										report.createdAt,
									),
									lastSeen: sql`max(${report.createdAt})`.mapWith(
										report.createdAt,
									),
									reports: sql<number>`count(*)::int`,
								})
								.from(report)
								.where(
									and(eq(report.issueId, row.id), isNotNull(report.release)),
								)
								.groupBy(report.release)
								.orderBy(sql`min(${report.createdAt})`),
						),
					],
					{ concurrency: "unbounded" },
				);
				let duplicateOf: IssueDto | null = null;
				if (row.duplicateOfId) {
					const [dup] = yield* database.query((db) =>
						db
							.select()
							.from(issue)
							.where(eq(issue.id, row.duplicateOfId as string)),
					);
					duplicateOf = dup ? issueDto(dup) : null;
				}
				const duplicateSuggestion = yield* openSuggestion(database, row.id);
				const messages = yield* messagesOf(reports.map((r) => r.id));
				return {
					issue: issueDto(row),
					duplicateOf,
					duplicateSuggestion,
					reports: reports.map((r) =>
						reportDto(
							r,
							messages.filter((m) => m.reportId === r.id),
						),
					),
					comments: comments.map(commentDto),
					releases: seenIn.map((r) => ({
						release: r.release as string,
						firstSeen: (r.firstSeen as Date).toISOString(),
						lastSeen: (r.lastSeen as Date).toISOString(),
						reports: r.reports,
					})),
					activity: events.map((e) => ({
						id: e.id,
						actor: { type: e.actorType, id: e.actorId, name: e.actorName },
						action: e.action,
						data: e.data,
						createdAt: e.createdAt.toISOString(),
					})),
				};
			});

			const getReport = Effect.fn("Issues.getReport")(function* (
				projectId: string,
				reportId: string,
			) {
				const [row] = yield* database.query((db) =>
					db
						.select()
						.from(report)
						.where(
							and(eq(report.projectId, projectId), eq(report.id, reportId)),
						),
				);
				if (!row) return yield* new NotFound(localized("reportNotFound"));
				return reportDto(row, yield* messagesOf([row.id]));
			});

			const insertIssue = (
				projectId: string,
				values: Omit<typeof issue.$inferInsert, "projectId" | "number">,
			) =>
				database.transaction(async (tx) => {
					const [counter] = await tx
						.update(project)
						.set({ issueCounter: sql`${project.issueCounter} + 1` })
						.where(eq(project.id, projectId))
						.returning({ value: project.issueCounter });
					if (!counter) throw new Error(`Project ${projectId} not found`);
					const [created] = await tx
						.insert(issue)
						.values({ ...values, projectId, number: counter.value })
						.returning();
					return created as IssueRow;
				});

			const create = Effect.fn("Issues.create")(function* (
				projectId: string,
				input: {
					type: IssueType;
					title: string;
					description?: string;
					status?: IssueStatus;
					priority?: number;
					labels?: string[];
				},
				actor: Actor,
			) {
				const title = input.title.trim();
				if (!title) return yield* new InvalidInput(localized("titleRequired"));
				const tooLong = lengthError({
					title,
					description: input.description,
				});
				if (tooLong) return yield* new InvalidInput(tooLong);
				const row = yield* insertIssue(projectId, {
					type: input.type,
					title,
					description: input.description ?? "",
					status: input.status ?? "backlog",
					priority: input.priority ?? 0,
					labels: input.labels ?? [],
				});
				yield* logActivity(row.id, actor, "created");
				const dto = issueDto(row);
				yield* webhooks.emit(projectId, "issue.created", { issue: dto, actor });
				return dto;
			});

			const createFromReport = Effect.fn("Issues.createFromReport")(function* (
				projectId: string,
				reportRow: ReportRow,
			) {
				const row = yield* insertIssue(projectId, {
					type: reportRow.type,
					title: titleFromMessage(reportRow.message),
					description: reportRow.message,
					status: "triage",
					reportCount: 1,
				});
				yield* database.query((db) =>
					db
						.update(report)
						.set({ issueId: row.id })
						.where(eq(report.id, reportRow.id)),
				);
				const system: Actor = { type: "system", id: null, name: "Widget" };
				yield* logActivity(row.id, system, "created_from_report", {
					reportId: reportRow.id,
				});
				const dto = issueDto(row);
				yield* webhooks.emit(projectId, "issue.created", {
					issue: dto,
					reportId: reportRow.id,
					actor: system,
				});
				return dto;
			});

			// Everyone who asked for a feature (widget reports, portal votes with an
			// email) hears about it once it ships. Needs SMTP; silent otherwise.
			const notifyShipped = Effect.fn("Issues.notifyShipped")(
				function* (issueId: string) {
					const [row] = yield* database.query((db) =>
						db
							.select({
								title: issue.title,
								project: project.name,
								portalSlug: project.portalSlug,
								portalEnabled: project.portalEnabled,
							})
							.from(issue)
							.innerJoin(project, eq(project.id, issue.projectId))
							.where(eq(issue.id, issueId)),
					);
					if (!row) return;
					// A reporter's entry comes first, so their email carries the link
					// to stop emails about their report. Someone who stopped them for
					// any report of this issue gets nothing.
					const people = yield* database.query((db) =>
						db.execute<{
							email: string;
							name: string | null;
							report_id: string | null;
							locale: string | null;
						}>(sql`
							select * from (
								select distinct on (lower(email)) email, name, report_id, locale, stopped from (
									select ${report.reporter}->>'email' as email, ${report.reporter}->>'name' as name,
										${report.id} as report_id, ${report.locale} as locale,
										${report.emailsStoppedAt} is not null as stopped
									from ${report} where ${report.issueId} = ${issueId}
									union all
									select ${issueVote.email}, null, null, ${issueVote.locale}, false from ${issueVote}
									where ${issueVote.issueId} = ${issueId}
								) asked
								where email is not null and email <> ''
								order by lower(email), stopped desc, report_id nulls last
							) people
							where not stopped
						`),
					);
					const portalSlug =
						row.portalEnabled && row.portalSlug ? row.portalSlug : null;
					for (const person of people.rows) {
						// The reporter's device language, or the voter's browser
						// language when they left their email.
						const locale = normalizeLocale(person.locale) ?? DEFAULT_LOCALE;
						const { emails } = messages(locale);
						yield* Effect.tryPromise(() =>
							sendMail({
								to: person.email,
								locale,
								subject: emails.shipped.subject(row.title),
								text: `${emails.greeting(person.name)}\n\n${emails.shipped.text(
									{
										project: row.project,
										title: row.title,
									},
								)}`,
								// The portal at its address in the email's language.
								action: portalSlug
									? {
											label: emails.shipped.action,
											url: `${env.baseUrl}${portalPath(portalSlug, locale)}?shipped=true`,
										}
									: undefined,
								...(person.report_id
									? reporterUnsubscribe(person.report_id, locale)
									: {}),
							}),
						).pipe(Effect.ignore);
					}
					yield* Effect.logInfo(
						`Shipped notice for “${row.title}” sent to ${people.rows.length} people`,
					);
				},
				Effect.catch((error) =>
					Effect.logError(`Shipped notice failed: ${errorKind(error)}`),
				),
			);

			const update = Effect.fn("Issues.update")(function* (
				projectId: string,
				number: number,
				patch: IssuePatch,
				actor: Actor,
			) {
				const tooLong = lengthError({
					title: patch.title?.trim(),
					description: patch.description,
				});
				if (tooLong) return yield* new InvalidInput(tooLong);
				if (
					patch.prUrl !== undefined &&
					patch.prUrl !== null &&
					!isHttpUrl(patch.prUrl)
				)
					return yield* new InvalidInput(localized("prUrlInvalid"));
				const current = yield* findIssue(projectId, number);
				const set: Partial<typeof issue.$inferInsert> = {};
				const changes: JsonObject = {};
				const track = <K extends keyof IssueRow>(key: K, to: IssueRow[K]) => {
					if (JSON.stringify(current[key]) !== JSON.stringify(to)) {
						(set as Record<string, unknown>)[key] = to;
						changes[key] = { from: toJson(current[key]), to: toJson(to) };
					}
				};

				if (patch.title !== undefined) {
					if (!patch.title.trim())
						return yield* new InvalidInput(localized("titleEmpty"));
					track("title", patch.title.trim());
				}
				if (patch.description !== undefined)
					track("description", patch.description);
				if (patch.status !== undefined) {
					if (patch.status === "duplicate") {
						return yield* new InvalidInput(localized("useMarkDuplicate"));
					}
					track("status", patch.status);
					if (current.status === "duplicate") track("duplicateOfId", null);
				}
				if (patch.priority !== undefined) {
					if (
						!Number.isInteger(patch.priority) ||
						patch.priority < 0 ||
						patch.priority > 4
					) {
						return yield* new InvalidInput(localized("priorityRange"));
					}
					track("priority", patch.priority);
				}
				if (patch.labels !== undefined) {
					track("labels", [
						...new Set(
							patch.labels.map((l) => l.trim().toLowerCase()).filter(Boolean),
						),
					]);
				}
				if (patch.assignee !== undefined) {
					track("assigneeType", patch.assignee?.type ?? null);
					track("assigneeId", patch.assignee?.id ?? null);
					track("assigneeName", patch.assignee?.name ?? null);
				}
				if (patch.prUrl !== undefined) track("prUrl", patch.prUrl);

				if (Object.keys(changes).length === 0) return issueDto(current);

				const [updated] = yield* database.query((db) =>
					db.update(issue).set(set).where(eq(issue.id, current.id)).returning(),
				);
				yield* logActivity(current.id, actor, "updated", { changes });
				const dto = issueDto(updated as IssueRow);
				yield* webhooks.emit(projectId, "issue.updated", {
					issue: dto,
					changes,
					actor,
				});
				if (
					current.type === "feature" &&
					current.status !== "done" &&
					patch.status === "done"
				) {
					yield* inBackground("Shipped notice", notifyShipped(current.id));
				}
				// Assigned to someone else: they hear about it by email.
				if (
					changes.assigneeId &&
					patch.assignee?.type === "user" &&
					patch.assignee.id
				) {
					yield* inBackground(
						"Assignment email",
						notifications.assigned(current.id, patch.assignee.id, actor),
					);
				}
				return dto;
			});

			const setArchived = Effect.fn("Issues.setArchived")(function* (
				projectId: string,
				number: number,
				archived: boolean,
				actor: Actor,
			) {
				const current = yield* findIssue(projectId, number);
				// The condition is in the update: two people archiving at once
				// leave one entry in the timeline.
				const [updated] = yield* database.query((db) =>
					db
						.update(issue)
						.set({ archivedAt: archived ? new Date() : null })
						.where(
							and(
								eq(issue.id, current.id),
								archived ? notArchived() : isNotNull(issue.archivedAt),
							),
						)
						.returning(),
				);
				if (!updated) return issueDto(yield* findIssue(projectId, number));
				yield* logActivity(
					current.id,
					actor,
					archived ? "archived" : "unarchived",
				);
				const dto = issueDto(updated);
				yield* webhooks.emit(projectId, "issue.updated", {
					issue: dto,
					changes: { archived: { from: !archived, to: archived } },
					actor,
				});
				return dto;
			});

			const unarchivedBy = Effect.fn("Issues.unarchivedBy")(function* (
				issueId: string,
				reason: UnarchiveReason,
			) {
				const system: Actor = { type: "system", id: null, name: "Tattle" };
				yield* logActivity(issueId, system, "unarchived", { reason });
				const [row] = yield* database.query((db) =>
					db.select().from(issue).where(eq(issue.id, issueId)),
				);
				if (!row) return;
				yield* webhooks.emit(row.projectId, "issue.updated", {
					issue: issueDto(row),
					changes: { archived: { from: true, to: false } },
					reason,
					actor: system,
				});
			});

			const addComment = Effect.fn("Issues.addComment")(function* (
				projectId: string,
				number: number,
				body: string,
				actor: Actor,
			) {
				if (!body.trim())
					return yield* new InvalidInput(localized("commentEmpty"));
				if (body.length > MAX_COMMENT)
					return yield* new InvalidInput(
						localized("commentTooLong", { max: MAX_COMMENT }),
					);
				const current = yield* findIssue(projectId, number);
				const [row] = yield* database.query((db) =>
					db
						.insert(comment)
						.values({
							issueId: current.id,
							authorType: actor.type,
							authorId: actor.id,
							authorName: actor.name,
							body: body.trim(),
						})
						.returning(),
				);
				yield* database.query((db) =>
					db
						.update(issue)
						.set({ updatedAt: new Date() })
						.where(eq(issue.id, current.id)),
				);
				const dto = commentDto(row as typeof comment.$inferSelect);
				yield* webhooks.emit(projectId, "comment.created", {
					issue: issueDto(current),
					comment: dto,
					actor,
				});
				return dto;
			});

			// Marks `number` as a duplicate of `duplicateOfNumber` and moves its
			// reports to the original, so the original keeps every reporter.
			const markDuplicate = Effect.fn("Issues.markDuplicate")(function* (
				projectId: string,
				number: number,
				duplicateOfNumber: number,
				actor: Actor,
			) {
				if (number === duplicateOfNumber) {
					return yield* new InvalidInput(localized("cannotDuplicateItself"));
				}
				const duplicate = yield* findIssue(projectId, number);
				const original = yield* findIssue(projectId, duplicateOfNumber);
				const notOriginal = new InvalidInput(
					localized("duplicateOfDuplicate", { number: duplicateOfNumber }),
				);
				if (original.status === "duplicate") return yield* notOriginal;
				// Both issues locked (in id order, so two merges cannot deadlock),
				// the original checked again, then the reports moved and the issue
				// marked in one transaction: A→B and B→A at the same time can no
				// longer make a cycle, and a failure halfway changes nothing.
				const merged = yield* database.transaction(async (tx) => {
					const locked = await tx
						.select({ id: issue.id, status: issue.status })
						.from(issue)
						.where(inArray(issue.id, [duplicate.id, original.id]))
						.orderBy(asc(issue.id))
						.for("update");
					const target = locked.find((row) => row.id === original.id);
					if (!target || target.status === "duplicate") return null;
					const moved = await tx
						.update(report)
						.set({ issueId: original.id })
						.where(eq(report.issueId, duplicate.id))
						.returning({ id: report.id });
					await tx
						.update(issue)
						.set({ status: "duplicate", duplicateOfId: original.id })
						.where(eq(issue.id, duplicate.id));
					// People are behind the duplicate: the original must be seen.
					const unarchived = await unarchiveIn(tx, original.id);
					return { moved, unarchived };
				});
				if (!merged) return yield* notOriginal;
				const { moved, unarchived } = merged;
				// Recount first so the returned issue shows its new (empty) count.
				yield* recountReports([duplicate.id, original.id]);
				const [updated] = yield* database.query((db) =>
					db.select().from(issue).where(eq(issue.id, duplicate.id)),
				);
				yield* logActivity(duplicate.id, actor, "marked_duplicate", {
					duplicateOf: original.number,
				});
				yield* logActivity(original.id, actor, "merged_duplicate", {
					from: duplicate.number,
				});
				if (unarchived) yield* unarchivedBy(original.id, "duplicate");
				yield* reopenIfRegressed(
					projectId,
					original,
					moved.map((r) => r.id),
					actor,
				);
				const [originalAfter] = yield* database.query((db) =>
					db.select().from(issue).where(eq(issue.id, original.id)),
				);
				const dto = issueDto(updated as IssueRow);
				yield* webhooks.emit(projectId, "issue.updated", {
					issue: dto,
					changes: { status: { from: duplicate.status, to: "duplicate" } },
					duplicateOf: originalAfter ? issueDto(originalAfter) : null,
					actor,
				});
				return dto;
			});

			const moveReport = Effect.fn("Issues.moveReport")(function* (
				projectId: string,
				reportId: string,
				toNumber: number,
				actor: Actor,
			) {
				const target = yield* findIssue(projectId, toNumber);
				const [row] = yield* database.query((db) =>
					db
						.select()
						.from(report)
						.where(
							and(eq(report.projectId, projectId), eq(report.id, reportId)),
						),
				);
				if (!row) return yield* new NotFound(localized("reportNotFound"));
				const unarchived = yield* database.transaction(async (tx) => {
					await tx
						.update(report)
						.set({ issueId: target.id })
						.where(eq(report.id, reportId));
					return unarchiveIn(tx, target.id);
				});
				yield* recountReports([
					target.id,
					...(row.issueId ? [row.issueId] : []),
				]);
				yield* logActivity(target.id, actor, "report_attached", { reportId });
				if (unarchived) yield* unarchivedBy(target.id, "report");
				yield* reopenIfRegressed(projectId, target, [reportId], actor);
				const [after] = yield* database.query((db) =>
					db.select().from(issue).where(eq(issue.id, target.id)),
				);
				return issueDto(after as IssueRow);
			});

			return Issues.of({
				list,
				counts,
				awaitingReplies,
				search,
				releases,
				get,
				getReport,
				create,
				createFromReport,
				update,
				setArchived,
				unarchivedBy,
				addComment,
				markDuplicate,
				moveReport,
			});
		}),
	);
}

const commentDto = (row: typeof comment.$inferSelect) => ({
	id: row.id,
	author: { type: row.authorType, id: row.authorId, name: row.authorName },
	body: row.body,
	createdAt: row.createdAt.toISOString(),
});
export type CommentDto = ReturnType<typeof commentDto>;

export type ReportDto = {
	id: string;
	issueId: string | null;
	type: IssueType;
	message: string;
	screenshotUrl: string | null;
	screenshotKey: string | null;
	pageUrl: string;
	pageTitle: string | null;
	reporter: ReportRow["reporter"];
	context: ReportRow["context"];
	device: ReportRow["device"];
	console: ReportRow["console"];
	network: ReportRow["network"];
	breadcrumbs: ReportRow["breadcrumbs"];
	release: string | null;
	/** The app proved `reporter.id` with the identity verification hash. */
	identityVerified: boolean;
	/** How a reply reaches the reporter: in the widget, by email, both or neither. */
	reachable: { inApp: boolean; email: boolean };
	/** The conversation with the reporter, oldest first. */
	messages: MessageDto[];
	awaitingReply: boolean;
	createdAt: string;
};

/** A release an issue was reported from, with when it was first and last seen. */
export type SeenInRelease = {
	release: string;
	firstSeen: string;
	lastSeen: string;
	reports: number;
};

export type IssueDetail = {
	issue: IssueDto;
	duplicateOf: IssueDto | null;
	/** "Looks like #12": found by the workspace's AI or by matching words. */
	duplicateSuggestion: DuplicateSuggestionView | null;
	reports: ReportDto[];
	comments: CommentDto[];
	/** Oldest first. */
	releases: SeenInRelease[];
	activity: Array<{
		id: string;
		actor: {
			type: "user" | "agent" | "system";
			id: string | null;
			name: string;
		};
		action: string;
		data: JsonObject | null;
		createdAt: string;
	}>;
};
