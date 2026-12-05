import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { useEffect, useId, useState } from "react";
import { ConfirmDialog } from "#/components/confirm-dialog";
import { GlobeIcon, XIcon } from "#/components/icons";
import {
	OwnersAndAdminsOnly,
	SettingsHeading,
	useSaveProject,
} from "#/components/project-settings";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { useI18n } from "#/i18n/react";
import { normalizeOrigin, originLabel } from "#/lib/allowed-origins";

const projectRoute = getRouteApi("/_app/p/$projectId");

export const Route = createFileRoute("/_app/p/$projectId/settings/origins")({
	component: OriginsSettings,
});

function OriginsSettings() {
	const project = projectRoute.useLoaderData();
	const save = useSaveProject();
	const { m } = useI18n();
	const t = m.settings.origins;
	const [draft, setDraft] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const errorId = useId();
	// The list as last saved here: two quick changes in a row each build on
	// the one before, not on a page that has not reloaded yet.
	const [origins, setOrigins] = useState(project.allowedOrigins);
	useEffect(() => setOrigins(project.allowedOrigins), [project.allowedOrigins]);
	const change = async (next: string[], done: string) => {
		setBusy(true);
		const saved = await save({ allowedOrigins: next }, done);
		if (saved) setOrigins(next);
		setBusy(false);
		return saved;
	};

	const add = async () => {
		const origin = normalizeOrigin(draft);
		if (!origin) return setError(t.invalid(draft.trim()));
		if (origins.includes(origin))
			return setError(t.already(originLabel(origin)));
		if (await change([...origins, origin], t.added(originLabel(origin))))
			setDraft("");
	};

	return (
		<>
			<SettingsHeading
				title={t.title}
				description={origins.length > 0 ? t.onlyThese : undefined}
			/>
			{origins.length === 0 && (
				<p className="mb-4 rounded-md bg-pill-warning px-3 py-2 text-pill-warning-ink">
					{t.anySite}
				</p>
			)}
			{origins.length > 0 && (
				<ul aria-label={t.list} className="mb-4 flex flex-wrap gap-1.5">
					{origins.map((origin) => (
						<li
							key={origin}
							className="inline-flex h-8 max-w-full items-center gap-1.5 rounded-full bg-pill-neutral pr-1 pl-3 text-pill-neutral-ink"
						>
							<GlobeIcon className="size-3.5 shrink-0" />
							<span className="truncate font-mono text-xs">
								{originLabel(origin)}
							</span>
							{project.canManage && (
								<ConfirmDialog
									trigger={
										<Button
											type="button"
											size="icon-sm"
											variant="ghost"
											className="size-6 rounded-full max-md:size-8"
											aria-label={t.remove(originLabel(origin))}
											disabled={busy}
										>
											<XIcon className="size-3.5" />
										</Button>
									}
									title={t.removeTitle(originLabel(origin))}
									description={
										origins.length === 1
											? t.removeLastDescription(originLabel(origin))
											: t.removeDescription(originLabel(origin))
									}
									confirmLabel={t.removeConfirm}
									// Not saved: its error is shown, the dialog stays open.
									onConfirm={() =>
										change(
											origins.filter((o) => o !== origin),
											t.removed(originLabel(origin)),
										)
									}
								/>
							)}
						</li>
					))}
				</ul>
			)}
			{project.canManage ? (
				<form
					className="max-w-md space-y-2"
					onSubmit={(e) => {
						e.preventDefault();
						if (!busy) void add();
					}}
				>
					<Label htmlFor="origin">{t.addLabel}</Label>
					<div className="flex gap-2">
						<Input
							id="origin"
							value={draft}
							onChange={(e) => {
								setDraft(e.target.value);
								setError(null);
							}}
							placeholder={t.addPlaceholder}
							autoComplete="off"
							spellCheck={false}
							inputMode="url"
							className="font-mono text-xs max-md:h-11"
							aria-invalid={error ? true : undefined}
							aria-describedby={errorId}
						/>
						<Button
							type="submit"
							variant="outline"
							className="max-md:h-11"
							disabled={busy || !draft.trim()}
						>
							{t.add}
						</Button>
					</div>
					<p
						id={errorId}
						className={error ? "text-destructive" : "text-muted-foreground"}
					>
						{error ?? t.hint}
					</p>
				</form>
			) : (
				<OwnersAndAdminsOnly />
			)}
			<p className="mt-6 text-muted-foreground">{t.mobile}</p>
		</>
	);
}
