import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "#/db";
import { project } from "#/db/schema";
import { Route as widgetRoute } from "#/routes/api/v1/widget.$projectKey";
import * as fns from "#/server/fns";
import { HttpError } from "#/server/runtime";
import {
	accentText,
	compactAppearance,
	contrastRatio,
	readAppearance,
	widgetAppearanceSchema,
} from "#/shared/widget-appearance";
import { createWorkspace } from "./helpers/factories";
import {
	requestContext,
	resetRequestContext,
	signInWith,
} from "./helpers/request-context";
import { setupTestDatabase } from "./helpers/runtime";
import { signedInMember } from "./helpers/session";

vi.mock("@tanstack/react-router", () => import("./helpers/router-mock"));
vi.mock("@tanstack/react-start", () => import("./helpers/start-mock"));
vi.mock("@tanstack/react-start/server", () => import("./helpers/start-mock"));

setupTestDatabase();
beforeEach(() => resetRequestContext());
afterEach(() => vi.unstubAllEnvs());

type Handler = (ctx: {
	request: Request;
	params: Record<string, string>;
}) => Promise<Response> | Response;
const handler = (method: string) =>
	(widgetRoute as unknown as { server: { handlers: Record<string, Handler> } })
		.server.handlers[method] as Handler;

const ORIGIN = "https://shop.example.com";
const getConfig = (projectKey: string) =>
	handler("GET")({
		request: new Request(`http://localhost:3000/api/v1/widget/${projectKey}`, {
			headers: { origin: ORIGIN },
		}),
		params: { projectKey },
	});

describe("the widget's appearance, as stored", () => {
	it("keeps only what differs from the defaults", () => {
		const parsed = widgetAppearanceSchema.parse({
			launcher: "label",
			side: "right",
			text: { en: "  ", fr: " Un souci ? " },
			accent: "#1F7A4D",
			colorScheme: "system",
			icon: "bubble",
			foldOnScroll: true,
		});
		expect(compactAppearance(parsed)).toEqual({
			text: { fr: "Un souci ?" },
			accent: "#1f7a4d",
		});
		expect(
			compactAppearance(widgetAppearanceSchema.parse({ launcher: "label" })),
		).toBeNull();
		expect(
			compactAppearance({
				launcher: "tab",
				side: "left",
				colorScheme: "dark",
				icon: "bug",
				foldOnScroll: false,
			}),
		).toEqual({
			launcher: "tab",
			side: "left",
			colorScheme: "dark",
			icon: "bug",
			foldOnScroll: false,
		});
	});

	it("refuses what the widgets could not read", () => {
		for (const bad of [
			{ launcher: "square" },
			{ accent: "red" },
			{ accent: "#12345" },
			{ side: "top" },
			{ text: { en: "x".repeat(41) } },
		])
			expect(widgetAppearanceSchema.safeParse(bad).success).toBe(false);
	});

	it("reads an older or damaged value without failing", () => {
		expect(readAppearance(null)).toEqual({});
		expect(
			readAppearance({ launcher: "square", accent: "#ABCDEF", icon: "bug" }),
		).toEqual({ accent: "#abcdef", icon: "bug" });
	});

	it("puts white or ink on the accent, whichever reads best", () => {
		expect(accentText("#1f7a4d").color).toBe("#ffffff");
		expect(accentText("#fde047").color).toBe("#18181b");
		expect(contrastRatio("#ffffff", "#000000")).toBeCloseTo(21);
		expect(accentText("#18181b").ratio).toBeGreaterThan(17);
	});
});

describe("GET /api/v1/widget/<public key>", () => {
	it("answers the defaults, from any site, for a project never set", async () => {
		const { project: p } = await createWorkspace();
		const response = await getConfig(p.publicKey);
		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({ appearance: {} });
		expect(response.headers.get("access-control-allow-origin")).toBe(ORIGIN);
		expect(response.headers.get("cache-control")).toBe("public, max-age=60");
	});

	it("answers the project's settings, and nothing else", async () => {
		const { project: p } = await createWorkspace();
		await db
			.update(project)
			.set({
				widgetAppearance: { launcher: "tab", side: "left", accent: "#1f7a4d" },
				identitySecret: "secret",
			})
			.where(eq(project.id, p.id));
		const body = await (await getConfig(p.publicKey)).json();
		expect(body).toEqual({
			appearance: { launcher: "tab", side: "left", accent: "#1f7a4d" },
		});
		expect(JSON.stringify(body)).not.toContain("secret");
	});

	it("says 404 for a key that is unknown or malformed", async () => {
		expect((await getConfig(`pk_${"0".repeat(32)}`)).status).toBe(404);
		expect((await getConfig("pk_nope")).status).toBe(404);
	});

	it("answers the preflight", async () => {
		const response = await handler("OPTIONS")({
			request: new Request("http://localhost:3000/api/v1/widget/pk_x", {
				method: "OPTIONS",
				headers: { origin: ORIGIN },
			}),
			params: { projectKey: "pk_x" },
		});
		expect(response.status).toBe(204);
		expect(response.headers.get("access-control-allow-methods")).toBe(
			"GET, OPTIONS",
		);
	});

	it("limits how often one address asks", async () => {
		vi.stubEnv("WIDGET_CONFIG_LIMIT_PER_IP", "2");
		requestContext.ip = "203.0.113.77";
		const { project: p } = await createWorkspace();
		expect((await getConfig(p.publicKey)).status).toBe(200);
		expect((await getConfig(p.publicKey)).status).toBe(200);
		const limited = await getConfig(p.publicKey);
		expect(limited.status).toBe(429);
		expect(limited.headers.get("retry-after")).toBeTruthy();
	});
});

describe("Settings → Widget", () => {
	it("saves what an admin chose, served to the widgets, and resets it", async () => {
		const { org, project: p } = await createWorkspace();
		signInWith((await signedInMember(org.id, "admin")).cookie);
		await fns.updateProjectFn({
			data: {
				projectId: p.id,
				widgetAppearance: {
					launcher: "small",
					side: "right",
					text: { en: "Help", fr: "" },
					accent: "#0F766E",
					colorScheme: "system",
					icon: "bubble",
					foldOnScroll: true,
				},
			},
		});
		const saved = await fns.getProjectFn({ data: { projectId: p.id } });
		expect(saved.widgetAppearance).toEqual({
			launcher: "small",
			text: { en: "Help" },
			accent: "#0f766e",
		});
		expect(await (await getConfig(p.publicKey)).json()).toEqual({
			appearance: saved.widgetAppearance,
		});

		// Other settings leave it alone; null puts back the defaults.
		await fns.updateProjectFn({ data: { projectId: p.id, name: "Shop" } });
		expect(
			(await fns.getProjectFn({ data: { projectId: p.id } })).widgetAppearance,
		).toEqual(saved.widgetAppearance);
		await fns.updateProjectFn({
			data: { projectId: p.id, widgetAppearance: null },
		});
		const [row] = await db
			.select({ value: project.widgetAppearance })
			.from(project)
			.where(eq(project.id, p.id));
		expect(row?.value).toBeNull();
	});

	it("is for owners and admins only", async () => {
		const { org, project: p } = await createWorkspace();
		signInWith((await signedInMember(org.id, "member")).cookie);
		await expect(
			fns.updateProjectFn({
				data: { projectId: p.id, widgetAppearance: { launcher: "tab" } },
			}),
		).rejects.toBeInstanceOf(HttpError);
	});
});
