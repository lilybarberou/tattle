import {
	createFileRoute,
	Outlet,
	useNavigate,
	useParams,
} from "@tanstack/react-router";
import { useEffect } from "react";
import {
	LEGACY_ANCHORS,
	SECTION_PATHS,
	SettingsNav,
} from "#/components/project-settings";

/**
 * The project settings: the list of sections on the left (a row on a
 * phone), the open section on the right. Each section has its own address.
 */
export const Route = createFileRoute("/_app/p/$projectId/settings")({
	component: SettingsLayout,
});

function SettingsLayout() {
	const { projectId } = useParams({ from: "/_app/p/$projectId/settings" });
	const navigate = useNavigate();

	// Links to the old single page (/settings#webhooks) open their section.
	useEffect(() => {
		const anchor = window.location.hash.replace(/^#/, "");
		const section = LEGACY_ANCHORS[anchor];
		if (!section) return;
		void navigate({
			to: SECTION_PATHS[section],
			params: { projectId },
			replace: true,
		});
	}, [navigate, projectId]);

	return (
		<div className="min-h-full lg:grid lg:grid-cols-[208px_minmax(0,1fr)]">
			<SettingsNav />
			<div className="min-w-0 px-4 pt-5 pb-12 sm:px-6 lg:px-8">
				<div className="max-w-3xl">
					<Outlet />
				</div>
			</div>
		</div>
	);
}
