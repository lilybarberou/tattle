import {
	createFileRoute,
	getRouteApi,
	useRouter,
} from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CodeBlock } from "#/components/code-block";
import { ConfirmDialog } from "#/components/confirm-dialog";
import { CheckIcon, RefreshCwIcon } from "#/components/icons";
import {
	OwnersAndAdminsOnly,
	Pill,
	SettingsHeading,
	Step,
} from "#/components/project-settings";
import { RelativeTime } from "#/components/time";
import { Button } from "#/components/ui/button";
import { Checkbox } from "#/components/ui/checkbox";
import { useI18n } from "#/i18n/react";
import {
	getGithubSettingsFn,
	regenerateGithubSecretFn,
	setGithubEnabledFn,
} from "#/server/fns";

const projectRoute = getRouteApi("/_app/p/$projectId");
const appRoute = getRouteApi("/_app");

export const Route = createFileRoute("/_app/p/$projectId/settings/github")({
	loader: ({ params }) =>
		getGithubSettingsFn({ data: { projectId: params.projectId } }),
	component: GithubSettings,
});

function GithubSettings() {
	const project = projectRoute.useLoaderData();
	const { baseUrl } = appRoute.useLoaderData();
	const settings = Route.useLoaderData();
	const router = useRouter();
	const [busy, setBusy] = useState(false);
	const { m } = useI18n();
	const t = m.settings.github;
	const hookUrl = `${baseUrl}/api/v1/github/${project.id}`;
	// GitHub's first delivery is its test: then the repository is linked.
	const connected = settings.enabled && settings.lastDeliveryAt !== null;
	const linked = settings.lastDeliveryAt !== null;

	// While GitHub's test is awaited, look again every few seconds: the last
	// step checks itself off when it arrives.
	const awaiting = settings.enabled && !linked;
	useEffect(() => {
		if (!awaiting) return;
		const timer = window.setInterval(() => {
			if (document.visibilityState === "visible") void router.invalidate();
		}, 5000);
		return () => window.clearInterval(timer);
	}, [awaiting, router]);

	const act = async (action: () => Promise<unknown>, success: string) => {
		setBusy(true);
		try {
			await action();
			toast.success(success);
			await router.invalidate();
		} catch (error) {
			toast.error(
				error instanceof Error ? error.message : m.common.errors.couldNotSave,
			);
		} finally {
			setBusy(false);
		}
	};

	return (
		<>
			<SettingsHeading
				title={t.title}
				description={
					<>
						<p>{t.description1}</p>
						<p className="mt-1">
							{t.linkedBefore}{" "}
							<code className="font-mono text-xs">update_issue</code>
							{t.linkedMiddle}{" "}
							<code className="font-mono text-xs">Fixes Tattle #12</code>{" "}
							{t.linkedOr}{" "}
							<code className="font-mono text-xs">closes tattle#12</code>
							{t.linkedAfter}
						</p>
					</>
				}
			/>
			<div className="flex flex-wrap items-center gap-3 rounded-lg border bg-surface px-4 py-3">
				<Checkbox
					id="github-enabled"
					checked={settings.enabled}
					disabled={!settings.canManage || busy}
					aria-describedby="github-enabled-help"
					onCheckedChange={(v) =>
						act(
							() =>
								setGithubEnabledFn({
									data: { projectId: project.id, enabled: v === true },
								}),
							v === true ? t.turnedOn : t.turnedOff,
						)
					}
				/>
				<div className="min-w-0 flex-1 basis-48">
					<label htmlFor="github-enabled" className="font-medium">
						{t.toggleShort}
					</label>
					<p id="github-enabled-help" className="text-xs text-muted-foreground">
						{settings.lastDeliveryAt ? (
							<>
								{t.lastDelivery} <RelativeTime iso={settings.lastDeliveryAt} />
								{settings.lastDelivery && (
									<>
										{t.colon} {settings.lastDelivery}
									</>
								)}
							</>
						) : (
							t.toggle
						)}
					</p>
				</div>
				{connected ? (
					<Pill tone="positive">
						<CheckIcon className="size-3" weight="bold" />
						{t.connected}
					</Pill>
				) : settings.enabled ? (
					<Pill tone="warning">{t.waiting}</Pill>
				) : (
					<Pill tone="neutral">{t.off}</Pill>
				)}
			</div>
			{!settings.canManage && (
				<div className="mt-3">
					<OwnersAndAdminsOnly />
				</div>
			)}
			{settings.canManage && settings.enabled && settings.secret && (
				<section
					aria-label={t.stepsLabel}
					className="mt-3 rounded-lg border bg-surface px-4 py-1.5"
				>
					<ol aria-live="polite">
						<Step
							state={linked ? "done" : "todo"}
							number={1}
							title={t.stepOpenTitle}
						>
							{t.stepOpenText}
						</Step>
						<Step
							state={linked ? "done" : "todo"}
							number={2}
							title={t.stepPasteTitle}
						>
							<div className="mt-2 space-y-2">
								<CodeBlock label={t.payloadUrl} code={hookUrl} />
								<CodeBlock label={t.secret} code={settings.secret} />
								<p>{t.stepPasteText}</p>
							</div>
						</Step>
						<Step
							state={linked ? "done" : "todo"}
							number={3}
							title={t.stepEventsTitle}
						>
							{t.stepEventsText}
						</Step>
						<Step
							state={linked ? "done" : "wait"}
							number={4}
							title={linked ? t.stepPingTitle : t.stepPingWait}
						>
							{settings.lastDeliveryAt && (
								<RelativeTime iso={settings.lastDeliveryAt} />
							)}
						</Step>
					</ol>
					<div className="flex flex-wrap items-center gap-3 border-t py-3">
						<ConfirmDialog
							trigger={
								<Button size="sm" variant="outline" disabled={busy}>
									<RefreshCwIcon className="size-3.5" />
									{t.newSecret}
								</Button>
							}
							title={t.newSecretTitle}
							description={t.newSecretDescription}
							confirmLabel={t.newSecretConfirm}
							errorFallback={m.common.errors.couldNotSave}
							onConfirm={async () => {
								await regenerateGithubSecretFn({
									data: { projectId: project.id },
								});
								toast.success(t.newSecretCreated);
								await router.invalidate();
							}}
						/>
						<span className="text-muted-foreground">{t.oldStops}</span>
					</div>
				</section>
			)}
		</>
	);
}
