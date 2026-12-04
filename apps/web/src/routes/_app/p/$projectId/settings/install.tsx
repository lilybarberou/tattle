import {
	createFileRoute,
	getRouteApi,
	Link,
	useRouter,
} from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { CodeBlock } from "#/components/code-block";
import {
	CopyButton,
	SettingsHeading,
	Step,
} from "#/components/project-settings";
import { RelativeTime } from "#/components/time";
import { useI18n } from "#/i18n/react";
import { originLabel } from "#/lib/allowed-origins";
import {
	claimFirstReportMoment,
	FIRST_REPORT_POLL_MS,
	type InstallState,
	installSteps,
} from "#/lib/install-steps";
import { celebrate } from "#/lib/moments";
import { cn } from "#/lib/utils";
import { getInstallStateFn } from "#/server/fns";

const projectRoute = getRouteApi("/_app/p/$projectId");
const appRoute = getRouteApi("/_app");

export const Route = createFileRoute("/_app/p/$projectId/settings/install")({
	loader: ({ params }) =>
		getInstallStateFn({ data: { projectId: params.projectId } }),
	component: InstallSettings,
});

const PLATFORMS = ["web", "reactNative", "api"] as const;
type Platform = (typeof PLATFORMS)[number];

const REPOSITORY = "https://github.com/lilybarberou/tattle/blob/main";

function InstallSettings() {
	const project = projectRoute.useLoaderData();
	const { baseUrl } = appRoute.useLoaderData();
	const loaded = Route.useLoaderData();
	const { m } = useI18n();
	const t = m.settings.install;
	const [platform, setPlatform] = useState<Platform>("web");
	const state = useLiveInstallState(project.id, loaded);

	const scriptSnippet = `<script
  src="${baseUrl}/widget.js"
  data-project-key="${project.publicKey}"
  data-release="1.4.2"
  defer
></script>`;
	const identifySnippet = `// ${t.identifyComment}
Tattle.identify({ id: user.id, email: user.email, name: user.name, plan: user.plan })`;
	const providerSnippet = `import { TattleProvider } from "@tattle/react-native";

export default function App() {
  return (
    <TattleProvider projectKey="${project.publicKey}" apiUrl="${baseUrl}">
      <NavigationContainer>{/* … */}</NavigationContainer>
    </TattleProvider>
  );
}`;
	const curlSnippet = `curl ${baseUrl}/api/v1/ingest \\
  -H "content-type: application/json" \\
  -d '{
    "projectKey": "${project.publicKey}",
    "type": "bug",
    "message": "The checkout button does nothing",
    "pageUrl": "Checkout",
    "device": { "platform": "ios", "os": { "name": "iOS", "version": "18.2" } },
    "console": [],
    "network": []
  }'`;
	const tabLabel: Record<Platform, string> = {
		web: t.tabWeb,
		reactNative: t.tabReactNative,
		api: t.tabOther,
	};

	return (
		<>
			<SettingsHeading
				title={t.title}
				description={
					<span className="flex flex-wrap items-center gap-x-2 gap-y-1">
						<span>{t.keyLine(project.name)}</span>
						<code className="font-mono text-xs text-ink">
							{project.publicKey}
						</code>
						<CopyButton value={project.publicKey} label={t.copyKey} />
					</span>
				}
			/>

			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem]">
				<InstallChecklist
					state={state}
					className="lg:order-last lg:self-start"
				/>
				<div className="min-w-0 space-y-4">
					<p className="text-muted-foreground">{t.description1}</p>
					<div
						role="tablist"
						aria-label={t.platform}
						className="flex w-fit max-w-full overflow-x-auto rounded-md border border-control p-0.5"
					>
						{PLATFORMS.map((id) => (
							<button
								key={id}
								type="button"
								role="tab"
								aria-selected={platform === id}
								onClick={() => setPlatform(id)}
								className={cn(
									"h-10 rounded px-3 whitespace-nowrap text-muted-foreground hover:text-ink lg:h-7",
									platform === id && "bg-active font-medium text-ink",
								)}
							>
								{tabLabel[id]}
							</button>
						))}
					</div>

					{platform === "web" && (
						<>
							<CodeBlock label="HTML" code={scriptSnippet} />
							<p className="text-muted-foreground">
								{t.pasteBefore}{" "}
								<code className="font-mono text-xs">{"</body>"}</code>{" "}
								{t.pasteAfter}{" "}
								<code className="font-mono text-xs">Tattle.identify()</code>.
							</p>
							<CodeBlock label={t.identify} code={identifySnippet} />
							<p className="text-muted-foreground">
								{t.releaseBefore}{" "}
								<code className="font-mono text-xs">data-release</code>{" "}
								{t.releaseAfter}
							</p>
						</>
					)}
					{platform === "reactNative" && (
						<>
							<p className="text-muted-foreground">{t.rnIntro}</p>
							<CodeBlock label="App.tsx" code={providerSnippet} />
							<CodeBlock label={t.identify} code={identifySnippet} />
							<p className="text-muted-foreground">
								{t.rnPackageBefore}{" "}
								<a
									href={`${REPOSITORY}/packages/react-native/README.md`}
									target="_blank"
									rel="noreferrer"
									className="text-ink underline underline-offset-2"
								>
									{t.rnPackageLink}
								</a>{" "}
								{t.rnPackageAfter}
							</p>
						</>
					)}
					{platform === "api" && (
						<>
							<p className="text-muted-foreground">
								{t.apiBefore}{" "}
								<a
									href={`${REPOSITORY}/docs/INGEST-API.md`}
									target="_blank"
									rel="noreferrer"
									className="text-ink underline underline-offset-2"
								>
									{t.apiLink}
								</a>{" "}
								{t.apiAfter}
							</p>
							<CodeBlock code={curlSnippet} />
						</>
					)}
					<p className="text-muted-foreground">{t.description2}</p>
				</div>
			</div>
		</>
	);
}

/**
 * The installation as the loader read it, then asked again every few
 * seconds while the first report has not come in (and the tab is seen).
 */
function useLiveInstallState(projectId: string, loaded: InstallState) {
	const [state, setState] = useState(loaded);
	const router = useRouter();
	useEffect(() => setState(loaded), [loaded]);
	const waiting = state.firstReport === null;
	useEffect(() => {
		if (!waiting) return;
		let stopped = false;
		const timer = window.setInterval(async () => {
			if (document.visibilityState !== "visible") return;
			try {
				const next = await getInstallStateFn({ data: { projectId } });
				if (stopped || next.firstReport === null) return;
				setState(next);
				// Triage's count in the sidebar, and the other screens.
				void router.invalidate();
			} catch {
				// Offline for a moment: the next round asks again.
			}
		}, FIRST_REPORT_POLL_MS);
		return () => {
			stopped = true;
			window.clearInterval(timer);
		};
	}, [waiting, projectId, router]);
	return state;
}

function InstallChecklist({
	state,
	className,
}: {
	state: InstallState;
	className?: string;
}) {
	const project = projectRoute.useLoaderData();
	const { m } = useI18n();
	const t = m.settings.install.steps;
	const [key, origin, report] = installSteps(state);
	const reportDot = useRef<HTMLSpanElement>(null);
	const received = state.firstReport !== null;

	// The first report coming in before your eyes: a big moment, played
	// once per project, never when the page opens on it.
	const before = useRef(received);
	useEffect(() => {
		if (received && !before.current && claimFirstReportMoment(project.id))
			celebrate("first-report", reportDot.current);
		before.current = received;
	}, [received, project.id]);

	const first = state.firstReport;
	const from = first
		? first.origin
			? originLabel(first.origin)
			: first.sdk
		: null;

	return (
		<section
			aria-label={m.settings.install.stepsLabel}
			className={cn("rounded-lg border bg-surface px-4 py-1.5", className)}
		>
			<ol aria-live="polite">
				{key && (
					<Step state={key.state} number={1} title={t.keyTitle}>
						{t.keyText(project.name)}
					</Step>
				)}
				{origin?.id === "origin" && (
					<Step state={origin.state} number={2} title={t.originTitle}>
						{origin.origins.length > 0 ? (
							<span className="break-all">
								{t.originList(
									originLabel(origin.origins[0] ?? ""),
									origin.origins.length - 1,
								)}
							</span>
						) : (
							<>
								{received ? t.originAfterReport : t.originNone}{" "}
								<Link
									to="/p/$projectId/settings/origins"
									params={{ projectId: project.id }}
									className="font-medium text-brand hover:underline"
								>
									{t.originAdd}
								</Link>
							</>
						)}
					</Step>
				)}
				{report?.id === "report" && (
					<Step
						state={report.state}
						number={3}
						stepRef={reportDot}
						title={first ? t.reportTitle : t.waitTitle}
					>
						{first ? (
							<>
								<span className="block">
									{from && `${t.reportFrom(from)} · `}
									<RelativeTime iso={first.at} />
								</span>
								{first.issueNumber !== null ? (
									<Link
										to="/p/$projectId/issues/$number"
										params={{
											projectId: project.id,
											number: String(first.issueNumber),
										}}
										className="font-medium text-brand hover:underline"
									>
										{t.openIssue(first.issueNumber)}
									</Link>
								) : (
									<Link
										to="/p/$projectId/triage"
										params={{ projectId: project.id }}
										className="font-medium text-brand hover:underline"
									>
										{t.openTriage}
									</Link>
								)}
							</>
						) : (
							t.waitText
						)}
					</Step>
				)}
			</ol>
		</section>
	);
}
