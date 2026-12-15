import { createHash, randomBytes, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { and, eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "#/db";
import {
	apiToken,
	comment,
	issue,
	jwks,
	member,
	oauthClient,
	oauthConsent,
	oauthGrant,
	oauthResource,
	project,
	reportMessage,
} from "#/db/schema";
import { MCP_RESOURCE } from "#/lib/auth";
import { hashToken } from "#/server/Access";
import * as fns from "#/server/fns";
import { Ingest } from "#/server/Ingest";
import { HttpError } from "#/server/runtime";
import {
	type AccessGrant,
	DEFAULT_GRANT,
	LEGACY_WRITE_PERMISSIONS,
	PERMISSIONS,
	type Permission,
	parsePermissions,
	parseProjectIds,
	TOOL_PERMISSIONS,
	type ToolName,
} from "#/shared/permissions";
import {
	createApiToken,
	createProject,
	createWorkspace,
	reportPayload,
} from "./helpers/factories";
import { callTool, listedTools } from "./helpers/mcp";
import { resetRequestContext, signInWith } from "./helpers/request-context";
import { run, setupTestDatabase } from "./helpers/runtime";
import { authRequest, type SignedIn, signedInMember } from "./helpers/session";

vi.mock("@tanstack/react-start", () => import("./helpers/start-mock"));
vi.mock("@tanstack/react-start/server", () => import("./helpers/start-mock"));

setupTestDatabase();
beforeEach(() => resetRequestContext());
// The keys that sign access tokens, kept across the resets of the database:
// the verifier caches them, as it does on a real server.
let signingKeys: (typeof jwks.$inferSelect)[] = [];
beforeEach(async () => {
	if (signingKeys.length > 0) await db.insert(jwks).values(signingKeys);
});
afterEach(async () => {
	signingKeys = await db.select().from(jwks);
});

const as = (person: SignedIn) => signInWith(person.cookie);
const statusOf = (call: Promise<unknown>) =>
	call.then(
		() => 200,
		(error) => {
			if (error instanceof HttpError) return error.status;
			throw error;
		},
	);

const submit = (projectKey: string, message: string) =>
	run(
		Ingest.use((ingest) =>
			ingest.submit(reportPayload(projectKey, { message }), null),
		),
	);

const toolsOf = (permissions: ReadonlyArray<Permission>) =>
	(Object.keys(TOOL_PERMISSIONS) as ToolName[])
		.filter((tool) => permissions.includes(TOOL_PERMISSIONS[tool]))
		.sort();

/** A project with issues #1 and #2, each from a report. */
const setup = async () => {
	const { org, project: p } = await createWorkspace();
	const first = await submit(p.publicKey, "Checkout broken");
	await submit(p.publicKey, "Dark mode please");
	const args = (ref = p.id): Record<ToolName, object> => ({
		list_projects: {},
		list_issues: { project: ref },
		search_issues: { project: ref, query: "checkout" },
		get_issue: { project: ref, number: 1 },
		get_report: { project: ref, report_id: first.id },
		create_issue: { project: ref, type: "bug", title: "New" },
		update_issue: { project: ref, number: 1, priority: 2 },
		add_comment: { project: ref, number: 1, body: "Hi" },
		reply_to_reporter: { project: ref, report_id: first.id, body: "Hello" },
		archive_issue: { project: ref, number: 1 },
		unarchive_issue: { project: ref, number: 1 },
		move_report: { project: ref, report_id: first.id, to_number: 2 },
		mark_duplicate: { project: ref, number: 1, duplicate_of: 2 },
		delete_issue: { project: ref, number: 2, confirm: "#2" },
	});
	return { org, p, first, args };
};

const ALL = Object.keys(TOOL_PERMISSIONS) as ToolName[];

describe("a permission", () => {
	it.each(PERMISSIONS)("%s lists and allows its tools only", async (given) => {
		const { org, args } = await setup();
		const permissions: Permission[] =
			given === "read" ? ["read"] : ["read", given];
		const { token } = await createApiToken(org.id, { grant: { permissions } });
		expect(await listedTools(token)).toEqual(toolsOf(permissions));

		// The refusals first: nothing may have changed after them.
		const before = await db.select().from(issue);
		for (const tool of ALL) {
			const needed = TOOL_PERMISSIONS[tool];
			if (permissions.includes(needed)) continue;
			expect(await callTool(token, tool, args()[tool]), tool).toEqual({
				status: 200,
				refused: true,
				text:
					given === "read"
						? "This API token is read-only"
						: `Not allowed: this connection does not have the "${needed}" permission. It can be changed in Agents & API`,
			});
		}
		expect(await db.select().from(issue)).toEqual(before);
		expect(await db.select().from(comment)).toEqual([]);
		expect(await db.select().from(reportMessage)).toEqual([]);

		for (const tool of ALL) {
			if (!permissions.includes(TOOL_PERMISSIONS[tool])) continue;
			const result = await callTool(token, tool, args()[tool]);
			expect(result.refused, `${tool}: ${result.text}`).toBe(false);
		}
	});

	it("is on for a new token by default, but for replying and deleting", () => {
		expect(DEFAULT_GRANT).toEqual({
			permissions: ["read", "triage", "comment", "archive"],
			projectIds: null,
		});
	});

	it("gives nothing when its stored value is unknown or malformed", async () => {
		expect(parsePermissions(["read", "sudo", "Delete"])).toEqual(["read"]);
		for (const bad of [null, undefined, [], ["delete"], "read", { read: 1 }])
			expect(parsePermissions(bad)).toEqual([]);
		for (const bad of [undefined, "all", {}, 0])
			expect(parseProjectIds(bad)).toEqual([]);

		const { org, args } = await setup();
		const { token, row } = await createApiToken(org.id, {
			grant: { permissions: PERMISSIONS },
		});
		// No "read": not a list Tattle wrote.
		await db
			.update(apiToken)
			.set({ permissions: ["delete", "admin"] })
			.where(eq(apiToken.id, row.id));
		expect(await listedTools(token)).toEqual([]);
		for (const tool of ALL)
			expect((await callTool(token, tool, args()[tool])).refused, tool).toBe(
				true,
			);
	});
});

describe("the project choice", () => {
	it("reaches the projects inside it; any other answers as a stranger's", async () => {
		const { org, p, args } = await setup();
		const outside = await createProject(org.id, { name: "Secret" });
		await submit(outside.publicKey, "Hidden");
		const { token } = await createApiToken(org.id, {
			grant: { permissions: PERMISSIONS, projectIds: [p.id] },
		});
		const listed = await callTool(token, "list_projects", {});
		expect(JSON.parse(listed.text).map((x: { id: string }) => x.id)).toEqual([
			p.id,
		]);
		expect((await callTool(token, "get_issue", args().get_issue)).refused).toBe(
			false,
		);
		for (const ref of [outside.id, outside.slug])
			for (const tool of ALL.filter((t) => t !== "list_projects"))
				expect(await callTool(token, tool, args(ref)[tool]), tool).toEqual({
					status: 200,
					refused: true,
					text: `Project "${ref}" not found`,
				});
	});

	it("includes future projects for all, never for a list", async () => {
		const { org, p } = await setup();
		const all = await createApiToken(org.id, { grant: {} });
		const some = await createApiToken(org.id, {
			grant: { projectIds: [p.id] },
		});
		const later = await createProject(org.id, { name: "Later" });
		const list = (token: string) =>
			callTool(token, "list_issues", { project: later.id });
		expect((await list(all.token)).refused).toBe(false);
		expect((await list(some.token)).refused).toBe(true);
	});

	it("is no project when empty, or when its projects were all deleted", async () => {
		const { org, p, args } = await setup();
		const doomed = await createProject(org.id, { name: "Doomed" });
		const empty = await createApiToken(org.id, { grant: { projectIds: [] } });
		const orphan = await createApiToken(org.id, {
			grant: { projectIds: [doomed.id] },
		});
		await db.delete(project).where(eq(project.id, doomed.id));
		for (const { token } of [empty, orphan]) {
			expect(
				JSON.parse((await callTool(token, "list_projects", {})).text),
			).toEqual([]);
			expect(
				await callTool(token, "get_issue", args().get_issue),
			).toMatchObject({
				refused: true,
				text: `Project "${p.id}" not found`,
			});
		}
		// The dashboard says the same: no project, not all of them.
		as(await signedInMember(org.id, "admin"));
		const shown = await fns.listTokensFn({ data: { organizationId: org.id } });
		expect(shown.map((t) => t.projectIds)).toEqual([[], []]);
	});

	it("leaves another project's slug out of the way", async () => {
		const { org, project: mine } = await createWorkspace();
		const { org: org2, project: twin } = await createWorkspace();
		await db
			.update(project)
			.set({ slug: mine.slug })
			.where(eq(project.id, twin.id));
		const person = await signedInMember(org.id);
		await db.insert(member).values({
			id: randomUUID(),
			organizationId: org2.id,
			userId: person.userId,
			role: "member",
			createdAt: new Date(),
		});
		const token = await connect(person, { projectIds: [mine.id] });
		const listed = await callTool(token.accessToken, "list_issues", {
			project: mine.slug,
		});
		expect(listed).toMatchObject({ refused: false, text: "[]" });
	});
});

describe("tokens from before permissions", () => {
	it("keep what they could do, on every project, and never delete", async () => {
		const { org, args } = await setup();
		await createProject(org.id, { name: "Other" });
		const writer = await createApiToken(org.id, { canWrite: true });
		const reader = await createApiToken(org.id, { canWrite: false });
		expect(writer.row.permissions).toBeNull();
		expect(await listedTools(writer.token)).toEqual(
			toolsOf(LEGACY_WRITE_PERMISSIONS),
		);
		expect(LEGACY_WRITE_PERMISSIONS).not.toContain("delete");
		expect(await listedTools(reader.token)).toEqual(toolsOf(["read"]));
		for (const { token } of [writer, reader]) {
			expect(
				(await callTool(token, "delete_issue", args().delete_issue)).refused,
			).toBe(true);
			expect(
				JSON.parse((await callTool(token, "list_projects", {})).text),
			).toHaveLength(2);
		}
		expect(await db.select().from(issue)).toHaveLength(2);
	});

	it("are never widened by going back to the version before", async () => {
		const { org, p } = await setup();
		/** That version's whole check: the hash, not revoked, can_write. */
		const before = async (token: string) => {
			const [row] = await db
				.select({ canWrite: apiToken.canWrite })
				.from(apiToken)
				.where(
					and(
						eq(apiToken.tokenHash, hashToken(token)),
						sql`${apiToken.revokedAt} is null`,
					),
				);
			return row ? (row.canWrite ? "writes" : "reads") : "refused";
		};
		const old = async (grant: Partial<AccessGrant>) =>
			before((await createApiToken(org.id, { grant })).token);
		expect(await old({ permissions: LEGACY_WRITE_PERMISSIONS })).toBe("writes");
		expect(await old({ permissions: PERMISSIONS })).toBe("writes");
		// Any missing right: that version could not withhold it, so read-only.
		for (const missing of ["triage", "comment", "reply", "archive"] as const)
			expect(
				await old({ permissions: PERMISSIONS.filter((x) => x !== missing) }),
				missing,
			).toBe("reads");
		// It reads every project with any token: a limited one gets nothing.
		expect(await old({ permissions: PERMISSIONS, projectIds: [p.id] })).toBe(
			"refused",
		);
		expect(await old({ projectIds: [] })).toBe("refused");
	});
});

describe("editing a token", () => {
	it("takes effect on its next request, both ways, with the same token", async () => {
		const { org, p, args } = await setup();
		const me = await signedInMember(org.id, "admin");
		as(me);
		const { token } = await fns.createTokenFn({
			data: { organizationId: org.id, name: "Bot", ...writable(DEFAULT_GRANT) },
		});
		const [listed] = await fns.listTokensFn({
			data: { organizationId: org.id },
		});
		expect(listed).toMatchObject({ ...DEFAULT_GRANT, canRevoke: true });
		const edit = (grant: AccessGrant) =>
			fns.updateTokenFn({
				data: {
					organizationId: org.id,
					tokenId: listed?.id as string,
					...writable(grant),
				},
			});
		const comments = () => callTool(token, "add_comment", args().add_comment);
		expect((await comments()).refused).toBe(false);
		await edit({ permissions: ["read"], projectIds: null });
		expect((await comments()).refused).toBe(true);
		await edit({ permissions: ["comment"], projectIds: [p.id] });
		expect((await comments()).refused).toBe(false);
		// Twice in a row, and back to every project: still the same token.
		await edit({ permissions: ["comment"], projectIds: [] });
		expect((await comments()).refused).toBe(true);
		await edit({ permissions: LEGACY_WRITE_PERMISSIONS, projectIds: null });
		expect((await comments()).refused).toBe(false);
		const [row] = await db.select().from(apiToken);
		expect(row).toMatchObject({
			canWrite: true,
			tokenHash: hashToken(token),
		});
	});

	it("is for its creator and for admins, inside the organization", async () => {
		const { org, p } = await setup();
		const { org: elsewhere, project: theirs } = await createWorkspace();
		const { row } = await createApiToken(org.id, { grant: {} });
		const edit = (organizationId: string, grant: Partial<AccessGrant> = {}) =>
			statusOf(
				fns.updateTokenFn({
					data: {
						organizationId,
						tokenId: row.id,
						...writable({ ...DEFAULT_GRANT, ...grant }),
					},
				}),
			);
		// Another organization's admin, by either organization's id.
		as(await signedInMember(elsewhere.id, "owner"));
		expect(await edit(org.id)).toBe(403);
		expect(await edit(elsewhere.id)).toBe(404);
		// A member who did not create it.
		as(await signedInMember(org.id, "member"));
		expect(await edit(org.id)).toBe(403);
		expect((await db.select().from(apiToken))[0]).toEqual(row);

		as(await signedInMember(org.id, "admin"));
		expect(await edit(org.id, { projectIds: [p.id] })).toBe(200);
		// A project of another organization, or that does not exist.
		for (const id of [theirs.id, randomUUID()])
			expect(await edit(org.id, { projectIds: [p.id, id] })).toBe(400);
		await db.update(apiToken).set({ revokedAt: new Date() });
		expect(await edit(org.id)).toBe(404);
	});

	it("gives delete only from someone who may delete", async () => {
		const { org } = await setup();
		const withDelete = {
			permissions: [...PERMISSIONS],
			projectIds: null,
		};
		const create = () =>
			fns.createTokenFn({
				data: { organizationId: org.id, name: "Cleaner", ...withDelete },
			});
		as(await signedInMember(org.id, "member"));
		await expect(create()).rejects.toMatchObject({ status: 403 });
		await fns.createTokenFn({
			data: {
				organizationId: org.id,
				name: "Mine",
				...writable(DEFAULT_GRANT),
			},
		});
		const [mine] = await db.select().from(apiToken);
		await expect(
			fns.updateTokenFn({
				data: {
					organizationId: org.id,
					tokenId: mine?.id as string,
					...withDelete,
				},
			}),
		).rejects.toMatchObject({ status: 403 });
		as(await signedInMember(org.id, "owner"));
		expect((await create()).token).toMatch(/^tat_/);
	});
});

describe("assignable agents", () => {
	it("are those that may triage the project", async () => {
		const { org, p } = await setup();
		const other = await createProject(org.id, { name: "Other" });
		const agent = (name: string, grant: Partial<AccessGrant>) =>
			createApiToken(org.id, { name, grant });
		await agent("Everywhere", {});
		await agent("Here", { projectIds: [p.id] });
		const elsewhere = await agent("Elsewhere", { projectIds: [other.id] });
		const commenter = await agent("Commenter", {
			permissions: ["read", "comment"],
		});
		await createApiToken(org.id, { name: "Old writer", canWrite: true });
		as(await signedInMember(org.id));
		const listed = await fns.listAssigneesFn({ data: { projectId: p.id } });
		expect(listed.agents.map((a) => a.name)).toEqual([
			"Everywhere",
			"Here",
			"Old writer",
		]);
		for (const { row } of [elsewhere, commenter])
			await expect(
				fns.updateIssueFn({
					data: {
						projectId: p.id,
						number: 1,
						assignee: { type: "agent", id: row.id },
					},
				}),
			).rejects.toMatchObject({ status: 400, message: "Unknown agent" });
	});
});

// ---------- Apps connected over OAuth ----------

const writable = (grant: AccessGrant) => ({
	permissions: [...grant.permissions],
	projectIds: grant.projectIds && [...grant.projectIds],
});

const REDIRECT = "http://127.0.0.1:4321/callback";

const register = async () => {
	// Better Auth writes this row when the server starts; the tests' reset
	// empties every table.
	await db
		.insert(oauthResource)
		.values({ id: randomUUID(), identifier: MCP_RESOURCE, name: "MCP" })
		.onConflictDoNothing();
	const response = await authRequest("/oauth2/register", {
		client_name: "Claude Code",
		application_type: "native",
		redirect_uris: [REDIRECT],
		token_endpoint_auth_method: "none",
		grant_types: ["authorization_code", "refresh_token"],
		response_types: ["code"],
	});
	if (!response.ok) throw new Error(await response.text());
	return ((await response.json()) as { client_id: string }).client_id;
};

/** Opens the authorization page as the client's browser tab would. */
const authorize = async (person: SignedIn, clientId: string) => {
	const verifier = randomBytes(32).toString("base64url");
	const query = new URLSearchParams({
		client_id: clientId,
		response_type: "code",
		redirect_uri: REDIRECT,
		scope: "openid offline_access",
		state: randomUUID(),
		code_challenge: createHash("sha256").update(verifier).digest("base64url"),
		code_challenge_method: "S256",
		resource: MCP_RESOURCE,
	});
	const response = await authRequest(
		`/oauth2/authorize?${query}`,
		undefined,
		person.cookie,
		"GET",
	);
	const location =
		response.headers.get("location") ??
		((await response.json()) as { url: string }).url;
	return { verifier, url: new URL(location, "http://localhost:3000") };
};

const consent = (person: SignedIn, page: URL, accept: boolean) =>
	authRequest(
		"/oauth2/consent",
		{ accept, oauth_query: page.search.slice(1) },
		person.cookie,
	);

const exchange = async (clientId: string, verifier: string, back: URL) => {
	const { auth } = await import("#/lib/auth");
	const response = await auth.handler(
		new Request("http://localhost:3000/api/auth/oauth2/token", {
			method: "POST",
			headers: { "content-type": "application/x-www-form-urlencoded" },
			body: new URLSearchParams({
				grant_type: "authorization_code",
				code: back.searchParams.get("code") ?? "",
				redirect_uri: REDIRECT,
				client_id: clientId,
				code_verifier: verifier,
				resource: MCP_RESOURCE,
			}),
		}),
	);
	if (!response.ok) throw new Error(await response.text());
	return ((await response.json()) as { access_token: string }).access_token;
};

/** The whole connection: register, choose, allow, get an access token. */
const connect = async (person: SignedIn, grant: Partial<AccessGrant> = {}) => {
	const clientId = await register();
	const { verifier, url } = await authorize(person, clientId);
	expect(url.pathname).toBe("/consent");
	as(person);
	await fns.saveOAuthGrantFn({
		data: { clientId, ...writable({ ...DEFAULT_GRANT, ...grant }) },
	});
	const answer = await consent(person, url, true);
	if (!answer.ok) throw new Error(await answer.text());
	const back = new URL(((await answer.json()) as { url: string }).url);
	return {
		clientId,
		accessToken: await exchange(clientId, verifier, back),
	};
};

describe("an app connected over OAuth", () => {
	it("does what was allowed on the consent page, until it is changed", async () => {
		const { org, p, args } = await setup();
		const other = await createProject(org.id, { name: "Other" });
		const me = await signedInMember(org.id, "member");
		const { clientId, accessToken } = await connect(me, {
			permissions: ["read", "comment"],
			projectIds: [p.id],
		});
		expect(await listedTools(accessToken)).toEqual(
			toolsOf(["read", "comment"]),
		);
		expect(
			(await callTool(accessToken, "add_comment", args().add_comment)).refused,
		).toBe(false);
		expect(
			(await callTool(accessToken, "update_issue", args().update_issue)).text,
		).toContain('"triage" permission');
		expect(
			(await callTool(accessToken, "list_issues", { project: other.id })).text,
		).toBe(`Project "${other.id}" not found`);

		// Edited in Agents & API: the same access token, at once.
		as(me);
		expect(await fns.listOAuthAppsFn()).toMatchObject([
			{ clientId, permissions: ["read", "comment"], projectIds: [p.id] },
		]);
		await fns.saveOAuthGrantFn({
			data: { clientId, permissions: ["read"], projectIds: null },
		});
		expect(
			(await callTool(accessToken, "add_comment", args().add_comment)).refused,
		).toBe(true);
		expect(
			(await callTool(accessToken, "list_issues", { project: other.id }))
				.refused,
		).toBe(false);
	});

	it("is not let in when no choice was saved, nor widened by leaving or denying", async () => {
		const { org } = await setup();
		const me = await signedInMember(org.id);
		const clientId = await register();
		const first = await authorize(me, clientId);
		// Accepting without the saved choice: refused, nothing connected.
		expect((await consent(me, first.url, true)).status).toBe(400);
		expect(await db.select().from(oauthConsent)).toEqual([]);
		// Denying saves nothing.
		expect((await consent(me, first.url, false)).ok).toBe(true);
		expect(await db.select().from(oauthConsent)).toEqual([]);
		expect(await db.select().from(oauthGrant)).toEqual([]);
	});

	it("keeps its choice when the same app reconnects without the consent page", async () => {
		const { org } = await setup();
		const me = await signedInMember(org.id);
		const { clientId } = await connect(me, { permissions: ["read"] });
		const again = await authorize(me, clientId);
		// Better Auth skips the page: the consent covers these scopes.
		expect(again.url.origin + again.url.pathname).toBe(REDIRECT);
		const token = await exchange(clientId, again.verifier, again.url);
		expect(await listedTools(token)).toEqual(toolsOf(["read"]));
		// Were the page shown, it would start from the current choice.
		expect(
			(await fns.getOAuthChoicesFn({ data: { clientId } })).grant.permissions,
		).toEqual(["read"]);
	});

	it("loses its choice when disconnected, and starts again from the defaults", async () => {
		const { org } = await setup();
		const me = await signedInMember(org.id, "owner");
		const { clientId, accessToken } = await connect(me, {
			permissions: PERMISSIONS,
		});
		expect(await listedTools(accessToken)).toEqual([...ALL].sort());
		await fns.revokeOAuthAppFn({ data: { clientId } });
		expect(await db.select().from(oauthGrant)).toEqual([]);
		expect((await callTool(accessToken, "list_projects", {})).status).toBe(401);
		const again = await authorize(me, clientId);
		expect(again.url.pathname).toBe("/consent");
		expect((await fns.getOAuthChoicesFn({ data: { clientId } })).grant).toEqual(
			DEFAULT_GRANT,
		);
		// A choice left by an unfinished connection is not proposed again.
		await fns.saveOAuthGrantFn({
			data: {
				clientId,
				...writable({ ...DEFAULT_GRANT, permissions: PERMISSIONS }),
			},
		});
		expect((await fns.getOAuthChoicesFn({ data: { clientId } })).grant).toEqual(
			DEFAULT_GRANT,
		);
	});

	it("is changed by its own person only, on projects they can reach", async () => {
		const { org, p } = await setup();
		const { project: theirs } = await createWorkspace();
		const me = await signedInMember(org.id);
		const other = await signedInMember(org.id);
		const { clientId } = await connect(me, { permissions: ["read"] });
		const save = (grant: Partial<AccessGrant>, id = clientId) =>
			statusOf(
				fns.saveOAuthGrantFn({
					data: { clientId: id, ...writable({ ...DEFAULT_GRANT, ...grant }) },
				}),
			);
		// Someone else saving for the same app writes their own line.
		as(other);
		expect(await save({})).toBe(200);
		const rows = await db.select().from(oauthGrant);
		expect(rows).toHaveLength(2);
		expect(rows.find((r) => r.userId === me.userId)?.permissions).toEqual([
			"read",
		]);
		expect(await fns.listOAuthAppsFn()).toEqual([]);

		as(me);
		expect(await save({ projectIds: [p.id, theirs.id] })).toBe(400);
		expect(await save({}, "unknown-client")).toBe(404);
		// A plain member cannot allow what they cannot do.
		expect(await save({ permissions: PERMISSIONS })).toBe(403);
		resetRequestContext();
		expect(await save({})).toBe(401);
	});

	it("deletes only where its person is an owner or admin, even if allowed", async () => {
		const { org, p, args } = await setup();
		const me = await signedInMember(org.id, "admin");
		const { accessToken } = await connect(me, { permissions: PERMISSIONS });
		await db
			.update(member)
			.set({ role: "member" })
			.where(eq(member.userId, me.userId));
		const deletes = () =>
			callTool(accessToken, "delete_issue", args().delete_issue);
		expect(await deletes()).toMatchObject({
			refused: true,
			text: "Only owners and admins of the organization can delete an issue",
		});
		await db
			.update(member)
			.set({ role: "admin" })
			.where(eq(member.userId, me.userId));
		expect((await deletes()).refused).toBe(false);
		expect(
			await db.select().from(issue).where(eq(issue.projectId, p.id)),
		).toHaveLength(1);
	});

	it("keeps what it could do through the migration, without delete", async () => {
		const { org, args } = await setup();
		const me = await signedInMember(org.id, "owner");
		const { clientId, accessToken } = await connect(me);
		// As before the migration: a consent, and no choice next to it.
		await db.delete(oauthGrant);
		// Such a consent made any other way gives nothing.
		expect(await listedTools(accessToken)).toEqual([]);
		expect((await callTool(accessToken, "list_projects", {})).refused).toBe(
			true,
		);

		const migration = await readFile(
			new URL("../drizzle/0013_access_permissions.sql", import.meta.url),
			"utf8",
		);
		const backfill = migration.slice(migration.indexOf("INSERT INTO"));
		await db.execute(sql.raw(backfill));
		expect(await db.select().from(oauthGrant)).toMatchObject([
			{
				userId: me.userId,
				clientId,
				permissions: [...LEGACY_WRITE_PERMISSIONS],
				projectIds: null,
			},
		]);
		expect(await listedTools(accessToken)).toEqual(
			toolsOf(LEGACY_WRITE_PERMISSIONS),
		);
		expect(
			(await callTool(accessToken, "delete_issue", args().delete_issue))
				.refused,
		).toBe(true);
		expect(await db.select().from(oauthClient)).toHaveLength(1);
	});

	it("cannot be disconnected behind Agents & API's back", async () => {
		const { org } = await setup();
		const me = await signedInMember(org.id);
		await connect(me);
		const [row] = await db.select().from(oauthConsent);
		for (const path of ["/oauth2/delete-consent", "/oauth2/update-consent"])
			expect(
				(await authRequest(path, { id: row?.id, update: {} }, me.cookie))
					.status,
				path,
			).toBe(404);
		expect(await db.select().from(oauthConsent)).toHaveLength(1);
	});
});
