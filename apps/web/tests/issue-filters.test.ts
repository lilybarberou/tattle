import { describe, expect, it } from "vitest";
import {
	openRegression,
	parseAssigneeFilter,
	pullRequestNumber,
	regressionStory,
} from "#/shared/issues";

describe("the person filter in the address", () => {
	it("reads no one, a person and an agent, and ignores the rest", () => {
		expect(parseAssigneeFilter(undefined)).toBeUndefined();
		expect(parseAssigneeFilter("none")).toBeNull();
		expect(parseAssigneeFilter("user:u-1")).toEqual({
			type: "user",
			id: "u-1",
		});
		expect(parseAssigneeFilter("agent:tok:2")).toEqual({
			type: "agent",
			id: "tok:2",
		});
		expect(parseAssigneeFilter("robot:1")).toBeUndefined();
		expect(parseAssigneeFilter("user:")).toBeUndefined();
	});
});

describe("a regression still open", () => {
	const done = (at: string) => ({
		action: "updated",
		data: { changes: { status: { from: "in_review", to: "done" } } },
		createdAt: at,
	});
	const regressed = (at: string, release: string | null = "2.4.1") => ({
		action: "regressed",
		data: release ? { release } : {},
		createdAt: at,
	});

	it("is the last comeback after the last time it was done", () => {
		expect(
			openRegression("todo", [
				done("2026-11-14T10:00:00Z"),
				regressed("2026-12-01T10:00:00Z"),
			]),
		).toEqual({ release: "2.4.1" });
		expect(
			openRegression("backlog", [regressed("2026-12-01T10:00:00Z", null)]),
		).toEqual({ release: null });
	});

	it("is over once done again, or when the issue is closed", () => {
		const history = [
			regressed("2026-12-01T10:00:00Z"),
			done("2026-12-02T10:00:00Z"),
		];
		expect(openRegression("todo", history)).toBeNull();
		expect(
			openRegression("done", [regressed("2026-12-01T10:00:00Z")]),
		).toBeNull();
		expect(openRegression("todo", [])).toBeNull();
	});
});

describe("the story of a regression", () => {
	const done = (at: string, by = "Malik Diallo") => ({
		action: "updated",
		data: { changes: { status: { from: "in_review", to: "done" } } },
		createdAt: at,
		actor: { name: by },
	});
	const linked = (at: string) => ({
		action: "updated",
		data: {
			changes: { prUrl: { from: null, to: "https://github.com/a/b/pull/88" } },
		},
		createdAt: at,
		actor: { name: "GitHub" },
	});
	const regressed = (at: string) => ({
		action: "regressed",
		data: {
			reportId: "rep_1",
			release: "2.4.1",
			changes: { status: { from: "done", to: "todo" } },
		},
		createdAt: at,
		actor: { name: "Tattle" },
	});

	it("tells when it was fixed, by whom, and the report that brought it back", () => {
		expect(
			regressionStory("todo", [
				linked("2026-11-13T10:00:00Z"),
				done("2026-11-14T10:00:00Z"),
				regressed("2026-12-01T10:00:00Z"),
			]),
		).toEqual({
			release: "2.4.1",
			reportId: "rep_1",
			regressedAt: "2026-12-01T10:00:00Z",
			fixedAt: "2026-11-14T10:00:00Z",
			fixedBy: "Malik Diallo",
			reopenedTo: "todo",
			prChangedSinceFix: false,
		});
	});

	it("keeps the last fix before the comeback, and notices a pull request linked since", () => {
		const story = regressionStory("todo", [
			done("2026-11-01T10:00:00Z", "Ada"),
			regressed("2026-11-05T10:00:00Z"),
			done("2026-11-14T10:00:00Z", "Malik Diallo"),
			regressed("2026-12-01T10:00:00Z"),
			linked("2026-12-02T10:00:00Z"),
		]);
		expect(story?.fixedBy).toBe("Malik Diallo");
		expect(story?.prChangedSinceFix).toBe(true);
	});

	it("is null when no regression is open", () => {
		expect(
			regressionStory("done", [regressed("2026-12-01T10:00:00Z")]),
		).toBeNull();
		expect(regressionStory("todo", [done("2026-11-14T10:00:00Z")])).toBeNull();
	});
});

describe("a pull request's number", () => {
	it("is read from a GitHub address", () => {
		expect(pullRequestNumber("https://github.com/acme/shop/pull/88")).toBe(88);
		expect(
			pullRequestNumber("https://github.com/acme/shop/pull/88/files"),
		).toBe(88);
		expect(
			pullRequestNumber("https://gitlab.com/acme/shop/-/merge_requests/3"),
		).toBeNull();
		expect(pullRequestNumber(null)).toBeNull();
	});
});
