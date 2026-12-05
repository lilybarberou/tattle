import {
	createFileRoute,
	getRouteApi,
	useRouter,
} from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { SettingsHeading, useSaveProject } from "#/components/project-settings";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { EndpointCard } from "#/components/webhook-endpoint";
import { LOCALE_NAMES, LOCALES, type Locale } from "#/i18n/locales";
import { useI18n } from "#/i18n/react";
import { cn } from "#/lib/utils";
import { createWebhookFn, listWebhooksFn } from "#/server/fns";

const projectRoute = getRouteApi("/_app/p/$projectId");

export const Route = createFileRoute("/_app/p/$projectId/settings/chat")({
	loader: ({ params }) =>
		listWebhooksFn({ data: { projectId: params.projectId } }),
	component: ChatSettings,
});

const SERVICES = { discord: "Discord", slack: "Slack" } as const;
type Service = keyof typeof SERVICES;

function ChatSettings() {
	const project = projectRoute.useLoaderData();
	const webhooks = Route.useLoaderData();
	const router = useRouter();
	const save = useSaveProject();
	const { m } = useI18n();
	const t = m.settings.chat;
	const [service, setService] = useState<Service>("discord");
	const endpoints = webhooks.endpoints.filter((e) => e.format !== "json");

	return (
		<>
			<SettingsHeading
				title={t.title}
				description={
					<>
						<p>{t.description1}</p>
						<p className="mt-1">{t.description2}</p>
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
						badge={SERVICES[endpoint.format as Service]}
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
							const url = String(new FormData(form).get("chat-url"));
							try {
								await createWebhookFn({
									data: {
										projectId: project.id,
										url,
										format: service,
										events: [
											"report.created",
											"issue.created",
											"issue.updated",
											"comment.created",
											"message.created",
										],
									},
								});
								form.reset();
								toast.success(t.added(SERVICES[service]));
								await router.invalidate();
							} catch (error) {
								toast.error(
									error instanceof Error ? error.message : t.addFailed,
								);
							}
						}}
					>
						<div className="flex w-fit rounded-md border border-control p-0.5">
							{(Object.keys(SERVICES) as Service[]).map((id) => (
								<button
									key={id}
									type="button"
									aria-pressed={service === id}
									onClick={() => setService(id)}
									className={cn(
										"h-10 rounded px-3 text-muted-foreground hover:text-ink md:h-7",
										service === id && "bg-active font-medium text-ink",
									)}
								>
									{SERVICES[id]}
								</button>
							))}
						</div>
						<Label htmlFor="chat-url">{t.url}</Label>
						<div className="flex flex-col gap-2 sm:flex-row">
							<Input
								id="chat-url"
								name="chat-url"
								type="url"
								required
								className="font-mono text-xs max-md:h-11"
								placeholder={
									service === "discord"
										? "https://discord.com/api/webhooks/…"
										: "https://hooks.slack.com/services/…"
								}
							/>
							<Button type="submit" className="max-md:h-11">
								{t.add}
							</Button>
						</div>
					</form>
				)}
				<div className="space-y-2 pt-3">
					<Label htmlFor="chat-locale">{t.language}</Label>
					<Select
						value={project.chatLocale}
						disabled={!project.canManage}
						onValueChange={(value) => {
							if (value !== project.chatLocale)
								void save({ chatLocale: value as Locale });
						}}
					>
						<SelectTrigger id="chat-locale" className="w-48">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{LOCALES.map((locale) => (
								<SelectItem key={locale} value={locale} lang={locale}>
									{LOCALE_NAMES[locale]}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
					<p className="text-muted-foreground">{t.languageHelp}</p>
				</div>
			</div>
		</>
	);
}
