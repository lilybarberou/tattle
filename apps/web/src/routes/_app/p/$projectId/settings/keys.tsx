import {
	createFileRoute,
	getRouteApi,
	useRouter,
} from "@tanstack/react-router";
import { toast } from "sonner";
import { CodeBlock } from "#/components/code-block";
import { ConfirmDialog } from "#/components/confirm-dialog";
import {
	SettingsHeading,
	SettingsSubheading,
} from "#/components/project-settings";
import { Button } from "#/components/ui/button";
import { useI18n } from "#/i18n/react";
import { getIdentitySettingsFn, setIdentityVerificationFn } from "#/server/fns";

const projectRoute = getRouteApi("/_app/p/$projectId");

export const Route = createFileRoute("/_app/p/$projectId/settings/keys")({
	loader: ({ params }) =>
		getIdentitySettingsFn({ data: { projectId: params.projectId } }),
	component: KeysSettings,
});

function KeysSettings() {
	const project = projectRoute.useLoaderData();
	const identity = Route.useLoaderData();
	const router = useRouter();
	const { m } = useI18n();
	const t = m.settings;

	/** Throws on failure: from a dialog, which then stays open. */
	const setIdentityVerification = async (enabled: boolean, done: string) => {
		await setIdentityVerificationFn({
			data: { projectId: project.id, enabled },
		});
		toast.success(done);
		await router.invalidate();
	};

	const identityServerSnippet = `import { createHmac } from "node:crypto";

// ${t.identity.serverComment}
const tattleHash = createHmac("sha256", process.env.TATTLE_IDENTITY_SECRET)
  .update(String(user.id))
  .digest("hex");`;
	const identityClientSnippet = `Tattle.identify({ id: user.id, email: user.email, name: user.name, hash: tattleHash })`;

	return (
		<>
			<SettingsHeading title={t.keys.title} description={t.keys.description} />
			<div className="space-y-2">
				<CodeBlock label={t.keys.publicKey} code={project.publicKey} />
				<p className="text-muted-foreground">{t.keys.publicKeyHelp}</p>
			</div>

			<SettingsSubheading
				description={
					<>
						<p>{t.identity.description1}</p>
						<p className="mt-2">{t.identity.description2}</p>
					</>
				}
			>
				{t.identity.title}
			</SettingsSubheading>
			<div className="space-y-4">
				{identity.secret ? (
					<>
						<CodeBlock label={t.identity.secret} code={identity.secret} />
						<CodeBlock label={t.identity.server} code={identityServerSnippet} />
						<p className="text-muted-foreground">
							{t.identity.otherLanguage}{" "}
							<code className="font-mono text-xs">
								hash_hmac('sha256', $userId, $secret)
							</code>
							.
						</p>
						<CodeBlock label={t.identity.client} code={identityClientSnippet} />
						<p className="text-pretty text-muted-foreground">
							{t.identity.description3}
						</p>
						<div className="flex flex-wrap gap-2">
							<ConfirmDialog
								trigger={
									<Button variant="outline">{t.identity.replace}</Button>
								}
								title={t.identity.replaceTitle}
								description={t.identity.replaceDescription}
								confirmName={project.name}
								confirmLabel={t.identity.replaceConfirm}
								errorFallback={m.common.errors.couldNotSave}
								onConfirm={() =>
									setIdentityVerification(true, t.identity.replaced)
								}
							/>
							<ConfirmDialog
								trigger={<Button variant="ghost">{t.identity.turnOff}</Button>}
								title={t.identity.turnOffTitle}
								description={t.identity.turnOffDescription}
								confirmName={project.name}
								confirmLabel={t.identity.turnOffConfirm}
								errorFallback={m.common.errors.couldNotSave}
								onConfirm={() =>
									setIdentityVerification(false, t.identity.turnedOff)
								}
							/>
						</div>
					</>
				) : identity.canManage ? (
					<Button
						variant="outline"
						onClick={() =>
							setIdentityVerification(true, t.identity.turnedOn).catch(
								(error: unknown) =>
									toast.error(
										error instanceof Error
											? error.message
											: m.common.errors.couldNotSave,
									),
							)
						}
					>
						{t.identity.turnOn}
					</Button>
				) : (
					<p className="text-muted-foreground">
						{t.identity.state(identity.enabled)}
					</p>
				)}
			</div>
		</>
	);
}
