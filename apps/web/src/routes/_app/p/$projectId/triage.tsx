import {
	createFileRoute,
	getRouteApi,
	Link,
	useNavigate,
	useRouter,
} from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import * as z from "zod/mini";
import { AnimatedLogo } from "#/components/animated-logo";
import { DuplicateSuggestion } from "#/components/duplicate-suggestion";
import {
	ArrowLeftIcon,
	CheckIcon,
	InboxIcon,
	MaximizeIcon,
	MergeIcon,
	XIcon,
} from "#/components/icons";
import {
	Face,
	IssueNumber,
	StatusBadge,
	TypeIcon,
} from "#/components/issue-meta";
import { Markdown } from "#/components/markdown";
import { MergeDialog } from "#/components/merge-dialog";
import { AssigneePicker, PriorityPicker } from "#/components/pickers";
import {
	messageBody,
	ReportFacts,
	ReportLogs,
	Screenshot,
} from "#/components/report-evidence";
import { Signal } from "#/components/signal";
import { ShortTime } from "#/components/time";
import { Button } from "#/components/ui/button";
import type { Messages } from "#/i18n";
import { useI18n } from "#/i18n/react";
import { celebrate, noteTriageDecision } from "#/lib/moments";
import { lenient } from "#/lib/search-params";
import { cn } from "#/lib/utils";
import {
	dismissDuplicateFn,
	getIssueFn,
	listIssuesFn,
	markDuplicateFn,
	updateIssueFn,
} from "#/server/fns";
import type { IssueListItem } from "#/server/Issues";

const appRoute = getRouteApi("/_app");

export const Route = createFileRoute("/_app/p/$projectId/triage")({
	validateSearch: z.object({ selected: lenient(z.int()) }),
	loaderDeps: ({ search }) => ({ selected: search.selected }),
	loader: async ({ params, deps }) => {
		const [issues, recent] = await Promise.all([
			// Oldest first: triage is a queue. Sorted by the server, so the
			// oldest are there even with more than one page waiting.
			listIssuesFn({
				data: {
					projectId: params.projectId,
					statuses: ["triage"],
					oldestFirst: true,
				},
			}),
			listIssuesFn({
				data: {
					projectId: params.projectId,
					statuses: ["backlog", "todo", "in_progress", "canceled", "duplicate"],
					limit: 5,
				},
			}),
		]);
		const selected =
			issues.find((i) => i.number === deps.selected) ?? issues[0] ?? null;
		const detail = selected
			? await getIssueFn({
					data: { projectId: params.projectId, number: selected.number },
				})
			: null;
		return { issues, detail, recent };
	},
	component: TriagePage,
});

const isTyping = (target: EventTarget | null) =>
	target instanceof HTMLElement &&
	(target.isContentEditable ||
		["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

// Shortcuts wait while a dialog, a menu or a list of options is open: their
// letters belong to it ("a" picks an item in a menu, it must not accept).
const OVERLAY =
	"[role=dialog], [role=alertdialog], [role=menu], [role=listbox]";

function reporterName(item: IssueListItem, m: Messages) {
	const r = item.lastReport?.reporter;
	return r?.name || r?.email || m.triage.anonymous;
}

function InboxRow({
	item,
	selected,
	projectId,
	onPick,
}: {
	item: IssueListItem;
	selected: boolean;
	projectId: string;
	onPick: () => void;
}) {
	const { m } = useI18n();
	const report = item.lastReport;
	const errors = report?.consoleErrors ?? 0;
	const failed = report?.failedRequests ?? 0;
	const hasSignals = item.awaitingReply || errors > 0 || failed > 0;
	return (
		<li>
			<Link
				onClick={onPick}
				to="/p/$projectId/triage"
				params={{ projectId }}
				search={{ selected: item.number }}
				replace
				aria-current={selected ? "true" : undefined}
				className={cn(
					"relative grid grid-cols-[20px_minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 rounded-md px-3 py-2.5 hover:bg-raised",
					selected && "bg-active hover:bg-active",
				)}
			>
				{selected && (
					<span
						aria-hidden
						className="absolute top-2 bottom-2 left-0 w-0.5 rounded-full bg-brand"
					/>
				)}
				<Face
					name={reporterName(item, m)}
					id={report?.reporter?.id ?? report?.reporter?.email}
					anonymous={!report?.reporter?.name && !report?.reporter?.email}
					size={20}
					className="row-span-2 mt-0.5"
				/>
				<span className="truncate font-semibold">{reporterName(item, m)}</span>
				<span className="num text-xs text-muted-foreground">
					<ShortTime iso={item.createdAt} />
				</span>
				<span className="truncate text-ink/80">{item.title}</span>
				<span className="flex items-center gap-1.5 text-muted-foreground">
					{report?.hasScreenshot && <Signal kind="screenshot" compact />}
					<TypeIcon type={item.type} />
				</span>
				{hasSignals && (
					<span className="col-span-2 col-start-2 mt-1 flex flex-wrap gap-1.5">
						{item.awaitingReply && <Signal kind="reply" />}
						{errors > 0 && <Signal kind="errors" count={errors} />}
						{failed > 0 && <Signal kind="failed" count={failed} />}
					</span>
				)}
			</Link>
		</li>
	);
}

/**
 * The big moment of the dashboard: the last decision taken, the queue is
 * empty. The logo arrives as in the promo video and bubbles leave it.
 */
function TriageEmptied({ className }: { className?: string }) {
	const logo = useRef<HTMLSpanElement>(null);
	useEffect(() => {
		// Hidden twin (the phone's or the desktop's): it stays quiet.
		if (logo.current?.offsetParent) celebrate("triage-empty", logo.current);
	}, []);
	return (
		<span ref={logo} className={cn("inline-flex", className)}>
			<AnimatedLogo size={48} gesture="arrive" />
		</span>
	);
}

function TriagePage() {
	const { m, number } = useI18n();
	const { issues, detail, recent } = Route.useLoaderData();
	const { projectId } = Route.useParams();
	const { projects } = appRoute.useLoaderData();
	const navigate = useNavigate({ from: Route.fullPath });
	const router = useRouter();
	const [merging, setMerging] = useState(false);
	const [busy, setBusy] = useState(false);
	const [mobileDetail, setMobileDetail] = useState(false);
	const listRef = useRef<HTMLUListElement>(null);
	// A decision was taken on this screen: the queue emptying is then the
	// big moment, not a queue that was already empty when opened.
	const decided = useRef(false);
	const emptied = issues.length === 0 && decided.current;

	const project = projects.find((p) => p.id === projectId);
	const selected = detail?.issue ?? null;
	const index = selected
		? issues.findIndex((i) => i.number === selected.number)
		: -1;
	const withErrors = issues.filter(
		(i) =>
			(i.lastReport?.consoleErrors ?? 0) + (i.lastReport?.failedRequests ?? 0) >
			0,
	).length;

	const select = useCallback(
		(number: number | undefined) =>
			navigate({ search: { selected: number }, replace: true }),
		[navigate],
	);

	// After a decision, move on to the next report in the queue. Decisions
	// hold the big moments back: no party while the queue is being worked.
	const decide = useCallback(
		async (label: string, action: () => Promise<unknown>) => {
			if (!selected || busy) return;
			setBusy(true);
			const next = issues[index + 1] ?? issues[index - 1];
			try {
				await action();
				noteTriageDecision();
				decided.current = true;
				if (!next) setMobileDetail(false);
				toast.success(label);
				await select(next?.number);
				await router.invalidate();
			} catch (error) {
				toast.error(
					error instanceof Error ? error.message : m.common.errors.generic,
				);
			} finally {
				setBusy(false);
			}
		},
		[busy, index, issues, router, select, selected, m],
	);

	const accept = useCallback(
		() =>
			selected &&
			decide(m.triage.accepted(selected.number), () =>
				updateIssueFn({
					data: { projectId, number: selected.number, status: "backlog" },
				}),
			),
		[decide, projectId, selected, m],
	);
	const decline = useCallback(
		() =>
			selected &&
			decide(m.triage.declined(selected.number), () =>
				updateIssueFn({
					data: { projectId, number: selected.number, status: "canceled" },
				}),
			),
		[decide, projectId, selected, m],
	);

	// "Not a duplicate" keeps the report in the queue: only the hint goes away.
	const dismissSuggestion = useCallback(async () => {
		if (!selected || busy) return;
		setBusy(true);
		try {
			await dismissDuplicateFn({
				data: { projectId, number: selected.number },
			});
			await router.invalidate();
		} catch (error) {
			toast.error(
				error instanceof Error ? error.message : m.common.errors.generic,
			);
		} finally {
			setBusy(false);
		}
	}, [busy, projectId, router, selected, m]);

	useEffect(() => {
		const onKey = (event: KeyboardEvent) => {
			if (
				event.metaKey ||
				event.ctrlKey ||
				event.altKey ||
				isTyping(event.target)
			)
				return;
			if (event.defaultPrevented || document.querySelector(OVERLAY)) return;
			const key = event.key.toLowerCase();
			if (key === "j" || event.key === "ArrowDown") {
				event.preventDefault();
				const next = issues[index + 1];
				if (next) void select(next.number);
			} else if (key === "k" || event.key === "ArrowUp") {
				event.preventDefault();
				const previous = issues[index - 1];
				if (previous) void select(previous.number);
			} else if (key === "a") {
				event.preventDefault();
				void accept();
			} else if (key === "x") {
				event.preventDefault();
				void decline();
			} else if (key === "m") {
				event.preventDefault();
				if (selected) setMerging(true);
			}
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [accept, decline, index, issues, select, selected]);

	useEffect(() => {
		listRef.current
			?.querySelector("[aria-current=true]")
			?.scrollIntoView({ block: "nearest" });
	}, []);

	const latest = detail?.reports[0] ?? null;
	const body =
		latest && selected ? messageBody(latest.message, selected.title) : "";
	// A widget issue's description is its first report's message, already shown
	// as plain text. One written in the app, by an agent or on the portal is
	// Markdown.
	const description =
		detail &&
		(detail.reports.length === 0 ||
			detail.issue.description.trim() !== detail.reports.at(-1)?.message.trim())
			? detail.issue.description.trim()
			: "";

	return (
		<div className="grid h-full min-h-[calc(100dvh-48px)] md:min-h-0 lg:grid-cols-[minmax(300px,384px)_minmax(0,1fr)]">
			{/* Queue */}
			<section
				aria-label={m.triage.queueLabel}
				className={cn(
					"flex min-h-0 flex-col max-lg:border-r-0 lg:border-r",
					mobileDetail && "max-lg:hidden",
				)}
			>
				<header className="px-5 pt-5 pb-3">
					<h1 className="flex items-baseline gap-2 text-[22px] leading-7 font-semibold tracking-[-0.01em]">
						{m.triage.title}
						<span className="num text-base font-normal text-muted-foreground">
							{issues.length}
						</span>
					</h1>
					<p className="mt-1 text-muted-foreground">
						{issues.length === 0
							? m.triage.nothingWaiting
							: withErrors > 0
								? m.triage.withErrors(withErrors, number(issues.length))
								: m.triage.newOldestFirst(issues.length)}
					</p>
				</header>
				{issues.length === 0 ? (
					<div className="mx-5 mt-2 flex flex-col items-start gap-3 rounded-lg border border-dashed p-5">
						{emptied ? (
							<TriageEmptied className="lg:hidden" />
						) : (
							<InboxIcon className="size-5 text-muted-foreground" />
						)}
						<p>{m.triage.emptyText}</p>
						<Link
							to="/p/$projectId/settings"
							params={{ projectId }}
							className="font-medium text-brand hover:underline"
						>
							{m.triage.installWidget}
						</Link>
					</div>
				) : (
					<div className="flex-1 overflow-y-auto pb-3">
						<ul ref={listRef} className="space-y-0.5 px-3 lg:px-2">
							{issues.map((item) => (
								<InboxRow
									key={item.id}
									item={item}
									selected={item.number === selected?.number}
									projectId={projectId}
									onPick={() => setMobileDetail(true)}
								/>
							))}
						</ul>
						{recent.length > 0 && (
							<section aria-labelledby="recent" className="mt-6 px-5">
								<h2
									id="recent"
									className="mb-1 text-xs font-medium text-muted-foreground"
								>
									{m.triage.recentlyDecided}
								</h2>
								<ul>
									{recent.map((item) => (
										<li key={item.id}>
											<Link
												to="/p/$projectId/issues/$number"
												params={{ projectId, number: String(item.number) }}
												className="-mx-2 flex h-8 items-center gap-2 rounded-md px-2 text-muted-foreground hover:bg-raised hover:text-ink"
											>
												<StatusBadge status={item.status} />
												<span className="min-w-0 flex-1 truncate">
													{item.title}
												</span>
												<span className="num text-xs">
													<ShortTime iso={item.updatedAt} />
												</span>
											</Link>
										</li>
									))}
								</ul>
							</section>
						)}
					</div>
				)}
				{issues.length > 0 && (
					<p className="hidden gap-3 border-t px-5 py-2.5 text-xs text-muted-foreground lg:flex">
						<span>
							<kbd>J</kbd> <kbd>K</kbd> {m.triage.keyMove}
						</span>
						<span>
							<kbd>A</kbd> {m.triage.keyAccept}
						</span>
						<span>
							<kbd>M</kbd> {m.triage.keyMerge}
						</span>
						<span>
							<kbd>X</kbd> {m.triage.keyDecline}
						</span>
					</p>
				)}
			</section>

			{/* Open report */}
			<section
				aria-label={m.triage.selectedLabel}
				className={cn(
					"min-h-0 overflow-y-auto",
					!mobileDetail && "max-lg:hidden",
				)}
			>
				{selected && detail ? (
					<>
						<div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 border-b bg-surface/95 px-6 py-3">
							<Button
								size="icon-sm"
								variant="ghost"
								className="lg:hidden"
								aria-label={m.triage.backToQueue}
								onClick={() => setMobileDetail(false)}
							>
								<ArrowLeftIcon className="size-4" />
							</Button>
							<IssueNumber number={selected.number} />
							<span className="text-xs text-muted-foreground">
								{m.triage.position(number(index + 1), number(issues.length))}
							</span>
							<div className="ml-auto flex flex-wrap items-center gap-2">
								<Button onClick={accept} disabled={busy}>
									<CheckIcon className="size-4" />
									{m.triage.accept}
									<kbd className="border-white/20 bg-white/10 text-current dark:border-black/20 dark:bg-black/10">
										A
									</kbd>
								</Button>
								<Button
									variant="outline"
									onClick={() => setMerging(true)}
									disabled={busy}
								>
									<MergeIcon className="size-4" />
									{m.triage.merge}
									<kbd>M</kbd>
								</Button>
								<Button variant="ghost" onClick={decline} disabled={busy}>
									<XIcon className="size-4" />
									{m.triage.decline}
									<kbd>X</kbd>
								</Button>
								<Button size="icon-sm" variant="ghost" asChild>
									<Link
										to="/p/$projectId/issues/$number"
										params={{ projectId, number: String(selected.number) }}
										aria-label={m.triage.openFullIssue}
										title={m.triage.openFullIssue}
									>
										<MaximizeIcon className="size-4" />
									</Link>
								</Button>
							</div>
						</div>

						<div className="grid gap-6 px-6 py-6 xl:grid-cols-[minmax(0,1fr)_300px]">
							<div className="min-w-0 space-y-5">
								{detail.duplicateSuggestion && (
									<DuplicateSuggestion
										projectId={projectId}
										suggestion={detail.duplicateSuggestion}
										busy={busy}
										onMerge={() => {
											const original = detail.duplicateSuggestion?.issue.number;
											if (original === undefined) return;
											void decide(
												m.triage.merged(selected.number, original),
												() =>
													markDuplicateFn({
														data: {
															projectId,
															number: selected.number,
															duplicateOf: original,
														},
													}),
											);
										}}
										onDismiss={dismissSuggestion}
									/>
								)}
								<div>
									<h2 className="text-xl leading-7 font-semibold text-balance">
										{selected.title}
									</h2>
									{description && (
										<Markdown className="mt-2 max-w-[70ch] text-[15px] leading-6">
											{description}
										</Markdown>
									)}
									{body && (
										<p
											className={cn(
												"mt-2 max-w-[70ch] text-[15px] leading-6 whitespace-pre-wrap",
												description &&
													"border-l-2 border-control pl-3 text-muted-foreground",
											)}
										>
											{body}
										</p>
									)}
									{selected.reportCount > 1 && (
										<p className="mt-2 text-muted-foreground">
											{m.triage.peopleReported(selected.reportCount)}{" "}
											<Link
												to="/p/$projectId/issues/$number"
												params={{ projectId, number: String(selected.number) }}
												className="font-medium text-ink underline-offset-4 hover:underline"
											>
												{m.triage.seeEveryReport}
											</Link>
										</p>
									)}
								</div>
								{latest && <Screenshot report={latest} />}
								{latest && <ReportLogs report={latest} />}
							</div>

							<aside
								aria-label={m.triage.decisionLabel}
								className="space-y-6 xl:border-l xl:pl-6"
							>
								<div className="space-y-1">
									<p className="text-xs text-muted-foreground">
										{m.triage.setBeforeAccepting}
									</p>
									<PriorityPicker
										value={selected.priority}
										onChange={async (priority) => {
											await updateIssueFn({
												data: { projectId, number: selected.number, priority },
											});
											await router.invalidate();
										}}
										className="-ml-2 w-full"
									/>
									<AssigneePicker
										projectId={projectId}
										value={
											selected.assignee
												? {
														type:
															selected.assignee.type === "agent"
																? "agent"
																: "user",
														id: selected.assignee.id ?? "",
														name: selected.assignee.name ?? "",
													}
												: null
										}
										onChange={async (assignee) => {
											await updateIssueFn({
												data: {
													projectId,
													number: selected.number,
													assignee: assignee
														? { type: assignee.type, id: assignee.id }
														: null,
												},
											});
											await router.invalidate();
										}}
										className="-ml-2 w-full"
									/>
								</div>
								{latest ? (
									<ReportFacts report={latest} seenIn={detail.releases} />
								) : (
									<p className="text-muted-foreground">
										{m.triage.writtenInDashboard}
									</p>
								)}
							</aside>
						</div>
					</>
				) : (
					<div className="flex h-full flex-col items-center justify-center gap-4 p-10 text-center text-muted-foreground max-lg:hidden">
						{emptied ? (
							<TriageEmptied />
						) : (
							issues.length === 0 && <AnimatedLogo size={48} />
						)}
						<p>
							{m.triage.allCaughtUp}
							{project && (
								<>
									{" "}
									<Link
										to="/p/$projectId/issues"
										params={{ projectId }}
										className="font-medium text-ink hover:underline"
									>
										{m.triage.seeOpenIssues}
									</Link>
								</>
							)}
						</p>
					</div>
				)}
			</section>

			<MergeDialog
				projectId={projectId}
				issue={merging ? selected : null}
				onClose={() => setMerging(false)}
				onMerge={(original) => {
					setMerging(false);
					if (!selected) return;
					void decide(m.triage.merged(selected.number, original), () =>
						markDuplicateFn({
							data: {
								projectId,
								number: selected.number,
								duplicateOf: original,
							},
						}),
					);
				}}
			/>
		</div>
	);
}
