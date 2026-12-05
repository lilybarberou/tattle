import {
	createFileRoute,
	getRouteApi,
	useNavigate,
	useRouter,
} from "@tanstack/react-router";
import { useRef, useState } from "react";
import { toast } from "sonner";
import {
	OwnersAndAdminsOnly,
	SettingsHeading,
	SettingsSubheading,
} from "#/components/project-settings";
import { Button } from "#/components/ui/button";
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
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { useI18n } from "#/i18n/react";
import { confirmsName } from "#/lib/confirm-name";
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
	const [open, setOpen] = useState(false);
	const [confirmName, setConfirmName] = useState("");
	const [busy, setBusy] = useState(false);
	const input = useRef<HTMLInputElement>(null);
	const confirmed = confirmsName(confirmName, project.name);

	return (
		<Dialog
			open={open}
			onOpenChange={(next) => {
				// The deletion has started: it ends on another page.
				if (busy) return;
				setOpen(next);
				if (!next) setConfirmName("");
			}}
		>
			<DialogTrigger asChild>
				<Button variant="outline" className="text-negative hover:text-negative">
					{t.open}
				</Button>
			</DialogTrigger>
			<DialogContent
				showCloseButton={false}
				onOpenAutoFocus={(e) => {
					e.preventDefault();
					input.current?.focus();
				}}
			>
				<form
					className="grid gap-4"
					onSubmit={async (e) => {
						e.preventDefault();
						if (!confirmed || busy) return;
						setBusy(true);
						try {
							await deleteProjectFn({
								data: { projectId: project.id, confirmName },
							});
							toast.success(t.deleted(project.name));
							await router.invalidate();
							await navigate({ to: "/" });
						} catch (error) {
							setBusy(false);
							toast.error(
								error instanceof Error
									? error.message
									: m.common.errors.couldNotDelete,
							);
						}
					}}
				>
					<DialogHeader className="text-left">
						<DialogTitle className="text-base">
							{t.dialogTitle(project.name)}
						</DialogTitle>
						<DialogDescription className="text-pretty">
							{t.dialogDescription(project.name)}
						</DialogDescription>
					</DialogHeader>
					<div className="space-y-2">
						<Label htmlFor="confirm-name" className="block leading-normal">
							{t.typeBefore}{" "}
							<span className="font-semibold">{project.name}</span>{" "}
							{t.typeAfter}
						</Label>
						<Input
							ref={input}
							id="confirm-name"
							value={confirmName}
							onChange={(e) => setConfirmName(e.target.value)}
							autoComplete="off"
							spellCheck={false}
						/>
					</div>
					<DialogFooter>
						<DialogClose asChild>
							<Button type="button" variant="outline" disabled={busy}>
								{m.common.actions.cancel}
							</Button>
						</DialogClose>
						<Button
							type="submit"
							variant="destructive"
							disabled={!confirmed || busy}
						>
							{busy ? t.deleting : t.delete(project.name)}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
