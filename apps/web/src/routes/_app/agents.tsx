import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import {
	AccessChoice,
	accessSummary,
	EditAccessDialog,
} from "#/components/access-choice";
import { AiSettingsForm } from "#/components/ai-settings";
import { CodeBlock } from "#/components/code-block";
import { ConfirmDialog } from "#/components/confirm-dialog";
import { Face } from "#/components/issue-meta";
import { PageHeader } from "#/components/page-header";
import { SettingsSection } from "#/components/settings-section";
import { RelativeTime } from "#/components/time";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { useI18n } from "#/i18n/react";
import {
	createTokenFn,
	getAiSettingsFn,
	getOAuthChoicesFn,
	getWorkspaceFn,
	listOAuthAppsFn,
	listTokensFn,
	revokeOAuthAppFn,
	revokeTokenFn,
	saveOAuthGrantFn,
	updateTokenFn,
} from "#/server/fns";
import { type AccessGrant, DEFAULT_GRANT } from "#/shared/permissions";

/** A choice as the server functions take it. */
const sent = (grant: AccessGrant) => ({
	permissions: [...grant.permissions],
	projectIds: grant.projectIds && [...grant.projectIds],
});

export const Route = createFileRoute("/_app/agents")({
	loader: async () => {
		const { organizations, baseUrl } = await getWorkspaceFn();
		const organization = organizations[0];
		if (!organization) throw new Error("No organization");
		const [tokens, apps, ai, choices] = await Promise.all([
			listTokensFn({ data: { organizationId: organization.id } }),
			listOAuthAppsFn(),
			getAiSettingsFn({ data: { organizationId: organization.id } }),
			getOAuthChoicesFn({ data: {} }),
		]);
		return { organization, tokens, apps, baseUrl, ai, choices };
	},
	component: AgentsPage,
});

const TOOLS = [
	"list_issues",
	"search_issues",
	"get_issue",
	"get_report",
	"update_issue",
	"mark_duplicate",
	"add_comment",
	"create_issue",
	"reply_to_reporter",
	"archive_issue",
	"delete_issue",
] as const;

function AgentsPage() {
	const { organization, tokens, apps, baseUrl, ai, choices } =
		Route.useLoaderData();
	const router = useRouter();
	const { m } = useI18n();
	const a = m.workspace.agents;
	const [created, setCreated] = useState<string | null>(null);
	const [grant, setGrant] = useState<AccessGrant>(DEFAULT_GRANT);
	// A token belongs to the organization; a connected app acts for the person,
	// in all of theirs.
	const projects = choices.projects
		.filter((p) => p.organizationId === organization.id)
		.map(({ id, name }) => ({ id, name }));
	const isAdmin = choices.adminOf.includes(organization.id);
	const token = created ?? "tat_…";

	return (
		<>
			<PageHeader
				title={a.title}
				description={a.description(organization.name)}
			/>
			<div className="px-6 pb-10">
				<SettingsSection
					id="tokens"
					title={a.agentsTitle}
					description={a.agentsDescription}
				>
					{tokens.length === 0 ? (
						<p className="rounded-lg border border-dashed px-4 py-3 text-muted-foreground">
							{a.noAgent}
						</p>
					) : (
						<ul className="divide-y divide-rule rounded-lg border">
							{tokens.map((t) => (
								<li
									key={t.id}
									className="flex flex-wrap items-center gap-3 px-4 py-3"
								>
									<Face name={t.name} kind="agent" size={28} />
									<div className="min-w-0 flex-1 basis-48">
										<p className="font-medium">{t.name}</p>
										<p className="text-muted-foreground">
											<span className="font-mono text-xs">{t.prefix}…</span> ·{" "}
											{accessSummary(m, t, projects)} ·{" "}
											{t.lastUsedAt ? (
												<>
													{a.active} <RelativeTime iso={t.lastUsedAt} />
												</>
											) : (
												a.neverUsed
											)}
										</p>
									</div>
									{t.canRevoke && (
										<div className="flex gap-2 max-sm:pl-10">
											<EditAccessDialog
												trigger={
													<Button
														variant="outline"
														size="sm"
														className="max-lg:h-11"
														aria-label={m.workspace.access.editLabel(t.name)}
													>
														{m.workspace.access.edit}
													</Button>
												}
												name={t.name}
												grant={t}
												projects={projects}
												canDelete={isAdmin}
												onSave={async (next) => {
													await updateTokenFn({
														data: {
															organizationId: organization.id,
															tokenId: t.id,
															...sent(next),
														},
													});
													await router.invalidate();
												}}
											/>
											<ConfirmDialog
												trigger={
													<Button
														variant="outline"
														size="sm"
														className="max-lg:h-11"
													>
														{a.revoke}
													</Button>
												}
												title={a.revokeTitle(t.name)}
												description={a.revokeDescription(t.name)}
												confirmLabel={a.revokeConfirm}
												errorFallback={a.notRevoked}
												onConfirm={async () => {
													await revokeTokenFn({
														data: {
															organizationId: organization.id,
															tokenId: t.id,
														},
													});
													toast.success(a.revoked(t.name));
													await router.invalidate();
												}}
											/>
										</div>
									)}
								</li>
							))}
						</ul>
					)}

					<form
						className="space-y-4 rounded-lg bg-raised p-4"
						onSubmit={async (event) => {
							event.preventDefault();
							const form = event.currentTarget;
							try {
								const result = await createTokenFn({
									data: {
										organizationId: organization.id,
										name: String(new FormData(form).get("name")),
										...sent(grant),
									},
								});
								setCreated(result.token);
								form.reset();
								setGrant(DEFAULT_GRANT);
								await router.invalidate();
							} catch (error) {
								toast.error(
									error instanceof Error ? error.message : a.createFailed,
								);
							}
						}}
					>
						<div className="space-y-2">
							<Label htmlFor="token-name">{a.newAgent}</Label>
							<Input
								id="token-name"
								name="name"
								required
								maxLength={60}
								placeholder={a.namePlaceholder}
							/>
						</div>
						<AccessChoice
							value={grant}
							onChange={setGrant}
							projects={projects}
							canDelete={isAdmin}
						/>
						<Button type="submit">{a.createToken}</Button>
					</form>

					{created && (
						<div className="space-y-2 rounded-lg border border-state-triage/40 bg-pill-warning p-4">
							<p className="font-medium text-pill-warning-ink">{a.copyNow}</p>
							<CodeBlock code={created} />
						</div>
					)}
				</SettingsSection>

				<SettingsSection
					id="connect-oauth"
					title={a.oauthTitle}
					description={a.oauthDescription}
				>
					<CodeBlock
						label="Claude Code"
						code={`claude mcp add --transport http tattle ${baseUrl}/api/mcp`}
					/>
					{apps.length === 0 ? (
						<p className="text-muted-foreground">{a.noApp}</p>
					) : (
						<ul className="divide-y divide-rule rounded-lg border">
							{apps.map((app) => (
								<li
									key={app.clientId}
									className="flex flex-wrap items-center gap-3 px-4 py-3"
								>
									<Face name={app.name ?? a.app} kind="agent" size={28} />
									<div className="min-w-0 flex-1 basis-48">
										<p className="font-medium">{app.name ?? a.unnamedApp}</p>
										<p className="text-muted-foreground">
											{a.connected} <RelativeTime iso={app.connectedAt} />
											{app.uri ? ` · ${app.uri}` : ""}
										</p>
										<p className="text-muted-foreground">
											{accessSummary(m, app, choices.projects)}
										</p>
									</div>
									<div className="flex gap-2 max-sm:pl-10">
										<EditAccessDialog
											trigger={
												<Button
													variant="outline"
													size="sm"
													className="max-lg:h-11"
													aria-label={m.workspace.access.editLabel(
														app.name ?? a.unnamedApp,
													)}
												>
													{m.workspace.access.edit}
												</Button>
											}
											name={app.name ?? a.unnamedApp}
											grant={app}
											projects={choices.projects}
											canDelete={choices.canDelete}
											onSave={async (next) => {
												await saveOAuthGrantFn({
													data: { clientId: app.clientId, ...sent(next) },
												});
												await router.invalidate();
											}}
										/>
										<ConfirmDialog
											trigger={
												<Button
													variant="outline"
													size="sm"
													className="max-lg:h-11"
												>
													{a.disconnect}
												</Button>
											}
											title={a.disconnectTitle(app.name ?? null)}
											description={a.disconnectDescription}
											confirmLabel={a.disconnectConfirm}
											errorFallback={a.notDisconnected}
											onConfirm={async () => {
												await revokeOAuthAppFn({
													data: { clientId: app.clientId },
												});
												toast.success(a.disconnected(app.name ?? null));
												await router.invalidate();
											}}
										/>
									</div>
								</li>
							))}
						</ul>
					)}
				</SettingsSection>

				<SettingsSection
					id="connect"
					title={a.tokenTitle}
					description={a.tokenDescription}
				>
					<CodeBlock
						label="Claude Code"
						code={`claude mcp add --transport http tattle ${baseUrl}/api/mcp \\\n  --header "Authorization: Bearer ${token}"`}
					/>
					<CodeBlock
						label={a.anyClient}
						code={JSON.stringify(
							{
								mcpServers: {
									tattle: {
										type: "http",
										url: `${baseUrl}/api/mcp`,
										headers: { Authorization: `Bearer ${token}` },
									},
								},
							},
							null,
							2,
						)}
					/>
				</SettingsSection>

				<SettingsSection
					id="duplicates"
					title={a.duplicatesTitle}
					description={
						<>
							<p>{a.duplicatesIntro}</p>
							<p className="mt-2">{a.duplicatesDetail}</p>
						</>
					}
				>
					<AiSettingsForm organizationId={organization.id} settings={ai} />
				</SettingsSection>

				<SettingsSection
					id="tools"
					title={a.toolsTitle}
					description={a.toolsDescription}
				>
					<dl className="grid gap-x-6 gap-y-2.5 sm:grid-cols-[160px_minmax(0,1fr)]">
						{TOOLS.map((tool) => (
							<div key={tool} className="contents">
								<dt className="font-mono text-xs leading-5">{tool}</dt>
								<dd className="text-muted-foreground">{a.tools[tool]}</dd>
							</div>
						))}
					</dl>
				</SettingsSection>
			</div>
		</>
	);
}
