import {
	createFileRoute,
	getRouteApi,
	useNavigate,
	useRouter,
} from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import {
	OwnersAndAdminsOnly,
	SettingsHeading,
	SettingsSubheading,
} from "#/components/project-settings";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { useI18n } from "#/i18n/react";
import { deleteProjectFn } from "#/server/fns";

const projectRoute = getRouteApi("/_app/p/$projectId");

export const Route = createFileRoute("/_app/p/$projectId/settings/danger")({
	component: DangerSettings,
});

function DangerSettings() {
	const project = projectRoute.useLoaderData();
	const router = useRouter();
	const navigate = useNavigate();
	const { m } = useI18n();
	const t = m.settings;
	const [confirmName, setConfirmName] = useState("");

	return (
		<>
			<SettingsHeading title={t.nav.danger} />
			<SettingsSubheading description={t.danger.description}>
				{t.danger.title}
			</SettingsSubheading>
			{project.canManage ? (
				<form
					className="max-w-md space-y-3 rounded-lg border border-negative/30 bg-surface p-4"
					onSubmit={async (e) => {
						e.preventDefault();
						try {
							await deleteProjectFn({
								data: { projectId: project.id, confirmName },
							});
							toast.success(t.danger.deleted(project.name));
							await router.invalidate();
							await navigate({ to: "/" });
						} catch (error) {
							toast.error(
								error instanceof Error
									? error.message
									: m.common.errors.couldNotDelete,
							);
						}
					}}
				>
					<Label htmlFor="confirm-name">
						{t.danger.typeBefore}{" "}
						<span className="font-semibold">{project.name}</span>{" "}
						{t.danger.typeAfter}
					</Label>
					<Input
						id="confirm-name"
						value={confirmName}
						onChange={(e) => setConfirmName(e.target.value)}
						autoComplete="off"
					/>
					<Button
						type="submit"
						variant="destructive"
						disabled={confirmName.trim() !== project.name}
					>
						{t.danger.delete(project.name)}
					</Button>
				</form>
			) : (
				<OwnersAndAdminsOnly />
			)}
		</>
	);
}
