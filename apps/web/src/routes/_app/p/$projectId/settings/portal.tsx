import { createFileRoute, getRouteApi, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
	OwnersAndAdminsOnly,
	SettingsHeading,
	useSaveProject,
} from "#/components/project-settings";
import { Button } from "#/components/ui/button";
import { Checkbox } from "#/components/ui/checkbox";
import { Label } from "#/components/ui/label";
import { useI18n } from "#/i18n/react";
import { PORTAL_SLUG_PATTERN } from "#/shared/portal-slug";

const projectRoute = getRouteApi("/_app/p/$projectId");
const appRoute = getRouteApi("/_app");

export const Route = createFileRoute("/_app/p/$projectId/settings/portal")({
	component: PortalSettings,
});

function PortalSettings() {
	const project = projectRoute.useLoaderData();
	const { baseUrl } = appRoute.useLoaderData();
	const save = useSaveProject();
	const { m, locale } = useI18n();
	const t = m.settings.portal;
	const [enabled, setEnabled] = useState(project.portalEnabled);
	const [slug, setSlug] = useState(project.portalSlug ?? project.slug);

	return (
		<>
			<SettingsHeading title={t.title} description={t.description} />
			<form
				className="space-y-4"
				onSubmit={(e) => {
					e.preventDefault();
					void save({ portalEnabled: enabled, portalSlug: slug });
				}}
			>
				<label
					htmlFor="portal-enabled"
					className="relative flex min-h-11 items-center gap-2.5 md:min-h-8"
				>
					<Checkbox
						id="portal-enabled"
						checked={enabled}
						onCheckedChange={(v) => setEnabled(v === true)}
						disabled={!project.canManage}
					/>
					{t.publish}
				</label>
				<div className="space-y-2">
					<Label htmlFor="portal-slug">{t.address}</Label>
					<div className="flex max-w-lg items-center rounded-md border border-input bg-surface transition-[color,box-shadow] has-focus-visible:border-ring has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50">
						<span className="truncate pl-3 text-muted-foreground">
							{baseUrl.replace(/^https?:\/\//, "")}/portal/
						</span>
						<input
							id="portal-slug"
							value={slug}
							onChange={(e) => setSlug(e.target.value.toLowerCase())}
							className="h-8 min-w-0 flex-1 bg-transparent pr-3 outline-none max-md:h-11"
							pattern={PORTAL_SLUG_PATTERN}
							required
							readOnly={!project.canManage}
						/>
					</div>
				</div>
				<div className="flex flex-wrap items-center gap-3">
					{project.canManage ? (
						<Button type="submit" variant="outline">
							{m.common.actions.save}
						</Button>
					) : (
						<OwnersAndAdminsOnly />
					)}
					{project.portalEnabled && project.portalSlug && (
						<Link
							// In the reader's language: the portal has one address per language.
							to={locale === "fr" ? "/fr/portal/$slug" : "/portal/$slug"}
							params={{ slug: project.portalSlug }}
							target="_blank"
							className="font-medium text-brand hover:underline"
						>
							{t.open}
						</Link>
					)}
				</div>
			</form>
		</>
	);
}
