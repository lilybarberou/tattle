import { and, count, eq, gt, sql } from "drizzle-orm";
import { Context, Effect, Layer } from "effect";
import { type Db, db as defaultDb } from "#/db";
import {
	invitation,
	member,
	organization,
	organizationUsage,
	project,
	report,
	user,
} from "#/db/schema";
import { messages, preferredLocale } from "#/i18n";
import { inBackground } from "./background";
import { Database } from "./Database";
import { env } from "./env";
import {
	type DbError,
	type LimitKind,
	LimitReached,
	localized,
} from "./errors";
import { mailEnabled, sendMail } from "./mailer";

// Limits per workspace (organization), for a server open to sign-ups: how
// many workspaces a person owns, projects and members per workspace, reports
// and issues per calendar month (UTC), and screenshot storage. Each comes
// from the environment (see env.ts); unset, it does not apply. Workspaces in
// LIMIT_EXEMPT_ORGANIZATIONS have none.

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
/** The database, or a transaction in progress. */
export type Handle = Db | Tx;

export const MB = 1024 * 1024;

/** A refused action: which limit, and its value. */
export type Refusal = { limit: LimitKind; max: number };

/** "2026-12": the UTC month of `now`, the period of the monthly limit. */
export const monthOf = (now: Date) => now.toISOString().slice(0, 7);

/** Seconds from `now` until the next month starts (UTC). */
export const secondsUntilNextMonth = (now: Date) => {
	const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1);
	return Math.max(1, Math.ceil((next - now.getTime()) / 1000));
};

/** True when the limits never apply to this workspace. */
export const isExempt = async (handle: Handle, organizationId: string) => {
	const exempt = env.limitExemptOrganizations;
	if (exempt.size === 0) return false;
	if (exempt.has(organizationId)) return true;
	const [row] = await handle
		.select({ slug: organization.slug })
		.from(organization)
		.where(eq(organization.id, organizationId));
	return row ? exempt.has(row.slug) : false;
};

/** A person in an exempt workspace (the server's own team) has no limit. */
const isExemptPerson = async (handle: Handle, userId: string) => {
	const exempt = [...env.limitExemptOrganizations];
	if (exempt.length === 0) return false;
	const rows = await handle
		.select({ id: organization.id, slug: organization.slug })
		.from(member)
		.innerJoin(organization, eq(organization.id, member.organizationId))
		.where(eq(member.userId, userId));
	return rows.some((r) => exempt.includes(r.id) || exempt.includes(r.slug));
};

const countOf = (rows: Array<{ value: number }>) => Number(rows[0]?.value ?? 0);

/** Workspaces this person owns: the ones they created, or were handed. */
export const ownedOrganizations = async (handle: Handle, userId: string) =>
	countOf(
		await handle
			.select({ value: count() })
			.from(member)
			.where(and(eq(member.userId, userId), eq(member.role, "owner"))),
	);

export const projectCount = async (handle: Handle, organizationId: string) =>
	countOf(
		await handle
			.select({ value: count() })
			.from(project)
			.where(eq(project.organizationId, organizationId)),
	);

export const memberCount = async (handle: Handle, organizationId: string) =>
	countOf(
		await handle
			.select({ value: count() })
			.from(member)
			.where(eq(member.organizationId, organizationId)),
	);

/** Invitations still waiting: each one may take a seat. */
export const pendingInvitations = async (
	handle: Handle,
	organizationId: string,
) =>
	countOf(
		await handle
			.select({ value: count() })
			.from(invitation)
			.where(
				and(
					eq(invitation.organizationId, organizationId),
					eq(invitation.status, "pending"),
					gt(invitation.expiresAt, new Date()),
				),
			),
	);

/** Bytes of screenshots kept for the workspace's reports. */
export const storageBytes = async (handle: Handle, organizationId: string) => {
	const [row] = await handle
		.select({
			value: sql<string | null>`sum(${report.screenshotBytes})`,
		})
		.from(report)
		.innerJoin(project, eq(project.id, report.projectId))
		.where(eq(project.organizationId, organizationId));
	return Number(row?.value ?? 0);
};

/** Reports and issues the workspace received this month (UTC). */
export const reportsThisMonth = async (
	handle: Handle,
	organizationId: string,
	now = new Date(),
) => {
	const [row] = await handle
		.select({ value: organizationUsage.reports })
		.from(organizationUsage)
		.where(
			and(
				eq(organizationUsage.organizationId, organizationId),
				eq(organizationUsage.month, monthOf(now)),
			),
		);
	return row?.value ?? 0;
};

/** May this person create (own) one more workspace? */
export const checkOrganizationLimit = async (
	userId: string,
	handle: Handle = defaultDb,
): Promise<Refusal | null> => {
	const max = env.limits.organizationsPerUser;
	if (max === null || (await isExemptPerson(handle, userId))) return null;
	return (await ownedOrganizations(handle, userId)) >= max
		? { limit: "organizations", max }
		: null;
};

/** May the workspace have one more project? */
export const checkProjectLimit = async (
	handle: Handle,
	organizationId: string,
): Promise<Refusal | null> => {
	const max = env.limits.projectsPerOrganization;
	if (max === null || (await isExempt(handle, organizationId))) return null;
	return (await projectCount(handle, organizationId)) >= max
		? { limit: "projects", max }
		: null;
};

/**
 * May the workspace take one more member? Inviting counts the invitations
 * still waiting as seats; joining counts the members only.
 */
export const checkMemberLimit = async (
	handle: Handle,
	organizationId: string,
	step: "invite" | "join",
): Promise<Refusal | null> => {
	const max = env.limits.membersPerOrganization;
	if (max === null || (await isExempt(handle, organizationId))) return null;
	const seats =
		(await memberCount(handle, organizationId)) +
		(step === "invite" ? await pendingInvitations(handle, organizationId) : 0);
	return seats >= max ? { limit: "members", max } : null;
};

/** May the workspace store `bytes` more of screenshots? */
export const checkStorageLimit = async (
	handle: Handle,
	organizationId: string,
	bytes: number,
): Promise<Refusal | null> => {
	const max = env.limits.storageMb;
	if (max === null || bytes <= 0) return null;
	if (await isExempt(handle, organizationId)) return null;
	const used = await storageBytes(handle, organizationId);
	return used + bytes > max * MB ? { limit: "storage", max } : null;
};

/**
 * Counts one report or issue for this month, unless the monthly limit is
 * reached: one statement, so two reports at once cannot both take the last
 * one. Counted without a limit too, so the usage is known when one is set.
 */
export const reserveReport = async (
	handle: Handle,
	organizationId: string,
	now = new Date(),
): Promise<
	| { ok: true; count: number; max: number | null }
	| { ok: false; refusal: Refusal }
> => {
	const exempt = await isExempt(handle, organizationId);
	const max = exempt ? null : env.limits.reportsPerMonth;
	if (max === 0)
		return { ok: false, refusal: { limit: "reports_per_month", max } };
	const rows = await handle
		.insert(organizationUsage)
		.values({ organizationId, month: monthOf(now), reports: 1 })
		.onConflictDoUpdate({
			target: [organizationUsage.organizationId, organizationUsage.month],
			set: { reports: sql`${organizationUsage.reports} + 1` },
			...(max === null
				? {}
				: { setWhere: sql`${organizationUsage.reports} < ${max}` }),
		})
		.returning({ count: organizationUsage.reports });
	const row = rows[0];
	if (!row)
		return {
			ok: false,
			refusal: { limit: "reports_per_month", max: max ?? 0 },
		};
	return { ok: true, count: row.count, max };
};

/** The share of the monthly limit worth an email to the owners: 80 or 100. */
export const noticeLevel = (count: number, max: number | null) => {
	if (max === null || max === 0) return 0;
	if (count >= max) return 100;
	if (count >= Math.ceil(max * 0.8)) return 80;
	return 0;
};

/** What the workspace uses, next to its limits (null: no limit). */
export type Usage = {
	exempt: boolean;
	projects: { used: number; max: number | null };
	members: { used: number; max: number | null };
	reportsThisMonth: { used: number; max: number | null };
	storage: { usedBytes: number; maxBytes: number | null };
};

export const usageOf = async (
	handle: Handle,
	organizationId: string,
	now = new Date(),
): Promise<Usage> => {
	const exempt = await isExempt(handle, organizationId);
	const limits = env.limits;
	const cap = (max: number | null) => (exempt ? null : max);
	const storageMax = cap(limits.storageMb);
	const [projects, members, invited, reports, bytes] = await Promise.all([
		projectCount(handle, organizationId),
		memberCount(handle, organizationId),
		pendingInvitations(handle, organizationId),
		reportsThisMonth(handle, organizationId, now),
		storageBytes(handle, organizationId),
	]);
	return {
		exempt,
		projects: { used: projects, max: cap(limits.projectsPerOrganization) },
		// Seats: an invitation waiting to be accepted holds one.
		members: {
			used: members + invited,
			max: cap(limits.membersPerOrganization),
		},
		reportsThisMonth: { used: reports, max: cap(limits.reportsPerMonth) },
		storage: {
			usedBytes: bytes,
			maxBytes: storageMax === null ? null : storageMax * MB,
		},
	};
};

const MESSAGE_KEY = {
	organizations: "limitOrganizations",
	projects: "limitProjects",
	members: "limitMembers",
	reports_per_month: "limitReports",
	storage: "limitStorage",
} as const;

/** The error for a refusal, in words for the workspace's members. */
export const limitError = (refusal: Refusal, now = new Date()) =>
	new LimitReached({
		...localized(MESSAGE_KEY[refusal.limit], { max: refusal.max }),
		limit: refusal.limit,
		retryAfter:
			refusal.limit === "reports_per_month"
				? secondsUntilNextMonth(now)
				: undefined,
	});

/** Fails with the same refusal, in words for someone sending a report from an app. */
export const reporterLimitError = (error: LimitReached) =>
	Effect.fail(
		new LimitReached({
			...localized(
				error.limit === "storage"
					? "reporterLimitStorage"
					: "reporterLimitReports",
			),
			limit: error.limit,
			retryAfter: error.retryAfter,
		}),
	);

/**
 * The limits for the app's services. Refusals fail with LimitReached, in
 * the words of the workspace's members.
 */
export class Limits extends Context.Service<
	Limits,
	{
		readonly checkProjects: (
			organizationId: string,
		) => Effect.Effect<void, LimitReached | DbError>;
		readonly checkMembers: (
			organizationId: string,
			step: "invite" | "join",
		) => Effect.Effect<void, LimitReached | DbError>;
		readonly checkStorage: (
			organizationId: string,
			bytes: number,
		) => Effect.Effect<void, LimitReached | DbError>;
		/**
		 * Counts a new report or issue against the month. Owners are emailed
		 * once at 80 % and once at 100 % of the limit.
		 */
		readonly reserveReport: (
			organizationId: string,
		) => Effect.Effect<void, LimitReached | DbError>;
		readonly organizationOf: (
			projectId: string,
		) => Effect.Effect<string, DbError>;
		readonly usage: (organizationId: string) => Effect.Effect<Usage, DbError>;
	}
>()("tattle/server/Limits") {
	static readonly layer = Layer.effect(
		Limits,
		Effect.gen(function* () {
			const database = yield* Database;

			const refuseIf = (refusal: Refusal | null) =>
				refusal ? Effect.fail(limitError(refusal)) : Effect.void;

			// Owners hear once per level and month: the update only wins
			// for the first report that reaches it.
			const notifyOwners = Effect.fn("Limits.notifyOwners")(function* (
				organizationId: string,
				month: string,
				level: number,
				count: number,
				max: number,
			) {
				const claimed = yield* database.query((db) =>
					db
						.update(organizationUsage)
						.set({ notifiedPercent: level })
						.where(
							and(
								eq(organizationUsage.organizationId, organizationId),
								eq(organizationUsage.month, month),
								sql`${organizationUsage.notifiedPercent} < ${level}`,
							),
						)
						.returning({ month: organizationUsage.month }),
				);
				if (claimed.length === 0 || !mailEnabled()) return;
				const [org] = yield* database.query((db) =>
					db
						.select({ name: organization.name })
						.from(organization)
						.where(eq(organization.id, organizationId)),
				);
				const owners = yield* database.query((db) =>
					db
						.select({
							email: user.email,
							locale: user.locale,
							detectedLocale: user.detectedLocale,
						})
						.from(member)
						.innerJoin(user, eq(user.id, member.userId))
						.where(
							and(
								eq(member.organizationId, organizationId),
								eq(member.role, "owner"),
							),
						),
				);
				for (const owner of owners) {
					const locale = preferredLocale(owner);
					const { emails } = messages(locale);
					const words = {
						workspace: org?.name ?? emails.reportLimit.workspaceFallback,
						count,
						max,
					};
					yield* Effect.tryPromise(() =>
						sendMail({
							to: owner.email,
							locale,
							subject:
								level >= 100
									? emails.reportLimit.reachedSubject(words)
									: emails.reportLimit.nearSubject(words),
							text:
								level >= 100
									? emails.reportLimit.reachedText(words)
									: emails.reportLimit.nearText(words),
							action: {
								label: emails.reportLimit.action,
								url: `${env.baseUrl}/members#usage`,
							},
						}),
					);
				}
			});

			const reserve = Effect.fn("Limits.reserveReport")(function* (
				organizationId: string,
			) {
				const now = new Date();
				const result = yield* database.query((db) =>
					reserveReport(db, organizationId, now),
				);
				if (!result.ok) return yield* limitError(result.refusal, now);
				const level = noticeLevel(result.count, result.max);
				if (level > 0 && result.max !== null) {
					yield* inBackground(
						"Report limit email",
						notifyOwners(
							organizationId,
							monthOf(now),
							level,
							result.count,
							result.max,
						),
					);
				}
			});

			return Limits.of({
				checkProjects: (organizationId) =>
					database
						.query((db) => checkProjectLimit(db, organizationId))
						.pipe(Effect.flatMap(refuseIf)),
				checkMembers: (organizationId, step) =>
					database
						.query((db) => checkMemberLimit(db, organizationId, step))
						.pipe(Effect.flatMap(refuseIf)),
				checkStorage: (organizationId, bytes) =>
					database
						.query((db) => checkStorageLimit(db, organizationId, bytes))
						.pipe(Effect.flatMap(refuseIf)),
				reserveReport: reserve,
				organizationOf: (projectId) =>
					database
						.query((db) =>
							db
								.select({ organizationId: project.organizationId })
								.from(project)
								.where(eq(project.id, projectId)),
						)
						.pipe(Effect.map((rows) => rows[0]?.organizationId ?? "")),
				usage: (organizationId) =>
					database.query((db) => usageOf(db, organizationId)),
			});
		}),
	);
}
