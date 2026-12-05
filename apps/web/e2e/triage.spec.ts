/**
 * The decisions Triage is for: accept a report into the backlog, decline
 * one, and merge a duplicate into the issue it repeats, from the buttons
 * and from the keyboard shortcuts.
 */
import { expect, sendReport, test } from "./support/fixtures.ts";
import { db } from "./support/seed.ts";

test("triage accepts, declines and merges duplicates", async ({
	workspace,
	dashboard,
	request,
	a11y,
}) => {
	const { project } = workspace;
	const original = await sendReport(request, project.publicKey, {
		message: "Export to CSV crashes with large files",
		reporter: { email: "first@example.test", name: "First" },
	});
	const declined = await sendReport(request, project.publicKey, {
		message: "asdf test test",
	});
	const accepted = await sendReport(request, project.publicKey, {
		message: "Search ignores accented letters",
	});
	const duplicate = await sendReport(request, project.publicKey, {
		message: "CSV export crashes when the file is large",
		reporter: { email: "second@example.test", name: "Second" },
	});

	const queue = dashboard.getByRole("region", {
		name: "Reports waiting for a decision",
	});
	// The reports still waiting; decided ones move under "Recently decided".
	const pending = queue.getByRole("list").first();
	const recent = queue.getByRole("region", { name: "Recently decided" });
	const selected = dashboard.getByRole("region", { name: "Selected report" });
	const pick = async (title: string) => {
		await pending.getByRole("link", { name: new RegExp(title) }).click();
		await expect(selected.getByRole("heading", { name: title })).toBeVisible();
	};

	await dashboard.goto(`/p/${project.id}/triage`);
	await expect(queue.getByRole("heading", { name: /^Triage/ })).toContainText(
		"4",
	);

	await test.step("decline a report that is not actionable", async () => {
		await pick("asdf test test");
		await selected.getByRole("button", { name: /^Decline/ }).click();
		await expect(
			dashboard.getByText(`#${declined.issueNumber} declined`),
		).toBeVisible();
		await expect(pending).not.toContainText("asdf test test");
		await expect(recent).toContainText("asdf test test");
	});

	await test.step("set its priority from the keyboard (P), next to the decisions", async () => {
		await pick("Search ignores accented letters");
		await dashboard.keyboard.press("p");
		await dashboard.getByRole("option", { name: "High" }).click();
		await expect(
			selected
				.getByRole("group", { name: "Decision" })
				.getByRole("button", { name: /High/ }),
		).toBeVisible();
	});

	await test.step("accept one from the keyboard (A)", async () => {
		await dashboard.keyboard.press("a");
		await expect(
			dashboard.getByText(`#${accepted.issueNumber} accepted into Backlog`),
		).toBeVisible();
		await expect(pending).not.toContainText("Search ignores accented letters");
		await expect(recent).toContainText("Search ignores accented letters");
	});

	await test.step("merge a duplicate into the issue it repeats", async () => {
		await pick("CSV export crashes when the file is large");
		await selected
			.getByRole("button", { name: "Merge M", exact: true })
			.click();
		const dialog = dashboard.getByRole("dialog", {
			name: `Merge #${duplicate.issueNumber} into…`,
		});
		await expect(dialog).toBeVisible();
		await a11y(dashboard, "merge dialog");
		await dialog
			.getByRole("option", { name: /Export to CSV crashes with large files/ })
			.click();
		await expect(dialog).toBeHidden();
		await expect(pending).not.toContainText(
			"CSV export crashes when the file is large",
		);
	});

	await test.step("the original carries both reports; the others keep their status", async () => {
		await dashboard.goto(`/p/${project.id}/issues/${original.issueNumber}`);
		await expect(
			dashboard.getByRole("region", { name: /^Reports 2/ }),
		).toBeVisible();
		const properties = dashboard.getByRole("complementary", {
			name: "Issue properties",
		});
		await expect(properties).toContainText("2 people");
		await expect(
			dashboard.getByRole("region", { name: "Activity" }),
		).toContainText(`#${duplicate.issueNumber}`);

		await dashboard.goto(`/p/${project.id}/issues/${duplicate.issueNumber}`);
		await expect(
			dashboard
				.getByRole("complementary", { name: "Issue properties" })
				.getByRole("button", { name: /Duplicate/ })
				.first(),
		).toBeVisible();

		await dashboard.goto(`/p/${project.id}/issues/${declined.issueNumber}`);
		await expect(
			dashboard
				.getByRole("complementary", { name: "Issue properties" })
				.getByRole("button", { name: /Canceled|Declined/ }),
		).toBeVisible();

		await dashboard.goto(`/p/${project.id}/issues/${accepted.issueNumber}`);
		await expect(
			dashboard
				.getByRole("complementary", { name: "Issue properties" })
				.getByRole("button", { name: /Backlog/ }),
		).toBeVisible();
	});

	await test.step("the issue list shows each decision, and filters in the address", async () => {
		await dashboard.goto(`/p/${project.id}/issues`);
		await expect(dashboard.getByRole("main")).toContainText(
			"Search ignores accented letters",
		);
		await a11y(dashboard, "issue list");
		await dashboard.getByRole("button", { name: "Filter the issues" }).click();
		await dashboard.getByRole("menuitem", { name: "Priority" }).click();
		await dashboard.getByRole("menuitem", { name: "High" }).click();
		await expect(dashboard).toHaveURL(/priority=2/);
		const chips = dashboard.getByRole("list", { name: "Active filters" });
		await expect(chips).toContainText("High");
		await expect(dashboard.getByRole("main")).toContainText(
			"Search ignores accented letters",
		);
		await expect(dashboard.getByRole("main")).not.toContainText(
			"Export to CSV crashes with large files",
		);
		await chips.getByRole("button").click();
		await expect(dashboard).not.toHaveURL(/priority=/);
		await dashboard.goto(`/p/${project.id}/overview`);
		await expect(dashboard.getByRole("main")).toBeVisible();
		await a11y(dashboard, "overview");
	});

	await test.step("Triage is now empty except the original", async () => {
		await dashboard.goto(`/p/${project.id}/triage`);
		await expect(pending.getByRole("listitem")).toHaveCount(1);
		await expect(pending).toContainText(
			"Export to CSV crashes with large files",
		);
	});
});

test("an unknown value in the address falls back to the page's default", async ({
	workspace,
	dashboard,
	request,
}) => {
	const { project } = workspace;
	await sendReport(request, project.publicKey, {
		message: "Search ignores accented letters",
	});
	// An old bookmark or a hand-edited link: the page opens on its default.
	await dashboard.goto(`/p/${project.id}/triage?selected=abc`);
	await expect(
		dashboard.getByRole("heading", { name: /^Triage/ }),
	).toBeVisible();
	await expect(dashboard.getByRole("main")).toContainText(
		"Search ignores accented letters",
	);
	await dashboard.goto(`/p/${project.id}/issues?view=bogus&type=nope`);
	await expect(dashboard.getByRole("main")).not.toContainText(
		"This page couldn't load",
	);
	await expect(dashboard.getByRole("main")).toContainText("Open");
});

test("an issue deleted meanwhile opens the missing page, also from inside the app", async ({
	workspace,
	dashboard,
	request,
}) => {
	const { project } = workspace;
	await sendReport(request, project.publicKey, {
		message: "Invoice PDF has the wrong VAT number",
	});
	// Out of Triage, so the issue list shows it.
	await db().query(
		"update issue set status = 'todo' where project_id = $1 and number = 1",
		[project.id],
	);
	await dashboard.goto(`/p/${project.id}/issues`);
	const row = dashboard
		.getByRole("main")
		.getByRole("link", { name: /Invoice PDF has the wrong VAT number/ });
	await expect(row).toBeVisible();

	// Someone else deletes it while this list is open.
	await db().query("delete from issue where project_id = $1 and number = 1", [
		project.id,
	]);
	await row.click();
	await expect(
		dashboard.getByRole("heading", {
			name: "This issue doesn't exist, or no longer does",
		}),
	).toBeVisible();
	await expect(dashboard.getByText("This page couldn't load")).toHaveCount(0);
});

test("a probable duplicate shows both issues side by side; the emptied queue says all is sorted", async ({
	workspace,
	dashboard,
	request,
	a11y,
}) => {
	const { project } = workspace;
	const original = await sendReport(request, project.publicKey, {
		message: "The checkout button does nothing on Safari when paying",
		reporter: { email: "first@example.test", name: "First" },
	});
	const duplicate = await sendReport(request, project.publicKey, {
		message: "The checkout button does nothing on Safari when I pay",
		reporter: { email: "second@example.test", name: "Second" },
	});
	const selected = dashboard.getByRole("region", { name: "Selected report" });
	const suggestion = selected.getByRole("complementary", {
		name: "Possible duplicate",
	});

	await test.step("the suggestion compares the two issues and says what merging does", async () => {
		// The suggestion is computed in the background, after the report.
		await expect(async () => {
			await dashboard.goto(
				`/p/${project.id}/triage?selected=${duplicate.issueNumber}`,
			);
			await expect(suggestion).toBeVisible({ timeout: 1_000 });
		}).toPass({ timeout: 20_000 });
		await expect(suggestion).toContainText(
			`Probable duplicate of #${original.issueNumber}`,
		);
		await expect(suggestion).toContainText("I pay");
		await expect(suggestion).toContainText("when paying");
		await expect(suggestion).toContainText("Second");
		await expect(suggestion).toContainText(
			`Its reports and their conversations will go to #${original.issueNumber}.`,
		);
		await a11y(dashboard, "duplicate suggestion");
	});

	await test.step("merge from the suggestion, accept the original: all is sorted", async () => {
		await suggestion
			.getByRole("button", { name: `Merge into #${original.issueNumber}` })
			.click();
		await expect(
			dashboard.getByText(
				`#${duplicate.issueNumber} merged into #${original.issueNumber}`,
			),
		).toBeVisible();
		await expect(
			selected.getByRole("heading", {
				name: "The checkout button does nothing on Safari when paying",
			}),
		).toBeVisible();
		await selected.getByRole("button", { name: /^Accept/ }).click();
		await expect(
			dashboard.getByRole("heading", { name: "All sorted" }),
		).toBeVisible();
		await expect(dashboard.getByRole("main")).toContainText(
			"You decided 2 reports.",
		);
		await dashboard.getByRole("link", { name: "See the open issue" }).click();
		await expect(dashboard).toHaveURL(new RegExp(`/p/${project.id}/issues$`));
	});
});
