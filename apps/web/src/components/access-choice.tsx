import { type ReactElement, useId, useState } from "react";
import { toast } from "sonner";
import { Button } from "#/components/ui/button";
import { Checkbox } from "#/components/ui/checkbox";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "#/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "#/components/ui/radio-group";
import type { Messages } from "#/i18n";
import { useI18n } from "#/i18n/react";
import {
	type AccessGrant,
	normalizePermissions,
	PERMISSIONS,
} from "#/shared/permissions";

export type ChoosableProject = {
	id: string;
	name: string;
	/** Shown when the projects come from several organizations. */
	organization?: string;
};

/** "Reads, triages, archives · Web app": a grant in one line. */
export const accessSummary = (
	m: Messages,
	grant: AccessGrant,
	projects: ReadonlyArray<ChoosableProject>,
) => {
	const a = m.workspace.access;
	const { permissions, projectIds } = grant;
	const may =
		permissions.length === 0
			? a.nothing
			: permissions.length === 1
				? a.readOnly
				: a.sentence(permissions.map((p) => a.verbs[p]).join(", "));
	const names = projects
		.filter((p) => projectIds?.includes(p.id))
		.map((p) => p.name);
	const where =
		projectIds === null
			? a.allProjects
			: names.length === 0
				? a.noProject
				: names.length <= 3
					? names.join(", ")
					: a.projectCount(names.length);
	return `${may} · ${where}`;
};

/**
 * What a token or a connected app may do, and where: the same control in the
 * token form, its Edit dialog and the OAuth consent page.
 */
export function AccessChoice({
	value,
	onChange,
	projects,
	canDelete,
}: {
	value: AccessGrant;
	onChange: (value: AccessGrant) => void;
	projects: ReadonlyArray<ChoosableProject>;
	/** Deleting takes the person's own right to delete: owners and admins. */
	canDelete: boolean;
}) {
	const { m } = useI18n();
	const a = m.workspace.access;
	const id = useId();
	const { permissions, projectIds } = value;
	const severalOrganizations =
		new Set(projects.map((p) => p.organization)).size > 1;
	return (
		<div className="space-y-5">
			<fieldset>
				<legend className="mb-1 font-medium">{a.permissionsTitle}</legend>
				{PERMISSIONS.map((permission) => {
					const disabled =
						permission === "read" || (permission === "delete" && !canDelete);
					const field = `${id}-${permission}`;
					return (
						<div
							key={permission}
							className="relative flex items-start gap-2.5 py-2"
						>
							<Checkbox
								id={field}
								aria-describedby={`${field}-help`}
								className="relative z-[1] mt-0.5"
								checked={
									permission === "read" || permissions.includes(permission)
								}
								disabled={disabled}
								onCheckedChange={(checked) =>
									onChange({
										...value,
										permissions: normalizePermissions(
											checked === true
												? [...permissions, permission]
												: permissions.filter((p) => p !== permission),
										),
									})
								}
							/>
							<div className="min-w-0 flex-1">
								<label
									htmlFor={field}
									// The whole row answers a tap, not the small box alone.
									className="font-medium after:absolute after:inset-0"
								>
									{a.labels[permission]}
									{permission === "delete" && (
										<span className="ml-2 inline-block rounded bg-pill-negative px-1.5 py-0.5 text-xs font-medium text-pill-negative-ink">
											{a.permanent}
										</span>
									)}
								</label>
								<p
									id={`${field}-help`}
									className="text-pretty text-muted-foreground"
								>
									{permission === "delete" && !canDelete
										? a.deleteNotYours
										: a.help[permission]}
								</p>
							</div>
						</div>
					);
				})}
			</fieldset>

			<fieldset>
				<legend id={`${id}-projects`} className="mb-1 font-medium">
					{a.projectsTitle}
				</legend>
				<RadioGroup
					aria-labelledby={`${id}-projects`}
					className="gap-0"
					value={projectIds === null ? "all" : "some"}
					onValueChange={(next) =>
						onChange({ ...value, projectIds: next === "all" ? null : [] })
					}
				>
					{(
						[
							["all", a.allProjectsChoice],
							["some", a.someProjectsChoice],
						] as const
					).map(([choice, label]) => (
						<div
							key={choice}
							className="relative flex items-center gap-2.5 py-2 max-lg:min-h-11"
						>
							<RadioGroupItem
								value={choice}
								id={`${id}-${choice}`}
								className="relative z-[1]"
							/>
							<label
								htmlFor={`${id}-${choice}`}
								className="after:absolute after:inset-0"
							>
								{label}
							</label>
						</div>
					))}
				</RadioGroup>
				{projectIds !== null && (
					<div className="ml-2 border-l pl-4">
						{projects.map((project) => {
							const field = `${id}-project-${project.id}`;
							return (
								<div
									key={project.id}
									className="relative flex items-center gap-2.5 py-1.5 max-lg:min-h-11"
								>
									<Checkbox
										id={field}
										className="relative z-[1]"
										checked={projectIds.includes(project.id)}
										onCheckedChange={(checked) =>
											onChange({
												...value,
												projectIds:
													checked === true
														? [...projectIds, project.id]
														: projectIds.filter((p) => p !== project.id),
											})
										}
									/>
									<label
										htmlFor={field}
										className="min-w-0 break-words after:absolute after:inset-0"
									>
										{project.name}
										{severalOrganizations && (
											<span className="text-muted-foreground">
												{" "}
												· {project.organization}
											</span>
										)}
									</label>
								</div>
							);
						})}
						{projectIds.length === 0 && (
							<p className="py-1.5 text-muted-foreground">
								{projects.length === 0 ? a.noProjectYet : a.noneChosen}
							</p>
						)}
					</div>
				)}
			</fieldset>
		</div>
	);
}

/** "Edit": changes what a token or a connected app may do, in place. */
export function EditAccessDialog({
	trigger,
	name,
	grant,
	projects,
	canDelete,
	onSave,
}: {
	trigger: ReactElement;
	name: string;
	grant: AccessGrant;
	projects: ReadonlyArray<ChoosableProject>;
	canDelete: boolean;
	onSave: (grant: AccessGrant) => Promise<unknown>;
}) {
	const { m } = useI18n();
	const a = m.workspace.access;
	const start = (): AccessGrant => ({
		permissions: grant.permissions.filter((p) => p !== "delete" || canDelete),
		projectIds: grant.projectIds,
	});
	const [open, setOpen] = useState(false);
	const [value, setValue] = useState(start);
	const [busy, setBusy] = useState(false);
	return (
		<Dialog
			open={open}
			onOpenChange={(next) => {
				if (busy) return;
				// Always from what is saved, never from an abandoned change.
				if (next) setValue(start());
				setOpen(next);
			}}
		>
			<DialogTrigger asChild>{trigger}</DialogTrigger>
			<DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
				<form
					className="grid gap-4"
					onSubmit={async (event) => {
						event.preventDefault();
						if (busy) return;
						setBusy(true);
						try {
							await onSave({
								...value,
								permissions: normalizePermissions(value.permissions),
							});
							toast.success(a.saved(name));
							setOpen(false);
						} catch (error) {
							toast.error(
								error instanceof Error && error.message
									? error.message
									: a.notSaved,
							);
						} finally {
							setBusy(false);
						}
					}}
				>
					<DialogHeader className="pr-6 text-left">
						<DialogTitle className="text-base">{a.editTitle(name)}</DialogTitle>
						<DialogDescription className="text-pretty">
							{a.editDescription}
						</DialogDescription>
					</DialogHeader>
					<AccessChoice
						value={value}
						onChange={setValue}
						projects={projects}
						canDelete={canDelete}
					/>
					<DialogFooter>
						<DialogClose asChild>
							<Button type="button" variant="outline" disabled={busy}>
								{m.common.actions.cancel}
							</Button>
						</DialogClose>
						<Button type="submit" disabled={busy}>
							{a.save}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
