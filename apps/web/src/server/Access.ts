import { createHash, randomBytes } from "node:crypto";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { Context, Effect, Layer } from "effect";
import {
	apiToken,
	member,
	oauthClient,
	oauthConsent,
	oauthGrant,
	project,
	user,
} from "#/db/schema";
import { auth } from "#/lib/auth";
import {
	type AccessGrant,
	allowsProject,
	type Permission,
} from "#/shared/permissions";
import { Database } from "./Database";
import {
	DbError,
	type ErrorKey,
	Forbidden,
	localized,
	NotFound,
	Unauthorized,
} from "./errors";
import { oauthAppGrant, tokenGrant, tokenHashes } from "./grants";

export const TOKEN_PREFIX = "tat_";

export type Principal =
	| {
			readonly kind: "user";
			readonly userId: string;
			readonly name: string;
			readonly organizationIds: ReadonlyArray<string>;
			/**
			 * Set when an app acts for the person (OAuth): what they let it do.
			 * Absent for the person themselves, in the dashboard.
			 */
			readonly grant?: AccessGrant;
	  }
	| {
			readonly kind: "token";
			readonly tokenId: string;
			readonly name: string;
			readonly organizationIds: ReadonlyArray<string>;
			readonly grant: AccessGrant;
	  };

/** Who performed an action, as recorded on issues, comments and activity. */
export type Actor = {
	readonly type: "user" | "agent" | "system";
	readonly id: string | null;
	readonly name: string;
};

export const actorOf = (principal: Principal): Actor =>
	principal.kind === "user"
		? { type: "user", id: principal.userId, name: principal.name }
		: { type: "agent", id: principal.tokenId, name: principal.name };

export const hashToken = (token: string) =>
	createHash("sha256").update(token).digest("hex");

export const generateToken = () => {
	const token = `${TOKEN_PREFIX}${randomBytes(32).toString("base64url")}`;
	return { token, prefix: token.slice(0, 12), hash: hashToken(token) };
};

export const generatePublicKey = () => `pk_${randomBytes(16).toString("hex")}`;

type ProjectRow = typeof project.$inferSelect;

export class Access extends Context.Service<
	Access,
	{
		/**
		 * The signed-in person of the session cookie only. The dashboard's
		 * server functions use it: an API token works with /api/mcp, where its
		 * permissions are enforced, and never as a dashboard session.
		 */
		readonly fromSession: (
			headers: Headers,
		) => Effect.Effect<Principal, Unauthorized | DbError>;
		readonly fromToken: (
			token: string,
		) => Effect.Effect<Principal, Unauthorized | DbError>;
		/** A signed-in person, e.g. from the subject of an OAuth access token. */
		readonly fromUserId: (
			userId: string,
		) => Effect.Effect<Principal, Unauthorized | DbError>;
		/**
		 * The person behind an OAuth access token, as long as they still allow
		 * that app, with what they let it do: disconnecting it or changing its
		 * permissions in Agents & API takes effect at once.
		 */
		readonly fromOAuth: (
			userId: string,
			clientId: string,
		) => Effect.Effect<Principal, Unauthorized | DbError>;
		/**
		 * The project, if the principal can reach it. One outside the choice
		 * made for a token or an app is not found, like a stranger's.
		 */
		readonly requireProject: (
			principal: Principal,
			projectId: string,
		) => Effect.Effect<ProjectRow, NotFound | DbError>;
		/**
		 * Refuses a token or an app without this permission, and anyone who is
		 * neither: people's own rights go through requireOrganization and
		 * requireAdmin, which a permission never replaces.
		 */
		readonly requirePermission: (
			principal: Principal,
			permission: Permission,
		) => Effect.Effect<void, Forbidden>;
		readonly requireOrganization: (
			principal: Principal,
			organizationId: string,
		) => Effect.Effect<void, Forbidden>;
		/** A signed-in owner or admin of the organization; never an API token. */
		readonly requireAdmin: (
			principal: Principal,
			organizationId: string,
			/** What the person is told; "Only owners and admins can do this" by default. */
			key?: ErrorKey,
		) => Effect.Effect<void, Forbidden | DbError>;
	}
>()("tattle/server/Access") {
	static readonly layer = Layer.effect(
		Access,
		Effect.gen(function* () {
			const database = yield* Database;

			const fromToken = Effect.fn("Access.fromToken")(function* (
				token: string,
			) {
				const [row] = yield* database.query((db) =>
					db
						.select()
						.from(apiToken)
						.where(
							and(
								inArray(apiToken.tokenHash, tokenHashes(hashToken(token))),
								isNull(apiToken.revokedAt),
							),
						),
				);
				if (!row) return yield* new Unauthorized(localized("invalidApiToken"));
				yield* database
					.query((db) =>
						db
							.update(apiToken)
							.set({ lastUsedAt: new Date() })
							.where(eq(apiToken.id, row.id)),
					)
					.pipe(Effect.ignore);
				return {
					kind: "token",
					tokenId: row.id,
					name: row.name,
					organizationIds: [row.organizationId],
					grant: tokenGrant(row),
				} satisfies Principal;
			});

			const fromUserId = Effect.fn("Access.fromUserId")(function* (
				userId: string,
			) {
				const [row] = yield* database.query((db) =>
					db
						.select({ id: user.id, name: user.name })
						.from(user)
						.where(eq(user.id, userId)),
				);
				if (!row) return yield* new Unauthorized(localized("unknownUser"));
				const memberships = yield* database.query((db) =>
					db
						.select({ organizationId: member.organizationId })
						.from(member)
						.where(eq(member.userId, row.id)),
				);
				return {
					kind: "user",
					userId: row.id,
					name: row.name,
					organizationIds: memberships.map((m) => m.organizationId),
				} satisfies Principal;
			});

			const fromOAuth = Effect.fn("Access.fromOAuth")(function* (
				userId: string,
				clientId: string,
			) {
				const [consent] = yield* database.query((db) =>
					db
						.select({ id: oauthConsent.id, grant: oauthGrant })
						.from(oauthConsent)
						.innerJoin(
							oauthClient,
							eq(oauthClient.clientId, oauthConsent.clientId),
						)
						.leftJoin(
							oauthGrant,
							and(
								eq(oauthGrant.userId, oauthConsent.userId),
								eq(oauthGrant.clientId, oauthConsent.clientId),
							),
						)
						.where(
							and(
								eq(oauthConsent.userId, userId),
								eq(oauthConsent.clientId, clientId),
								sql`coalesce(${oauthClient.disabled}, false) = false`,
							),
						),
				);
				if (!consent) {
					return yield* new Unauthorized(localized("appDisconnected"));
				}
				const person = yield* fromUserId(userId);
				return {
					...person,
					grant: oauthAppGrant(consent.grant),
				} satisfies Principal;
			});

			const fromSession = Effect.fn("Access.fromSession")(function* (
				headers: Headers,
			) {
				const session = yield* Effect.tryPromise({
					try: () => auth.api.getSession({ headers }),
					catch: (cause) => new DbError({ cause }),
				});
				if (!session) return yield* new Unauthorized(localized("notSignedIn"));

				const memberships = yield* database.query((db) =>
					db
						.select({ organizationId: member.organizationId })
						.from(member)
						.where(eq(member.userId, session.user.id)),
				);
				return {
					kind: "user",
					userId: session.user.id,
					name: session.user.name,
					organizationIds: memberships.map((m) => m.organizationId),
				} satisfies Principal;
			});

			const requireProject = Effect.fn("Access.requireProject")(function* (
				principal: Principal,
				projectId: string,
			) {
				if (
					principal.organizationIds.length === 0 ||
					!allowsProject(principal.grant, projectId)
				) {
					return yield* new NotFound(localized("projectNotFound"));
				}
				const [row] = yield* database.query((db) =>
					db
						.select()
						.from(project)
						.where(
							and(
								eq(project.id, projectId),
								inArray(project.organizationId, [...principal.organizationIds]),
							),
						),
				);
				if (!row) return yield* new NotFound(localized("projectNotFound"));
				return row;
			});

			const requirePermission = (
				principal: Principal,
				permission: Permission,
			) => {
				const granted = principal.grant?.permissions ?? [];
				if (granted.includes(permission)) return Effect.void;
				const readOnly = granted.length === 1 && granted[0] === "read";
				return Effect.fail(
					new Forbidden(
						principal.kind === "token" && readOnly
							? localized("tokenReadOnly")
							: localized("permissionMissing", { permission }),
					),
				);
			};

			const requireOrganization = (
				principal: Principal,
				organizationId: string,
			) =>
				principal.organizationIds.includes(organizationId)
					? Effect.void
					: Effect.fail(new Forbidden(localized("notAMember")));

			const requireAdmin = Effect.fn("Access.requireAdmin")(function* (
				principal: Principal,
				organizationId: string,
				key: ErrorKey = "onlyAdmins",
			) {
				if (principal.kind !== "user")
					return yield* new Forbidden(localized(key));
				const [row] = yield* database.query((db) =>
					db
						.select({ role: member.role })
						.from(member)
						.where(
							and(
								eq(member.organizationId, organizationId),
								eq(member.userId, principal.userId),
							),
						),
				);
				if (!row || !["owner", "admin"].includes(row.role))
					return yield* new Forbidden(localized(key));
			});

			return Access.of({
				fromSession,
				fromToken,
				fromUserId,
				fromOAuth,
				requireProject,
				requirePermission,
				requireOrganization,
				requireAdmin,
			});
		}),
	);
}
