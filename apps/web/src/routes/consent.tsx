import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState } from "react";
import * as z from "zod/mini";
import { AccessChoice } from "#/components/access-choice";
import { AuthShell, authErrorMessage } from "#/components/auth-shell";
import { BotIcon } from "#/components/icons";
import { Button } from "#/components/ui/button";
import { useI18n } from "#/i18n/react";
import { authClient, followRedirect } from "#/lib/auth-client";
import {
	getOAuthChoicesFn,
	getOAuthClientNameFn,
	getSessionFn,
	saveOAuthGrantFn,
} from "#/server/fns";
import type { AccessGrant } from "#/shared/permissions";

// Where an MCP client (Claude Code, Cursor…) lands to be allowed in. The
// signed authorization request rides in the query string.
export const Route = createFileRoute("/consent")({
	validateSearch: z.looseObject({
		client_id: z.optional(z.string()),
		scope: z.optional(z.string()),
	}),
	beforeLoad: async ({ location }) => {
		const session = await getSessionFn();
		if (!session) throw redirect({ href: `/login${location.searchStr}` });
		return { user: session.user };
	},
	loaderDeps: ({ search }) => ({ clientId: search.client_id }),
	loader: async ({ deps }) => {
		const [client, choices] = await Promise.all([
			deps.clientId
				? getOAuthClientNameFn({ data: { clientId: deps.clientId } })
				: { name: null, uri: null },
			getOAuthChoicesFn({ data: { clientId: deps.clientId } }),
		]);
		return { client, choices };
	},
	component: Consent,
});

function Consent() {
	const { scope, client_id: clientId } = Route.useSearch();
	const { client, choices } = Route.useLoaderData();
	const { user } = Route.useRouteContext();
	const [pending, setPending] = useState<"allow" | "deny" | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [grant, setGrant] = useState<AccessGrant>(() => ({
		...choices.grant,
		permissions: choices.grant.permissions.filter(
			(p) => p !== "delete" || choices.canDelete,
		),
	}));
	const { m } = useI18n();
	const t = m.auth.consent;
	const name = client.name || t.anMcpClient;
	const scopes = (scope ?? "").split(" ").filter(Boolean);

	const answer = async (accept: boolean) => {
		setPending(accept ? "allow" : "deny");
		setError(null);
		// The choice first: if it cannot be saved, nothing is allowed. Denying
		// or leaving the page saves nothing.
		if (accept)
			try {
				await saveOAuthGrantFn({
					data: {
						clientId: clientId ?? "",
						permissions: [...grant.permissions],
						projectIds: grant.projectIds && [...grant.projectIds],
					},
				});
			} catch (failure) {
				setPending(null);
				setError(
					failure instanceof Error && failure.message
						? failure.message
						: m.common.errors.generic,
				);
				return;
			}
		const result = await authClient.oauth2.consent({ accept });
		if (result.error) {
			setPending(null);
			setError(authErrorMessage(m, result.error, m.common.errors.generic));
			return;
		}
		if (!followRedirect(result.data)) setPending(null);
	};

	return (
		<AuthShell
			languages={false}
			wide
			title={t.title(name)}
			intro={
				<>
					{t.actsAs} <span className="font-medium text-ink">{user.name}</span> (
					{user.email}) {t.actsAsAfter}
				</>
			}
		>
			<div className="flex items-center gap-3 rounded-lg bg-raised px-4 py-3">
				<span className="flex size-9 items-center justify-center rounded-full bg-brand-soft text-brand">
					<BotIcon className="size-5" />
				</span>
				<div className="min-w-0">
					<p className="truncate font-medium">{name}</p>
					{client.uri && (
						<p className="truncate text-xs text-muted-foreground">
							{client.uri}
						</p>
					)}
				</div>
			</div>
			{scopes.length > 0 && (
				<ul className="space-y-1 text-muted-foreground">
					{scopes.map((s) => (
						<li key={s}>· {t.scopes[s] ?? s}</li>
					))}
				</ul>
			)}
			<AccessChoice
				value={grant}
				onChange={setGrant}
				projects={choices.projects}
				canDelete={choices.canDelete}
			/>
			{error && (
				<p role="alert" className="text-destructive">
					{error}
				</p>
			)}
			<div className="flex gap-2">
				<Button
					className="flex-1"
					onClick={() => answer(true)}
					disabled={pending !== null}
				>
					{pending === "allow" ? t.allowing : t.allow}
				</Button>
				<Button
					variant="outline"
					className="flex-1"
					onClick={() => answer(false)}
					disabled={pending !== null}
				>
					{t.deny}
				</Button>
			</div>
			<p className="text-xs text-muted-foreground">{t.disconnect}</p>
		</AuthShell>
	);
}
