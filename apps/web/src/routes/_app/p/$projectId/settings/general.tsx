import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { useState } from "react";
import {
	OwnersAndAdminsOnly,
	SettingsHeading,
	useSaveProject,
} from "#/components/project-settings";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { useI18n } from "#/i18n/react";

const projectRoute = getRouteApi("/_app/p/$projectId");

export const Route = createFileRoute("/_app/p/$projectId/settings/general")({
	component: GeneralSettings,
});

function GeneralSettings() {
	const project = projectRoute.useLoaderData();
	const save = useSaveProject();
	const { m } = useI18n();
	const t = m.settings;
	const [name, setName] = useState(project.name);

	return (
		<>
			<SettingsHeading
				title={t.nav.general}
				description={t.general.description}
			/>
			<form
				className="flex max-w-md items-end gap-2"
				onSubmit={(e) => {
					e.preventDefault();
					void save({ name });
				}}
			>
				<div className="flex-1 space-y-2">
					<Label htmlFor="project-name">{t.general.name}</Label>
					<Input
						id="project-name"
						value={name}
						onChange={(e) => setName(e.target.value)}
						required
						maxLength={80}
						readOnly={!project.canManage}
					/>
				</div>
				{project.canManage && (
					<Button
						type="submit"
						variant="outline"
						disabled={!name.trim() || name === project.name}
					>
						{m.common.actions.save}
					</Button>
				)}
			</form>
			{!project.canManage && (
				<div className="mt-3">
					<OwnersAndAdminsOnly />
				</div>
			)}
		</>
	);
}
