import { createFileRoute, redirect } from "@tanstack/react-router";
import { getInstallStateFn } from "#/server/fns";

/**
 * /settings opens a section: the installation until the first report
 * arrives (where a new project and Triage's "Install the widget" lead),
 * then General.
 */
export const Route = createFileRoute("/_app/p/$projectId/settings/")({
	beforeLoad: async ({ params }) => {
		const { firstReport } = await getInstallStateFn({
			data: { projectId: params.projectId },
		});
		throw redirect({
			to: firstReport
				? "/p/$projectId/settings/general"
				: "/p/$projectId/settings/install",
			params,
			replace: true,
		});
	},
});
