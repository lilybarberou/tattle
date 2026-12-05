/**
 * A done bug that comes back: a report merged into it after the fix reopens
 * it, and the issue page says so at the top, marks the report sent after the
 * fix, and shows the newest report or all of them.
 */
import { expect, sendReport, test } from "./support/fixtures.ts";

test("a bug reported again after its fix reopens with a red banner", async ({
	workspace,
	dashboard,
	request,
	a11y,
}) => {
	const { project } = workspace;
	const fixed = await sendReport(request, project.publicKey, {
		message: "The cart empties after signing in",
		reporter: { email: "sofia@example.test", name: "Sofia" },
		release: "2.3.0",
	});
	const properties = dashboard.getByRole("complementary", {
		name: "Issue properties",
	});

	await test.step("the bug is fixed: a pull request, then Done", async () => {
		await dashboard.goto(`/p/${project.id}/issues/${fixed.issueNumber}`);
		const link = properties.getByRole("textbox", { name: "Pull request URL" });
		await link.fill("https://github.com/acme/shop/pull/88");
		await link.blur();
		await expect(
			properties.getByRole("link", { name: /acme\/shop\/pull\/88/ }),
		).toBeVisible();
		await properties.getByRole("button", { name: /Triage/ }).click();
		await dashboard.getByRole("option", { name: /^Done/ }).click();
		await expect(
			properties.getByRole("button", { name: /Done/ }),
		).toBeVisible();
	});

	const again = await sendReport(request, project.publicKey, {
		message: "My cart is empty again after I sign in",
		reporter: { email: "paul@example.test", name: "Paul" },
		release: "2.4.1",
	});

	await test.step("the new report is merged into the done bug, which comes back", async () => {
		await dashboard.goto(
			`/p/${project.id}/triage?selected=${again.issueNumber}`,
		);
		const selected = dashboard.getByRole("region", { name: "Selected report" });
		await selected
			.getByRole("button", { name: "Merge M", exact: true })
			.click();
		const dialog = dashboard.getByRole("dialog", {
			name: `Merge #${again.issueNumber} into…`,
		});
		await dialog.getByRole("combobox").fill(`#${fixed.issueNumber}`);
		await dialog
			.getByRole("option", { name: /The cart empties after signing in/ })
			.click();
		await expect(dialog).toBeHidden();
		// Leave only once the merge is saved: navigating would cancel it.
		await expect(
			dashboard.getByText(
				`#${again.issueNumber} merged into #${fixed.issueNumber}`,
			),
		).toBeVisible();
	});

	await test.step("the issue page tells the story at the top", async () => {
		await dashboard.goto(`/p/${project.id}/issues/${fixed.issueNumber}`);
		const banner = dashboard.getByRole("region", { name: "Regression" });
		await expect(banner).toContainText("Came back in release 2.4.1");
		await expect(banner).toContainText("with pull request #88");
		await expect(banner).toContainText("Paul reported it again");
		await expect(banner).toContainText("from 2.4.1");
		await expect(banner).toContainText("The issue went back to Todo.");
		await expect(
			banner.getByRole("link", { name: "See pull request #88" }),
		).toHaveAttribute("href", "https://github.com/acme/shop/pull/88");
		await a11y(dashboard, "regression");
	});

	await test.step("the report sent after the fix is marked; Newest or All", async () => {
		const reports = dashboard.getByRole("region", { name: /^Reports 2/ });
		const paul = reports.getByRole("button", { name: /Paul ·/ });
		const sofia = reports.getByRole("button", { name: /Sofia ·/ });
		await expect(paul).toContainText("After the fix");
		await expect(sofia).not.toContainText("After the fix");
		await expect(paul).toHaveAttribute("aria-expanded", "true");
		await expect(sofia).toHaveAttribute("aria-expanded", "false");
		await reports.getByRole("button", { name: "All", exact: true }).click();
		await expect(sofia).toHaveAttribute("aria-expanded", "true");
		await reports.getByRole("button", { name: "Newest", exact: true }).click();
		await expect(sofia).toHaveAttribute("aria-expanded", "false");
	});
});
