import { useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { CodeBlock } from "#/components/code-block";
import { ConfirmDialog } from "#/components/confirm-dialog";
import { SendIcon, TrashIcon } from "#/components/icons";
import { Pill, StateDot } from "#/components/project-settings";
import { ShortTime } from "#/components/time";
import { Button } from "#/components/ui/button";
import { useI18n } from "#/i18n/react";
import {
	type Delivery,
	endpointHealth,
	shownEndpointUrl,
} from "#/lib/webhook-health";
import { deleteWebhookFn, pingWebhookFn } from "#/server/fns";
import type { WebhookEvent } from "#/shared/issues";

export type Endpoint = {
	id: string;
	url: string;
	format: string;
	secret: string | null;
	events: string[];
};

/**
 * One webhook address: its state first (a dot and one line), a Test
 * button, then its last deliveries. For JSON webhooks, Discord and Slack.
 */
export function EndpointCard({
	projectId,
	endpoint,
	deliveries,
	canManage,
	badge,
}: {
	projectId: string;
	endpoint: Endpoint;
	deliveries: readonly Delivery[];
	canManage: boolean;
	/** "Discord" or "Slack" in front of the address. */
	badge?: string;
}) {
	const router = useRouter();
	const { m } = useI18n();
	const t = m.settings.webhooks;
	const [testing, setTesting] = useState(false);
	const health = endpointHealth(endpoint.id, deliveries);
	const recent = deliveries
		.filter((d) => d.endpointId === endpoint.id)
		.slice(0, 3);
	const isChat = endpoint.format !== "json";
	const shownUrl = shownEndpointUrl(endpoint);

	return (
		<div className="rounded-lg border bg-surface">
			<div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
				<StateDot
					tone={
						health.state === "ok"
							? "ok"
							: health.state === "failing"
								? "bad"
								: health.state === "retrying"
									? "busy"
									: "idle"
					}
				/>
				{badge && (
					<span className="rounded-md bg-raised px-2 py-0.5 text-xs font-medium">
						{badge}
					</span>
				)}
				<p className="min-w-0 flex-1 basis-40 truncate font-mono text-xs">
					{shownUrl}
				</p>
				{health.state === "ok" && (
					<Pill tone="positive">{t.healthOk(health.last.responseStatus)}</Pill>
				)}
				{health.state === "retrying" && (
					<Pill tone="warning">{t.healthRetrying(health.last.attempts)}</Pill>
				)}
				{health.state === "failing" && (
					<Pill tone="negative">{t.healthFailing(health.failures)}</Pill>
				)}
				{health.state === "idle" && <Pill tone="neutral">{t.healthIdle}</Pill>}
				<div className="flex items-center gap-1">
					<Button
						size="sm"
						variant="ghost"
						className="max-md:h-11"
						disabled={testing}
						onClick={async () => {
							setTesting(true);
							try {
								const result = await pingWebhookFn({
									data: { projectId, endpointId: endpoint.id },
								});
								if (result.ok)
									toast.success(
										isChat
											? m.settings.chat.testSent
											: t.pingDelivered(Number(result.status)),
									);
								else
									toast.error(
										isChat
											? m.settings.chat.testFailed(String(result.error))
											: t.pingFailed(String(result.error)),
									);
							} finally {
								setTesting(false);
								void router.invalidate();
							}
						}}
					>
						<SendIcon className="size-3.5" />
						{t.test}
					</Button>
					{canManage && (
						<ConfirmDialog
							trigger={
								<Button
									size="icon-sm"
									variant="ghost"
									className="max-md:size-11"
									aria-label={isChat ? m.settings.chat.remove : t.delete}
								>
									<TrashIcon className="size-4" />
								</Button>
							}
							title={
								isChat
									? m.settings.chat.removeTitle(badge ?? "")
									: t.deleteTitle
							}
							description={
								isChat ? m.settings.chat.removeDescription : t.deleteDescription
							}
							detail={shownUrl}
							confirmLabel={
								isChat ? m.settings.chat.removeConfirm : t.deleteConfirm
							}
							busyLabel={isChat ? m.settings.chat.removing : t.deleting}
							errorFallback={m.common.errors.couldNotDelete}
							onConfirm={async () => {
								await deleteWebhookFn({
									data: { projectId, endpointId: endpoint.id },
								});
								toast.success(isChat ? m.settings.chat.removed : t.deleted);
								await router.invalidate();
							}}
						/>
					)}
				</div>
			</div>
			{health.state === "failing" && health.last.lastError && (
				<p className="border-t px-4 py-2 font-mono text-xs break-words text-muted-foreground">
					{health.last.lastError}
				</p>
			)}
			{recent.length > 0 && (
				<ul aria-label={t.recentFor(shownUrl)} className="border-t px-4 py-1.5">
					{recent.map((d) => (
						<li key={d.id} className="flex min-h-7 items-center gap-3 text-xs">
							<span className="min-w-0 flex-1 truncate font-mono">
								{d.event}
							</span>
							<Pill
								tone={
									d.status === "success"
										? "positive"
										: d.status === "failed"
											? "negative"
											: "neutral"
								}
							>
								{t.deliveryResult(d.responseStatus, d.attempts)}
							</Pill>
							<span className="num w-14 text-right text-muted-foreground">
								<ShortTime iso={d.createdAt} />
							</span>
						</li>
					))}
				</ul>
			)}
			{!isChat && (
				<div className="space-y-3 border-t px-4 py-3">
					<p className="text-muted-foreground">
						{endpoint.events.length
							? endpoint.events
									.map((e) => t.eventShort[e as WebhookEvent] ?? e)
									.join(" · ")
							: t.everyEvent}
					</p>
					{endpoint.secret && (
						<CodeBlock label={t.signingSecret} code={endpoint.secret} />
					)}
				</div>
			)}
		</div>
	);
}
