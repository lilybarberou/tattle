import { describe, expect, it } from "vitest";
import { en } from "#/i18n/messages/en";
import { fr } from "#/i18n/messages/fr";
import { normalizeOrigin, originLabel } from "#/lib/allowed-origins";
import { confirmsName } from "#/lib/confirm-name";
import {
	claimFirstReportMoment,
	installed,
	installSteps,
} from "#/lib/install-steps";
import {
	type Delivery,
	endpointHealth,
	shownEndpointUrl,
} from "#/lib/webhook-health";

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

describe("confirming a destructive setting", () => {
	// The red button of each dialog says what it does, in both languages:
	// never a bare "Confirm" or "Delete".
	const labels = (m: typeof en) => ({
		identityReplace: m.settings.identity.replaceConfirm,
		identityTurnOff: m.settings.identity.turnOffConfirm,
		webhook: m.settings.webhooks.deleteConfirm,
		channel: m.settings.chat.removeConfirm,
		site: m.settings.origins.removeConfirm,
		githubSecret: m.settings.github.newSecretConfirm,
		token: m.workspace.agents.revokeConfirm,
		app: m.workspace.agents.disconnectConfirm,
		invitation: m.workspace.members.revokeConfirm,
		aiKey: m.workspace.ai.removeConfirm,
	});

	it("names the action on the red button, never a bare verb", () => {
		for (const m of [en, fr]) {
			const generic = Object.values(m.common.actions);
			for (const label of Object.values(labels(m))) {
				expect(label.split(" ").length).toBeGreaterThan(1);
				expect(generic).not.toContain(label);
			}
		}
		expect(fr.settings.webhooks.deleteConfirm).toBe("Supprimer le webhook");
		expect(fr.workspace.agents.revokeConfirm).toBe("Révoquer le jeton");
	});

	it("warns that apps signing with the old identity secret stop being recognized", () => {
		expect(en.settings.identity.replaceDescription).toMatch(
			/no longer be recognized until their server signs with the new one/,
		);
		expect(fr.settings.identity.replaceDescription).toMatch(
			/ne seront plus reconnues tant que leur serveur ne signera pas avec le nouveau/,
		);
	});

	it("reminds that the last allowed site opens the key to any site", () => {
		expect(en.settings.origins.removeLastDescription("shop.example.com")).toBe(
			"It is the last site listed: once it is removed, any site, shop.example.com included, can send reports with this key.",
		);
		expect(en.settings.origins.removeDescription("shop.example.com")).toMatch(
			/widget on shop.example.com will no longer send reports/,
		);
	});

	it("recalls a webhook's address, but only the start of a chat URL", () => {
		expect(
			shownEndpointUrl({
				url: "https://hooks.example.com/tattle",
				format: "json",
			}),
		).toBe("https://hooks.example.com/tattle");
		expect(
			shownEndpointUrl({
				url: "https://discord.com/api/webhooks/123/AbCdEfGhIjKlMnOp",
				format: "discord",
			}),
		).toBe("https://discord.com/api/webhooks/123/AbCdEf…");
		expect(
			shownEndpointUrl({
				url: "https://hooks.slack.com/services/T0/B0/XyZ123secret",
				format: "slack",
			}),
		).toBe("https://hooks.slack.com/services/T0/B0/XyZ123…");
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
