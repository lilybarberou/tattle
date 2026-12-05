import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "#/db";
import {
	invitation,
	issue,
	member,
	organization,
	organizationUsage,
	project,
	report,
} from "#/db/schema";
import { acceptInvitation, signInvitation } from "#/lib/signup";
import { Route as ingestRoute } from "#/routes/api/v1/ingest";
import { backgroundSettled } from "#/server/background";
import { env } from "#/server/env";
import type { LimitReached } from "#/server/errors";
import * as fns from "#/server/fns";
import { Ingest } from "#/server/Ingest";
import { Issues } from "#/server/Issues";
import {
	MB,
	monthOf,
	noticeLevel,
	reserveReport,
	secondsUntilNextMonth,
} from "#/server/Limits";
import { captureMail, stopCapturingMail } from "#/server/mailer";
import { handleMcpRequest } from "#/server/mcp";
import { Portal } from "#/server/Portal";
import { HttpError, runtime } from "#/server/runtime";
import {
	addMember,
	createApiToken,
	createOrganization,
	createProject,
	createUser,
	createWorkspace,
	PNG_DATA_URL,
	reportPayload,
	userActor,
} from "./helpers/factories";
import { resetRequestContext, signInWith } from "./helpers/request-context";
import { run, runFailure, setupTestDatabase } from "./helpers/runtime";
import {
	authRequest,
	type SignedIn,
	signedInMember,
	signUp,
} from "./helpers/session";

vi.mock("@tanstack/react-router", () => import("./helpers/router-mock"));
vi.mock("@tanstack/react-start", () => import("./helpers/start-mock"));
vi.mock("@tanstack/react-start/server", () => import("./helpers/start-mock"));

setupTestDatabase();
beforeEach(() => resetRequestContext());
afterEach(() => {
	stopCapturingMail();
	vi.unstubAllEnvs();
});

const as = (person: SignedIn) => signInWith(person.cookie);

/** Waits for the emails sent in the background. */
const settle = () => runtime.runPromise(backgroundSettled);
const waitForMail = async (outbox: unknown[], length: number) => {
	await settle();
	expect(outbox).toHaveLength(length);
};

const LIMITS = [
	"LIMIT_ORGANIZATIONS_PER_USER",
	"LIMIT_PROJECTS_PER_ORGANIZATION",
	"LIMIT_MEMBERS_PER_ORGANIZATION",
	"LIMIT_REPORTS_PER_MONTH",
	"LIMIT_STORAGE_MB",
	"LIMIT_EXEMPT_ORGANIZATIONS",
];
// Whatever the shell running the tests has set: none applies by default.
beforeEach(() => {
	for (const name of LIMITS) vi.stubEnv(name, "");
});

const submit = (input: unknown) =>
	run(Ingest.use((ingest) => ingest.submit(input, null)));
const submitFailure = (input: unknown) =>
	runFailure(Ingest.use((ingest) => ingest.submit(input, null)));

const postIngest = async (body: unknown) => {
	const handler = (
		ingestRoute as unknown as {
			server: {
				handlers: Record<string, (ctx: { request: Request }) => unknown>;
			};
		}
	).server.handlers.POST;
	if (!handler) throw new Error("No POST handler");
	return (await handler({
		request: new Request("http://localhost:3000/api/v1/ingest", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify(body),
		}),
	})) as Response;
};

/** A screenshot of this many bytes: only its size matters here. */
const screenshotOf = (bytes: number) =>
	`data:image/png;base64,${Buffer.alloc(bytes, 1).toString("base64")}`;

const storedFiles = (projectId: string) => {
	const dir = join(process.env.STORAGE_DIR as string, projectId, "reports");
	return existsSync(dir) ? readdirSync(dir) : [];
};

const statusOf = async (call: Promise<unknown>) => {
	try {
		await call;
		return 200;
	} catch (error) {
		if (error instanceof HttpError) return error.status;
		throw error;
	}
};

describe("limits in the environment", () => {
	it("are unset by default: no limit", () => {
		expect(env.limits).toEqual({
			organizationsPerUser: null,
			projectsPerOrganization: null,
			membersPerOrganization: null,
			reportsPerMonth: null,
			storageMb: null,
		});
		expect(env.limitExemptOrganizations.size).toBe(0);
	});

	it("take whole numbers, 0 included, and ignore anything else", () => {
		vi.stubEnv("LIMIT_PROJECTS_PER_ORGANIZATION", " 3 ");
		vi.stubEnv("LIMIT_REPORTS_PER_MONTH", "0");
		vi.stubEnv("LIMIT_STORAGE_MB", "lots");
		vi.stubEnv("LIMIT_MEMBERS_PER_ORGANIZATION", "-2");
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		expect(env.limits).toMatchObject({
			projectsPerOrganization: 3,
			reportsPerMonth: 0,
			storageMb: null,
			membersPerOrganization: null,
		});
		warn.mockRestore();
	});

	it("list the exempt workspaces by id or slug", () => {
		vi.stubEnv("LIMIT_EXEMPT_ORGANIZATIONS", " org-1 , internal,, ");
		expect([...env.limitExemptOrganizations]).toEqual(["org-1", "internal"]);
	});

	it("count the month in UTC, and say when the next one starts", () => {
		const now = new Date("2026-12-31T23:59:30Z");
		expect(monthOf(now)).toBe("2026-12");
		expect(secondsUntilNextMonth(now)).toBe(30);
		expect(noticeLevel(7, 10)).toBe(0);
		expect(noticeLevel(8, 10)).toBe(80);
		expect(noticeLevel(10, 10)).toBe(100);
		expect(noticeLevel(500, null)).toBe(0);
	});
});

describe("without limits (unset)", () => {
	it("accepts every report, project and invitation, and still counts the month", async () => {
		const org = await createOrganization();
		const owner = await signedInMember(org.id, "owner");
		const p = await createProject(org.id);
		for (let i = 0; i < 5; i++) {
			await submit(reportPayload(p.publicKey, { screenshot: PNG_DATA_URL }));
		}
		as(owner);
		for (const name of ["Two", "Three", "Four"]) {
			await fns.createProjectFn({ data: { organizationId: org.id, name } });
		}
		for (let i = 0; i < 3; i++) {
			await fns.inviteMemberFn({
				data: {
					organizationId: org.id,
					email: `guest${i}@example.com`,
					role: "member",
				},
			});
		}
		const created = await authRequest(
			"/organization/create",
			{ name: "Second", slug: "second-org" },
			owner.cookie,
		);
		expect(created.status).toBe(200);

		const usage = await fns.getUsageFn({ data: { organizationId: org.id } });
		expect(usage).toMatchObject({
			exempt: false,
			projects: { used: 4, max: null },
			members: { used: 4, max: null },
			reportsThisMonth: { used: 5, max: null },
			storage: { maxBytes: null },
		});
		expect(usage.storage.usedBytes).toBeGreaterThan(0);
	});
});

describe("reports per month", () => {
	it("refuses the report past the limit, before storing its screenshot", async () => {
		vi.stubEnv("LIMIT_REPORTS_PER_MONTH", "2");
		const { project: p } = await createWorkspace();
		await submit(reportPayload(p.publicKey));
		await submit(reportPayload(p.publicKey));
		const error = (await submitFailure(
			reportPayload(p.publicKey, { screenshot: PNG_DATA_URL }),
		)) as LimitReached;
		expect(error._tag).toBe("LimitReached");
		expect(error.limit).toBe("reports_per_month");
		expect(error.message).toBe(
			"This app cannot receive more reports right now. Please try again later.",
		);
		expect(await db.select().from(report)).toHaveLength(2);
		expect(storedFiles(p.id)).toEqual([]);
	});

	it("answers the widget with a 429, code limit_reached, Retry-After and its language", async () => {
		vi.stubEnv("LIMIT_REPORTS_PER_MONTH", "1");
		const { project: p } = await createWorkspace();
		expect((await postIngest(reportPayload(p.publicKey))).status).toBe(201);

		const refused = await postIngest(
			reportPayload(p.publicKey, {
				device: { language: "fr-FR" },
				screenshot: PNG_DATA_URL,
			}),
		);
		expect(refused.status).toBe(429);
		const retryAfter = Number(refused.headers.get("retry-after"));
		expect(retryAfter).toBeGreaterThan(0);
		expect(retryAfter).toBeLessThanOrEqual(31 * 24 * 3600);
		expect(await refused.json()).toEqual({
			error:
				"Cette application ne peut pas recevoir d'autres signalements pour le moment. Veuillez réessayer plus tard.",
			code: "limit_reached",
			limit: "reports_per_month",
		});

		const english = await postIngest(reportPayload(p.publicKey));
		expect(await english.json()).toMatchObject({
			error:
				"This app cannot receive more reports right now. Please try again later.",
			code: "limit_reached",
		});
		expect(storedFiles(p.id)).toEqual([]);
	});

	it("counts every project of the workspace, and issues created by hand, by agents or on the portal", async () => {
		vi.stubEnv("LIMIT_REPORTS_PER_MONTH", "3");
		const org = await createOrganization();
		const web = await createProject(org.id);
		const shop = await createProject(org.id, {
			portalEnabled: true,
			portalSlug: "shop-ideas",
		});
		await submit(reportPayload(web.publicKey));
		await run(
			Issues.use((issues) =>
				issues.create(shop.id, { type: "bug", title: "By hand" }, userActor),
			),
		);
		await run(
			Portal.use((portal) =>
				portal.suggest("shop-ideas", { title: "Dark mode" }, "voter-key-1"),
			),
		);

		const byHand = (await runFailure(
			Issues.use((issues) =>
				issues.create(web.id, { type: "bug", title: "One more" }, userActor),
			),
		)) as LimitReached;
		expect(byHand._tag).toBe("LimitReached");
		expect(byHand.message).toMatch(/limit of 3 reports and issues this month/);
		expect((await submitFailure(reportPayload(shop.publicKey)))._tag).toBe(
			"LimitReached",
		);
		expect(await db.select().from(issue)).toHaveLength(3);

		// Another workspace has its own month.
		const { project: other } = await createWorkspace();
		await submit(reportPayload(other.publicKey));
	});

	it("tells a portal visitor the page cannot take more ideas, in their words", async () => {
		vi.stubEnv("LIMIT_REPORTS_PER_MONTH", "0");
		const org = await createOrganization();
		await createProject(org.id, {
			portalEnabled: true,
			portalSlug: "acme-ideas",
		});
		const refused = fns.portalSuggestFn({
			data: { slug: "acme-ideas", title: "Export to CSV", locale: "fr" },
		});
		await expect(refused).rejects.toThrow(
			"Cette page ne peut pas recevoir d'autres idées pour le moment. Veuillez réessayer plus tard.",
		);
		expect(await statusOf(refused)).toBe(429);
		expect(await db.select().from(issue)).toEqual([]);
	});

	it("refuses an agent's create_issue over MCP with the reason", async () => {
		vi.stubEnv("LIMIT_REPORTS_PER_MONTH", "1");
		const { org, project: p } = await createWorkspace();
		const { token } = await createApiToken(org.id);
		const createIssue = async (title: string) => {
			const response = await handleMcpRequest(
				new Request("http://localhost:3000/api/mcp", {
					method: "POST",
					headers: {
						"content-type": "application/json",
						accept: "application/json, text/event-stream",
						"mcp-protocol-version": "2025-06-18",
						authorization: `Bearer ${token}`,
					},
					body: JSON.stringify({
						jsonrpc: "2.0",
						id: 1,
						method: "tools/call",
						params: {
							name: "create_issue",
							arguments: { project: p.id, type: "bug", title },
						},
					}),
				}),
			);
			const body = await response.text();
			const json = body.includes("data:")
				? (body
						.split("\n")
						.filter((line) => line.startsWith("data:"))
						.at(-1)
						?.slice(5) ?? "null")
				: body;
			return JSON.parse(json) as {
				result?: { isError?: boolean; content?: Array<{ text?: string }> };
			};
		};
		expect((await createIssue("First")).result?.isError).toBeFalsy();
		const refused = await createIssue("Second");
		expect(refused.result?.isError).toBe(true);
		expect(refused.result?.content?.[0]?.text).toMatch(
			/limit of 1 report or issue this month/,
		);
		expect(await db.select().from(issue)).toHaveLength(1);
	});

	it("starts again with the next month, and deleting does not give the month back", async () => {
		vi.stubEnv("LIMIT_REPORTS_PER_MONTH", "1");
		const org = await createOrganization();
		const november = new Date("2026-11-30T23:00:00Z");
		const december = new Date("2026-12-01T00:00:00Z");
		expect((await reserveReport(db, org.id, november)).ok).toBe(true);
		expect((await reserveReport(db, org.id, november)).ok).toBe(false);
		expect((await reserveReport(db, org.id, december)).ok).toBe(true);
		const rows = await db
			.select()
			.from(organizationUsage)
			.where(eq(organizationUsage.organizationId, org.id));
		expect(rows.map((r) => [r.month, r.reports]).sort()).toEqual([
			["2026-11", 1],
			["2026-12", 1],
		]);
	});

	it("never lets reports sent at once go past the limit", async () => {
		vi.stubEnv("LIMIT_REPORTS_PER_MONTH", "5");
		const { project: p } = await createWorkspace();
		const results = await Promise.allSettled(
			Array.from({ length: 12 }, () => submit(reportPayload(p.publicKey))),
		);
		expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(5);
		expect(await db.select().from(report)).toHaveLength(5);
	});

	it("emails the owners once at 80 % and once at 100 %", async () => {
		vi.stubEnv("LIMIT_REPORTS_PER_MONTH", "5");
		const outbox = captureMail();
		const org = await createOrganization("Atelier Nord");
		const p = await createProject(org.id);
		const owner = await createUser({ email: "owner@example.com" });
		await addMember(org.id, owner.id, "owner");
		const admin = await createUser({ email: "admin@example.com" });
		await addMember(org.id, admin.id, "admin");

		for (let i = 0; i < 3; i++) await submit(reportPayload(p.publicKey));
		await settle();
		expect(outbox).toHaveLength(0);
		await submit(reportPayload(p.publicKey));
		await waitForMail(outbox, 1);
		expect(outbox[0]).toMatchObject({
			to: "owner@example.com",
			subject: "Atelier Nord has used 80% of its reports for this month",
		});
		await submit(reportPayload(p.publicKey));
		await waitForMail(outbox, 2);
		expect(outbox[1]?.subject).toBe(
			"Atelier Nord has reached its reports for this month",
		);
		await submitFailure(reportPayload(p.publicKey));
		await submitFailure(reportPayload(p.publicKey));
		await settle();
		expect(outbox).toHaveLength(2);
	});
});

describe("screenshot storage", () => {
	it("records each screenshot's size", async () => {
		const { project: p } = await createWorkspace();
		const { id } = await submit(
			reportPayload(p.publicKey, { screenshot: screenshotOf(1000) }),
		);
		const [row] = await db.select().from(report).where(eq(report.id, id));
		expect(row?.screenshotBytes).toBe(1000);
	});

	it("refuses a screenshot past the limit, before storing it, and still takes reports without one", async () => {
		vi.stubEnv("LIMIT_STORAGE_MB", "1");
		const { project: p } = await createWorkspace();
		await submit(
			reportPayload(p.publicKey, { screenshot: screenshotOf(0.6 * MB) }),
		);
		expect(storedFiles(p.id)).toHaveLength(1);

		const response = await postIngest(
			reportPayload(p.publicKey, { screenshot: screenshotOf(0.6 * MB) }),
		);
		expect(response.status).toBe(429);
		expect(response.headers.get("retry-after")).toBeNull();
		expect(await response.json()).toEqual({
			error:
				"This app cannot receive more screenshots right now. Remove the screenshot and send your report again.",
			code: "limit_reached",
			limit: "storage",
		});
		expect(storedFiles(p.id)).toHaveLength(1);
		// Refused before it counted against the month.
		const [usage] = await db.select().from(organizationUsage);
		expect(usage?.reports).toBe(1);

		await submit(reportPayload(p.publicKey));
		expect(await db.select().from(report)).toHaveLength(2);
	});

	it("frees the room of deleted reports", async () => {
		vi.stubEnv("LIMIT_STORAGE_MB", "1");
		const { project: p } = await createWorkspace();
		const { id } = await submit(
			reportPayload(p.publicKey, { screenshot: screenshotOf(0.6 * MB) }),
		);
		await db.delete(report).where(eq(report.id, id));
		await submit(
			reportPayload(p.publicKey, { screenshot: screenshotOf(0.6 * MB) }),
		);
	});
});

describe("projects per workspace", () => {
	it("refuses the project past the limit with the reason", async () => {
		vi.stubEnv("LIMIT_PROJECTS_PER_ORGANIZATION", "2");
		const org = await createOrganization();
		await createProject(org.id);
		const owner = await signedInMember(org.id, "owner");
		as(owner);
		await fns.createProjectFn({ data: { organizationId: org.id, name: "B" } });
		const refused = fns.createProjectFn({
			data: { organizationId: org.id, name: "C" },
		});
		await expect(refused).rejects.toThrow(
			"This workspace has reached its limit of 2 projects on this server.",
		);
		expect(await statusOf(refused)).toBe(403);
		expect(
			await db.select().from(project).where(eq(project.organizationId, org.id)),
		).toHaveLength(2);
	});

	it("never lets projects created at once go past the limit", async () => {
		vi.stubEnv("LIMIT_PROJECTS_PER_ORGANIZATION", "2");
		const org = await createOrganization();
		const owner = await signedInMember(org.id, "owner");
		as(owner);
		await Promise.allSettled(
			["A", "B", "C", "D", "E"].map((name) =>
				fns.createProjectFn({ data: { organizationId: org.id, name } }),
			),
		);
		expect(
			await db.select().from(project).where(eq(project.organizationId, org.id)),
		).toHaveLength(2);
	});
});

describe("members per workspace", () => {
	it("counts invitations waiting as seats, in the dashboard", async () => {
		vi.stubEnv("LIMIT_MEMBERS_PER_ORGANIZATION", "3");
		const org = await createOrganization();
		const owner = await signedInMember(org.id, "owner");
		await signedInMember(org.id, "member");
		as(owner);
		const invite = (email: string) =>
			fns.inviteMemberFn({
				data: { organizationId: org.id, email, role: "member" },
			});
		await invite("first@example.com");
		await expect(invite("second@example.com")).rejects.toThrow(
			/limit of 3 members/,
		);
		expect(await db.select().from(invitation)).toHaveLength(1);

		const usage = await fns.getUsageFn({ data: { organizationId: org.id } });
		expect(usage.members).toEqual({ used: 3, max: 3 });
	});

	it("keeps the invitation when the workspace is full at joining", async () => {
		const org = await createOrganization();
		const owner = await createUser();
		await addMember(org.id, owner.id, "owner");
		const guest = await createUser({ email: "guest@example.com" });
		const [row] = await db
			.insert(invitation)
			.values({
				id: crypto.randomUUID(),
				organizationId: org.id,
				email: "guest@example.com",
				role: "member",
				status: "pending",
				expiresAt: new Date(Date.now() + 3600_000),
				inviterId: owner.id,
			})
			.returning();
		const token = signInvitation(row?.id as string);

		// The limit was lowered after the invitation was sent.
		vi.stubEnv("LIMIT_MEMBERS_PER_ORGANIZATION", "1");
		expect(await acceptInvitation(guest.id, guest.email, token)).toBe("full");
		const [still] = await db.select().from(invitation);
		expect(still?.status).toBe("pending");

		vi.stubEnv("LIMIT_MEMBERS_PER_ORGANIZATION", "2");
		expect(await acceptInvitation(guest.id, guest.email, token)).toBe("joined");
		expect(
			await db.select().from(member).where(eq(member.organizationId, org.id)),
		).toHaveLength(2);
	});
});

describe("Better Auth's organization endpoints, called directly", () => {
	it("refuse a workspace past the number a person may own", async () => {
		vi.stubEnv("LIMIT_ORGANIZATIONS_PER_USER", "1");
		const person = await signUp();
		const first = await authRequest(
			"/organization/create",
			{ name: "Mine", slug: "mine-org" },
			person.cookie,
		);
		expect(first.status).toBe(200);
		const second = await authRequest(
			"/organization/create",
			{ name: "Another", slug: "another-org" },
			person.cookie,
		);
		expect(second.status).toBe(403);
		expect(await second.json()).toMatchObject({
			code: "ORGANIZATION_LIMIT_REACHED",
			message: "You can own at most 1 workspace on this server.",
		});
		expect(
			await db
				.select()
				.from(organization)
				.where(eq(organization.slug, "another-org")),
		).toEqual([]);
	});

	it("let a member of another workspace create their own", async () => {
		vi.stubEnv("LIMIT_ORGANIZATIONS_PER_USER", "1");
		const other = await createOrganization();
		const person = await signedInMember(other.id, "member");
		const created = await authRequest(
			"/organization/create",
			{ name: "Mine", slug: "mine-org" },
			person.cookie,
		);
		expect(created.status).toBe(200);
	});

	it("refuse an invitation past the member limit", async () => {
		vi.stubEnv("LIMIT_MEMBERS_PER_ORGANIZATION", "2");
		const org = await createOrganization();
		const owner = await signedInMember(org.id, "owner");
		const first = await authRequest(
			"/organization/invite-member",
			{ organizationId: org.id, email: "one@example.com", role: "member" },
			owner.cookie,
		);
		expect(first.status, await first.clone().text()).toBe(200);
		const second = await authRequest(
			"/organization/invite-member",
			{ organizationId: org.id, email: "two@example.com", role: "member" },
			owner.cookie,
		);
		expect(second.status).toBe(403);
		expect(await second.json()).toMatchObject({
			code: "MEMBER_LIMIT_REACHED",
		});
		expect(await db.select().from(invitation)).toHaveLength(1);
	});
});

describe("exempt workspaces (LIMIT_EXEMPT_ORGANIZATIONS)", () => {
	const strict = () => {
		vi.stubEnv("LIMIT_REPORTS_PER_MONTH", "1");
		vi.stubEnv("LIMIT_STORAGE_MB", "0");
		vi.stubEnv("LIMIT_PROJECTS_PER_ORGANIZATION", "1");
		vi.stubEnv("LIMIT_MEMBERS_PER_ORGANIZATION", "1");
		vi.stubEnv("LIMIT_ORGANIZATIONS_PER_USER", "1");
	};

	it("have no limit, named by id", async () => {
		strict();
		const org = await createOrganization("Internal");
		vi.stubEnv("LIMIT_EXEMPT_ORGANIZATIONS", `other, ${org.id}`);
		const p = await createProject(org.id);
		for (let i = 0; i < 3; i++)
			await submit(reportPayload(p.publicKey, { screenshot: PNG_DATA_URL }));
		const owner = await signedInMember(org.id, "owner");
		as(owner);
		await fns.createProjectFn({ data: { organizationId: org.id, name: "B" } });
		await fns.inviteMemberFn({
			data: { organizationId: org.id, email: "x@example.com", role: "member" },
		});
		// Their people may create workspaces of their own, too.
		const created = await authRequest(
			"/organization/create",
			{ name: "Side", slug: "side-org" },
			owner.cookie,
		);
		expect(created.status).toBe(200);

		const usage = await fns.getUsageFn({ data: { organizationId: org.id } });
		expect(usage).toMatchObject({
			exempt: true,
			projects: { used: 2, max: null },
			reportsThisMonth: { used: 3, max: null },
			storage: { maxBytes: null },
		});
	});

	it("have no limit, named by slug, while the others keep theirs", async () => {
		strict();
		const internal = await createOrganization("Internal");
		vi.stubEnv("LIMIT_EXEMPT_ORGANIZATIONS", internal.slug);
		const mine = await createProject(internal.id);
		const { project: theirs } = await createWorkspace();
		for (let i = 0; i < 3; i++) await submit(reportPayload(mine.publicKey));
		await submit(reportPayload(theirs.publicKey));
		expect((await submitFailure(reportPayload(theirs.publicKey)))._tag).toBe(
			"LimitReached",
		);
	});
});
