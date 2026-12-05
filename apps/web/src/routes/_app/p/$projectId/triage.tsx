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
	ListIcon,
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
import {
	AssigneePicker,
	LabelsPicker,
	PriorityPicker,
} from "#/components/pickers";
import {
	countErrors,
	messageBody,
	ReportEvidence,
	ReportFactsLine,
} from "#/components/report-evidence";
import { Signal } from "#/components/signal";
import { RelativeTime, ShortTime } from "#/components/time";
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

const projectRoute = getRouteApi("/_app/p/$projectId");

export const Route = createFileRoute("/_app/p/$projectId/triage")({
	validateSearch: z.object({
		selected: lenient(z.int()),
		type: lenient(z.enum(["bug", "feature"])),
	}),
	loaderDeps: ({ search }) => ({
		selected: search.selected,
		type: search.type,
	}),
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
		const shown = deps.type
			? issues.filter((i) => i.type === deps.type)
			: issues;
		const selected =
			shown.find((i) => i.number === deps.selected) ?? shown[0] ?? null;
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
	const search = Route.useSearch();
	const report = item.lastReport;
	const errors = report?.consoleErrors ?? 0;
	const failed = report?.failedRequests ?? 0;
	return (
		<li>
			<Link
				onClick={onPick}
				to="/p/$projectId/triage"
				params={{ projectId }}
				search={{ ...search, selected: item.number }}
				replace
				aria-current={selected ? "true" : undefined}
				className={cn(
					"relative grid grid-cols-[24px_minmax(0,1fr)_auto] gap-x-2.5 gap-y-0.5 rounded-lg px-3 py-3 hover:bg-raised lg:py-2.5",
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
					size={24}
					className="row-span-3 mt-px"
				/>
				<span className="truncate font-semibold">{reporterName(item, m)}</span>
				<span className="num text-xs text-muted-foreground">
					<ShortTime iso={item.createdAt} />
				</span>
				<span className="col-span-2 truncate">{item.title}</span>
				<span className="col-span-2 mt-1 flex flex-wrap items-center gap-1.5">
					<TypeIcon type={item.type} className="size-[13px]" />
					{report?.hasScreenshot && <Signal kind="screenshot" compact />}
					{item.suggestedDuplicate ? (
						<Signal kind="duplicate" number={item.suggestedDuplicate} />
					) : null}
					{errors > 0 && <Signal kind="errors" count={errors} />}
					{failed > 0 && <Signal kind="failed" count={failed} />}
					{item.awaitingReply && <Signal kind="reply" />}
				</span>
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
			<AnimatedLogo size={64} gesture="arrive" decorative />
		</span>
	);
}

/**
 * The queue is empty: "All sorted", how many were just decided here, and the
 * open issues, where the eye lands. The logo arrives with its bubbles only
 * when the last decision emptied the queue.
 */
function AllSorted({
	projectId,
	emptied,
	decidedCount,
	openCount,
	className,
}: {
	projectId: string;
	emptied: boolean;
	decidedCount: number;
	openCount: number;
	className?: string;
}) {
	const { m } = useI18n();
	return (
		<div
			className={cn(
				"flex max-w-[340px] flex-col items-center gap-3 text-center",
				className,
			)}
		>
			{emptied ? (
				<TriageEmptied className="text-brand" />
			) : (
				<AnimatedLogo size={64} decorative className="text-brand" />
			)}
			<h2 className="mt-1 text-xl leading-7 font-semibold">
				{m.triage.allSorted}
			</h2>
			<p className="text-muted-foreground text-pretty">
				{decidedCount > 0
					? m.triage.sortedDecided(decidedCount)
					: m.triage.sortedNext}
			</p>
			{openCount > 0 && (
				<Button variant="outline" className="mt-1.5 max-lg:h-11" asChild>
					<Link to="/p/$projectId/issues" params={{ projectId }}>
						<ListIcon className="size-4" />
						{m.triage.seeOpenCount(openCount)}
					</Link>
				</Button>
			)}
		</div>
	);
}

/** The last decisions, to catch a mistake without searching. */
function RecentlyDecided({
	projectId,
	items,
	className,
}: {
	projectId: string;
	items: IssueListItem[];
	className?: string;
}) {
	const { m } = useI18n();
	return (
		<section aria-labelledby="recent" className={cn("px-5", className)}>
			<h2
				id="recent"
				className="mb-1 text-xs font-medium text-muted-foreground"
			>
				{m.triage.recentlyDecided}
			</h2>
			<ul>
				{items.map((item) => (
					<li key={item.id}>
						<Link
							to="/p/$projectId/issues/$number"
							params={{ projectId, number: String(item.number) }}
							className="-mx-2 flex h-8 items-center gap-2 rounded-md px-2 text-muted-foreground hover:bg-raised hover:text-ink max-lg:h-11"
						>
							<StatusBadge status={item.status} />
							<span className="min-w-0 flex-1 truncate">{item.title}</span>
							<span className="num text-xs">
								<ShortTime iso={item.updatedAt} />
							</span>
						</Link>
					</li>
				))}
			</ul>
		</section>
	);
}

type PickerKey = "priority" | "assignee" | "labels";

function TriagePage() {
	const { m, number } = useI18n();
	const { issues: queue, detail, recent } = Route.useLoaderData();
	const { projectId } = Route.useParams();
	const search = Route.useSearch();
	const { counts } = projectRoute.useLoaderData();
	const navigate = useNavigate({ from: Route.fullPath });
	const router = useRouter();
	const [merging, setMerging] = useState(false);
	const [busy, setBusy] = useState(false);
	const [mobileDetail, setMobileDetail] = useState(false);
	// The property picker opened by its shortcut (P, I, L).
	const [picker, setPicker] = useState<PickerKey | null>(null);
	const listRef = useRef<HTMLUListElement>(null);
	// Decisions taken on this screen: the queue emptying is then the big
	// moment, not a queue that was already empty when opened.
	const decided = useRef(0);
	const emptied = queue.length === 0 && decided.current > 0;
	const openCount =
		counts.backlog + counts.todo + counts.in_progress + counts.in_review;
	// Bugs first, then the ideas in one go: the filter keeps the queue order.
	const issues = search.type
		? queue.filter((i) => i.type === search.type)
		: queue;
	const bugs = queue.filter((i) => i.type === "bug").length;

	const selected = detail?.issue ?? null;
	const index = selected
		? issues.findIndex((i) => i.number === selected.number)
		: -1;
	const withErrors = queue.filter(
		(i) =>
			(i.lastReport?.consoleErrors ?? 0) + (i.lastReport?.failedRequests ?? 0) >
			0,
	).length;

	const select = useCallback(
		(number: number | undefined) =>
			navigate({
				search: (prev) => ({ ...prev, selected: number }),
				replace: true,
			}),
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
				decided.current += 1;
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

	// Priority, person and labels are part of the decision too: they keep
	// the moments quiet the same way.
	const setProperty = useCallback(
		async (
			patch: Omit<
				Parameters<typeof updateIssueFn>[0]["data"],
				"projectId" | "number"
			>,
		) => {
			if (!selected) return;
			noteTriageDecision();
			try {
				await updateIssueFn({
					data: { projectId, number: selected.number, ...patch },
				});
				await router.invalidate();
			} catch (error) {
				toast.error(
					error instanceof Error ? error.message : m.common.errors.generic,
				);
			}
		},
		[projectId, router, selected, m],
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
			noteTriageDecision();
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
			} else if (key === "p" || key === "i" || key === "l") {
				event.preventDefault();
				if (selected)
					setPicker(
						key === "p" ? "priority" : key === "i" ? "assignee" : "labels",
					);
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
	const reporter = latest?.reporter;
	const reporterLabel = reporter?.name || reporter?.email || m.triage.anonymous;
	const counted = latest ? countErrors(latest) : { errors: 0, failed: 0 };
	const pickerProps = (key: PickerKey, shortcut: string) => ({
		open: picker === key,
		onOpenChange: (open: boolean) => setPicker(open ? key : null),
		shortcut,
		className:
			"border border-control text-xs max-lg:min-h-11 lg:h-7 lg:min-h-7 lg:py-0",
	});

	const decisions = (
		<>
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
		</>
	);

	return (
		<div className="grid h-full min-h-[calc(100dvh-48px)] grid-cols-1 md:min-h-0 lg:grid-cols-[minmax(300px,352px)_minmax(0,1fr)]">
			{/* Queue */}
			<section
				aria-label={m.triage.queueLabel}
				className={cn(
					"flex min-h-0 flex-col max-lg:border-r-0 lg:border-r",
					mobileDetail && "max-lg:hidden",
				)}
			>
				<header className="px-4 pt-4 pb-2.5 lg:px-5 lg:pt-5">
					<h1 className="flex items-baseline gap-2 text-[22px] leading-7 font-semibold tracking-[-0.01em]">
						{m.triage.title}
						<span className="num text-base font-normal text-muted-foreground">
							{queue.length}
						</span>
					</h1>
					<p className="mt-1 text-muted-foreground">
						{queue.length === 0
							? m.triage.nothingWaiting
							: withErrors > 0
								? m.triage.withErrors(withErrors, number(queue.length))
								: m.triage.newOldestFirst(queue.length)}
					</p>
					{queue.length > 0 && bugs > 0 && bugs < queue.length && (
						<nav
							aria-label={m.triage.typeFilter}
							className="mt-2.5 flex w-fit rounded-md border border-control p-0.5"
						>
							{(
								[
									[undefined, m.triage.typeAll],
									["bug", m.triage.typeBugs(bugs)],
									["feature", m.triage.typeRequests(queue.length - bugs)],
								] as const
							).map(([type, label]) => (
								<Link
									key={type ?? "all"}
									to="/p/$projectId/triage"
									params={{ projectId }}
									search={{ type }}
									replace
									aria-current={search.type === type ? "true" : undefined}
									className={cn(
										"num flex items-center rounded px-3 text-muted-foreground hover:text-ink max-lg:min-h-10 lg:h-6 lg:px-2.5",
										search.type === type && "bg-active font-medium text-ink",
									)}
								>
									{label}
								</Link>
							))}
						</nav>
					)}
				</header>
				{queue.length === 0 ? (
					<div className="flex-1 overflow-y-auto pb-3">
						{/* On a phone the moment takes the screen's middle; on a
						    computer it sits beside, where the open report goes. */}
						<AllSorted
							projectId={projectId}
							emptied={emptied}
							decidedCount={decided.current}
							openCount={openCount}
							className="mx-auto px-5 pt-10 pb-6 lg:hidden"
						/>
						{recent.length === 0 ? (
							<div className="mx-5 mt-2 flex flex-col items-start gap-3 rounded-lg border border-dashed p-5">
								<InboxIcon className="size-5 text-muted-foreground" />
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
							<RecentlyDecided projectId={projectId} items={recent} />
						)}
					</div>
				) : (
					<div className="flex-1 overflow-y-auto pb-3">
						{issues.length === 0 && (
							<p className="px-5 py-3 text-muted-foreground">
								{m.triage.noneOfType}
							</p>
						)}
						<ul ref={listRef} className="space-y-0.5 px-2">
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
							<RecentlyDecided
								projectId={projectId}
								items={recent}
								className="mt-6"
							/>
						)}
					</div>
				)}
				{queue.length > 0 && (
					<p className="hidden flex-wrap gap-x-3 gap-y-1 border-t px-5 py-2.5 text-xs text-muted-foreground lg:flex">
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
						<span>
							<kbd>P</kbd> {m.triage.keyPriority}
						</span>
						<span>
							<kbd>I</kbd> {m.triage.keyAssignee}
						</span>
						<span>
							<kbd>L</kbd> {m.triage.keyLabels}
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
						{/* The decision in one place: what to do with it, and its
						    priority, person and labels right under, at every width. */}
						{/* On a phone only the first line stays at the top: the
						    pickers scroll away with the report. */}
						<div className="max-lg:contents lg:sticky lg:top-0 lg:z-10 lg:flex lg:flex-col lg:gap-2.5 lg:border-b lg:bg-surface/95 lg:px-6 lg:py-3 lg:backdrop-blur-sm">
							<div className="flex flex-wrap items-center gap-2 max-lg:sticky max-lg:top-0 max-lg:z-10 max-lg:border-b max-lg:bg-surface max-lg:px-3 max-lg:py-1">
								<Button
									size="icon"
									variant="ghost"
									className="size-11 lg:hidden"
									aria-label={m.triage.backToQueue}
									onClick={() => setMobileDetail(false)}
								>
									<ArrowLeftIcon className="size-5" />
								</Button>
								<IssueNumber number={selected.number} />
								<span className="text-xs text-muted-foreground">
									{m.triage.position(number(index + 1), number(issues.length))}
								</span>
								<div className="ml-auto flex flex-wrap items-center gap-1.5">
									<div className="hidden items-center gap-1.5 lg:flex">
										{decisions}
									</div>
									<Button
										size="icon"
										variant="ghost"
										className="max-lg:size-11 lg:size-8"
										asChild
									>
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
							<fieldset className="flex flex-wrap items-center gap-1.5 max-lg:px-4 max-lg:pt-3">
								<legend className="sr-only">{m.triage.decisionLabel}</legend>
								<PriorityPicker
									value={selected.priority}
									onChange={(priority) => void setProperty({ priority })}
									{...pickerProps("priority", "P")}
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
									onChange={(assignee) =>
										void setProperty({
											assignee: assignee
												? { type: assignee.type, id: assignee.id }
												: null,
										})
									}
									{...pickerProps("assignee", "I")}
								/>
								<LabelsPicker
									value={selected.labels}
									onChange={(labels) => void setProperty({ labels })}
									{...pickerProps("labels", "L")}
								/>
							</fieldset>
						</div>

						<div className="min-w-0 space-y-4 px-4 pt-4 pb-28 lg:px-6 lg:pt-5 lg:pb-6">
							{detail.duplicateSuggestion && (
								<DuplicateSuggestion
									projectId={projectId}
									suggestion={detail.duplicateSuggestion}
									current={selected}
									report={latest}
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
								{latest && (
									<p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
										<Face
											name={reporterLabel}
											id={reporter?.id ?? reporter?.email}
											anonymous={!reporter?.name && !reporter?.email}
											size={20}
										/>
										<span className="font-medium">{reporterLabel}</span>
										<span className="text-muted-foreground">
											· <RelativeTime iso={latest.createdAt} />
											{selected.reportCount > 1 && (
												<>
													{" · "}
													<Link
														to="/p/$projectId/issues/$number"
														params={{
															projectId,
															number: String(selected.number),
														}}
														className="underline-offset-4 hover:text-ink hover:underline"
													>
														{m.triage.reportedCount(selected.reportCount)}
													</Link>
												</>
											)}
										</span>
									</p>
								)}
								{(counted.errors > 0 ||
									counted.failed > 0 ||
									latest?.awaitingReply) && (
									<p className="mt-2 flex flex-wrap gap-1.5">
										{counted.errors > 0 && (
											<Signal kind="errors" count={counted.errors} />
										)}
										{counted.failed > 0 && (
											<Signal kind="failed" count={counted.failed} />
										)}
										{latest?.awaitingReply && <Signal kind="reply" />}
									</p>
								)}
								{description && (
									<Markdown className="mt-2.5 max-w-[70ch] text-[15px] leading-6">
										{description}
									</Markdown>
								)}
								{body && (
									<p
										className={cn(
											"mt-2.5 max-w-[70ch] text-[15px] leading-6 whitespace-pre-wrap",
											description &&
												"border-l-2 border-control pl-3 text-muted-foreground",
										)}
									>
										{body}
									</p>
								)}
								{!latest && (
									<p className="mt-2 text-muted-foreground">
										{m.triage.writtenInDashboard}
									</p>
								)}
							</div>
							{latest && <ReportFactsLine report={latest} />}
							{latest && <ReportEvidence report={latest} compact />}
						</div>

						{/* On a phone the decisions sit under the thumb. */}
						<fieldset className="fixed inset-x-0 bottom-0 z-20 flex gap-2 border-t bg-surface px-3 pt-2.5 pb-[max(10px,env(safe-area-inset-bottom))] lg:hidden">
							<legend className="sr-only">{m.triage.decisionLabel}</legend>
							<Button
								variant="outline"
								className="h-11 w-[52px] flex-none"
								onClick={decline}
								disabled={busy}
								aria-label={m.triage.decline}
							>
								<XIcon className="size-[18px]" />
							</Button>
							<Button
								variant="outline"
								className="h-11 flex-1"
								onClick={() => setMerging(true)}
								disabled={busy}
							>
								<MergeIcon className="size-[18px]" />
								{m.triage.merge}
							</Button>
							<Button
								className="h-11 flex-[1.4]"
								onClick={accept}
								disabled={busy}
							>
								<CheckIcon className="size-[18px]" />
								{m.triage.accept}
							</Button>
						</fieldset>
					</>
				) : (
					<div className="flex h-full flex-col items-center justify-center p-10 max-lg:hidden">
						{queue.length === 0 ? (
							<AllSorted
								projectId={projectId}
								emptied={emptied}
								decidedCount={decided.current}
								openCount={openCount}
							/>
						) : (
							<p className="text-muted-foreground">{m.triage.noneOfType}</p>
						)}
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
