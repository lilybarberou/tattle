import { and, count, eq, isNull, ne, sql } from "drizzle-orm";
import { Context, Effect, Layer } from "effect";
import {
	apiToken,
	member,
	organization,
	project,
	report,
	session,
	user,
} from "#/db/schema";
import { SERVER_ADMIN_ROLE } from "#/lib/auth";
import type { Principal } from "./Access";
import { Database } from "./Database";
import { DataLifecycle } from "./DataLifecycle";
import {
	type DbError,
	Forbidden,
	InvalidInput,
	localized,
	NotFound,
	type StorageError,
} from "./errors";

/** Rows on one page of the admin lists. */
export const ADMIN_PAGE_SIZE = 25;

export type AdminAccount = {
	id: string;
	name: string;
	email: string;
	emailVerified: boolean;
	createdAt: string;
	/** The last time one of their sessions was used (refreshed daily), if any. */
	lastSeenAt: string | null;
	serverAdmin: boolean;
	banned: boolean;
	banReason: string | null;
	workspaces: { id: string; name: string; role: string }[];
	/** What deleting this account would delete with it, or what stops it. */
	deletion: AccountDeletionPlan;
};

export type AdminWorkspace = {
	id: string;
	name: string;
	slug: string;
	createdAt: string;
	owner: { id: string; name: string; email: string } | null;
	members: number;
	projects: number;
	reports: number;
	/** Reports that still keep a screenshot in storage. */
	screenshots: number;
	/** Bytes of those screenshots (0 for ones saved before sizes were recorded). */
	storageBytes: number;
};

export type Page<T> = {
	rows: T[];
	total: number;
	page: number;
	pageSize: number;
};

/** What deleting an account takes with it, or what stops it. */
export type AccountDeletionPlan = {
	/** Workspaces where the account is the only member: deleted with it. */
	deletes: { id: string; name: string }[];
	/** Workspaces other people use, which the account alone owns. */
	blocks: { id: string; name: string }[];
};

/** One workspace of an account, with what deleting the account means for it. */
type Membership = {
	id: string;
	name: string;
	role: string;
	members: number;
	otherOwners: number;
};

/**
 * The workspaces where the account is the only member go with it. Those
 * other people use, but only this account owns, stop the deletion: the
 * admin deletes them first, or an owner is added. Anywhere else, only the
 * membership goes.
 */
const deletionPlan = (memberships: Membership[]): AccountDeletionPlan => ({
	deletes: memberships
		.filter((w) => w.members <= 1)
		.map(({ id, name }) => ({ id, name })),
	blocks: memberships
		.filter((w) => w.members > 1 && w.role === "owner" && w.otherOwners === 0)
		.map(({ id, name }) => ({ id, name })),
});

/** `%` and `_` typed in a search are literal. */
const likePattern = (query: string) =>
	`%${query.trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/**
 * Running the server: every account and workspace, banning accounts, and
 * deleting accounts and workspaces with their files. The server functions
 * (admin-fns.ts) call requireAdmin before anything else.
 */
export class ServerAdmin extends Context.Service<
	ServerAdmin,
	{
		readonly isAdmin: (userId: string) => Effect.Effect<boolean, DbError>;
		/** A signed-in server admin; never an API token. */
		readonly requireAdmin: (
			principal: Principal,
		) => Effect.Effect<string, Forbidden | DbError>;
		readonly listAccounts: (input: {
			query?: string;
			page?: number;
		}) => Effect.Effect<Page<AdminAccount>, DbError>;
		readonly listWorkspaces: (input: {
			query?: string;
			page?: number;
		}) => Effect.Effect<Page<AdminWorkspace>, DbError>;
		readonly accountDeletionPlan: (
			userId: string,
		) => Effect.Effect<AccountDeletionPlan, DbError>;
		readonly banAccount: (
			adminId: string,
			userId: string,
			reason: string | null,
		) => Effect.Effect<void, Forbidden | NotFound | DbError>;
		readonly unbanAccount: (
			userId: string,
		) => Effect.Effect<void, NotFound | DbError>;
		readonly deleteAccount: (
			adminId: string,
			userId: string,
			confirmEmail: string,
		) => Effect.Effect<
			{ workspaces: number },
			Forbidden | NotFound | InvalidInput | DbError | StorageError
		>;
		readonly deleteWorkspace: (
			organizationId: string,
			confirmName: string,
		) => Effect.Effect<void, NotFound | InvalidInput | DbError | StorageError>;
	}
>()("tattle/server/ServerAdmin") {
	static readonly layer = Layer.effect(
		ServerAdmin,
		Effect.gen(function* () {
			const database = yield* Database;
			const lifecycle = yield* DataLifecycle;

			const isAdmin = Effect.fn("ServerAdmin.isAdmin")(function* (
				userId: string,
			) {
				const [row] = yield* database.query((db) =>
					db
						.select({ role: user.role, banned: user.banned })
						.from(user)
						.where(eq(user.id, userId)),
				);
				return row?.role === SERVER_ADMIN_ROLE && !row.banned;
			});

			const requireAdmin = Effect.fn("ServerAdmin.requireAdmin")(function* (
				principal: Principal,
			) {
				if (principal.kind !== "user" || !(yield* isAdmin(principal.userId)))
					return yield* new Forbidden(localized("onlyServerAdmins"));
				return principal.userId;
			});

			const pageOf = (page: number | undefined) =>
				Math.max(1, Math.floor(page ?? 1));

			const listAccounts = Effect.fn("ServerAdmin.listAccounts")(function* ({
				query,
				page,
			}: {
				query?: string;
				page?: number;
			}) {
				const current = pageOf(page);
				const where = query?.trim()
					? sql`(${user.name} ilike ${likePattern(query)} or ${user.email} ilike ${likePattern(query)})`
					: undefined;
				const [rows, [total]] = yield* Effect.all([
					database.query((db) =>
						db
							.select({
								id: user.id,
								name: user.name,
								email: user.email,
								emailVerified: user.emailVerified,
								createdAt: user.createdAt,
								role: user.role,
								banned: user.banned,
								banReason: user.banReason,
								lastSeenAt:
									sql<Date | null>`(select max(s.updated_at) from ${session} as s where s.user_id = ${user}.id)`.mapWith(
										session.updatedAt,
									),
								workspaces: sql<
									Membership[]
								>`coalesce((select json_agg(json_build_object('id', o.id, 'name', o.name, 'role', m.role, 'members', (select count(*) from ${member} as x where x.organization_id = o.id), 'otherOwners', (select count(*) from ${member} as x where x.organization_id = o.id and x.role = 'owner' and x.user_id <> m.user_id)) order by o.name) from ${member} as m inner join ${organization} as o on o.id = m.organization_id where m.user_id = ${user}.id), '[]'::json)`,
							})
							.from(user)
							.where(where)
							.orderBy(sql`${user.createdAt} desc`, user.id)
							.limit(ADMIN_PAGE_SIZE)
							.offset((current - 1) * ADMIN_PAGE_SIZE),
					),
					database.query((db) =>
						db.select({ value: count() }).from(user).where(where),
					),
				]);
				return {
					rows: rows.map(
						(row): AdminAccount => ({
							id: row.id,
							name: row.name,
							email: row.email,
							emailVerified: row.emailVerified,
							createdAt: row.createdAt.toISOString(),
							lastSeenAt: row.lastSeenAt?.toISOString() ?? null,
							serverAdmin: row.role === SERVER_ADMIN_ROLE,
							banned: row.banned === true,
							banReason: row.banReason,
							workspaces: row.workspaces.map(({ id, name, role }) => ({
								id,
								name,
								role,
							})),
							deletion: deletionPlan(row.workspaces),
						}),
					),
					total: total?.value ?? 0,
					page: current,
					pageSize: ADMIN_PAGE_SIZE,
				};
			});

			const listWorkspaces = Effect.fn("ServerAdmin.listWorkspaces")(
				function* ({ query, page }: { query?: string; page?: number }) {
					const current = pageOf(page);
					// By its name or address, or by the email of anyone in it.
					const where = query?.trim()
						? sql`(${organization.name} ilike ${likePattern(query)} or ${organization.slug} ilike ${likePattern(query)} or exists (select 1 from ${member} as m inner join ${user} as u on u.id = m.user_id where m.organization_id = ${organization}.id and u.email ilike ${likePattern(query)}))`
						: undefined;
					const [rows, [total]] = yield* Effect.all([
						database.query((db) =>
							db
								.select({
									id: organization.id,
									name: organization.name,
									slug: organization.slug,
									createdAt: organization.createdAt,
									owner: sql<{
										id: string;
										name: string;
										email: string;
									} | null>`(select json_build_object('id', u.id, 'name', u.name, 'email', u.email) from ${member} as m inner join ${user} as u on u.id = m.user_id where m.organization_id = ${organization}.id and m.role = 'owner' order by m.created_at limit 1)`,
									members: sql<number>`(select count(*) from ${member} as m where m.organization_id = ${organization}.id)::int`,
									projects: sql<number>`(select count(*) from ${project} as p where p.organization_id = ${organization}.id)::int`,
									reports: sql<number>`(select count(*) from ${report} as r inner join ${project} as p on p.id = r.project_id where p.organization_id = ${organization}.id)::int`,
									screenshots: sql<number>`(select count(*) from ${report} as r inner join ${project} as p on p.id = r.project_id where p.organization_id = ${organization}.id and r.screenshot_key is not null)::int`,
									storageBytes: sql<number>`(select coalesce(sum(r.screenshot_bytes), 0) from ${report} as r inner join ${project} as p on p.id = r.project_id where p.organization_id = ${organization}.id and r.screenshot_key is not null)::bigint::float8`,
								})
								.from(organization)
								.where(where)
								.orderBy(sql`${organization.createdAt} desc`, organization.id)
								.limit(ADMIN_PAGE_SIZE)
								.offset((current - 1) * ADMIN_PAGE_SIZE),
						),
						database.query((db) =>
							db.select({ value: count() }).from(organization).where(where),
						),
					]);
					return {
						rows: rows.map(
							(row): AdminWorkspace => ({
								...row,
								createdAt: row.createdAt.toISOString(),
							}),
						),
						total: total?.value ?? 0,
						page: current,
						pageSize: ADMIN_PAGE_SIZE,
					};
				},
			);

			const findAccount = Effect.fn("ServerAdmin.findAccount")(function* (
				userId: string,
			) {
				const [row] = yield* database.query((db) =>
					db
						.select({ id: user.id, email: user.email, role: user.role })
						.from(user)
						.where(eq(user.id, userId)),
				);
				if (!row) return yield* new NotFound(localized("accountNotFound"));
				return row;
			});

			/** Refuses to leave the server without an administrator who can sign in. */
			const keepAnAdmin = Effect.fn("ServerAdmin.keepAnAdmin")(
				function* (target: { id: string; role: string | null }) {
					if (target.role !== SERVER_ADMIN_ROLE) return;
					const [others] = yield* database.query((db) =>
						db
							.select({ value: count() })
							.from(user)
							.where(
								and(
									eq(user.role, SERVER_ADMIN_ROLE),
									ne(user.id, target.id),
									sql`coalesce(${user.banned}, false) = false`,
								),
							),
					);
					if ((others?.value ?? 0) === 0)
						return yield* new Forbidden(localized("lastServerAdmin"));
				},
			);

			const accountDeletionPlan = Effect.fn("ServerAdmin.accountDeletionPlan")(
				function* (userId: string) {
					const rows = yield* database.query((db) =>
						db
							.select({
								id: organization.id,
								name: organization.name,
								role: member.role,
								members: sql<number>`(select count(*) from ${member} as m where m.organization_id = ${organization}.id)::int`,
								otherOwners: sql<number>`(select count(*) from ${member} as m where m.organization_id = ${organization}.id and m.role = 'owner' and m.user_id <> ${userId})::int`,
							})
							.from(member)
							.innerJoin(
								organization,
								eq(organization.id, member.organizationId),
							)
							.where(eq(member.userId, userId))
							.orderBy(organization.name),
					);
					return deletionPlan(rows);
				},
			);

			const banAccount = Effect.fn("ServerAdmin.banAccount")(function* (
				adminId: string,
				userId: string,
				reason: string | null,
			) {
				if (adminId === userId)
					return yield* new Forbidden(localized("cannotBanYourself"));
				const target = yield* findAccount(userId);
				yield* keepAnAdmin(target);
				yield* database.query((db) =>
					db.transaction(async (tx) => {
						await tx
							.update(user)
							.set({
								banned: true,
								banReason: reason?.trim() || null,
								banExpires: null,
							})
							.where(eq(user.id, userId));
						// Signed out everywhere at once. Their API and MCP tokens are
						// refused while the ban lasts (Access).
						await tx.delete(session).where(eq(session.userId, userId));
					}),
				);
			});

			const unbanAccount = Effect.fn("ServerAdmin.unbanAccount")(function* (
				userId: string,
			) {
				yield* findAccount(userId);
				yield* database.query((db) =>
					db
						.update(user)
						.set({ banned: false, banReason: null, banExpires: null })
						.where(eq(user.id, userId)),
				);
			});

			const removeWorkspace = Effect.fn("ServerAdmin.removeWorkspace")(
				function* (organizationId: string) {
					// Project by project, files first (DataLifecycle.deleteProject): a
					// storage failure stops here, with the rest still there to retry.
					const projects = yield* database.query((db) =>
						db
							.select({ id: project.id })
							.from(project)
							.where(eq(project.organizationId, organizationId)),
					);
					for (const p of projects) yield* lifecycle.deleteProject(p.id);
					// Members, invitations, API tokens and AI settings cascade.
					yield* database.query((db) =>
						db.delete(organization).where(eq(organization.id, organizationId)),
					);
				},
			);

			const deleteWorkspace = Effect.fn("ServerAdmin.deleteWorkspace")(
				function* (organizationId: string, confirmName: string) {
					const [row] = yield* database.query((db) =>
						db
							.select({ id: organization.id, name: organization.name })
							.from(organization)
							.where(eq(organization.id, organizationId)),
					);
					if (!row) return yield* new NotFound(localized("workspaceNotFound"));
					if (confirmName.trim() !== row.name)
						return yield* new InvalidInput(
							localized("confirmWorkspaceName", { name: row.name }),
						);
					yield* removeWorkspace(row.id);
				},
			);

			const deleteAccount = Effect.fn("ServerAdmin.deleteAccount")(function* (
				adminId: string,
				userId: string,
				confirmEmail: string,
			) {
				if (adminId === userId)
					return yield* new Forbidden(localized("cannotDeleteYourself"));
				const target = yield* findAccount(userId);
				if (confirmEmail.trim().toLowerCase() !== target.email.toLowerCase())
					return yield* new InvalidInput(
						localized("confirmAccountEmail", { email: target.email }),
					);
				yield* keepAnAdmin(target);
				const plan = yield* accountDeletionPlan(userId);
				if (plan.blocks.length > 0)
					return yield* new InvalidInput(
						localized("accountOwnsSharedWorkspaces", {
							names: plan.blocks.map((w) => w.name).join(", "),
						}),
					);
				for (const workspace of plan.deletes)
					yield* removeWorkspace(workspace.id);
				yield* database.query((db) =>
					db.transaction(async (tx) => {
						// Tokens they created in workspaces that stay: a copy kept by the
						// person must not outlive their account.
						await tx
							.update(apiToken)
							.set({ revokedAt: new Date() })
							.where(
								and(
									eq(apiToken.createdById, userId),
									isNull(apiToken.revokedAt),
								),
							);
						// Sessions, sign-in methods, memberships, invitations they sent,
						// OAuth grants and tokens, notification settings cascade.
						await tx.delete(user).where(eq(user.id, userId));
					}),
				);
				return { workspaces: plan.deletes.length };
			});

			return ServerAdmin.of({
				isAdmin,
				requireAdmin,
				listAccounts,
				listWorkspaces,
				accountDeletionPlan,
				banAccount,
				unbanAccount,
				deleteAccount,
				deleteWorkspace,
			});
		}),
	);
}
