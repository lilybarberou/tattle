import {
	createFileRoute,
	getRouteApi,
	useNavigate,
	useRouter,
} from "@tanstack/react-router";
import { toast } from "sonner";
import { ConfirmDialog } from "#/components/confirm-dialog";
import {
	OwnersAndAdminsOnly,
	SettingsHeading,
	SettingsSubheading,
} from "#/components/project-settings";
import { Button } from "#/components/ui/button";
import { useI18n } from "#/i18n/react";
import { deleteProjectFn } from "#/server/fns";

const projectRoute = getRouteApi("/_app/p/$projectId");

export const Route = createFileRoute("/_app/p/$projectId/settings/danger")({
	component: DangerSettings,
});

function DangerSettings() {
	const project = projectRoute.useLoaderData();
	const { m } = useI18n();
	const t = m.settings;

	return (
		<>
			<SettingsHeading title={t.nav.danger} />
			<SettingsSubheading description={t.danger.description}>
				{t.danger.title}
			</SettingsSubheading>
			{project.canManage ? (
				<DeleteProject project={project} />
			) : (
				<OwnersAndAdminsOnly />
			)}
		</>
	);
}

/**
 * At rest, only a quiet button: the name to type and the red button wait in
 * a dialog, so the page does not look like a deletion already under way.
 */
function DeleteProject({ project }: { project: { id: string; name: string } }) {
	const router = useRouter();
	const navigate = useNavigate();
	const { m } = useI18n();
	const t = m.settings.danger;

	return (
		<ConfirmDialog
			trigger={
				<Button variant="outline" className="text-negative hover:text-negative">
					{t.open}
				</Button>
			}
			title={t.dialogTitle(project.name)}
			description={t.dialogDescription(project.name)}
			confirmName={project.name}
			confirmLabel={t.delete(project.name)}
			busyLabel={t.deleting}
			errorFallback={m.common.errors.couldNotDelete}
			onConfirm={async (confirmName) => {
				await deleteProjectFn({
					data: { projectId: project.id, confirmName },
				});
				toast.success(t.deleted(project.name));
				await router.invalidate();
				await navigate({ to: "/" });
			}}
		/>
	);
}
