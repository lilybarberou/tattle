import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "#/db";
import { activity, issue, report, reportMessage } from "#/db/schema";
import type { Principal } from "#/server/Access";
import { Conversations } from "#/server/Conversations";
import { Duplicates } from "#/server/Duplicates";
import * as fns from "#/server/fns";
import { Ingest } from "#/server/Ingest";
import { Issues } from "#/server/Issues";
import { Overview } from "#/server/Overview";
import { Portal } from "#/server/Portal";
import type { IssueStatus } from "#/shared/issues";
import {
	agentActor,
	createWorkspace,
	reportPayload,
	userActor,
} from "./helpers/factories";
import { resetRequestContext, signInWith } from "./helpers/request-context";
import { run, runFailure, setupTestDatabase } from "./helpers/runtime";
import { signedInMember } from "./helpers/session";

vi.mock("@tanstack/react-start", () => import("./helpers/start-mock"));
vi.mock("@tanstack/react-start/server", () => import("./helpers/start-mock"));

setupTestDatabase();
beforeEach(() => resetRequestContext());

const KEY = "device-key-for-the-archive-tests-0123456789";

const submit = (projectKey: string, message?: string) =>
	run(
		Ingest.use((ingest) =>
			ingest.submit(
				reportPayload(projectKey, {
					reporterKey: KEY,
					...(message ? { message } : {}),
				}),
				null,
			),
		),
	);

const create = (
	projectId: string,
	title: string,
	status: IssueStatus = "backlog",
	type: "bug" | "feature" = "bug",
) =>
	run(
		Issues.use((issues) =>
			issues.create(projectId, { type, title, status }, userActor),
		),
	);

const setArchived = (projectId: string, number: number, archived = true) =>
	run(
		Issues.use((issues) =>
			issues.setArchived(projectId, number, archived, userActor),
		),
	);

const get = (projectId: string, number: number) =>
	run(Issues.use((issues) => issues.get(projectId, number)));

const timeline = async (projectId: string, number: number) =>
	(await get(projectId, number)).activity.map((a) => ({
		action: a.action,
		actor: a.actor.name,
		reason: a.data?.reason,
	}));

describe("Issues.setArchived", () => {
	it("keeps the status, reports, conversations and screenshots, and is reversible", async () => {
		const { project: p } = await createWorkspace();
		const sent = await submit(p.publicKey);
		await run(
			Issues.use((issues) =>
				issues.update(p.id, 1, { status: "in_progress" }, userActor),
			),
		);
		await run(
			Conversations.use((c) => c.reply(p.id, sent.id, "Looking", agentActor)),
		);
		const before = {
			reports: await db.select().from(report),
			messages: await db.select().from(reportMessage),
		};

		const archived = await setArchived(p.id, 1);
		expect(archived.status).toBe("in_progress");
		expect(archived.archivedAt).toEqual(expect.any(String));
		// Still opens by its number, and says so.
		expect((await get(p.id, 1)).issue.archivedAt).toBe(archived.archivedAt);

		const back = await setArchived(p.id, 1, false);
		expect(back).toMatchObject({ status: "in_progress", archivedAt: null });
		expect(await db.select().from(report)).toEqual(before.reports);
		expect(await db.select().from(reportMessage)).toEqual(before.messages);
		expect((await timeline(p.id, 1)).slice(-2)).toEqual([
			{ action: "archived", actor: "Ada", reason: undefined },
			{ action: "unarchived", actor: "Ada", reason: undefined },
		]);
	});

	it("records nothing when nothing changes", async () => {
		const { project: p } = await createWorkspace();
		await create(p.id, "Broken");
		await setArchived(p.id, 1, false);
		const first = await setArchived(p.id, 1);
		const second = await setArchived(p.id, 1);
		expect(second.archivedAt).toBe(first.archivedAt);
		expect((await timeline(p.id, 1)).map((a) => a.action)).toEqual([
			"created",
			"archived",
		]);
	});

	it("answers NotFound for another project's issue", async () => {
		const { project: mine } = await createWorkspace();
		const { project: theirs } = await createWorkspace();
		await create(theirs.id, "Broken");
		const error = await runFailure(
			Issues.use((issues) => issues.setArchived(mine.id, 1, true, userActor)),
		);
		expect(error._tag).toBe("NotFound");
		expect((await db.select().from(issue))[0]?.archivedAt).toBeNull();
	});
});

describe("an archived issue is absent from", () => {
	it("lists, unless asked for", async () => {
		const { project: p } = await createWorkspace();
		await create(p.id, "Kept");
		await create(p.id, "Put away", "triage");
		await setArchived(p.id, 2);
		const numbers = async (archived?: "include" | "only") =>
			(
				await run(
					Issues.use((issues) => issues.list({ projectId: p.id, archived })),
				)
			)
				.map((i) => i.number)
				.sort();
		expect(await numbers()).toEqual([1]);
		expect(await numbers("include")).toEqual([1, 2]);
		expect(await numbers("only")).toEqual([2]);
	});

	it("counts and the overview", async () => {
		const { org, project: p } = await createWorkspace();
		await submit(p.publicKey);
		await create(p.id, "Dark mode", "todo", "feature");
		await db.update(issue).set({ voteCount: 3 }).where(eq(issue.number, 2));
		const viewer: Principal = {
			kind: "user",
			userId: "user-1",
			name: "Ada",
			organizationIds: [org.id],
		};
		const overview = () =>
			run(Overview.use((o) => o.get(viewer, p.id, new Date())));
		const counts = () => run(Issues.use((issues) => issues.counts(p.id)));
		const shown = await overview();
		expect(shown.topVoted).toHaveLength(1);
		expect(shown.oldestTriageAt).not.toBeNull();
		expect(await counts()).toMatchObject({ triage: 1, todo: 1 });

		await run(
			Issues.use((issues) =>
				issues.update(p.id, 1, { status: "todo" }, userActor),
			),
		);
		expect((await overview()).topReported).toHaveLength(1);
		await setArchived(p.id, 1);
		await setArchived(p.id, 2);
		const after = await overview();
		expect(after.topReported).toEqual([]);
		expect(after.topVoted).toEqual([]);
		expect(JSON.stringify(after)).not.toContain("Dark mode");
		expect(Object.values(await counts()).every((n) => !n)).toBe(true);
	});

	it("search, by title and by report message, unless asked for", async () => {
		const { project: p } = await createWorkspace();
		await submit(p.publicKey, "The turnstile keeps spinning");
		await setArchived(p.id, 1);
		const search = (includeArchived?: boolean) =>
			run(
				Issues.use((issues) =>
					issues.search(
						p.id,
						"turnstile spinning",
						10,
						undefined,
						includeArchived,
					),
				),
			);
		expect(await search()).toEqual([]);
		expect((await search(true)).map((i) => i.number)).toEqual([1]);
	});

	it("duplicate suggestions, old and new", async () => {
		const { project: p } = await createWorkspace();
		await create(p.id, "Checkout button does nothing on mobile");
		const copy = await create(
			p.id,
			"Checkout button does nothing on mobile",
			"triage",
		);
		const suggest = () => run(Duplicates.use((d) => d.suggest(copy.id)));
		expect((await suggest())?.issue.number).toBe(1);
		expect((await get(p.id, 2)).duplicateSuggestion?.issue.number).toBe(1);

		await setArchived(p.id, 1);
		// The one already stored is hidden, and no new one is made.
		expect((await get(p.id, 2)).duplicateSuggestion).toBeNull();
		expect(await run(Duplicates.use((d) => d.candidates(copy.id)))).toEqual([]);
		expect(await suggest()).toBeNull();
	});

	it("the public portal, votes included", async () => {
		const { project: p } = await createWorkspace({
			portalEnabled: true,
			portalSlug: "ideas",
		});
		await create(p.id, "Dark mode", "todo", "feature");
		await setArchived(p.id, 1);
		expect(
			(await run(Portal.use((portal) => portal.get("ideas", null)))).requests,
		).toEqual([]);
		expect(
			(
				await runFailure(
					Portal.use((portal) => portal.toggleVote("ideas", 1, "visitor")),
				)
			)._tag,
		).toBe("NotFound");
		await setArchived(p.id, 1, false);
		expect(
			(await run(Portal.use((portal) => portal.get("ideas", null)))).requests,
		).toHaveLength(1);
	});
});

describe("what a user sends takes an issue out of the archive", () => {
	it("when the reporter writes in the conversation, and the team sees it wait", async () => {
		const { project: p } = await createWorkspace();
		const sent = await submit(p.publicKey);
		await setArchived(p.id, 1);

		// The team's own words leave it where it is.
		await run(
			Conversations.use((c) => c.reply(p.id, sent.id, "Fixed?", agentActor)),
		);
		expect((await get(p.id, 1)).issue.archivedAt).not.toBeNull();

		await run(
			Conversations.use((c) =>
				c.postMine(
					{ projectKey: p.publicKey, origin: null, reporterKey: KEY },
					sent.id,
					"Still broken",
				),
			),
		);
		expect((await get(p.id, 1)).issue).toMatchObject({
			archivedAt: null,
			status: "triage",
		});
		expect((await timeline(p.id, 1)).at(-1)).toEqual({
			action: "unarchived",
			actor: "Tattle",
			reason: "reporter_message",
		});
		const waiting = await run(
			Issues.use((issues) => issues.awaitingReplies(p.id)),
		);
		expect(waiting).toHaveLength(1);
	});

	it("when a report is moved to it", async () => {
		const { project: p } = await createWorkspace();
		const sent = await submit(p.publicKey);
		await create(p.id, "Known problem", "done");
		await setArchived(p.id, 2);
		await run(
			Issues.use((issues) => issues.moveReport(p.id, sent.id, 2, userActor)),
		);
		expect((await get(p.id, 2)).issue.archivedAt).toBeNull();
		expect(await timeline(p.id, 2)).toContainEqual({
			action: "unarchived",
			actor: "Tattle",
			reason: "report",
		});
	});

	it("when a duplicate is merged into it, reports or not", async () => {
		const { project: p } = await createWorkspace();
		await create(p.id, "Known problem");
		await create(p.id, "Same problem");
		await setArchived(p.id, 1);
		await run(
			Issues.use((issues) => issues.markDuplicate(p.id, 2, 1, userActor)),
		);
		expect((await get(p.id, 1)).issue.archivedAt).toBeNull();
		expect((await timeline(p.id, 1)).at(-1)).toEqual({
			action: "unarchived",
			actor: "Tattle",
			reason: "duplicate",
		});
	});

	it("but a refused merge changes nothing", async () => {
		const { project: p } = await createWorkspace();
		await create(p.id, "Known problem");
		await setArchived(p.id, 1);
		await runFailure(
			Issues.use((issues) => issues.markDuplicate(p.id, 1, 1, userActor)),
		);
		expect((await get(p.id, 1)).issue.archivedAt).not.toBeNull();
		expect(
			(await db.select().from(activity)).filter(
				(a) => a.action === "unarchived",
			),
		).toEqual([]);
	});
});

describe("archiving from the dashboard", () => {
	it("is open to any member, and to nobody else", async () => {
		const { org, project: p } = await createWorkspace();
		const { org: elsewhere } = await createWorkspace();
		await create(p.id, "Broken", "triage");
		signInWith((await signedInMember(elsewhere.id, "owner")).cookie);
		const archive = (archived: boolean) =>
			fns.setIssueArchivedFn({
				data: { projectId: p.id, number: 1, archived },
			});
		await expect(archive(true)).rejects.toMatchObject({ status: 404 });

		signInWith((await signedInMember(org.id, "member")).cookie);
		expect((await archive(true)).archivedAt).not.toBeNull();
		const list = (archived?: boolean) =>
			fns.listIssuesFn({ data: { projectId: p.id, archived } });
		expect(await list()).toEqual([]);
		expect((await list(true)).map((i) => i.number)).toEqual([1]);
		const search = (query: string) =>
			fns.searchIssuesFn({ data: { projectId: p.id, query } });
		expect(await search("broken")).toEqual([]);
		// Naming its number still finds it, as opening it does.
		expect((await search("#1")).map((i) => i.number)).toEqual([1]);

		const badges = async () => {
			const workspace = await fns.getWorkspaceFn();
			return workspace.projects.find((x) => x.id === p.id);
		};
		expect((await badges())?.triageCount).toBe(0);
		await archive(false);
		expect((await badges())?.triageCount).toBe(1);
	});
});
