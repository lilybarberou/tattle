import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "#/db";
import { duplicateSuggestion, issue, report, reportMessage } from "#/db/schema";
import * as fns from "#/server/fns";
import { Ingest } from "#/server/Ingest";
import { type IssueFilter, type IssuePatch, Issues } from "#/server/Issues";
import { createWorkspace, reportPayload, userActor } from "./helpers/factories";
import { resetRequestContext, signInWith } from "./helpers/request-context";
import { run, setupTestDatabase } from "./helpers/runtime";
import { signedInMember } from "./helpers/session";

vi.mock("@tanstack/react-start", () => import("./helpers/start-mock"));
vi.mock("@tanstack/react-start/server", () => import("./helpers/start-mock"));

setupTestDatabase();
beforeEach(() => resetRequestContext());

const submit = (projectKey: string, message: string) =>
	run(
		Ingest.use((ingest) =>
			ingest.submit(reportPayload(projectKey, { message }), null),
		),
	);
const list = (filter: IssueFilter) =>
	run(Issues.use((issues) => issues.list(filter)));
const update = (projectId: string, number: number, patch: IssuePatch) =>
	run(
		Issues.use((issues) => issues.update(projectId, number, patch, userActor)),
	);
const numbers = (items: Array<{ number: number }>) =>
	items.map((i) => i.number);

/** Three accepted issues with different priorities, labels, assignees and reports. */
const threeIssues = async () => {
	const { project: p } = await createWorkspace();
	for (const message of ["Cart empties", "Search is slow", "Pay button dead"])
		await submit(p.publicKey, message);
	await update(p.id, 1, { status: "backlog", priority: 0, labels: ["cart"] });
	await update(p.id, 2, {
		status: "todo",
		priority: 3,
		labels: ["search", "mobile"],
		assignee: { type: "user", id: "u-malik", name: "Malik" },
	});
	await update(p.id, 3, {
		status: "todo",
		priority: 1,
		labels: ["cart", "pay"],
	});
	// #2 is the most reported.
	const [second] = await db.select().from(issue).where(eq(issue.number, 2));
	await db
		.update(issue)
		.set({ reportCount: 4 })
		.where(eq(issue.id, second?.id ?? ""));
	return p;
};

describe("sorting the issue list", () => {
	it("puts the most urgent first and no priority last", async () => {
		const p = await threeIssues();
		expect(numbers(await list({ projectId: p.id, sort: "priority" }))).toEqual([
			3, 2, 1,
		]);
	});

	it("sorts by reports, by creation, and by activity by default", async () => {
		const p = await threeIssues();
		expect(numbers(await list({ projectId: p.id, sort: "reports" }))[0]).toBe(
			2,
		);
		expect(numbers(await list({ projectId: p.id, sort: "created" }))).toEqual([
			3, 2, 1,
		]);
		await update(p.id, 1, { title: "Cart empties after sign-in" });
		expect(numbers(await list({ projectId: p.id }))[0]).toBe(1);
	});
});

describe("filtering the issue list", () => {
	it("by priority, label, person and no one", async () => {
		const p = await threeIssues();
		expect(numbers(await list({ projectId: p.id, priorities: [1] }))).toEqual([
			3,
		]);
		expect(
			numbers(
				await list({ projectId: p.id, labels: ["cart"], sort: "created" }),
			),
		).toEqual([3, 1]);
		expect(
			numbers(await list({ projectId: p.id, labels: ["cart", "pay"] })),
		).toEqual([3]);
		expect(
			numbers(
				await list({
					projectId: p.id,
					assignee: { type: "user", id: "u-malik" },
				}),
			),
		).toEqual([2]);
		expect(
			numbers(await list({ projectId: p.id, assignee: null, sort: "created" })),
		).toEqual([3, 1]);
	});
});

describe("list signals", () => {
	it("adds the open duplicate suggestion and the regression only when asked", async () => {
		const { project: p } = await createWorkspace();
		await submit(p.publicKey, "Cart empties after sign-in");
		await update(p.id, 1, { status: "done" });
		await submit(p.publicKey, "Cart reloads in a loop at sign-in");
		const [first, second] = await db
			.select()
			.from(issue)
			.where(eq(issue.projectId, p.id))
			.orderBy(issue.number);
		// A report sent after #1 was done lands on it: a regression.
		const third = await submit(p.publicKey, "Cart empties, again");
		const [late] = await db
			.select()
			.from(report)
			.where(eq(report.id, third.id));
		await db
			.update(report)
			.set({ release: "2.4.1" })
			.where(eq(report.id, late?.id ?? ""));
		await run(
			Issues.use((issues) =>
				issues.moveReport(p.id, late?.id ?? "", 1, userActor),
			),
		);

		// Written last: the duplicate check that follows each report runs in
		// the background and rewrites the suggestions.
		await new Promise((resolve) => setTimeout(resolve, 200));
		await db.delete(duplicateSuggestion);
		await db.insert(duplicateSuggestion).values({
			issueId: second?.id ?? "",
			suggestedIssueId: first?.id ?? "",
			source: "ai",
			reason: "Both are about the cart at sign-in.",
		});

		const plain = await list({ projectId: p.id });
		expect(plain[0]).not.toHaveProperty("regression");
		expect(plain[0]).not.toHaveProperty("suggestedDuplicate");

		const items = await list({ projectId: p.id, withSignals: true });
		const byNumber = new Map(items.map((i) => [i.number, i]));
		expect(byNumber.get(1)?.regression).toEqual({ release: "2.4.1" });
		expect(byNumber.get(2)?.suggestedDuplicate).toBe(1);
		expect(byNumber.get(3)?.suggestedDuplicate ?? null).toBeNull();

		// Done again: no longer a regression. Dismissed: no longer a duplicate.
		await update(p.id, 1, { status: "done" });
		await db
			.update(duplicateSuggestion)
			.set({ dismissedAt: new Date() })
			.where(eq(duplicateSuggestion.issueId, second?.id ?? ""));
		const after = new Map(
			(await list({ projectId: p.id, withSignals: true })).map((i) => [
				i.number,
				i,
			]),
		);
		expect(after.get(1)?.regression).toBeNull();
		expect(after.get(2)?.suggestedDuplicate).toBeNull();
	});
});

describe("the To answer queue", () => {
	const say = async (
		reportId: string,
		authorType: "reporter" | "user",
		minutesAgo: number,
	) =>
		db.insert(reportMessage).values({
			id: randomUUID(),
			reportId,
			authorType,
			authorName: authorType === "reporter" ? "Léa" : "Camille",
			body: `${authorType} ${minutesAgo}`,
			createdAt: new Date(Date.now() - minutesAgo * 60_000),
		});

	it("lists the conversations where the reporter wrote last, as the pill and the count", async () => {
		const { project: p, org } = await createWorkspace();
		for (const message of ["Pay button dead", "Search slow", "Footer cut"])
			await submit(p.publicKey, message);
		const reports = await db
			.select({ id: report.id, number: issue.number })
			.from(report)
			.innerJoin(issue, eq(issue.id, report.issueId))
			.orderBy(issue.number);
		const [one, two, three] = reports.map((r) => r.id);
		// #1: answered, then the reporter wrote again. #2: answered last.
		// #3: the reporter wrote first, long ago.
		await say(one ?? "", "reporter", 50);
		await say(one ?? "", "user", 40);
		await say(one ?? "", "reporter", 10);
		await say(two ?? "", "reporter", 30);
		await say(two ?? "", "user", 20);
		await say(three ?? "", "reporter", 120);

		const queue = await run(
			Issues.use((issues) => issues.awaitingReplies(p.id)),
		);
		expect(queue.map((q) => q.issue.number)).toEqual([3, 1]);
		expect(queue[1]).toMatchObject({
			reportId: one,
			message: "reporter 10",
			issue: { title: "Pay button dead", status: "triage" },
		});

		const items = await list({ projectId: p.id });
		expect(
			items
				.filter((i) => i.awaitingReply)
				.map((i) => i.number)
				.sort(),
		).toEqual([1, 3]);

		const owner = await signedInMember(org.id, "owner");
		signInWith(owner.cookie);
		const workspace = await fns.getWorkspaceFn();
		expect(workspace.projects.find((x) => x.id === p.id)?.awaitingCount).toBe(
			2,
		);
		expect(
			(await fns.listAwaitingRepliesFn({ data: { projectId: p.id } })).length,
		).toBe(2);
	});
});
