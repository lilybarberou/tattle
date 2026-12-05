/**
 * Settings → Widget: an admin chooses the widget's button and color for the
 * project, with a live preview; the widget on the customer's website follows
 * on its next load, from the public settings the server serves.
 */
import { expect, test } from "./support/fixtures.ts";

test("an admin chooses the widget's look and the customer's website follows", async ({
	workspace,
	dashboard,
	openSite,
	a11y,
}) => {
	const { project } = workspace;

	await test.step("the site shows the default button", async () => {
		const site = await openSite({ publicKey: project.publicKey });
		const launcher = site.getByRole("button", { name: "Send feedback" });
		await expect(launcher).toContainText("Feedback?");
		await site.close();
	});

	await test.step("in Settings → Widget, the preview follows each choice", async () => {
		await dashboard.goto(`/p/${project.id}/settings`);
		await dashboard
			.getByRole("navigation", { name: "Settings sections" })
			.getByRole("link", { name: "Widget", exact: true })
			.click();
		await expect(
			dashboard.getByRole("heading", { name: "Widget", level: 1 }),
		).toBeVisible();
		const preview = dashboard.getByRole("region", {
			name: "Preview of the widget",
		});
		await expect(preview).toContainText("Feedback?");

		// The shapes are cards: the label around each hidden radio.
		await dashboard
			.locator("label")
			.filter({ hasText: "Tab on the edge" })
			.click();
		await expect(
			dashboard.getByRole("radio", { name: /Tab on the edge/ }),
		).toBeChecked();
		await dashboard.getByRole("combobox", { name: "Position" }).click();
		await dashboard.getByRole("option", { name: "Left edge" }).click();
		await dashboard.getByRole("textbox", { name: "French" }).fill("Aide");
		await dashboard.getByRole("radio", { name: "Your color" }).check();
		await dashboard.getByRole("textbox", { name: "Hex color" }).fill("#fde047");
		// Light yellow: the widget writes in ink on it.
		await expect(dashboard.getByText(/Text in ink on it/)).toBeVisible();
		await dashboard.getByRole("textbox", { name: "Hex color" }).fill("#1f7a4d");
		await expect(
			dashboard.getByText(/Text in white on it: .*easy to read/),
		).toBeVisible();
		await a11y(dashboard, "widget settings");

		await dashboard.getByRole("button", { name: "Save" }).click();
		await expect(dashboard.getByText("Widget settings saved")).toBeVisible();
	});

	await test.step("the widget on the site is now a green tab on the left edge", async () => {
		const site = await openSite({ publicKey: project.publicKey });
		const launcher = site.getByRole("button", { name: "Send feedback" });
		await expect(launcher).toContainText("Feedback?");
		const box = await launcher.boundingBox();
		expect(box).not.toBeNull();
		expect(box?.x).toBeLessThan(4);
		expect(box?.height ?? 0).toBeGreaterThan(box?.width ?? 0);
		await expect(launcher).toHaveCSS("background-color", "rgb(31, 122, 77)");
		await expect(launcher).toHaveCSS("color", "rgb(255, 255, 255)");

		await launcher.click();
		await expect(
			site.getByRole("dialog", { name: "Send feedback" }),
		).toBeVisible();
	});

	await test.step("back to the defaults", async () => {
		await dashboard
			.getByRole("button", { name: "Back to the defaults" })
			.click();
		await dashboard.getByRole("button", { name: "Save" }).click();
		await expect(dashboard.getByText("Widget settings saved")).toBeVisible();
		await expect(
			dashboard.getByRole("radio", { name: /Round and words/ }),
		).toBeChecked();
	});
});
