import { describe, expect, it } from "vitest";
import { openRegression, parseAssigneeFilter } from "#/shared/issues";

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
