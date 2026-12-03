import { and, asc, eq, inArray, isNotNull, lt, or, sql } from "drizzle-orm";
import { Context, Effect, Layer, Schedule } from "effect";
import {
	activity,
	issue,
	issueVote,
	project,
	report,
	reportMessage,
	webhookDelivery,
	webhookEndpoint,
} from "#/db/schema";
import type { Actor } from "./Access";
import { errorKind } from "./background";
import { Database } from "./Database";
import { type DbError, localized, NotFound, type StorageError } from "./errors";
import { Storage } from "./Storage";

export type ReporterMatch = {
	reports: number;
	votes: number;
	projects: string[];
};

/**
 * Deleting things and the personal data in them: projects, reports, issues,
 * everything about one end user (GDPR access and erasure), and the automatic
 * purge of old screenshots, logs and steps (REPORT_RETENTION_DAYS).
 */
/** Reports one purge batch handles, and the batches one run may chain. */
const PURGE_BATCH = 500;
const PURGE_BATCHES_PER_RUN = 40;

export class DataLifecycle extends Context.Service<
	DataLifecycle,
	{
		readonly deleteProject: (
			projectId: string,
		) => Effect.Effect<void, DbError | StorageError>;
		readonly deleteReport: (
			projectId: string,
			reportId: string,
			actor: Actor,
		) => Effect.Effect<void, NotFound | DbError | StorageError>;
		/** Deletes the issue and its reports; answers how many reports went. */
		readonly deleteIssue: (
			projectId: string,
			number: number,
		) => Effect.Effect<{ reports: number }, NotFound | DbError | StorageError>;
		readonly findReporter: (
			organizationId: string,
			query: string,
		) => Effect.Effect<ReporterMatch, DbError>;
		readonly exportReporter: (
			organizationId: string,
			query: string,
		) => Effect.Effect<unknown, DbError>;
		readonly eraseReporter: (
			organizationId: string,
			query: string,
		) => Effect.Effect<
			{ reports: number; messages: number; issues: number; votes: number },
			DbError | StorageError
		>;
		readonly purgeExpired: (
			days: number,
		) => Effect.Effect<number, DbError | StorageError>;
	}
>()("tattle/server/DataLifecycle") {
	static readonly layer = Layer.effect(
		DataLifecycle,
		Effect.gen(function* () {
			const database = yield* Database;
			const storage = yield* Storage;

			const recount = (issueIds: string[]) =>
				issueIds.length === 0
					? Effect.void
					: database.query((db) =>
							db
								.update(issue)
								.set({
									reportCount: sql`(select count(*) from ${report} where ${report.issueId} = ${issue.id})::int`,
									voteCount: sql`(select count(*) from ${issueVote} where ${issueVote.issueId} = ${issue.id})::int`,
								})
								.where(inArray(issue.id, issueIds)),
						);

			const deleteProject = Effect.fn("DataLifecycle.deleteProject")(function* (
				projectId: string,
			) {
				// Files first: if the bucket fails, the project is still there to retry.
				yield* storage.removePrefix(`${projectId}/`);
				yield* database.query((db) =>
					db.delete(project).where(eq(project.id, projectId)),
				);
			});

			const deleteReport = Effect.fn("DataLifecycle.deleteReport")(function* (
				projectId: string,
				reportId: string,
				actor: Actor,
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
				if (row.screenshotKey) yield* storage.remove([row.screenshotKey]);
				yield* database.query((db) =>
					db.delete(report).where(eq(report.id, reportId)),
				);
				if (row.issueId) {
					yield* recount([row.issueId]);
					yield* database.query((db) =>
						db.insert(activity).values({
							issueId: row.issueId as string,
							actorType: actor.type,
							actorId: actor.id,
							actorName: actor.name,
							action: "report_deleted",
						}),
					);
				}
			});

			const deleteIssue = Effect.fn("DataLifecycle.deleteIssue")(function* (
				projectId: string,
				number: number,
			) {
				const [row] = yield* database.query((db) =>
					db
						.select({ id: issue.id })
						.from(issue)
						.where(
							and(eq(issue.projectId, projectId), eq(issue.number, number)),
						),
				);
				if (!row)
					return yield* new NotFound(
						localized("issueNumberNotFound", { number }),
					);
				const reports = yield* database.query((db) =>
					db
						.select({ id: report.id, key: report.screenshotKey })
						.from(report)
						.where(eq(report.issueId, row.id)),
				);
				yield* storage.remove(reports.flatMap((r) => (r.key ? [r.key] : [])));
				yield* database.query((db) =>
					db.transaction(async (tx) => {
						await tx.delete(report).where(eq(report.issueId, row.id));
						// Issues merged into this one stay as duplicates pointing nowhere.
						await tx
							.update(issue)
							.set({ duplicateOfId: null })
							.where(eq(issue.duplicateOfId, row.id));
						await tx.delete(issue).where(eq(issue.id, row.id));
					}),
				);
				return { reports: reports.length };
			});

			// A person is matched by the email or the user id the app gave the widget.
			const reporterCondition = (query: string) => {
				const value = query.trim();
				return or(
					sql`lower(${report.reporter}->>'email') = lower(${value})`,
					sql`${report.reporter}->>'id' = ${value}`,
				);
			};
			const orgProjects = (organizationId: string) =>
				database.query((db) =>
					db
						.select({ id: project.id, name: project.name })
						.from(project)
						.where(eq(project.organizationId, organizationId)),
				);

			const findReporter = Effect.fn("DataLifecycle.findReporter")(function* (
				organizationId: string,
				query: string,
			) {
				const projects = yield* orgProjects(organizationId);
				if (projects.length === 0 || !query.trim())
					return { reports: 0, votes: 0, projects: [] };
				const ids = projects.map((p) => p.id);
				const rows = yield* database.query((db) =>
					db
						.select({ projectId: report.projectId })
						.from(report)
						.where(
							and(inArray(report.projectId, ids), reporterCondition(query)),
						),
				);
				const [votes] = yield* database.query((db) =>
					db
						.select({ value: sql<number>`count(*)::int` })
						.from(issueVote)
						.innerJoin(issue, eq(issue.id, issueVote.issueId))
						.where(
							and(
								inArray(issue.projectId, ids),
								sql`lower(${issueVote.email}) = lower(${query.trim()})`,
							),
						),
				);
				const names = new Set(
					rows.map(
						(r) => projects.find((p) => p.id === r.projectId)?.name ?? "",
					),
				);
				return {
					reports: rows.length,
					votes: votes?.value ?? 0,
					projects: [...names],
				};
			});

			const exportReporter = Effect.fn("DataLifecycle.exportReporter")(
				function* (organizationId: string, query: string) {
					const projects = yield* orgProjects(organizationId);
					const ids = projects.map((p) => p.id);
					if (ids.length === 0) return { reports: [], votes: [] };
					const rows = yield* database.query((db) =>
						db
							.select()
							.from(report)
							.where(
								and(inArray(report.projectId, ids), reporterCondition(query)),
							),
					);
					const messages =
						rows.length === 0
							? []
							: yield* database.query((db) =>
									db
										.select()
										.from(reportMessage)
										.where(
											inArray(
												reportMessage.reportId,
												rows.map((r) => r.id),
											),
										)
										.orderBy(asc(reportMessage.createdAt)),
								);
					const votes = yield* database.query((db) =>
						db
							.select({ issue: issue.title, votedAt: issueVote.createdAt })
							.from(issueVote)
							.innerJoin(issue, eq(issue.id, issueVote.issueId))
							.where(
								and(
									inArray(issue.projectId, ids),
									sql`lower(${issueVote.email}) = lower(${query.trim()})`,
								),
							),
					);
					return {
						exportedAt: new Date().toISOString(),
						subject: query.trim(),
						reports: rows.map((r) => ({
							project: projects.find((p) => p.id === r.projectId)?.name,
							type: r.type,
							message: r.message,
							page: r.pageUrl,
							release: r.release,
							reporter: r.reporter,
							context: r.context,
							device: r.device,
							console: r.console,
							network: r.network,
							breadcrumbs: r.breadcrumbs,
							screenshot: r.screenshotKey
								? storage.signedUrl(r.screenshotKey, 7 * 24 * 3600)
								: null,
							// Whether the widget kept a key on their device to follow it;
							// the key itself is never stored.
							followedFromDevice: r.reporterKeyHash !== null,
							identityVerified: r.verifiedUserId !== null,
							sentAt: r.createdAt.toISOString(),
							conversation: messages
								.filter((m) => m.reportId === r.id)
								.map((m) => ({
									from: m.authorType === "reporter" ? "you" : m.authorName,
									message: m.body,
									sentAt: m.createdAt.toISOString(),
									readAt: m.readAt?.toISOString() ?? null,
								})),
						})),
						votes: votes.map((v) => ({
							issue: v.issue,
							votedAt: v.votedAt.toISOString(),
						})),
					};
				},
			);

			const eraseReporter = Effect.fn("DataLifecycle.eraseReporter")(function* (
				organizationId: string,
				query: string,
			) {
				const projects = yield* orgProjects(organizationId);
				const ids = projects.map((p) => p.id);
				if (ids.length === 0 || !query.trim())
					return { reports: 0, messages: 0, issues: 0, votes: 0 };
				const rows = yield* database.query((db) =>
					db
						.select({
							id: report.id,
							issueId: report.issueId,
							key: report.screenshotKey,
						})
						.from(report)
						.where(
							and(inArray(report.projectId, ids), reporterCondition(query)),
						),
				);
				yield* storage.remove(rows.flatMap((r) => (r.key ? [r.key] : [])));
				const touched = [
					...new Set(rows.flatMap((r) => (r.issueId ? [r.issueId] : []))),
				];
				// Their conversations with the team go with the reports (cascade).
				const [conversation] =
					rows.length === 0
						? [{ value: 0 }]
						: yield* database.query((db) =>
								db
									.select({ value: sql<number>`count(*)::int` })
									.from(reportMessage)
									.where(
										inArray(
											reportMessage.reportId,
											rows.map((r) => r.id),
										),
									),
							);
				if (rows.length > 0) {
					yield* database.query((db) =>
						db.delete(report).where(
							inArray(
								report.id,
								rows.map((r) => r.id),
							),
						),
					);
				}
				const deletedVotes = yield* database.query((db) =>
					db
						.delete(issueVote)
						.where(
							and(
								sql`${issueVote.issueId} in (select ${issue.id} from ${issue} where ${issue.projectId} in ${ids})`,
								sql`lower(${issueVote.email}) = lower(${query.trim()})`,
							),
						)
						.returning({ issueId: issueVote.issueId }),
				);
				// An issue opened from this person's report, with no report left, still
				// carries their words in its title and description: delete it too.
				const orphaned =
					touched.length === 0
						? []
						: yield* database.query((db) =>
								db
									.select({ id: issue.id })
									.from(issue)
									.where(
										and(
											inArray(issue.id, touched),
											sql`not exists (select 1 from ${report} where ${report.issueId} = ${issue.id})`,
											sql`exists (select 1 from ${activity} where ${activity.issueId} = ${issue.id} and ${activity.action} = 'created_from_report')`,
										),
									),
							);
				if (orphaned.length > 0) {
					yield* database.query((db) =>
						db.delete(issue).where(
							inArray(
								issue.id,
								orphaned.map((o) => o.id),
							),
						),
					);
				}
				// A webhook delivery still waiting to be sent holds a copy of the
				// report (message, email, name): it is not sent any more. Finished
				// deliveries hold none (Webhooks.ts).
				const needles = [query.trim().toLowerCase(), ...rows.map((r) => r.id)];
				yield* database.query((db) =>
					db
						.update(webhookDelivery)
						.set({
							status: "failed",
							payload: {},
							lastError: "Not sent: the reporter's data was erased",
						})
						.where(
							and(
								eq(webhookDelivery.status, "pending"),
								sql`${webhookDelivery.endpointId} in (select ${webhookEndpoint.id} from ${webhookEndpoint} where ${webhookEndpoint.projectId} in ${ids})`,
								or(
									...needles.map(
										(needle) =>
											sql`position(${needle} in lower(${webhookDelivery.payload}::text)) > 0`,
									),
								),
							),
						),
				);
				const gone = new Set(orphaned.map((o) => o.id));
				yield* recount(
					[
						...new Set([...touched, ...deletedVotes.map((v) => v.issueId)]),
					].filter((id) => !gone.has(id)),
				);
				return {
					reports: rows.length,
					messages: conversation?.value ?? 0,
					issues: orphaned.length,
					votes: deletedVotes.length,
				};
			});

			// Keeps the message, who sent it and the conversation with them; drops
			// what is heavy and sensitive: the screenshot, the logs and the steps
			// before the report. The device's reporter key goes too once the
			// conversation has been quiet for as long: that device no longer sees
			// the report in the widget (a verified user still does).
			const purgeExpired = Effect.fn("DataLifecycle.purgeExpired")(function* (
				days: number,
			) {
				const cutoff = new Date(Date.now() - days * 24 * 3600 * 1000);
				const quiet = sql`not exists (select 1 from ${reportMessage} where ${reportMessage.reportId} = ${report.id} and ${reportMessage.createdAt} >= ${cutoff.toISOString()}::timestamp)`;
				const rows = yield* database.query((db) =>
					db
						.select({
							id: report.id,
							key: report.screenshotKey,
							heavy: sql<boolean>`(${report.screenshotKey} is not null or jsonb_array_length(${report.console}) > 0 or jsonb_array_length(${report.network}) > 0 or jsonb_array_length(${report.breadcrumbs}) > 0)`,
						})
						.from(report)
						.where(
							and(
								lt(report.createdAt, cutoff),
								or(
									isNotNull(report.screenshotKey),
									sql`jsonb_array_length(${report.console}) > 0`,
									sql`jsonb_array_length(${report.network}) > 0`,
									sql`jsonb_array_length(${report.breadcrumbs}) > 0`,
									and(isNotNull(report.reporterKeyHash), quiet),
								),
							),
						)
						.limit(PURGE_BATCH),
				);
				if (rows.length === 0) return 0;
				yield* storage.remove(rows.flatMap((r) => (r.key ? [r.key] : [])));
				const heavy = rows.filter((r) => r.heavy).map((r) => r.id);
				if (heavy.length > 0) {
					yield* database.query((db) =>
						db
							.update(report)
							.set({
								screenshotKey: null,
								console: [],
								network: [],
								breadcrumbs: [],
							})
							.where(inArray(report.id, heavy)),
					);
				}
				yield* database.query((db) =>
					db
						.update(report)
						.set({ reporterKeyHash: null })
						.where(
							and(
								inArray(
									report.id,
									rows.map((r) => r.id),
								),
								isNotNull(report.reporterKeyHash),
								quiet,
							),
						),
				);
				return rows.length;
			});

			// One batch per run kept up with 2,000 reports a day at most: each
			// run now goes on while batches come back full, up to a ceiling so a
			// first purge of a large backlog is spread over a few runs.
			const purgeBacklog = Effect.fn("DataLifecycle.purgeBacklog")(function* (
				days: number,
			) {
				let total = 0;
				for (let batch = 0; batch < PURGE_BATCHES_PER_RUN; batch++) {
					const count = yield* purgeExpired(days);
					total += count;
					if (count < PURGE_BATCH) break;
				}
				return total;
			});

			const retentionDays = Number(process.env.REPORT_RETENTION_DAYS);
			if (Number.isInteger(retentionDays) && retentionDays > 0) {
				yield* purgeBacklog(retentionDays).pipe(
					Effect.tap((count) =>
						count > 0
							? Effect.logInfo(
									`Purged screenshots and logs of ${count} reports older than ${retentionDays} days`,
								)
							: Effect.void,
					),
					Effect.catch((error) =>
						Effect.logError(`Retention purge failed: ${errorKind(error)}`),
					),
					Effect.delay("30 seconds"),
					Effect.repeat(Schedule.spaced("6 hours")),
					Effect.forkScoped,
				);
			}

			return DataLifecycle.of({
				deleteProject,
				deleteReport,
				deleteIssue,
				findReporter,
				exportReporter,
				eraseReporter,
				purgeExpired,
			});
		}),
	);
}
