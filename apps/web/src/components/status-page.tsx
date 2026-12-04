import {
	Link,
	useMatch,
	useMatches,
	useRouter,
	useRouterState,
} from "@tanstack/react-router";
import { useState } from "react";
import { AnimatedLogo } from "#/components/animated-logo";
import { useAppActions } from "#/components/app-actions";
import {
	CheckIcon,
	CopyIcon,
	RefreshCwIcon,
	SearchIcon,
} from "#/components/icons";
import { Button } from "#/components/ui/button";
import { useI18n } from "#/i18n/react";

/**
 * True when this replaces a page inside the dashboard: the sidebar and its
 * <main> are still around it. Not when the dashboard layout itself failed.
 */
const useInApp = () => {
	const here = useMatch({ strict: false });
	return here.routeId.startsWith("/_app/");
};

/**
 * What a missing page or a failed load shows instead of the router's bare
 * defaults: a heading, a sentence and a way back.
 */
function StatusPage({
	title,
	text,
	details,
	children,
	home,
}: {
	title: string;
	text: string;
	/** Technical detail, folded away like the router's own "Show error". */
	details?: string;
	children?: React.ReactNode;
	/**
	 * The "Back to Tattle" button. By default: outside the dashboard, or
	 * when the page offers nothing else (the sidebar is a way back too).
	 */
	home?: boolean;
}) {
	const inApp = useInApp();
	const { m } = useI18n();
	const body = (
		<div className="w-full max-w-md space-y-3 text-center">
			{/* The bubble tilts its head, then comes back. */}
			<AnimatedLogo
				size={inApp ? 40 : 28}
				gesture="error"
				className="mx-auto flex w-fit"
			/>
			<h1 className="text-xl font-semibold text-balance">{title}</h1>
			<p className="text-pretty text-muted-foreground">{text}</p>
			{details && (
				<details className="text-left text-xs text-muted-foreground">
					<summary className="cursor-pointer text-center">
						{m.app.status.details}
					</summary>
					<pre
						// biome-ignore lint/a11y/noNoninteractiveTabindex: it scrolls when long
						tabIndex={0}
						className="mt-2 max-h-40 overflow-auto rounded-md border bg-muted/50 p-2 font-mono whitespace-pre-wrap break-words"
					>
						{details}
					</pre>
				</details>
			)}
			<div className="flex flex-wrap justify-center gap-2 pt-2">
				{children}
				{(home ?? (!inApp || !children)) && (
					<Button asChild variant={children ? "outline" : "default"}>
						<Link to="/">{m.app.status.backHome}</Link>
					</Button>
				)}
			</div>
		</div>
	);
	if (inApp)
		return (
			<div className="flex min-h-full items-center justify-center px-4 py-16">
				{body}
			</div>
		);
	return (
		<main className="flex min-h-dvh items-center justify-center bg-ground px-4 py-10">
			{body}
		</main>
	);
}

/** /p/:project/issues/:number: the issue that was looked for. */
const ISSUE_PATH = /^\/p\/([^/]+)\/issues\/(\d+)\/?$/;

export function NotFoundPage() {
	const { m } = useI18n();
	const pathname = useRouterState({ select: (s) => s.location.pathname });
	const issue = pathname.match(ISSUE_PATH);
	if (issue?.[1] && issue[2])
		return <IssueNotFound projectId={issue[1]} number={issue[2]} />;
	return (
		<StatusPage
			title={m.app.status.notFoundTitle}
			text={m.app.status.notFoundText}
		/>
	);
}

/**
 * An issue number that leads nowhere: say which one, and offer to look for
 * it, or to go back to the project's Triage.
 */
function IssueNotFound({
	projectId,
	number,
}: {
	projectId: string;
	number: string;
}) {
	const { m } = useI18n();
	const { openSearch } = useAppActions();
	return (
		<StatusPage
			title={m.app.status.issueNotFoundTitle}
			text={m.app.status.issueNotFoundText(number)}
			home={false}
		>
			<Button variant="outline" onClick={openSearch}>
				<SearchIcon className="size-4" />
				{m.app.status.searchIssue}
			</Button>
			<Button asChild variant="ghost">
				<Link to="/p/$projectId/triage" params={{ projectId }}>
					{m.app.status.backToTriage}
				</Link>
			</Button>
		</StatusPage>
	);
}

/** The running version, when the dashboard's frame loaded it. */
const useBuildVersion = () => {
	const matches = useMatches();
	const app = matches.find((match) => match.routeId === "/_app");
	const data = app?.loaderData as { build?: { version?: string } } | undefined;
	return data?.build?.version ?? null;
};

export function ErrorPage({ error }: { error: unknown }) {
	const router = useRouter();
	const { m, date } = useI18n();
	const version = useBuildVersion();
	const [copied, setCopied] = useState(false);
	const message = error instanceof Error ? error.message : "";
	const shown = message && message !== m.errors.internal ? message : undefined;
	return (
		<StatusPage
			title={m.app.status.errorTitle}
			text={m.app.status.errorText}
			details={shown}
		>
			<Button onClick={() => router.invalidate()}>
				<RefreshCwIcon className="size-4" />
				{m.common.actions.retry}
			</Button>
			<Button
				variant="outline"
				onClick={async () => {
					// What a bug report about it needs: the error, the version
					// and when it happened.
					const when = date(new Date(), {
						dateStyle: "medium",
						timeStyle: "short",
					});
					await navigator.clipboard.writeText(
						[
							message || m.app.status.errorTitle,
							version ? m.app.status.detailsVersion(version, when) : when,
							window.location.href,
						].join("\n"),
					);
					setCopied(true);
					setTimeout(() => setCopied(false), 1500);
				}}
			>
				{copied ? (
					<CheckIcon className="size-4" />
				) : (
					<CopyIcon className="size-4" />
				)}
				{copied ? m.app.status.detailsCopied : m.app.status.copyDetails}
			</Button>
		</StatusPage>
	);
}

/**
 * What a page shows while it loads for more than a moment (the router's
 * pending component): the logo's eye breathing, in place of a spinner.
 */
export function PendingPage() {
	const { m } = useI18n();
	return (
		<div
			role="status"
			className="flex min-h-full flex-1 items-center justify-center px-4 py-16"
		>
			<AnimatedLogo size={32} gesture="load" />
			<span className="sr-only">{m.app.status.loading}</span>
		</div>
	);
}

/** The status of a server function's failure (see HttpError), if it has one. */
export const errorStatus = (error: unknown): number | undefined => {
	const status = (error as { status?: unknown } | null)?.status;
	return typeof status === "number" ? status : undefined;
};
