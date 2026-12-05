/**
 * Destructive settings wait behind a dialog: nothing is lost in one click.
 * Cancel has the focus (the name field, when the name must be typed),
 * Escape closes it, and the red button names the action.
 */
import { randomUUID } from "node:crypto";
import { expect, test } from "./support/fixtures.ts";
import { db, queryOne } from "./support/seed.ts";

const identitySecret = async (projectId: string) =>
	(
		await queryOne<{ identity_secret: string | null }>(
			"select identity_secret from project where id = $1",
			[projectId],
		)
	)?.identity_secret ?? null;

test("replacing or turning off the identity secret needs the project's name", async ({
	workspace,
	dashboard,
	a11y,
}) => {
	const { project } = workspace;
	await dashboard.goto(`/p/${project.id}/settings/keys`);
	const main = dashboard.getByRole("main");
	await main.getByRole("button", { name: "Turn on verified identity" }).click();
	await expect(
		main.getByRole("button", { name: "Replace the secret" }),
	).toBeVisible();
	const first = await identitySecret(project.id);
	expect(first).not.toBeNull();

	await test.step("replace: the dialog explains, the name unlocks it", async () => {
		const open = main.getByRole("button", { name: "Replace the secret" });
		await open.click();
		const dialog = dashboard.getByRole("dialog", {
			name: "Replace the identity secret?",
		});
		await expect(dialog).toContainText(
			"will no longer be recognized until their server signs with the new one",
		);
		const name = dialog.getByRole("textbox", {
			name: `Type ${project.name} to confirm`,
		});
		await expect(name).toBeFocused();
		const replace = dialog.getByRole("button", { name: "Replace the secret" });
		await expect(replace).toBeDisabled();
		await a11y(dashboard, "replace identity secret dialog");

		await name.fill("shop");
		await name.press("Enter");
		await expect(dialog).toBeVisible();
		expect(await identitySecret(project.id)).toBe(first);

		// Escape closes it and forgets what was typed.
		await dashboard.keyboard.press("Escape");
		await expect(dialog).toHaveCount(0);
		await expect(open).toBeFocused();
		expect(await identitySecret(project.id)).toBe(first);

		await open.click();
		await expect(name).toHaveValue("");
		await name.fill(project.name);
		await replace.click();
		await expect(
			dashboard.getByText(/^New secret\. Update your server/),
		).toBeVisible();
		await expect(dialog).toHaveCount(0);
		const second = await identitySecret(project.id);
		expect(second).not.toBeNull();
		expect(second).not.toBe(first);
	});

	await test.step("turn off: same confirmation, then the secret is gone", async () => {
		await main.getByRole("button", { name: "Turn off" }).click();
		const dialog = dashboard.getByRole("dialog", {
			name: "Turn off verified identity?",
		});
		const name = dialog.getByRole("textbox");
		await expect(name).toBeFocused();
		await name.fill(project.name);
		await dialog
			.getByRole("button", { name: "Turn off verified identity" })
			.click();
		await expect(
			main.getByRole("button", { name: "Turn on verified identity" }),
		).toBeVisible();
		expect(await identitySecret(project.id)).toBeNull();
	});
});

test("removing an allowed site, a chat channel or the GitHub secret asks first", async ({
	workspace,
	dashboard,
}) => {
	const { project } = workspace;
	await db().query("update project set allowed_origins = $1 where id = $2", [
		["https://shop.example.com", "https://www.example.com"],
		project.id,
	]);

	await test.step("allowed sites: Cancel keeps the site", async () => {
		await dashboard.goto(`/p/${project.id}/settings/origins`);
		const list = dashboard.getByRole("list", {
			name: "Sites allowed to send reports",
		});
		await list.getByRole("button", { name: "Remove shop.example.com" }).click();
		const dialog = dashboard.getByRole("dialog", {
			name: "Remove shop.example.com?",
		});
		await expect(dialog).toContainText(
			"The widget on shop.example.com will no longer send reports",
		);
		const cancel = dialog.getByRole("button", { name: "Cancel" });
		await expect(cancel).toBeFocused();
		await cancel.click();
		await expect(dialog).toHaveCount(0);
		await expect(list.getByRole("listitem")).toHaveCount(2);

		await list.getByRole("button", { name: "Remove shop.example.com" }).click();
		await dialog.getByRole("button", { name: "Remove the site" }).click();
		await expect(dashboard.getByText("shop.example.com removed")).toBeVisible();
		await expect(list.getByRole("listitem")).toHaveCount(1);

		// The last one: removing it opens the key to any site, and says so.
		await list.getByRole("button", { name: "Remove www.example.com" }).click();
		await expect(
			dashboard.getByRole("dialog", { name: "Remove www.example.com?" }),
		).toContainText("any site, www.example.com included, can send reports");
		await dashboard.keyboard.press("Escape");
		await expect(list.getByRole("listitem")).toHaveCount(1);
	});

	await test.step("Discord: the channel stays until the red button", async () => {
		await db().query(
			`insert into webhook_endpoint (id, project_id, url, format, secret)
			 values ($1, $2, $3, 'discord', $4)`,
			[
				randomUUID(),
				project.id,
				"https://discord.com/api/webhooks/123/AbCdEfGhIjKlMnOp",
				randomUUID(),
			],
		);
		await dashboard.goto(`/p/${project.id}/settings/chat`);
		const main = dashboard.getByRole("main");
		await main.getByRole("button", { name: "Remove this channel" }).click();
		const dialog = dashboard.getByRole("dialog", {
			name: "Remove this Discord channel?",
		});
		// The address is recalled, but never its secret part.
		await expect(dialog).toContainText(
			"https://discord.com/api/webhooks/123/AbCdEf…",
		);
		await expect(dialog).not.toContainText("GhIjKlMnOp");
		await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
		await dashboard.keyboard.press("Escape");
		await expect(dialog).toHaveCount(0);
		await expect(main.getByText("discord.com/api/webhooks/123")).toBeVisible();

		await main.getByRole("button", { name: "Remove this channel" }).click();
		await dialog.getByRole("button", { name: "Remove the channel" }).click();
		await expect(dashboard.getByText("Channel removed")).toBeVisible();
		await expect(main.getByText("discord.com/api/webhooks/123")).toHaveCount(0);
	});

	await test.step("GitHub: a new secret only once confirmed", async () => {
		await dashboard.goto(`/p/${project.id}/settings/github`);
		const main = dashboard.getByRole("main");
		const sync = main.getByRole("checkbox", { name: "Sync pull requests" });
		await sync.click();
		await expect(sync).toBeChecked();
		const secret = async () =>
			(
				await queryOne<{ github_secret: string }>(
					"select github_secret from project where id = $1",
					[project.id],
				)
			)?.github_secret;
		const before = await secret();

		await main.getByRole("button", { name: "New secret" }).click();
		const dialog = dashboard.getByRole("dialog", {
			name: "Create a new GitHub secret?",
		});
		await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
		await dashboard.keyboard.press("Escape");
		expect(await secret()).toBe(before);

		await main.getByRole("button", { name: "New secret" }).click();
		await dialog.getByRole("button", { name: "Replace the secret" }).click();
		await expect(
			dashboard.getByText("New secret created: paste it in GitHub"),
		).toBeVisible();
		expect(await secret()).not.toBe(before);
	});
});

test("removing the workspace's AI key asks first", async ({
	workspace,
	dashboard,
}) => {
	await db().query(
		`insert into ai_settings (organization_id, provider, base_url, model, enabled)
		 values ($1, 'openai_compatible', 'http://127.0.0.1:3101/v1', 'llama3', true)`,
		[workspace.organization.id],
	);
	const configured = async () =>
		(await queryOne("select 1 from ai_settings where organization_id = $1", [
			workspace.organization.id,
		])) !== undefined;

	await dashboard.goto("/agents");
	const section = dashboard.getByRole("region", {
		name: "Duplicate suggestions",
	});
	await section.getByRole("button", { name: "Remove key" }).click();
	const dialog = dashboard.getByRole("dialog", { name: "Remove the AI key?" });
	await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
	await dashboard.keyboard.press("Escape");
	await expect(dialog).toHaveCount(0);
	expect(await configured()).toBe(true);

	await section.getByRole("button", { name: "Remove key" }).click();
	await dialog.getByRole("button", { name: "Remove the key" }).click();
	await expect(
		dashboard.getByText("AI settings and key removed"),
	).toBeVisible();
	expect(await configured()).toBe(false);
});
