import { readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "#/db";
import { project } from "#/db/schema";
import * as fns from "#/server/fns";
import {
	LABEL_COLORS,
	nextLabelColor,
	normalizeLabel,
	readLabelColors,
} from "#/shared/labels";
import { createOrganization, createWorkspace } from "./helpers/factories";
import { resetRequestContext, signInWith } from "./helpers/request-context";
import { setupTestDatabase } from "./helpers/runtime";
import { type SignedIn, signedInMember } from "./helpers/session";

vi.mock("@tanstack/react-start", () => import("./helpers/start-mock"));
vi.mock("@tanstack/react-start/server", () => import("./helpers/start-mock"));

setupTestDatabase();
beforeEach(() => resetRequestContext());

const as = (person: SignedIn) => signInWith(person.cookie);

describe("the label palette", () => {
	it("hands out the free colours first, then goes round again", () => {
		expect(nextLabelColor({})).toBe("red");
		expect(nextLabelColor({ checkout: "red", ui: "blue" })).toBe("orange");
		const all = Object.fromEntries(
			LABEL_COLORS.map((color, i) => [`l${i}`, color]),
		);
		expect(nextLabelColor(all)).toBe("red");
		expect(nextLabelColor({ ...all, extra: "red" })).toBe("orange");
	});

	it("keeps only known colours from a project row", () => {
		expect(
			readLabelColors({ " Checkout ": "orange", ui: "chartreuse", n: 3 }),
		).toEqual({ checkout: "orange" });
		expect(readLabelColors(null)).toEqual({});
		expect(readLabelColors(["red"])).toEqual({});
	});

	it("stores labels trimmed and in lower case", () => {
		expect(normalizeLabel("  Mobile ")).toBe("mobile");
	});

	it("has a token per colour, in light and dark", () => {
		const css = readFileSync(
			new URL("../src/styles.css", import.meta.url),
			"utf8",
		);
		for (const color of LABEL_COLORS) {
			const values = css.match(
				new RegExp(`--label-${color}: #[0-9a-f]{6};`, "g"),
			);
			expect(values, color).toHaveLength(2);
			expect(css).toContain(`--color-label-${color}: var(--label-${color});`);
		}
	});
});

describe("label colours", () => {
	it("start empty, so existing labels keep their computed hue", async () => {
		const { org, project: p } = await createWorkspace();
		as(await signedInMember(org.id, "member"));
		const workspace = await fns.getWorkspaceFn();
		expect(workspace.projects.find((x) => x.id === p.id)?.labelColors).toEqual(
			{},
		);
	});

	it("are set by any member and read with the workspace", async () => {
		const { org, project: p } = await createWorkspace();
		as(await signedInMember(org.id, "member"));
		expect(
			await fns.setLabelColorFn({
				data: { projectId: p.id, label: " Checkout ", color: "orange" },
			}),
		).toEqual({ label: "checkout", color: "orange" });
		await fns.setLabelColorFn({
			data: { projectId: p.id, label: "ui", color: "pink" },
		});
		// Changing a colour keeps the others.
		await fns.setLabelColorFn({
			data: { projectId: p.id, label: "checkout", color: "teal" },
		});
		const workspace = await fns.getWorkspaceFn();
		expect(workspace.projects.find((x) => x.id === p.id)?.labelColors).toEqual({
			checkout: "teal",
			ui: "pink",
		});
	});

	it("refuse an unknown colour and another organization's project", async () => {
		const { project: p } = await createWorkspace();
		const other = await createOrganization();
		as(await signedInMember(other.id, "owner"));
		await expect(
			fns.setLabelColorFn({
				data: { projectId: p.id, label: "ui", color: "red" },
			}),
		).rejects.toMatchObject({ status: 404 });
		await expect(
			fns.setLabelColorFn({
				data: {
					projectId: p.id,
					label: "ui",
					color: "chartreuse" as "red",
				},
			}),
		).rejects.toBeTruthy();
		const [row] = await db
			.select({ labelColors: project.labelColors })
			.from(project)
			.where(eq(project.id, p.id));
		expect(row?.labelColors).toEqual({});
	});

	it("leave issues and their API untouched", async () => {
		const { org, project: p } = await createWorkspace();
		as(await signedInMember(org.id, "member"));
		const created = await fns.createIssueFn({
			data: {
				projectId: p.id,
				type: "bug",
				title: "Coupon ignored",
				labels: ["checkout", "mobile"],
			},
		});
		await fns.setLabelColorFn({
			data: { projectId: p.id, label: "checkout", color: "orange" },
		});
		const issue = await fns.getIssueFn({
			data: { projectId: p.id, number: created.number },
		});
		expect(issue.issue.labels).toEqual(["checkout", "mobile"]);
		expect(issue.issue).not.toHaveProperty("labelColors");
	});
});

describe("the project's labels", () => {
	it("list the labels in use, the most used first", async () => {
		const { org, project: p } = await createWorkspace();
		as(await signedInMember(org.id, "member"));
		for (const labels of [["ui"], ["checkout", "ui"], ["mobile", "ui"]]) {
			await fns.createIssueFn({
				data: { projectId: p.id, type: "bug", title: "Bug", labels },
			});
		}
		expect(await fns.listLabelsFn({ data: { projectId: p.id } })).toEqual([
			"ui",
			"checkout",
			"mobile",
		]);
	});
});
