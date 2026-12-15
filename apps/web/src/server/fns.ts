import { randomBytes } from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { getCookie, getRequest, setCookie } from "@tanstack/react-start/server";
import { and, desc, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import { Effect } from "effect";
import * as z from "zod";
import {
	apiToken,
	invitation,
	issue,
	member,
	oauthAccessToken,
	oauthClient,
	oauthConsent,
	oauthGrant,
	oauthRefreshToken,
	organization,
	project,
	report,
	reportMessage,
	user,
	webhookDelivery,
	webhookEndpoint,
} from "#/db/schema";
import {
	DEFAULT_LOCALE,
	LOCALE_PREFERENCES,
	LOCALES,
	type Locale,
	messages,
	normalizeLocale,
} from "#/i18n";
import { auth } from "#/lib/auth";
import { passwordPolicy } from "#/lib/password-policy";
import {
	acceptInvitation,
	announceSetupCode,
	signInvitation,
	signupPolicy,
} from "#/lib/signup";
import { AI_PROVIDERS } from "#/shared/ai";
import {
	ISSUE_SORTS,
	ISSUE_STATUSES,
	WEBHOOK_EVENTS,
	WEBHOOK_FORMATS,
} from "#/shared/issues";
import {
	LABEL_COLORS,
	MAX_LABEL_LENGTH,
	normalizeLabel,
	readLabelColors,
} from "#/shared/labels";
import { NOTIFICATION_TYPES } from "#/shared/notifications";
import {
	type AccessGrant,
	allowsProject,
	DEFAULT_GRANT,
	normalizePermissions,
	PERMISSIONS,
} from "#/shared/permissions";
import { isPortalSlug } from "#/shared/portal-slug";
import {
	compactAppearance,
	readAppearance,
	widgetAppearanceSchema,
} from "#/shared/widget-appearance";
import {
	Access,
	actorOf,
	generatePublicKey,
	generateToken,
	type Principal,
} from "./Access";
import { AiSettings } from "./AiSettings";
import { errorKind } from "./background";
import { Conversations } from "./Conversations";
import { Database } from "./Database";
import { DataLifecycle } from "./DataLifecycle";
import { Duplicates } from "./Duplicates";
import { env } from "./env";
import {
	type DbError,
	type ErrorKey,
	Forbidden,
	InvalidInput,
	localized,
	NotFound,
	violatedConstraint,
} from "./errors";
import { GitHub } from "./GitHub";
import { oauthAppGrant, tokenGrant, tokenGrantColumns } from "./grants";
import { Issues, reporterWroteLast } from "./Issues";
import { requestLocale, visitorLocale } from "./locale";
import { mailEnabled, sendMail } from "./mailer";
import { Notifications } from "./Notifications";
import { Overview } from "./Overview";
import { Portal } from "./Portal";
import { clientIp, limitPortal, limitReporter } from "./rate-limit";
import { generateIdentitySecret } from "./reporter-identity";
import { run as runProgram } from "./runtime";
import { Webhooks } from "./Webhooks";

// Helpers are functions (not top-level values) so the client bundle, where
// handler bodies are stripped, can drop every server import.
// Server functions serve the dashboard: only a signed-in person, never an
// API token (agents go through /api/mcp, which enforces read-only tokens).
const principal = () =>
	Effect.suspend(() =>
		Access.use((access) => access.fromSession(getRequest().headers)),
	);

const withProject = (projectId: string) =>
	Effect.gen(function* () {
		const p = yield* principal();
		const access = yield* Access;
		const row = yield* access.requireProject(p, projectId);
		return { principal: p, project: row };
	});

const slugify = (name: string) =>
	name
		.normalize("NFKD")
		.replace(/[̀-ͯ]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 40) || "project";

const assigneeSchema = z
	.object({ type: z.enum(["user", "agent"]), id: z.string() })
	.nullable();

const grantSchema = z.object({
	permissions: z.array(z.enum(PERMISSIONS)).max(PERMISSIONS.length),
	/** Null: every project, future ones included. A list: those only. */
	projectIds: z.array(z.string().max(200)).max(1000).nullable(),
});

/**
 * A choice from the dashboard, checked: every project named must be in these
 * organizations, so an id from elsewhere is refused, never stored.
 */
const checkedGrant = (
	grant: z.infer<typeof grantSchema>,
	organizationIds: ReadonlyArray<string>,
) =>
	Effect.gen(function* () {
		const projectIds = grant.projectIds && [...new Set(grant.projectIds)];
		if (projectIds && projectIds.length > 0) {
			const reachable = yield* projectIdsOf(organizationIds);
			if (!projectIds.every((id) => reachable.has(id)))
				return yield* new InvalidInput(localized("projectNotFound"));
		}
		return {
			permissions: normalizePermissions(grant.permissions),
			projectIds,
		};
	});

const projectIdsOf = (organizationIds: ReadonlyArray<string>) =>
	Effect.gen(function* () {
		if (organizationIds.length === 0) return new Set<string>();
		const database = yield* Database;
		const rows = yield* database.query((db) =>
			db
				.select({ id: project.id })
				.from(project)
				.where(inArray(project.organizationId, [...organizationIds])),
		);
		return new Set(rows.map((r) => r.id));
	});

/** A stored choice for the dashboard, without the projects deleted since. */
const shownGrant = (grant: AccessGrant, reachable: ReadonlySet<string>) => ({
	permissions: [...grant.permissions],
	projectIds: grant.projectIds?.filter((id) => reachable.has(id)) ?? null,
});

/** The agents that can be assigned this project's issues: they can act on them. */
const assignableAgents = (organizationId: string, projectId: string) =>
	Effect.gen(function* () {
		const database = yield* Database;
		const rows = yield* database.query((db) =>
			db
				.select()
				.from(apiToken)
				.where(
					and(
						eq(apiToken.organizationId, organizationId),
						isNull(apiToken.revokedAt),
					),
				)
				.orderBy(apiToken.name),
		);
		return rows
			.filter((row) => {
				const grant = tokenGrant(row);
				return (
					grant.permissions.includes("triage") &&
					allowsProject(grant, projectId)
				);
			})
			.map((row) => ({ id: row.id, name: row.name }));
	});

// Looks the assignee up in the project's organization, so a name always comes
// from the database and never from the client.
const resolveAssignee = (
	{ id: projectId, organizationId }: { id: string; organizationId: string },
	assignee: z.infer<typeof assigneeSchema> | undefined,
) =>
	Effect.gen(function* () {
		if (assignee === undefined) return undefined;
		if (assignee === null) return null;
		const database = yield* Database;
		if (assignee.type === "user") {
			const [row] = yield* database.query((db) =>
				db
					.select({ id: user.id, name: user.name })
					.from(member)
					.innerJoin(user, eq(user.id, member.userId))
					.where(
						and(
							eq(member.organizationId, organizationId),
							eq(member.userId, assignee.id),
						),
					),
			);
			if (!row) return yield* new InvalidInput(localized("unknownMember"));
			return { type: "user" as const, id: row.id, name: row.name };
		}
		const agents = yield* assignableAgents(organizationId, projectId);
		const row = agents.find((agent) => agent.id === assignee.id);
		if (!row) return yield* new InvalidInput(localized("unknownAgent"));
		return { type: "agent" as const, id: row.id, name: row.name };
	});

/** Dashboard server functions: errors in the signed-in person's language. */
const run: typeof runProgram = (program, options) =>
	runProgram(program, {
		locale: () =>
			requestLocale(getRequest().headers).then((languages) => languages.locale),
		...options,
	});

/** Public pages (portal, thread, unsubscribe): errors in the visitor's language. */
const runPublic: typeof runProgram = (program, options) =>
	runProgram(program, {
		locale: () => visitorLocale(getRequest().headers),
		...options,
	});

// ---------- Session & workspace ----------

export const getSessionFn = createServerFn({ method: "GET" }).handler(
	async () => {
		const session = await auth.api.getSession({
			headers: getRequest().headers,
		});
		return session
			? {
					user: {
						id: session.user.id,
						name: session.user.name,
						email: session.user.email,
					},
				}
			: null;
	},
);

/** The languages of this request: the dashboard's, and a visitor's for public pages. */
export const getLocaleFn = createServerFn({ method: "GET" }).handler(() =>
	requestLocale(getRequest().headers),
);

/** Sets the signed-in person's dashboard language ("auto": their browser's). */
export const setLocalePreferenceFn = createServerFn({ method: "POST" })
	.validator(z.object({ preference: z.enum(LOCALE_PREFERENCES) }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const p = yield* principal();
				if (p.kind !== "user")
					return yield* new Forbidden(localized("onlyPeopleHaveSettings"));
				const database = yield* Database;
				yield* database.query((db) =>
					db
						.update(user)
						.set({
							locale: data.preference === "auto" ? null : data.preference,
						})
						.where(eq(user.id, p.userId)),
				);
				return { ok: true };
			}),
		),
	);

/**
 * An invited person joins the organization from the link they were sent,
 * once signed in with the email it was sent to.
 */
export const acceptInvitationFn = createServerFn({ method: "POST" })
	.validator(z.object({ invite: z.string().max(200) }))
	.handler(async ({ data }) => {
		const session = await auth.api.getSession({
			headers: getRequest().headers,
		});
		if (!session) return { joined: false };
		const joined = await acceptInvitation(
			session.user.id,
			session.user.email,
			data.invite,
		);
		return { joined };
	});

/** Tells the login page whether to offer account creation. */
export const getSignupStateFn = createServerFn({ method: "GET" })
	.validator(
		z.object({
			email: z.string().optional(),
			invite: z.string().max(200).optional(),
		}),
	)
	.handler(async ({ data }) => {
		const policy = await signupPolicy(data.email, data.invite);
		if (policy.firstUser) announceSetupCode();
		return {
			firstUser: policy.firstUser,
			open: policy.open,
			allowed: policy.allowed,
			canResetPassword: mailEnabled(),
			minPasswordLength: passwordPolicy().minLength,
		};
	});

export const getWorkspaceFn = createServerFn({ method: "GET" }).handler(() =>
	run(
		Effect.gen(function* () {
			const p: Principal = yield* principal();
			const database = yield* Database;
			const baseUrl = env.baseUrl;
			const build = env.build;
			if (p.organizationIds.length === 0)
				return { baseUrl, build, organizations: [], projects: [] };
			const [organizations, projects] = yield* Effect.all([
				database.query((db) =>
					db
						.select({
							id: organization.id,
							name: organization.name,
							slug: organization.slug,
						})
						.from(organization)
						.where(inArray(organization.id, [...p.organizationIds])),
				),
				database.query((db) =>
					db
						.select({
							id: project.id,
							name: project.name,
							slug: project.slug,
							organizationId: project.organizationId,
							// Qualified by hand: drizzle writes bare column names in a
							// one-table select, so "project_id" = "id" read both from issue.
							triageCount: sql<number>`(select count(*) from ${issue} where ${issue}.project_id = ${project}.id and ${issue}.status = 'triage' and ${issue}.archived_at is null)::int`,
							// Conversations waiting for the team: the To answer queue.
							awaitingCount: sql<number>`(select count(*) from ${reportMessage} as m inner join ${report} as r on r.id = m.report_id inner join ${issue} as i on i.id = r.issue_id where r.project_id = ${project}.id and i.archived_at is null and ${reporterWroteLast("m")})::int`,
							labelColors: project.labelColors,
						})
						.from(project)
						.where(inArray(project.organizationId, [...p.organizationIds]))
						.orderBy(project.createdAt),
				),
			]);
			return {
				baseUrl,
				build,
				organizations,
				projects: projects.map((row) => ({
					...row,
					labelColors: readLabelColors(row.labelColors),
				})),
			};
		}),
	),
);

export const createProjectFn = createServerFn({ method: "POST" })
	.validator(
		z.object({ organizationId: z.string(), name: z.string().min(1).max(80) }),
	)
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const p = yield* principal();
				const access = yield* Access;
				yield* access.requireOrganization(p, data.organizationId);
				const database = yield* Database;
				const base = slugify(data.name);
				const existing = yield* database.query((db) =>
					db
						.select({ slug: project.slug })
						.from(project)
						.where(eq(project.organizationId, data.organizationId)),
				);
				const taken = new Set(existing.map((e) => e.slug));
				let slug = base;
				for (let i = 2; taken.has(slug); i++) slug = `${base}-${i}`;
				const [row] = yield* database.query((db) =>
					db
						.insert(project)
						.values({
							organizationId: data.organizationId,
							name: data.name.trim(),
							slug,
							publicKey: generatePublicKey(),
						})
						.returning({ id: project.id }),
				);
				if (!row)
					return yield* new InvalidInput(localized("projectNotCreated"));
				return row;
			}),
		),
	);

export const getProjectFn = createServerFn({ method: "GET" })
	.validator(z.object({ projectId: z.string() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const { project: row } = yield* withProject(data.projectId);
				const issues = yield* Issues;
				const counts = yield* issues.counts(row.id);
				const canManage = yield* isProjectAdmin(row.organizationId);
				return {
					id: row.id,
					name: row.name,
					slug: row.slug,
					organizationId: row.organizationId,
					publicKey: row.publicKey,
					allowedOrigins: row.allowedOrigins,
					portalEnabled: row.portalEnabled,
					portalSlug: row.portalSlug,
					chatLocale: normalizeLocale(row.chatLocale) ?? DEFAULT_LOCALE,
					// Settings → Widget; {} while the project keeps the defaults.
					widgetAppearance: readAppearance(row.widgetAppearance),
					// The secret itself: getIdentitySettingsFn, for admins only.
					identityVerification: row.identitySecret !== null,
					// Owners and admins change the project's settings and delete
					// its data; members triage, comment and answer.
					canManage,
					counts,
				};
			}),
		),
	);

/**
 * How far the widget's installation went, from the project's own data: the
 * settings check off its steps with it. The first report is the oldest one
 * still kept; the settings ask again while they wait for it.
 */
export const getInstallStateFn = createServerFn({ method: "GET" })
	.validator(z.object({ projectId: z.string() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const { project: row } = yield* withProject(data.projectId);
				const database = yield* Database;
				const [first] = yield* database.query((db) =>
					db
						.select({
							createdAt: report.createdAt,
							origin: report.origin,
							sdk: report.sdk,
							number: issue.number,
						})
						.from(report)
						.leftJoin(issue, eq(issue.id, report.issueId))
						.where(eq(report.projectId, row.id))
						.orderBy(report.createdAt)
						.limit(1),
				);
				return {
					allowedOrigins: row.allowedOrigins,
					firstReport: first
						? {
								at: first.createdAt.toISOString(),
								origin: first.origin,
								sdk: first.sdk?.name ?? null,
								issueNumber: first.number,
							}
						: null,
				};
			}),
		),
	);

export const getOverviewFn = createServerFn({ method: "GET" })
	.validator(z.object({ projectId: z.string() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const p = yield* principal();
				const overview = yield* Overview;
				return yield* overview.get(p, data.projectId);
			}),
		),
	);

export const updateProjectFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			projectId: z.string(),
			name: z.string().min(1).max(80).optional(),
			allowedOrigins: z.array(z.string()).optional(),
			portalEnabled: z.boolean().optional(),
			portalSlug: z.string().optional(),
			// The language of the project's Discord and Slack messages.
			chatLocale: z.enum(LOCALES).optional(),
			// The widget's look; null puts back the defaults.
			widgetAppearance: widgetAppearanceSchema.nullable().optional(),
		}),
	)
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				// Which sites may send reports, and the public page: project
				// settings, like identity and webhooks.
				yield* requireProjectAdmin(data.projectId);
				const portalSlug = data.portalSlug?.trim().toLowerCase();
				if (portalSlug !== undefined && !isPortalSlug(portalSlug)) {
					return yield* new InvalidInput(localized("invalidPortalSlug"));
				}
				const origins = data.allowedOrigins
					?.map((o) => o.trim().replace(/\/$/, ""))
					.filter(Boolean);
				for (const origin of origins ?? []) {
					if (origin !== "*" && !/^https?:\/\/[^/\s]+$/.test(origin)) {
						return yield* new InvalidInput(
							localized("invalidOrigin", { origin }),
						);
					}
				}
				const database = yield* Database;
				yield* database
					.query((db) =>
						db
							.update(project)
							.set({
								name: data.name?.trim(),
								allowedOrigins: origins,
								portalEnabled: data.portalEnabled,
								portalSlug,
								chatLocale: data.chatLocale,
								widgetAppearance:
									data.widgetAppearance === undefined
										? undefined
										: data.widgetAppearance &&
											compactAppearance(data.widgetAppearance),
							})
							.where(eq(project.id, data.projectId)),
					)
					.pipe(
						Effect.catchTag(
							"DbError",
							(error): Effect.Effect<never, InvalidInput | DbError> =>
								violatedConstraint(error) === "project_portal_slug_unique"
									? Effect.fail(new InvalidInput(localized("portalSlugTaken")))
									: Effect.fail(error),
						),
					);
				return { ok: true };
			}),
		),
	);

/**
 * Everyone sees whether identity verification is on; only owners and admins
 * see the secret, which signs any end user's identity.
 */
export const getIdentitySettingsFn = createServerFn({ method: "GET" })
	.validator(z.object({ projectId: z.string() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const { project: row } = yield* withProject(data.projectId);
				const canManage = yield* isProjectAdmin(row.organizationId);
				return {
					enabled: row.identitySecret !== null,
					secret: canManage ? row.identitySecret : null,
					canManage,
				};
			}),
		),
	);

/**
 * Turns identity verification on (with a new secret), rotates the secret, or
 * turns it off. While off, the widget shows reporters every report sent from
 * their device, including those once sent under a verified identity.
 * Owners and admins only.
 */
export const setIdentityVerificationFn = createServerFn({ method: "POST" })
	.validator(z.object({ projectId: z.string(), enabled: z.boolean() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				yield* requireProjectAdmin(data.projectId);
				const database = yield* Database;
				const identitySecret = data.enabled ? generateIdentitySecret() : null;
				yield* database.query((db) =>
					db
						.update(project)
						.set({ identitySecret })
						.where(eq(project.id, data.projectId)),
				);
				return { identitySecret };
			}),
		),
	);

// ---------- Issues ----------

const statusSchema = z.enum(ISSUE_STATUSES);

export const listIssuesFn = createServerFn({ method: "GET" })
	.validator(
		z.object({
			projectId: z.string(),
			statuses: z.array(statusSchema).optional(),
			type: z.enum(["bug", "feature"]).optional(),
			query: z.string().optional(),
			release: z.string().max(100).optional(),
			limit: z.number().int().min(1).max(200).optional(),
			oldestFirst: z.boolean().optional(),
			sort: z.enum(ISSUE_SORTS).optional(),
			priorities: z.array(z.number().int().min(0).max(4)).max(5).optional(),
			labels: z.array(z.string().max(100)).max(20).optional(),
			assignee: z
				.object({ type: z.enum(["user", "agent"]), id: z.string().max(200) })
				.nullable()
				.optional(),
			/** The Archived view: archived issues only. */
			archived: z.boolean().optional(),
		}),
	)
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				yield* withProject(data.projectId);
				const issues = yield* Issues;
				return yield* issues.list({
					...data,
					limit: data.limit ?? 200,
					withSignals: true,
					archived: data.archived ? "only" : "exclude",
				});
			}),
		),
	);

/** The To answer queue: conversations whose last message is the reporter's. */
export const listAwaitingRepliesFn = createServerFn({ method: "GET" })
	.validator(z.object({ projectId: z.string() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				yield* withProject(data.projectId);
				const issues = yield* Issues;
				return yield* issues.awaitingReplies(data.projectId);
			}),
		),
	);

export const listReleasesFn = createServerFn({ method: "GET" })
	.validator(z.object({ projectId: z.string() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				yield* withProject(data.projectId);
				const issues = yield* Issues;
				return yield* issues.releases(data.projectId);
			}),
		),
	);

export const getIssueFn = createServerFn({ method: "GET" })
	.validator(z.object({ projectId: z.string(), number: z.number().int() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				yield* withProject(data.projectId);
				const issues = yield* Issues;
				return yield* issues.get(data.projectId, data.number);
			}),
		),
	);

export const updateIssueFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			projectId: z.string(),
			number: z.number().int(),
			title: z.string().optional(),
			description: z.string().optional(),
			status: statusSchema.exclude(["duplicate"]).optional(),
			priority: z.number().int().min(0).max(4).optional(),
			labels: z.array(z.string()).optional(),
			assignee: assigneeSchema.optional(),
			prUrl: z.string().url().nullable().optional(),
		}),
	)
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const { principal: p, project: row } = yield* withProject(
					data.projectId,
				);
				const issues = yield* Issues;
				const assignee = yield* resolveAssignee(row, data.assignee);
				return yield* issues.update(
					data.projectId,
					data.number,
					{
						title: data.title,
						description: data.description,
						status: data.status,
						priority: data.priority,
						labels: data.labels,
						assignee,
						prUrl: data.prUrl,
					},
					actorOf(p),
				);
			}),
		),
	);

/** Any member may: nothing is deleted, and unarchiving puts it back. */
export const setIssueArchivedFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			projectId: z.string(),
			number: z.number().int(),
			archived: z.boolean(),
		}),
	)
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const { principal: p } = yield* withProject(data.projectId);
				const issues = yield* Issues;
				return yield* issues.setArchived(
					data.projectId,
					data.number,
					data.archived,
					actorOf(p),
				);
			}),
		),
	);

export const addCommentFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			projectId: z.string(),
			number: z.number().int(),
			body: z.string().min(1),
		}),
	)
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const { principal: p } = yield* withProject(data.projectId);
				const issues = yield* Issues;
				return yield* issues.addComment(
					data.projectId,
					data.number,
					data.body,
					actorOf(p),
				);
			}),
		),
	);

/** A message the reporter sees, in the widget and by email. */
export const replyToReporterFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			projectId: z.string(),
			reportId: z.string(),
			body: z.string().min(1).max(5000),
		}),
	)
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const { principal: p } = yield* withProject(data.projectId);
				const conversations = yield* Conversations;
				return yield* conversations.reply(
					data.projectId,
					data.reportId,
					data.body,
					actorOf(p),
				);
			}),
		),
	);

export const markDuplicateFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			projectId: z.string(),
			number: z.number().int(),
			duplicateOf: z.number().int(),
		}),
	)
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const { principal: p } = yield* withProject(data.projectId);
				const issues = yield* Issues;
				return yield* issues.markDuplicate(
					data.projectId,
					data.number,
					data.duplicateOf,
					actorOf(p),
				);
			}),
		),
	);

export const createIssueFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			projectId: z.string(),
			type: z.enum(["bug", "feature"]),
			title: z.string().min(1).max(200),
			description: z.string().max(20_000).optional(),
			status: statusSchema.exclude(["duplicate"]).optional(),
			priority: z.number().int().min(0).max(4).optional(),
			labels: z.array(z.string()).optional(),
			assignee: assigneeSchema.optional(),
		}),
	)
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const { principal: p, project: row } = yield* withProject(
					data.projectId,
				);
				const issues = yield* Issues;
				const actor = actorOf(p);
				// Checked first: an unknown assignee must not leave an issue
				// behind that a retry would create again.
				const assignee = yield* resolveAssignee(row, data.assignee);
				const created = yield* issues.create(data.projectId, data, actor);
				if (!assignee) return created;
				return yield* issues.update(
					data.projectId,
					created.number,
					{ assignee },
					actor,
				);
			}),
		),
	);

export const searchIssuesFn = createServerFn({ method: "GET" })
	.validator(
		z.object({
			projectId: z.string(),
			query: z.string(),
			exclude: z.number().int().optional(),
		}),
	)
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				yield* withProject(data.projectId);
				const issues = yield* Issues;
				const asNumber = Number(data.query.replace(/^#/, ""));
				const results =
					Number.isInteger(asNumber) && asNumber > 0
						? yield* issues.get(data.projectId, asNumber).pipe(
								Effect.map((detail) => [detail.issue]),
								Effect.catchTag("NotFound", () => Effect.succeed([])),
							)
						: yield* issues.search(data.projectId, data.query, 8);
				return results.filter(
					(i) => i.number !== data.exclude && i.status !== "duplicate",
				);
			}),
		),
	);

export const listAssigneesFn = createServerFn({ method: "GET" })
	.validator(z.object({ projectId: z.string() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const { principal: p, project: row } = yield* withProject(
					data.projectId,
				);
				const database = yield* Database;
				const [members, agents] = yield* Effect.all([
					database.query((db) =>
						db
							.select({ id: user.id, name: user.name, email: user.email })
							.from(member)
							.innerJoin(user, eq(user.id, member.userId))
							.where(eq(member.organizationId, row.organizationId))
							.orderBy(user.name),
					),
					assignableAgents(row.organizationId, row.id),
				]);
				return {
					me: p.kind === "user" ? p.userId : null,
					members,
					agents,
				};
			}),
		),
	);

// ---------- Labels ----------

/** The project's labels in use, the most used first: the picker's choices. */
export const listLabelsFn = createServerFn({ method: "GET" })
	.validator(z.object({ projectId: z.string() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const { project: row } = yield* withProject(data.projectId);
				const database = yield* Database;
				const used = yield* database.query((db) =>
					db
						.select({
							label: sql<string>`l.label`,
							count: sql<number>`count(*)::int`,
						})
						.from(
							sql`${issue} cross join lateral unnest(${issue.labels}) as l(label)`,
						)
						.where(eq(issue.projectId, row.id))
						.groupBy(sql`l.label`)
						.orderBy(sql`count(*) desc`, sql`l.label`)
						.limit(200),
				);
				return used.map((u) => u.label);
			}),
		),
	);

/**
 * Sets the colour of one of the project's labels, a new one or one in use.
 * Every member may: labels are part of triage.
 */
export const setLabelColorFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			projectId: z.string(),
			label: z.string().trim().min(1).max(MAX_LABEL_LENGTH),
			color: z.enum(LABEL_COLORS),
		}),
	)
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const { project: row } = yield* withProject(data.projectId);
				const database = yield* Database;
				const label = normalizeLabel(data.label);
				yield* database.query((db) =>
					db
						.update(project)
						.set({
							labelColors: sql`${project.labelColors} || jsonb_build_object(${label}::text, ${data.color}::text)`,
						})
						.where(eq(project.id, row.id)),
				);
				return { label, color: data.color };
			}),
		),
	);

// ---------- Duplicate suggestions ----------

const issueRef = z.object({ projectId: z.string(), number: z.number().int() });

/** Looks again for a duplicate of one issue, with the AI when it is on. */
export const findDuplicatesFn = createServerFn({ method: "POST" })
	.validator(issueRef)
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				yield* withProject(data.projectId);
				const duplicates = yield* Duplicates;
				return yield* duplicates.find(data.projectId, data.number);
			}),
		),
	);

export const dismissDuplicateFn = createServerFn({ method: "POST" })
	.validator(issueRef)
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const { principal: p } = yield* withProject(data.projectId);
				const duplicates = yield* Duplicates;
				yield* duplicates.dismiss(data.projectId, data.number, actorOf(p));
			}),
		),
	);

// ---------- Workspace AI ----------

const aiSettingsInput = z.object({
	organizationId: z.string(),
	provider: z.enum(AI_PROVIDERS),
	baseUrl: z.string().max(500).optional(),
	model: z.string().max(200).optional(),
	apiKey: z.string().max(500).optional(),
});

// None of these return the key: AiSettings builds its view field by field.
export const getAiSettingsFn = createServerFn({ method: "GET" })
	.validator(z.object({ organizationId: z.string() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const p = yield* principal();
				return yield* (yield* AiSettings).view(p, data.organizationId);
			}),
		),
	);

export const saveAiSettingsFn = createServerFn({ method: "POST" })
	.validator(aiSettingsInput.extend({ enabled: z.boolean() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const p = yield* principal();
				const { organizationId, ...input } = data;
				return yield* (yield* AiSettings).save(p, organizationId, input);
			}),
		),
	);

export const testAiSettingsFn = createServerFn({ method: "POST" })
	.validator(aiSettingsInput)
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const p = yield* principal();
				const { organizationId, ...input } = data;
				return yield* (yield* AiSettings).test(p, organizationId, input);
			}),
		),
	);

export const removeAiSettingsFn = createServerFn({ method: "POST" })
	.validator(z.object({ organizationId: z.string() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const p = yield* principal();
				yield* (yield* AiSettings).remove(p, data.organizationId);
			}),
		),
	);

// ---------- Members and invitations ----------

/** A signed-in owner or admin of the organization (403 otherwise). */
const requireAdmin = (organizationId: string, key: ErrorKey = "onlyAdmins") =>
	Effect.gen(function* () {
		const p = yield* principal();
		yield* (yield* Access).requireAdmin(p, organizationId, key);
		if (p.kind !== "user") return yield* new Forbidden(localized(key));
		return p;
	});

export const listMembersFn = createServerFn({ method: "GET" })
	.validator(z.object({ organizationId: z.string() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const p = yield* principal();
				yield* (yield* Access).requireOrganization(p, data.organizationId);
				const database = yield* Database;
				const [members, invites] = yield* Effect.all([
					database.query((db) =>
						db
							.select({
								id: member.id,
								userId: user.id,
								name: user.name,
								email: user.email,
								role: member.role,
								createdAt: member.createdAt,
							})
							.from(member)
							.innerJoin(user, eq(user.id, member.userId))
							.where(eq(member.organizationId, data.organizationId))
							.orderBy(member.createdAt),
					),
					database.query((db) =>
						db
							.select()
							.from(invitation)
							.where(
								and(
									eq(invitation.organizationId, data.organizationId),
									eq(invitation.status, "pending"),
								),
							)
							.orderBy(desc(invitation.createdAt)),
					),
				]);
				const myRole = members.find(
					(m) => p.kind === "user" && m.userId === p.userId,
				)?.role;
				return {
					canManage: myRole === "owner" || myRole === "admin",
					members: members.map((m) => ({
						...m,
						createdAt: m.createdAt.toISOString(),
					})),
					invitations: invites.map((i) => ({
						id: i.id,
						email: i.email,
						role: i.role ?? "member",
						expiresAt: i.expiresAt.toISOString(),
					})),
				};
			}),
		),
	);

/** The link an invitation is accepted from: signed, so only its id is needed. */
const invitationLink = (email: string, invitationId: string) =>
	`${env.baseUrl}/login?email=${encodeURIComponent(email)}&invite=${signInvitation(invitationId)}`;

export const inviteMemberFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			organizationId: z.string(),
			// Trimmed before it is checked: a pasted address often ends in a space.
			email: z.string().trim().email(),
			role: z.enum(["member", "admin"]),
		}),
	)
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const p = yield* requireAdmin(data.organizationId, "onlyAdminsInvite");
				const database = yield* Database;
				const email = data.email.trim().toLowerCase();
				const invitationId = crypto.randomUUID();
				yield* database.query((db) =>
					db.insert(invitation).values({
						id: invitationId,
						organizationId: data.organizationId,
						email,
						role: data.role,
						status: "pending",
						expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000),
						inviterId: p.userId,
					}),
				);
				const link = invitationLink(email, invitationId);
				const [org] = yield* database.query((db) =>
					db
						.select({ name: organization.name })
						.from(organization)
						.where(eq(organization.id, data.organizationId)),
				);
				// In the inviter's language: the invited person has no account yet.
				const { locale } = yield* Effect.promise(() =>
					requestLocale(getRequest().headers),
				);
				const { emails } = messages(locale);
				const workspace = org?.name ?? emails.invitation.workspaceFallback;
				const emailed = yield* Effect.tryPromise({
					try: () =>
						sendMail({
							to: email,
							locale,
							subject: emails.invitation.subject({
								inviter: p.name,
								workspace,
							}),
							text: emails.invitation.text({
								inviter: p.name,
								workspace,
								email,
							}),
							action: { label: emails.invitation.action, url: link },
						}),
					catch: (cause) => cause,
				}).pipe(
					Effect.tapError((cause) =>
						Effect.logError(`Invitation email failed: ${errorKind(cause)}`),
					),
					Effect.orElseSucceed(() => false),
				);
				return { link, emailed };
			}),
		),
	);

/**
 * The link of an invitation still waiting, for an admin who lost it (no
 * SMTP, or the email never arrived). The same link as the one created: the
 * token is derived from the invitation's id with the server's secret.
 */
export const getInvitationLinkFn = createServerFn({ method: "POST" })
	.validator(z.object({ organizationId: z.string(), invitationId: z.string() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				yield* requireAdmin(data.organizationId, "onlyAdminsInvite");
				const database = yield* Database;
				const [row] = yield* database.query((db) =>
					db
						.select({ id: invitation.id, email: invitation.email })
						.from(invitation)
						.where(
							and(
								eq(invitation.id, data.invitationId),
								eq(invitation.organizationId, data.organizationId),
								eq(invitation.status, "pending"),
								gt(invitation.expiresAt, new Date()),
							),
						),
				);
				if (!row) return yield* new NotFound(localized("invitationGone"));
				return { email: row.email, link: invitationLink(row.email, row.id) };
			}),
		),
	);

export const revokeInvitationFn = createServerFn({ method: "POST" })
	.validator(z.object({ organizationId: z.string(), invitationId: z.string() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				yield* requireAdmin(data.organizationId, "onlyAdminsInvite");
				const database = yield* Database;
				yield* database.query((db) =>
					db
						.update(invitation)
						.set({ status: "canceled" })
						.where(
							and(
								eq(invitation.id, data.invitationId),
								eq(invitation.organizationId, data.organizationId),
							),
						),
				);
				return { ok: true };
			}),
		),
	);

// ---------- API tokens (organization level) ----------

export const listTokensFn = createServerFn({ method: "GET" })
	.validator(z.object({ organizationId: z.string() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const p = yield* principal();
				yield* (yield* Access).requireOrganization(p, data.organizationId);
				const isAdmin = yield* isProjectAdmin(data.organizationId);
				const database = yield* Database;
				const rows = yield* database.query((db) =>
					db
						.select()
						.from(apiToken)
						.where(
							and(
								eq(apiToken.organizationId, data.organizationId),
								isNull(apiToken.revokedAt),
							),
						)
						.orderBy(desc(apiToken.createdAt)),
				);
				const projects = yield* projectIdsOf([data.organizationId]);
				return rows.map((r) => ({
					id: r.id,
					name: r.name,
					prefix: r.prefix,
					...shownGrant(tokenGrant(r), projects),
					lastUsedAt: r.lastUsedAt?.toISOString() ?? null,
					createdAt: r.createdAt.toISOString(),
					// Your own tokens, or anyone's for owners and admins: to revoke
					// them and to change what they may do.
					canRevoke:
						isAdmin || (p.kind === "user" && r.createdById === p.userId),
				}));
			}),
		),
	);

export const createTokenFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			organizationId: z.string(),
			name: z.string().min(1).max(60),
			...grantSchema.shape,
		}),
	)
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const p = yield* principal();
				if (p.kind !== "user")
					return yield* new InvalidInput(localized("onlyMembersCreateTokens"));
				yield* (yield* Access).requireOrganization(p, data.organizationId);
				const grant = yield* checkedGrant(data, [data.organizationId]);
				if (grant.permissions.includes("delete"))
					yield* requireAdmin(data.organizationId, "onlyAdminsGrantDelete");
				const database = yield* Database;
				const generated = generateToken();
				yield* database.query((db) =>
					db.insert(apiToken).values({
						organizationId: data.organizationId,
						name: data.name.trim(),
						prefix: generated.prefix,
						...tokenGrantColumns(grant, generated.hash),
						createdById: p.userId,
					}),
				);
				// Shown once; only the hash is stored.
				return { token: generated.token };
			}),
		),
	);

/** Changes what a token may do, from its next request on. The token stays the same. */
export const updateTokenFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			organizationId: z.string(),
			tokenId: z.string(),
			...grantSchema.shape,
		}),
	)
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const p = yield* principal();
				yield* (yield* Access).requireOrganization(p, data.organizationId);
				const database = yield* Database;
				const live = and(
					eq(apiToken.id, data.tokenId),
					eq(apiToken.organizationId, data.organizationId),
					isNull(apiToken.revokedAt),
				);
				const [token] = yield* database.query((db) =>
					db
						.select({ createdById: apiToken.createdById })
						.from(apiToken)
						.where(live),
				);
				if (!token) return yield* new NotFound(localized("unknownAgent"));
				// The same rule as revoking: your own, or anyone's for admins.
				if (p.kind !== "user" || token.createdById !== p.userId)
					yield* requireAdmin(data.organizationId, "onlyAdminsEditToken");
				const grant = yield* checkedGrant(data, [data.organizationId]);
				if (grant.permissions.includes("delete"))
					yield* requireAdmin(data.organizationId, "onlyAdminsGrantDelete");
				yield* database.query((db) =>
					db.update(apiToken).set(tokenGrantColumns(grant)).where(live),
				);
				return { ok: true };
			}),
		),
	);

export const revokeTokenFn = createServerFn({ method: "POST" })
	.validator(z.object({ organizationId: z.string(), tokenId: z.string() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const p = yield* principal();
				yield* (yield* Access).requireOrganization(p, data.organizationId);
				const database = yield* Database;
				const [token] = yield* database.query((db) =>
					db
						.select({ createdById: apiToken.createdById })
						.from(apiToken)
						.where(
							and(
								eq(apiToken.id, data.tokenId),
								eq(apiToken.organizationId, data.organizationId),
							),
						),
				);
				if (!token) return { ok: true };
				// Members revoke their own tokens; someone else's cuts off an
				// agent they do not run, which is for owners and admins.
				if (p.kind !== "user" || token.createdById !== p.userId) {
					yield* requireAdmin(data.organizationId, "onlyAdminsRevokeToken");
				}
				yield* database.query((db) =>
					db
						.update(apiToken)
						.set({ revokedAt: new Date() })
						.where(
							and(
								eq(apiToken.id, data.tokenId),
								eq(apiToken.organizationId, data.organizationId),
							),
						),
				);
				return { ok: true };
			}),
		),
	);

// ---------- Webhooks ----------

/** The scheme and host only: what a member sees of an endpoint's URL. */
const maskUrl = (url: string) => {
	try {
		return `${new URL(url).origin}/…`;
	} catch {
		return "…";
	}
};

export const listWebhooksFn = createServerFn({ method: "GET" })
	.validator(z.object({ projectId: z.string() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const { project: row } = yield* withProject(data.projectId);
				// Signing secrets and URLs (a Slack or Discord URL is a secret
				// too) are for owners and admins, who manage the endpoints.
				const canManage = yield* isProjectAdmin(row.organizationId);
				const database = yield* Database;
				const endpoints = yield* database.query((db) =>
					db
						.select()
						.from(webhookEndpoint)
						.where(eq(webhookEndpoint.projectId, data.projectId))
						.orderBy(webhookEndpoint.createdAt),
				);
				const deliveries =
					endpoints.length === 0
						? []
						: yield* database.query((db) =>
								db
									.select()
									.from(webhookDelivery)
									.where(
										inArray(
											webhookDelivery.endpointId,
											endpoints.map((e) => e.id),
										),
									)
									.orderBy(desc(webhookDelivery.createdAt))
									.limit(20),
							);
				return {
					canManage,
					events: WEBHOOK_EVENTS,
					endpoints: endpoints.map((e) => ({
						id: e.id,
						url: canManage ? e.url : maskUrl(e.url),
						format: e.format,
						secret: canManage ? e.secret : null,
						events: e.events,
						active: e.active,
					})),
					deliveries: deliveries.map((d) => ({
						id: d.id,
						endpointId: d.endpointId,
						event: d.event,
						status: d.status,
						attempts: d.attempts,
						responseStatus: d.responseStatus,
						lastError: d.lastError,
						createdAt: d.createdAt.toISOString(),
					})),
				};
			}),
		),
	);

export const createWebhookFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			projectId: z.string(),
			url: z.string().url(),
			events: z.array(z.enum(WEBHOOK_EVENTS)),
			format: z.enum(WEBHOOK_FORMATS).default("json"),
		}),
	)
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				yield* requireProjectAdmin(data.projectId);
				const { projectId, ...input } = data;
				return yield* (yield* Webhooks).create(projectId, input);
			}),
		),
	);

export const deleteWebhookFn = createServerFn({ method: "POST" })
	.validator(z.object({ projectId: z.string(), endpointId: z.string() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				yield* requireProjectAdmin(data.projectId);
				const database = yield* Database;
				yield* database.query((db) =>
					db
						.delete(webhookEndpoint)
						.where(
							and(
								eq(webhookEndpoint.id, data.endpointId),
								eq(webhookEndpoint.projectId, data.projectId),
							),
						),
				);
				return { ok: true };
			}),
		),
	);

export const pingWebhookFn = createServerFn({ method: "POST" })
	.validator(z.object({ projectId: z.string(), endpointId: z.string() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				yield* withProject(data.projectId);
				const webhooks = yield* Webhooks;
				return yield* webhooks.ping(data.projectId, data.endpointId);
			}),
		),
	);

// ---------- Deleting data ----------

const requireProjectAdmin = (projectId: string) =>
	Effect.gen(function* () {
		const { project: row } = yield* withProject(projectId);
		yield* requireAdmin(row.organizationId);
		return row;
	});

// ---------- GitHub: merged pull requests move issues to Done ----------

const isProjectAdmin = (organizationId: string) =>
	requireAdmin(organizationId).pipe(
		Effect.as(true),
		Effect.catchTag("Forbidden", () => Effect.succeed(false)),
	);

/** Everyone sees whether it is on; only owners and admins see the secret. */
export const getGithubSettingsFn = createServerFn({ method: "GET" })
	.validator(z.object({ projectId: z.string() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const { project: row } = yield* withProject(data.projectId);
				const canManage = yield* isProjectAdmin(row.organizationId);
				const settings = yield* (yield* GitHub).settings(row.id);
				return {
					...settings,
					secret: canManage ? settings.secret : null,
					canManage,
				};
			}),
		),
	);

export const setGithubEnabledFn = createServerFn({ method: "POST" })
	.validator(z.object({ projectId: z.string(), enabled: z.boolean() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const row = yield* requireProjectAdmin(data.projectId);
				yield* (yield* GitHub).setEnabled(row.id, data.enabled);
				return { ok: true };
			}),
		),
	);

export const regenerateGithubSecretFn = createServerFn({ method: "POST" })
	.validator(z.object({ projectId: z.string() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const row = yield* requireProjectAdmin(data.projectId);
				yield* (yield* GitHub).regenerateSecret(row.id);
				return { ok: true };
			}),
		),
	);

export const deleteProjectFn = createServerFn({ method: "POST" })
	.validator(z.object({ projectId: z.string(), confirmName: z.string() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const row = yield* requireProjectAdmin(data.projectId);
				if (data.confirmName.trim() !== row.name) {
					return yield* new InvalidInput(
						localized("confirmProjectName", { name: row.name }),
					);
				}
				const lifecycle = yield* DataLifecycle;
				yield* lifecycle.deleteProject(row.id);
				return { ok: true };
			}),
		),
	);

export const deleteReportFn = createServerFn({ method: "POST" })
	.validator(z.object({ projectId: z.string(), reportId: z.string() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				// Deleting cannot be undone (screenshots included): owners and
				// admins only. Members decline or merge instead.
				const { principal: p } = yield* withProject(data.projectId);
				yield* requireProjectAdmin(data.projectId);
				const lifecycle = yield* DataLifecycle;
				yield* lifecycle.deleteReport(
					data.projectId,
					data.reportId,
					actorOf(p),
				);
				return { ok: true };
			}),
		),
	);

export const deleteIssueFn = createServerFn({ method: "POST" })
	.validator(z.object({ projectId: z.string(), number: z.number().int() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				// Like a report: cannot be undone, so owners and admins only.
				yield* requireProjectAdmin(data.projectId);
				const lifecycle = yield* DataLifecycle;
				yield* lifecycle.deleteIssue(data.projectId, data.number);
				return { ok: true };
			}),
		),
	);

// ---------- Personal data (GDPR access and erasure) ----------

const personQuery = z.object({
	organizationId: z.string(),
	query: z.string().trim().min(1).max(320),
});

export const getPrivacySettingsFn = createServerFn({ method: "GET" }).handler(
	() => {
		const days = Number(process.env.REPORT_RETENTION_DAYS);
		return { retentionDays: Number.isInteger(days) && days > 0 ? days : null };
	},
);

export const findReporterFn = createServerFn({ method: "GET" })
	.validator(personQuery)
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const p = yield* principal();
				yield* (yield* Access).requireOrganization(p, data.organizationId);
				const lifecycle = yield* DataLifecycle;
				return yield* lifecycle.findReporter(data.organizationId, data.query);
			}),
		),
	);

export const exportReporterFn = createServerFn({ method: "POST" })
	.validator(personQuery)
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				yield* requireAdmin(data.organizationId);
				const lifecycle = yield* DataLifecycle;
				const exported = yield* lifecycle.exportReporter(
					data.organizationId,
					data.query,
				);
				return JSON.stringify(exported, null, 2);
			}),
		),
	);

export const eraseReporterFn = createServerFn({ method: "POST" })
	.validator(personQuery)
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				yield* requireAdmin(data.organizationId);
				const lifecycle = yield* DataLifecycle;
				return yield* lifecycle.eraseReporter(data.organizationId, data.query);
			}),
		),
	);

// ---------- Public feature-request portal (no sign-in) ----------

const VOTER_COOKIE = "tattle_voter";

/** A random id in a cookie tells one visitor's votes apart; nothing else is kept. */
const voterKey = (create: boolean) => {
	const existing = getCookie(VOTER_COOKIE);
	if (existing && /^[A-Za-z0-9_-]{16,64}$/.test(existing)) return existing;
	if (!create) return null;
	const key = randomBytes(18).toString("base64url");
	setCookie(VOTER_COOKIE, key, {
		httpOnly: true,
		sameSite: "lax",
		secure: env.baseUrl.startsWith("https://"),
		path: "/",
		maxAge: 60 * 60 * 24 * 365 * 2,
	});
	return key;
};

/** The portal page's language (its address's), sent by the page. */
const portalLocale = z.enum(LOCALES).optional();

/** Errors in the page's language rather than the browser's. */
const pageLocale = (data: { locale?: Locale }) =>
	data.locale ? { locale: () => data.locale as Locale } : undefined;

const portalLimit = () => {
	const limit = limitPortal(clientIp());
	return limit.ok
		? Effect.void
		: Effect.fail(new InvalidInput(localized("tooManyActions")));
};

export const getPortalFn = createServerFn({ method: "GET" })
	.validator(z.object({ slug: z.string() }))
	.handler(({ data }) =>
		runPublic(Portal.use((portal) => portal.get(data.slug, voterKey(false)))),
	);

export const portalVoteFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			slug: z.string(),
			number: z.number().int(),
			locale: portalLocale,
		}),
	)
	.handler(({ data }) =>
		runPublic(
			Effect.gen(function* () {
				yield* portalLimit();
				const portal = yield* Portal;
				return yield* portal.toggleVote(
					data.slug,
					data.number,
					voterKey(true) as string,
				);
			}),
			pageLocale(data),
		),
	);

export const portalNotifyFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			slug: z.string(),
			number: z.number().int(),
			email: z.string().email(),
			locale: portalLocale,
		}),
	)
	.handler(({ data }) =>
		runPublic(
			Effect.gen(function* () {
				yield* portalLimit();
				const key = voterKey(false);
				if (!key) return yield* new InvalidInput(localized("voteFirst"));
				const portal = yield* Portal;
				yield* portal.setVoteEmail(
					data.slug,
					data.number,
					key,
					data.email,
					data.locale ?? visitorLocale(getRequest().headers),
				);
				return { ok: true };
			}),
			pageLocale(data),
		),
	);

export const portalSuggestFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			slug: z.string(),
			title: z.string().trim().min(4).max(140),
			description: z.string().trim().max(4000).optional(),
			email: z.string().email().optional().or(z.literal("")),
			locale: portalLocale,
		}),
	)
	.handler(({ data }) =>
		runPublic(
			Effect.gen(function* () {
				yield* portalLimit();
				const portal = yield* Portal;
				return yield* portal.suggest(
					data.slug,
					{
						title: data.title,
						description: data.description,
						email: data.email || undefined,
						locale: data.locale ?? visitorLocale(getRequest().headers),
					},
					voterKey(true) as string,
				);
			}),
			pageLocale(data),
		),
	);

// ---------- A reporter's conversation, from the link in a reply email ----------

const reporterLimit = (write: boolean) => {
	const limit = limitReporter(clientIp(), write);
	return limit.ok
		? Effect.void
		: Effect.fail(new InvalidInput(localized("tooManyMessages")));
};

const tokenSchema = z.string().max(300);

export const getThreadLinkFn = createServerFn({ method: "GET" })
	.validator(z.object({ token: tokenSchema }))
	.handler(({ data }) =>
		runPublic(
			Effect.gen(function* () {
				yield* reporterLimit(false);
				const conversations = yield* Conversations;
				return yield* conversations.openLink(data.token);
			}),
		),
	);

export const markThreadLinkReadFn = createServerFn({ method: "POST" })
	.validator(z.object({ token: tokenSchema }))
	.handler(({ data }) =>
		runPublic(
			Effect.gen(function* () {
				yield* reporterLimit(false);
				const conversations = yield* Conversations;
				yield* conversations.markLinkRead(data.token);
				return { ok: true };
			}),
		),
	);

export const replyThreadLinkFn = createServerFn({ method: "POST" })
	.validator(
		z.object({ token: tokenSchema, body: z.string().min(1).max(5000) }),
	)
	.handler(({ data }) =>
		runPublic(
			Effect.gen(function* () {
				yield* reporterLimit(true);
				const conversations = yield* Conversations;
				return yield* conversations.postFromLink(data.token, data.body);
			}),
		),
	);

// ---------- Email notifications ----------

const signedInPerson = () =>
	principal().pipe(
		Effect.flatMap((p) =>
			p.kind === "user"
				? Effect.succeed(p)
				: Effect.fail(
						new InvalidInput(localized("onlyPeopleHaveNotificationSettings")),
					),
		),
	);

export const getNotificationSettingsFn = createServerFn({
	method: "GET",
}).handler(() =>
	run(
		Effect.gen(function* () {
			const p = yield* signedInPerson();
			return yield* (yield* Notifications).settings(p.userId);
		}),
	),
);

export const updateNotificationSettingFn = createServerFn({ method: "POST" })
	.validator(z.object({ type: z.enum(NOTIFICATION_TYPES), on: z.boolean() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const p = yield* signedInPerson();
				return yield* (yield* Notifications).updateSetting(
					p.userId,
					data.type,
					data.on,
				);
			}),
		),
	);

/** What an unsubscribe link stops, for its confirmation page. No account needed. */
export const getUnsubscribeFn = createServerFn({ method: "GET" })
	.validator(z.object({ token: tokenSchema }))
	.handler(({ data }) =>
		runPublic(
			Effect.gen(function* () {
				yield* reporterLimit(false);
				const found = yield* (yield* Notifications).describeUnsubscribe(
					data.token,
				);
				if (!found) return yield* new NotFound(localized("unknownLink"));
				return found;
			}),
		),
	);

export const unsubscribeFn = createServerFn({ method: "POST" })
	.validator(z.object({ token: tokenSchema }))
	.handler(({ data }) =>
		runPublic(
			Effect.gen(function* () {
				yield* reporterLimit(true);
				const done = yield* (yield* Notifications).unsubscribe(data.token);
				if (!done) return yield* new NotFound(localized("unknownLink"));
				return { ok: true };
			}),
		),
	);

// ---------- Apps connected over OAuth (MCP clients) ----------

export const getOAuthClientNameFn = createServerFn({ method: "GET" })
	.validator(z.object({ clientId: z.string() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const database = yield* Database;
				const [row] = yield* database.query((db) =>
					db
						.select({ name: oauthClient.name, uri: oauthClient.uri })
						.from(oauthClient)
						.where(eq(oauthClient.clientId, data.clientId)),
				);
				return { name: row?.name ?? null, uri: row?.uri ?? null };
			}),
		),
	);

/** The projects a person can choose from, and whether they may allow deleting. */
const reachableBy = (p: Principal) =>
	Effect.gen(function* () {
		const database = yield* Database;
		if (p.kind !== "user" || p.organizationIds.length === 0)
			return { projects: [], canDelete: false, adminOf: [] };
		const projects = yield* database.query((db) =>
			db
				.select({
					id: project.id,
					name: project.name,
					organizationId: project.organizationId,
					organization: organization.name,
				})
				.from(project)
				.innerJoin(organization, eq(organization.id, project.organizationId))
				.where(inArray(project.organizationId, [...p.organizationIds]))
				.orderBy(organization.name, project.name),
		);
		const roles = yield* database.query((db) =>
			db
				.select({ id: member.organizationId, role: member.role })
				.from(member)
				.where(eq(member.userId, p.userId)),
		);
		const adminOf = roles
			.filter((r) => ["owner", "admin"].includes(r.role))
			.map((r) => r.id);
		return { projects, canDelete: adminOf.length > 0, adminOf };
	});

/** What the consent page and Agents & API offer for a connected app. */
export const getOAuthChoicesFn = createServerFn({ method: "GET" })
	.validator(z.object({ clientId: z.string().optional() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const p = yield* principal();
				const choices = yield* reachableBy(p);
				const { clientId } = data;
				// An app still connected that asks again (for more scopes) shows its
				// current choice. A new connection starts from the defaults, even
				// when an unfinished one left a choice behind.
				const [current] =
					clientId && p.kind === "user"
						? yield* (yield* Database).query((db) =>
								db
									.select({
										permissions: oauthGrant.permissions,
										projectIds: oauthGrant.projectIds,
									})
									.from(oauthGrant)
									.innerJoin(
										oauthConsent,
										and(
											eq(oauthConsent.userId, oauthGrant.userId),
											eq(oauthConsent.clientId, oauthGrant.clientId),
										),
									)
									.where(
										and(
											eq(oauthGrant.userId, p.userId),
											eq(oauthGrant.clientId, clientId),
										),
									),
							)
						: [];
				return {
					...choices,
					grant: shownGrant(
						current ? oauthAppGrant(current) : DEFAULT_GRANT,
						new Set(choices.projects.map((x) => x.id)),
					),
				};
			}),
		),
	);

/**
 * What an app may do for the signed-in person, and for nobody else: the
 * person is the session's, never the request's. Alone it lets nothing in, the
 * consent does; the consent page saves this first.
 */
export const saveOAuthGrantFn = createServerFn({ method: "POST" })
	.validator(z.object({ clientId: z.string(), ...grantSchema.shape }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const p = yield* principal();
				if (p.kind !== "user")
					return yield* new InvalidInput(localized("signInFirst"));
				const database = yield* Database;
				const [client] = yield* database.query((db) =>
					db
						.select({ clientId: oauthClient.clientId })
						.from(oauthClient)
						.where(eq(oauthClient.clientId, data.clientId)),
				);
				if (!client) return yield* new NotFound(localized("unknownApp"));
				const grant = yield* checkedGrant(data, p.organizationIds);
				// Checked again at each call, for the project's own organization.
				if (
					grant.permissions.includes("delete") &&
					!(yield* reachableBy(p)).canDelete
				)
					return yield* new Forbidden(localized("onlyAdminsGrantDelete"));
				yield* database.query((db) =>
					db
						.insert(oauthGrant)
						.values({ userId: p.userId, clientId: data.clientId, ...grant })
						.onConflictDoUpdate({
							target: [oauthGrant.userId, oauthGrant.clientId],
							set: { ...grant, updatedAt: new Date() },
						}),
				);
				return { ok: true };
			}),
		),
	);

export const listOAuthAppsFn = createServerFn({ method: "GET" }).handler(() =>
	run(
		Effect.gen(function* () {
			const p = yield* principal();
			if (p.kind !== "user") return [];
			const database = yield* Database;
			const rows = yield* database.query((db) =>
				db
					.select({
						clientId: oauthConsent.clientId,
						name: oauthClient.name,
						uri: oauthClient.uri,
						scopes: oauthConsent.scopes,
						connectedAt: oauthConsent.createdAt,
						grant: oauthGrant,
					})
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
					.where(eq(oauthConsent.userId, p.userId))
					.orderBy(desc(oauthConsent.createdAt)),
			);
			const projects = yield* projectIdsOf(p.organizationIds);
			return rows.map(({ grant, ...r }) => ({
				...r,
				...shownGrant(oauthAppGrant(grant), projects),
				connectedAt: r.connectedAt.toISOString(),
			}));
		}),
	),
);

export const revokeOAuthAppFn = createServerFn({ method: "POST" })
	.validator(z.object({ clientId: z.string() }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const p = yield* principal();
				if (p.kind !== "user")
					return yield* new InvalidInput(localized("signInFirst"));
				const database = yield* Database;
				yield* database.transaction(async (tx) => {
					const mine = and(
						eq(oauthConsent.userId, p.userId),
						eq(oauthConsent.clientId, data.clientId),
					);
					await tx.delete(oauthConsent).where(mine);
					// Connected again, it starts from the defaults.
					await tx
						.delete(oauthGrant)
						.where(
							and(
								eq(oauthGrant.userId, p.userId),
								eq(oauthGrant.clientId, data.clientId),
							),
						);
					await tx
						.delete(oauthRefreshToken)
						.where(
							and(
								eq(oauthRefreshToken.userId, p.userId),
								eq(oauthRefreshToken.clientId, data.clientId),
							),
						);
					await tx
						.delete(oauthAccessToken)
						.where(
							and(
								eq(oauthAccessToken.userId, p.userId),
								eq(oauthAccessToken.clientId, data.clientId),
							),
						);
				});
				return { ok: true };
			}),
		),
	);
