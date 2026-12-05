import { createFileRoute, Link } from "@tanstack/react-router";
import { Face } from "#/components/issue-meta";
import { SettingsHeading } from "#/components/project-settings";
import { Button } from "#/components/ui/button";
import { useI18n } from "#/i18n/react";
import { getProjectFn, getWorkspaceFn, listMembersFn } from "#/server/fns";

export const Route = createFileRoute("/_app/p/$projectId/settings/members")({
	loader: async ({ params }) => {
		const [project, workspace] = await Promise.all([
			getProjectFn({ data: { projectId: params.projectId } }),
			getWorkspaceFn(),
		]);
		const organization = workspace.organizations.find(
			(o) => o.id === project.organizationId,
		);
		const { members } = await listMembersFn({
			data: { organizationId: project.organizationId },
		});
		return { organizationName: organization?.name ?? "", members };
	},
	component: MembersSettings,
});

function MembersSettings() {
	const { organizationName, members } = Route.useLoaderData();
	const { m } = useI18n();
	const t = m.settings.members;
	const roleLabel = (role: string) =>
		role === "owner"
			? m.common.role.owner
			: role === "admin"
				? m.common.role.admin
				: m.common.role.member;

	return (
		<>
			<SettingsHeading
				title={t.title}
				description={t.description(organizationName)}
				actions={
					<Button asChild variant="outline">
						<Link to="/members">{t.manage}</Link>
					</Button>
				}
			/>
			<ul className="divide-y divide-rule rounded-lg border bg-surface">
				{members.map((person) => (
					<li key={person.id} className="flex items-center gap-3 px-4 py-3">
						<Face name={person.name} id={person.userId} size={28} />
						<div className="min-w-0 flex-1">
							<p className="truncate font-medium">{person.name}</p>
							<p className="truncate text-muted-foreground">{person.email}</p>
						</div>
						<span className="text-muted-foreground">
							{roleLabel(person.role)}
						</span>
					</li>
				))}
			</ul>
		</>
	);
}
