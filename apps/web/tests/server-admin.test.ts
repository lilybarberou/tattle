import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "#/db";
import {
	apiToken,
	member,
	oauthClient,
	oauthConsent,
	organization,
	project,
	report,
	session,
	user,
} from "#/db/schema";
import { Access } from "#/server/Access";
import * as admin from "#/server/admin-fns";
import * as fns from "#/server/fns";
import { Ingest } from "#/server/Ingest";
import { handleMcpRequest } from "#/server/mcp";
import { HttpError } from "#/server/runtime";
import { ServerAdmin } from "#/server/ServerAdmin";
import {
	addMember,
	createApiToken,
	createOrganization,
	createProject,
	createUser,
	PNG_DATA_URL,
	reportPayload,
} from "./helpers/factories";
import {
	requestContext,
	resetRequestContext,
	signInWith,
} from "./helpers/request-context";
import { run, runFailure, setupTestDatabase } from "./helpers/runtime";
import { authRequest, type SignedIn, signUp } from "./helpers/session";

vi.mock("@tanstack/react-start", () => import("./helpers/start-mock"));
vi.mock("@tanstack/react-start/server", () => import("./helpers/start-mock"));

setupTestDatabase();
beforeEach(() => resetRequestContext());

/** The HTTP status a server function answered with. */
const statusOf = async (call: Promise<unknown>) => {
	try {
		await call;
		return 200;
	} catch (error) {
		if (error instanceof HttpError) return error.status;
		throw error;
	}
};

const as = (person: SignedIn) => signInWith(person.cookie);

const roleOf = async (userId: string) =>
	(
		await db.select({ role: user.role }).from(user).where(eq(user.id, userId))
	)[0]?.role;

/** The server's first account (its admin), then a second person. */
const adminAndPerson = async () => {
	const owner = await signUp({ name: "Server owner" });
	const person = await signUp({ name: "Someone else" });
	return { owner, person };
};

const signIn = (email: string) =>
	authRequest("/sign-in/email", { email, password: "a-long-enough-password" });

const withScreenshot = async (projectKey: string) => {
	const sent = await run(
		Ingest.use((ingest) =>
			ingest.submit(
				reportPayload(projectKey, { screenshot: PNG_DATA_URL }),
				null,
			),
		),
	);
	const [row] = await db
		.select({ key: report.screenshotKey })
		.from(report)
		.where(eq(report.id, sent.id));
	const file = join(process.env.STORAGE_DIR ?? "", row?.key ?? "");
	expect(row?.key).toBeTruthy();
	expect(existsSync(file)).toBe(true);
	return file;
};

describe("who is a server admin", () => {
	it("is the first account, created with the setup code; later ones are not", async () => {
		const { owner, person } = await adminAndPerson();
		expect(await roleOf(owner.userId)).toBe("admin");
		expect(await roleOf(person.userId)).not.toBe("admin");
		// The setup code also proves the admin's email: no code to type.
		const [ownerRow] = await db
			.select({ verified: user.emailVerified })
			.from(user)
			.where(eq(user.id, owner.userId));
		expect(ownerRow?.verified).toBe(true);

		as(owner);
		expect((await fns.getSessionFn())?.user.serverAdmin).toBe(true);
		as(person);
		expect((await fns.getSessionFn())?.user.serverAdmin).toBe(false);
	});

	it("is the earliest existing account after the migration", async () => {
		const later = await createUser();
		const earliest = await createUser();
		await db
			.update(user)
			.set({ createdAt: new Date("2024-01-01") })
			.where(eq(user.id, earliest.id));
		const migration = readFileSync(
			new URL("../drizzle/0013_server_admin.sql", import.meta.url),
			"utf8",
		);
		const update = migration
			.split("--> statement-breakpoint")
			.map((statement) =>
				statement
					.split("\n")
					.filter((line) => !line.startsWith("--"))
					.join("\n")
					.trim(),
			)
			.find((statement) => statement.startsWith("UPDATE"));
		expect(update).toBeDefined();
		await db.execute(sql.raw(update ?? ""));
		expect(await roleOf(earliest.id)).toBe("admin");
		expect(await roleOf(later.id)).toBeNull();
	});

	it("cannot be granted through Better Auth's admin endpoints", async () => {
		const { owner, person } = await adminAndPerson();
		for (const path of [
			"/admin/set-role",
			"/admin/impersonate-user",
			"/admin/remove-user",
			"/admin/ban-user",
		]) {
			const response = await authRequest(
				path,
				{ userId: person.userId, role: "admin" },
				owner.cookie,
			);
			expect(response.status).toBe(404);
		}
		expect(await roleOf(person.userId)).not.toBe("admin");
	});
});

describe("every admin server function", () => {
	const calls = (ids: { userId: string; organizationId: string }) => [
		() => admin.listAdminAccountsFn({ data: {} }),
		() => admin.listAdminWorkspacesFn({ data: {} }),
		() => admin.getAccountDeletionPlanFn({ data: { userId: ids.userId } }),
		() => admin.banAccountFn({ data: { userId: ids.userId } }),
		() => admin.unbanAccountFn({ data: { userId: ids.userId } }),
		() =>
			admin.deleteAccountFn({
				data: { userId: ids.userId, confirmEmail: "x@example.com" },
			}),
		() =>
			admin.deleteWorkspaceFn({
				data: { organizationId: ids.organizationId, confirmName: "Acme" },
			}),
	];

	it("refuses someone who is not a server admin, even a workspace owner", async () => {
		const { owner, person } = await adminAndPerson();
		const org = await createOrganization("Acme");
		await addMember(org.id, person.userId, "owner");
		as(person);
		for (const call of calls({
			userId: owner.userId,
			organizationId: org.id,
		}))
			expect(await statusOf(call())).toBe(403);
		// Nothing happened.
		expect(await roleOf(owner.userId)).toBe("admin");
		expect(
			await db.select().from(organization).where(eq(organization.id, org.id)),
		).toHaveLength(1);
	});

	it("refuses without a session, and with an API token", async () => {
		const { owner } = await adminAndPerson();
		const org = await createOrganization("Acme");
		const ids = { userId: owner.userId, organizationId: org.id };
		for (const call of calls(ids)) expect(await statusOf(call())).toBe(401);
		const { token } = await createApiToken(org.id);
		requestContext.headers = new Headers({ authorization: `Bearer ${token}` });
		for (const call of calls(ids)) expect(await statusOf(call())).toBe(401);
	});

	it("lists accounts and workspaces for a server admin", async () => {
		const { owner, person } = await adminAndPerson();
		const org = await createOrganization("Atelier Nord");
		await addMember(org.id, person.userId, "owner");
		const p = await createProject(org.id);
		await withScreenshot(p.publicKey);
		as(owner);

		const accounts = await admin.listAdminAccountsFn({ data: {} });
		expect(accounts.total).toBe(2);
		expect(accounts.me).toBe(owner.userId);
		const listed = accounts.rows.find((a) => a.id === person.userId);
		expect(listed).toMatchObject({
			email: person.email,
			serverAdmin: false,
			banned: false,
			workspaces: [{ id: org.id, name: "Atelier Nord", role: "owner" }],
			// Nobody else is in it: it would go with the account.
			deletion: { deletes: [{ id: org.id, name: "Atelier Nord" }], blocks: [] },
		});
		expect(listed?.lastSeenAt).not.toBeNull();

		const found = await admin.listAdminAccountsFn({
			data: { query: person.email.slice(0, 10) },
		});
		expect(found.rows.map((a) => a.id)).toEqual([person.userId]);
		// A % typed in the search is a character, not a wildcard.
		expect(
			(await admin.listAdminAccountsFn({ data: { query: "%" } })).total,
		).toBe(0);

		const workspaces = await admin.listAdminWorkspacesFn({
			data: { query: person.email },
		});
		expect(workspaces.rows).toHaveLength(1);
		expect(workspaces.rows[0]).toMatchObject({
			id: org.id,
			name: "Atelier Nord",
			owner: { id: person.userId, email: person.email },
			members: 1,
			projects: 1,
			reports: 1,
			screenshots: 1,
		});
		expect(workspaces.rows[0]?.storageBytes).toBeGreaterThan(0);
	});
});

describe("banning an account", () => {
	it("signs them out, blocks sign-in and their tokens, until unbanned", async () => {
		const { owner, person } = await adminAndPerson();
		const org = await createOrganization();
		await addMember(org.id, person.userId, "owner");
		const { token, row } = await createApiToken(org.id);
		await db
			.update(apiToken)
			.set({ createdById: person.userId })
			.where(eq(apiToken.id, row.id));
		const clientId = `client-${randomUUID()}`;
		await db.insert(oauthClient).values({
			id: randomUUID(),
			clientId,
			name: "Claude Code",
			redirectUris: ["http://localhost:1234/callback"],
		});
		await db.insert(oauthConsent).values({
			id: randomUUID(),
			clientId,
			userId: person.userId,
			scopes: ["openid"],
			createdAt: new Date(),
			updatedAt: new Date(),
		});
		const fromToken = () => Access.use((access) => access.fromToken(token));
		const fromOAuth = () =>
			Access.use((access) => access.fromOAuth(person.userId, clientId));
		expect(await run(fromToken())).toMatchObject({ kind: "token" });
		expect(await run(fromOAuth())).toMatchObject({ kind: "user" });

		as(owner);
		await admin.banAccountFn({
			data: { userId: person.userId, reason: "Spam" },
		});

		// Signed out everywhere.
		expect(
			await db.select().from(session).where(eq(session.userId, person.userId)),
		).toHaveLength(0);
		as(person);
		expect(await statusOf(fns.getWorkspaceFn())).toBe(401);
		// Cannot sign in again.
		const refused = await signIn(person.email);
		expect(refused.status).toBe(403);
		expect(await refused.json()).toMatchObject({ code: "BANNED_USER" });
		// Their API token and their MCP app stop working.
		expect(await runFailure(fromToken())).toMatchObject({
			_tag: "Unauthorized",
			message:
				"The account that created this API token is banned from this server",
		});
		expect(await runFailure(fromOAuth())).toMatchObject({
			_tag: "Unauthorized",
			i18n: { key: "accountBanned" },
		});
		const mcp = await handleMcpRequest(
			new Request("http://localhost:3000/api/mcp", {
				method: "POST",
				headers: {
					authorization: `Bearer ${token}`,
					"content-type": "application/json",
					accept: "application/json, text/event-stream",
				},
				body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
			}),
		);
		expect(mcp.status).toBe(401);

		as(owner);
		const listed = await admin.listAdminAccountsFn({
			data: { query: person.email },
		});
		expect(listed.rows[0]).toMatchObject({ banned: true, banReason: "Spam" });

		await admin.unbanAccountFn({ data: { userId: person.userId } });
		expect((await signIn(person.email)).status).toBe(200);
		expect(await run(fromToken())).toMatchObject({ kind: "token" });
		expect(await run(fromOAuth())).toMatchObject({ kind: "user" });
	});

	it("refuses to ban yourself", async () => {
		const { owner } = await adminAndPerson();
		as(owner);
		expect(
			await statusOf(admin.banAccountFn({ data: { userId: owner.userId } })),
		).toBe(403);
		expect((await signIn(owner.email)).status).toBe(200);
	});
});

describe("deleting a workspace", () => {
	it("deletes its projects with their files, then the workspace", async () => {
		const { owner, person } = await adminAndPerson();
		const org = await createOrganization("Spam Inc");
		await addMember(org.id, person.userId, "owner");
		const first = await createProject(org.id);
		const second = await createProject(org.id);
		const files = [
			await withScreenshot(first.publicKey),
			await withScreenshot(second.publicKey),
		];
		const kept = await createOrganization("Kept");
		const keptProject = await createProject(kept.id);
		const keptFile = await withScreenshot(keptProject.publicKey);
		as(owner);

		expect(
			await statusOf(
				admin.deleteWorkspaceFn({
					data: { organizationId: org.id, confirmName: "Spam" },
				}),
			),
		).toBe(400);
		for (const file of files) expect(existsSync(file)).toBe(true);

		await admin.deleteWorkspaceFn({
			data: { organizationId: org.id, confirmName: " Spam Inc " },
		});
		for (const file of files) expect(existsSync(file)).toBe(false);
		expect(
			await db.select().from(organization).where(eq(organization.id, org.id)),
		).toHaveLength(0);
		expect(
			await db.select().from(project).where(eq(project.organizationId, org.id)),
		).toHaveLength(0);
		expect(
			await db.select().from(member).where(eq(member.organizationId, org.id)),
		).toHaveLength(0);
		// The person stays; other workspaces are untouched.
		expect(await roleOf(person.userId)).not.toBe("admin");
		expect(existsSync(keptFile)).toBe(true);
	});
});

describe("deleting an account", () => {
	it("refuses to delete yourself or the last admin", async () => {
		const { owner, person } = await adminAndPerson();
		as(owner);
		expect(
			await statusOf(
				admin.deleteAccountFn({
					data: { userId: owner.userId, confirmEmail: owner.email },
				}),
			),
		).toBe(403);
		// Whoever acts, the server never loses its last admin who can sign in.
		const error = await runFailure(
			ServerAdmin.use((s) =>
				s.deleteAccount(person.userId, owner.userId, owner.email),
			),
		);
		expect(error).toMatchObject({
			_tag: "Forbidden",
			message: "This is the server's last administrator",
		});
		const banError = await runFailure(
			ServerAdmin.use((s) => s.banAccount(person.userId, owner.userId, null)),
		);
		expect(banError._tag).toBe("Forbidden");
		expect(await roleOf(owner.userId)).toBe("admin");
	});

	it("deletes the workspaces they alone use, with files, and revokes their tokens", async () => {
		const { owner, person } = await adminAndPerson();
		const solo = await createOrganization("Solo");
		await addMember(solo.id, person.userId, "owner");
		const soloProject = await createProject(solo.id);
		const file = await withScreenshot(soloProject.publicKey);
		// A workspace where they are a member next to its owner.
		const shared = await createOrganization("Shared");
		const sharedOwner = await createUser();
		await addMember(shared.id, sharedOwner.id, "owner");
		await addMember(shared.id, person.userId, "member");
		const { token, row } = await createApiToken(shared.id);
		await db
			.update(apiToken)
			.set({ createdById: person.userId })
			.where(eq(apiToken.id, row.id));
		as(owner);

		expect(
			await admin.getAccountDeletionPlanFn({ data: { userId: person.userId } }),
		).toEqual({ deletes: [{ id: solo.id, name: "Solo" }], blocks: [] });
		expect(
			await statusOf(
				admin.deleteAccountFn({
					data: { userId: person.userId, confirmEmail: "wrong@example.com" },
				}),
			),
		).toBe(400);

		const result = await admin.deleteAccountFn({
			data: { userId: person.userId, confirmEmail: person.email.toUpperCase() },
		});
		expect(result).toEqual({ workspaces: 1 });
		expect(await roleOf(person.userId)).toBeUndefined();
		expect(existsSync(file)).toBe(false);
		expect(
			await db.select().from(organization).where(eq(organization.id, solo.id)),
		).toHaveLength(0);
		expect(
			await db
				.select()
				.from(organization)
				.where(eq(organization.id, shared.id)),
		).toHaveLength(1);
		expect(
			await runFailure(Access.use((access) => access.fromToken(token))),
		).toMatchObject({ _tag: "Unauthorized", message: "Invalid API token" });
		expect((await signIn(person.email)).status).toBe(401);
	});

	it("refuses while they alone own a workspace other people use", async () => {
		const { owner, person } = await adminAndPerson();
		const shared = await createOrganization("Shared");
		await addMember(shared.id, person.userId, "owner");
		const teammate = await createUser();
		await addMember(shared.id, teammate.id, "member");
		as(owner);

		expect(
			await admin.getAccountDeletionPlanFn({ data: { userId: person.userId } }),
		).toEqual({ deletes: [], blocks: [{ id: shared.id, name: "Shared" }] });
		expect(
			await statusOf(
				admin.deleteAccountFn({
					data: { userId: person.userId, confirmEmail: person.email },
				}),
			),
		).toBe(400);
		expect(await roleOf(person.userId)).not.toBeUndefined();

		// Once that workspace is deleted, the account can go.
		await admin.deleteWorkspaceFn({
			data: { organizationId: shared.id, confirmName: "Shared" },
		});
		await admin.deleteAccountFn({
			data: { userId: person.userId, confirmEmail: person.email },
		});
		expect(await roleOf(person.userId)).toBeUndefined();
	});
});
