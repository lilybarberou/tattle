import {
	createFileRoute,
	getRouteApi,
	useRouter,
} from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { SettingsHeading } from "#/components/project-settings";
import { Button } from "#/components/ui/button";
import { Checkbox } from "#/components/ui/checkbox";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { EndpointCard } from "#/components/webhook-endpoint";
import { useI18n } from "#/i18n/react";
import { createWebhookFn, listWebhooksFn } from "#/server/fns";
import type { WebhookEvent } from "#/shared/issues";

const projectRoute = getRouteApi("/_app/p/$projectId");

export const Route = createFileRoute("/_app/p/$projectId/settings/webhooks")({
	loader: ({ params }) =>
		listWebhooksFn({ data: { projectId: params.projectId } }),
	component: WebhooksSettings,
});

function WebhooksSettings() {
	const project = projectRoute.useLoaderData();
	const webhooks = Route.useLoaderData();
	const router = useRouter();
	const { m } = useI18n();
	const t = m.settings.webhooks;
	const [events, setEvents] = useState<WebhookEvent[]>([]);
	const endpoints = webhooks.endpoints.filter((e) => e.format === "json");

	return (
		<>
			<SettingsHeading
				title={t.title}
				description={
					<>
						<p>{t.description1}</p>
						<p className="mt-1">
							{t.checkBefore}{" "}
							<code className="font-mono text-xs">x-tattle-signature</code>{" "}
							{t.checkMiddle}{" "}
							<code className="font-mono text-xs">{"<t>.<body>"}</code>{" "}
							{t.checkAfter}
						</p>
					</>
				}
			/>
			<div className="space-y-3">
				{endpoints.map((endpoint) => (
					<EndpointCard
						key={endpoint.id}
						projectId={project.id}
						endpoint={endpoint}
						deliveries={webhooks.deliveries}
						canManage={webhooks.canManage}
					/>
				))}
				{!webhooks.canManage && (
					<p className="text-muted-foreground">{t.ownersOnly}</p>
				)}
				{webhooks.canManage && (
					<form
						className="space-y-3 rounded-lg border bg-surface p-4"
						onSubmit={async (event) => {
							event.preventDefault();
							const form = event.currentTarget;
							const url = String(new FormData(form).get("url"));
							try {
								await createWebhookFn({
									data: { projectId: project.id, url, events, format: "json" },
								});
								form.reset();
								setEvents([]);
								toast.success(t.added);
								await router.invalidate();
							} catch (error) {
								toast.error(
									error instanceof Error ? error.message : t.addFailed,
								);
							}
						}}
					>
						<Label htmlFor="webhook-url">{t.endpoint}</Label>
						<div className="flex flex-col gap-2 sm:flex-row">
							<Input
								id="webhook-url"
								name="url"
								type="url"
								required
								placeholder="https://"
								className="font-mono text-xs max-md:h-11"
							/>
							<Button type="submit" className="max-md:h-11">
								{t.add}
							</Button>
						</div>
						<fieldset>
							<legend className="sr-only">{t.events}</legend>
							<div className="flex flex-wrap gap-x-4 gap-y-1">
								{webhooks.events.map((event) => (
									<label
										key={event}
										htmlFor={`event-${event}`}
										title={t.eventHelp[event as WebhookEvent]}
										className="relative flex min-h-11 items-center gap-2 md:min-h-8"
									>
										<Checkbox
											id={`event-${event}`}
											checked={events.includes(event)}
											onCheckedChange={(checked) =>
												setEvents(
													checked
														? [...events, event]
														: events.filter((e) => e !== event),
												)
											}
										/>
										{t.eventShort[event as WebhookEvent]}
									</label>
								))}
							</div>
							<p className="mt-1 text-muted-foreground">{t.noneMeansAll}</p>
						</fieldset>
					</form>
				)}
			</div>
		</>
	);
}
