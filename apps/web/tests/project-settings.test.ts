import { describe, expect, it } from "vitest";
import { normalizeOrigin, originLabel } from "#/lib/allowed-origins";
import { confirmsName } from "#/lib/confirm-name";
import {
	claimFirstReportMoment,
	installed,
	installSteps,
} from "#/lib/install-steps";
import { type Delivery, endpointHealth } from "#/lib/webhook-health";

describe("allowed sites", () => {
	it("adds the https people forget and keeps only the origin", () => {
		expect(normalizeOrigin("shop.atelier-nord.example")).toBe(
			"https://shop.atelier-nord.example",
		);
		expect(normalizeOrigin(" https://shop.example.com/checkout?x=1 ")).toBe(
			"https://shop.example.com",
		);
		expect(normalizeOrigin("http://localhost:3000/")).toBe(
			"http://localhost:3000",
		);
		expect(normalizeOrigin("localhost:5173")).toBe("http://localhost:5173");
		expect(normalizeOrigin("*")).toBe("*");
	});

	it("refuses what is not a site", () => {
		for (const bad of ["", "shop", "ftp://x.example", "a b.com", "https://"])
			expect(normalizeOrigin(bad)).toBeNull();
	});

	it("reads without the scheme", () => {
		expect(originLabel("https://shop.example.com")).toBe("shop.example.com");
		expect(originLabel("http://localhost:3000")).toBe("http://localhost:3000");
	});
});

describe("confirming a project's deletion", () => {
	it("needs its exact name, spaces around it aside", () => {
		expect(confirmsName("Web app", "Web app")).toBe(true);
		expect(confirmsName("  Web app ", "Web app")).toBe(true);
	});

	it("refuses anything else", () => {
		for (const typed of ["", "web app", "Web", "Web  app", "Web app!"])
			expect(confirmsName(typed, "Web app")).toBe(false);
	});
});

describe("install steps", () => {
	const report = {
		at: "2026-12-02T16:04:00.000Z",
		origin: "https://shop.example.com",
		sdk: "web",
		issueNumber: 1,
	};

	it("waits for a site and the first report on a new project", () => {
		const steps = installSteps({ allowedOrigins: [], firstReport: null });
		expect(steps.map((s) => [s.id, s.state])).toEqual([
			["key", "done"],
			["origin", "todo"],
			["report", "wait"],
		]);
		expect(installed({ allowedOrigins: [], firstReport: null })).toBe(false);
	});

	it("checks the site off once one is listed, any site does not count", () => {
		expect(
			installSteps({ allowedOrigins: ["*"], firstReport: null })[1]?.state,
		).toBe("todo");
		expect(
			installSteps({
				allowedOrigins: ["https://shop.example.com"],
				firstReport: null,
			})[1]?.state,
		).toBe("done");
	});

	it("is done when the first report came in, even from a mobile app", () => {
		const steps = installSteps({ allowedOrigins: [], firstReport: report });
		expect(steps.every((s) => s.state === "done")).toBe(true);
		expect(installed({ allowedOrigins: [], firstReport: report })).toBe(true);
	});

	it("celebrates the first report once per project", () => {
		const store = new Map<string, string>();
		const storage = {
			getItem: (k: string) => store.get(k) ?? null,
			setItem: (k: string, v: string) => void store.set(k, v),
		};
		expect(claimFirstReportMoment("p1", storage)).toBe(true);
		expect(claimFirstReportMoment("p1", storage)).toBe(false);
		expect(claimFirstReportMoment("p2", storage)).toBe(true);
		const refusing = {
			getItem: () => {
				throw new Error("denied");
			},
			setItem: () => undefined,
		};
		expect(claimFirstReportMoment("p1", refusing)).toBe(true);
	});
});

describe("webhook health", () => {
	const at = (minutes: number) =>
		new Date(Date.UTC(2026, 11, 4, 11, minutes)).toISOString();
	const delivery = (over: Partial<Delivery>): Delivery => ({
		id: Math.random().toString(36),
		endpointId: "e1",
		event: "issue.created",
		status: "success",
		attempts: 1,
		responseStatus: 200,
		lastError: null,
		createdAt: at(0),
		...over,
	});

	it("is idle before anything was sent", () => {
		expect(endpointHealth("e1", [])).toEqual({ state: "idle" });
		expect(
			endpointHealth("e1", [delivery({ status: "pending", attempts: 0 })]),
		).toEqual({ state: "idle" });
	});

	it("reads the newest settled delivery of this endpoint", () => {
		const list = [
			delivery({ endpointId: "e2", status: "failed", createdAt: at(9) }),
			delivery({ status: "pending", attempts: 0, createdAt: at(8) }),
			delivery({ status: "success", createdAt: at(7) }),
		];
		expect(endpointHealth("e1", list).state).toBe("ok");
	});

	it("counts the failures in a row and says when it retries", () => {
		const failing = endpointHealth("e1", [
			delivery({ status: "failed", responseStatus: 502, createdAt: at(9) }),
			delivery({ status: "failed", responseStatus: 502, createdAt: at(8) }),
			delivery({ status: "success", createdAt: at(7) }),
		]);
		expect(failing).toMatchObject({ state: "failing", failures: 2 });
		expect(
			endpointHealth("e1", [delivery({ status: "pending", attempts: 3 })])
				.state,
		).toBe("retrying");
	});
});
