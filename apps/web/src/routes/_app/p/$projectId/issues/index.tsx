import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import * as z from "zod/mini";
import { useAppActions } from "#/components/app-actions";
import {
	ChevronDownIcon,
	ChevronRightIcon,
	FilterIcon,
	PlusIcon,
	SearchIcon,
	SortIcon,
	UsersIcon,
	XIcon,
} from "#/components/icons";
import {
	AwaitingReply,
	Face,
	IssueNumber,
	LabelChip,
	PriorityIcon,
	StatusBadge,
	StatusIcon,
	TypeIcon,
} from "#/components/issue-meta";
import { PageHeader } from "#/components/page-header";
import { ReleasePicker } from "#/components/pickers";
import { Signal } from "#/components/signal";
import { MonthDay } from "#/components/time";
import { Button } from "#/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
	DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { useI18n } from "#/i18n/react";
import { lenient } from "#/lib/search-params";
import { cn } from "#/lib/utils";
import {
	listAssigneesFn,
	listIssuesFn,
	listLabelsFn,
	listReleasesFn,
} from "#/server/fns";
import type { IssueListItem } from "#/server/Issues";
import {
	ISSUE_SORTS,
	ISSUE_STATUSES,
	type IssueSort,
	type IssueStatus,
	PRIORITY_LABELS,
	parseAssigneeFilter as parseAssignee,
} from "#/shared/issues";

// Labels: m.issues.list.view. Archived holds every status: an archived issue
// keeps its own, and is in no other view.
const VIEWS = {
	open: { statuses: ["in_progress", "in_review", "todo", "backlog"] },
	progress: { statuses: ["in_progress", "in_review"] },
	done: { statuses: ["done"] },
	closed: { statuses: ["canceled", "duplicate"] },
	archived: { statuses: [...ISSUE_STATUSES] },
} satisfies Record<string, { statuses: IssueStatus[] }>;
type View = keyof typeof VIEWS;

/** Most urgent first, no priority last: the order of the priority picker. */
const PRIORITY_ORDER = [1, 2, 3, 4, 0];

const searchSchema = z.object({
	view: lenient(z.enum(["open", "progress", "done", "closed", "archived"])),
	type: lenient(z.enum(["bug", "feature"])),
	q: lenient(z.string()),
	release: lenient(z.string()),
	sort: lenient(z.enum(ISSUE_SORTS)),
	status: lenient(z.enum(ISSUE_STATUSES)),
	priority: lenient(z.int().check(z.minimum(0), z.maximum(4))),
	label: lenient(z.string()),
	assignee: lenient(z.string()),
});
type Search = z.infer<typeof searchSchema>;

export const Route = createFileRoute("/_app/p/$projectId/issues/")({
	validateSearch: searchSchema,
	loaderDeps: ({ search }) => search,
	loader: async ({ params, deps }) => {
		const statuses: IssueStatus[] = VIEWS[deps.view ?? "open"].statuses;
		const [issues, releases] = await Promise.all([
			listIssuesFn({
				data: {
					projectId: params.projectId,
					// A status filter narrows the view, never leaves it.
					statuses:
						deps.status && statuses.includes(deps.status)
							? [deps.status]
							: statuses,
					archived: deps.view === "archived",
					type: deps.type,
					query: deps.q || undefined,
					release: deps.release || undefined,
					sort: deps.sort,
					priorities: deps.priority !== undefined ? [deps.priority] : undefined,
					labels: deps.label ? [deps.label] : undefined,
					assignee: parseAssignee(deps.assignee),
				},
			}),
			listReleasesFn({ data: { projectId: params.projectId } }),
		]);
		return { issues, releases };
	},
	component: IssuesPage,
});

function IssueRow({
	issue,
	projectId,
}: {
	issue: IssueListItem;
	projectId: string;
}) {
	const { m } = useI18n();
	return (
		<li>
			<Link
				to="/p/$projectId/issues/$number"
				params={{ projectId, number: String(issue.number) }}
				className="grid h-11 grid-cols-[24px_40px_auto_minmax(0,1fr)_auto] items-center gap-3 px-6 hover:bg-raised max-sm:h-auto max-sm:grid-cols-[14px_minmax(0,1fr)_auto] max-sm:py-2.5"
			>
				<PriorityIcon priority={issue.priority} />
				<IssueNumber number={issue.number} className="max-sm:hidden" />
				<StatusBadge status={issue.status} className="max-sm:hidden" />
				<span className="flex min-w-0 items-center gap-2 max-sm:flex-wrap">
					<span className="truncate font-medium max-sm:w-full">
						{issue.title}
					</span>
					{issue.regression && (
						<Signal kind="regression" release={issue.regression.release} />
					)}
					{issue.awaitingReply && (
						<Signal kind="reply" className="max-sm:hidden" />
					)}
					<span className="hidden flex-none items-center gap-1 lg:flex">
						{issue.labels.slice(0, 2).map((label) => (
							<LabelChip key={label}>{label}</LabelChip>
						))}
					</span>
				</span>
				<span className="flex items-center justify-end gap-4 text-muted-foreground">
					{issue.awaitingReply && <AwaitingReply className="sm:hidden" />}
					{issue.reportCount > 1 && (
						<span
							className="num flex items-center gap-1 text-xs"
							title={m.issues.list.reportedBy(issue.reportCount)}
						>
							<UsersIcon className="size-3.5" />
							{issue.reportCount}
						</span>
					)}
					<TypeIcon type={issue.type} className="max-sm:hidden" />
					<span className="flex w-5 justify-center">
						{issue.assignee ? (
							<Face
								name={issue.assignee.name ?? "?"}
								id={issue.assignee.id}
								kind={issue.assignee.type}
								size={20}
							/>
						) : (
							<span
								className="size-5 rounded-full border border-dashed border-control"
								title={m.issues.list.unassigned}
							/>
						)}
					</span>
					<span className="num w-12 text-right text-xs max-sm:hidden">
						<MonthDay iso={issue.updatedAt} />
					</span>
				</span>
			</Link>
		</li>
	);
}

type FilterKey = "status" | "priority" | "label" | "assignee";

/** "Filter": status, priority, label and person, each in its submenu. */
function FilterMenu({
	projectId,
	view,
	onPick,
}: {
	projectId: string;
	view: View;
	onPick: (patch: Partial<Search>) => void;
}) {
	const { m } = useI18n();
	const l = m.issues.list;
	const [open, setOpen] = useState(false);
	const labels = useQuery({
		queryKey: ["labels", projectId],
		queryFn: () => listLabelsFn({ data: { projectId } }),
		enabled: open,
		staleTime: 60_000,
	});
	const people = useQuery({
		queryKey: ["assignees", projectId],
		queryFn: () => listAssigneesFn({ data: { projectId } }),
		enabled: open,
		staleTime: 60_000,
	});
	const statuses: IssueStatus[] = VIEWS[view].statuses;
	return (
		<DropdownMenu open={open} onOpenChange={setOpen}>
			<DropdownMenuTrigger asChild>
				<Button variant="outline" size="sm" aria-label={l.filterLabel}>
					<FilterIcon className="size-4" />
					{l.filter}
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="start" className="w-48">
				{statuses.length > 1 && (
					<DropdownMenuSub>
						<DropdownMenuSubTrigger>{l.filterOn.status}</DropdownMenuSubTrigger>
						<DropdownMenuSubContent>
							{statuses.map((status) => (
								<DropdownMenuItem
									key={status}
									onSelect={() => onPick({ status })}
								>
									<StatusIcon status={status} decorative />
									{m.common.status[status]}
								</DropdownMenuItem>
							))}
						</DropdownMenuSubContent>
					</DropdownMenuSub>
				)}
				<DropdownMenuSub>
					<DropdownMenuSubTrigger>{l.filterOn.priority}</DropdownMenuSubTrigger>
					<DropdownMenuSubContent>
						{PRIORITY_ORDER.map((priority) => (
							<DropdownMenuItem
								key={priority}
								onSelect={() => onPick({ priority })}
							>
								<PriorityIcon priority={priority} />
								{m.common.priority[PRIORITY_LABELS[priority] ?? "none"]}
							</DropdownMenuItem>
						))}
					</DropdownMenuSubContent>
				</DropdownMenuSub>
				<DropdownMenuSub>
					<DropdownMenuSubTrigger>{l.filterOn.label}</DropdownMenuSubTrigger>
					<DropdownMenuSubContent className="max-h-72 overflow-y-auto">
						{!labels.data ? (
							<DropdownMenuLabel className="font-normal text-muted-foreground">
								{l.loading}
							</DropdownMenuLabel>
						) : labels.data.length === 0 ? (
							<DropdownMenuLabel className="font-normal text-muted-foreground">
								{l.noLabels}
							</DropdownMenuLabel>
						) : (
							labels.data.map((label) => (
								<DropdownMenuItem
									key={label}
									onSelect={() => onPick({ label })}
								>
									<LabelChip>{label}</LabelChip>
								</DropdownMenuItem>
							))
						)}
					</DropdownMenuSubContent>
				</DropdownMenuSub>
				<DropdownMenuSub>
					<DropdownMenuSubTrigger>{l.filterOn.assignee}</DropdownMenuSubTrigger>
					<DropdownMenuSubContent className="max-h-72 overflow-y-auto">
						<DropdownMenuItem onSelect={() => onPick({ assignee: "none" })}>
							<span className="size-[18px] rounded-full border border-dashed border-control" />
							{l.nobody}
						</DropdownMenuItem>
						{people.data?.agents.map((agent) => (
							<DropdownMenuItem
								key={agent.id}
								onSelect={() => onPick({ assignee: `agent:${agent.id}` })}
							>
								<Face name={agent.name} kind="agent" size={18} />
								<span className="truncate">{agent.name}</span>
							</DropdownMenuItem>
						))}
						{people.data?.members.map((member) => (
							<DropdownMenuItem
								key={member.id}
								onSelect={() => onPick({ assignee: `user:${member.id}` })}
							>
								<Face name={member.name} id={member.id} size={18} />
								<span className="truncate">{member.name}</span>
							</DropdownMenuItem>
						))}
					</DropdownMenuSubContent>
				</DropdownMenuSub>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

/** The active filters, each a chip that removes it. */
function FilterChips({
	projectId,
	search,
	issues,
	onRemove,
}: {
	projectId: string;
	search: Search;
	issues: IssueListItem[];
	onRemove: (key: FilterKey) => void;
}) {
	const { m } = useI18n();
	const l = m.issues.list;
	const assignee = parseAssignee(search.assignee);
	// The person's name: from a listed issue, else from the people list.
	const people = useQuery({
		queryKey: ["assignees", projectId],
		queryFn: () => listAssigneesFn({ data: { projectId } }),
		enabled: Boolean(assignee),
		staleTime: 60_000,
	});
	const assigneeName = assignee
		? (issues.find((i) => i.assignee?.id === assignee.id)?.assignee?.name ??
			[...(people.data?.members ?? []), ...(people.data?.agents ?? [])].find(
				(p) => p.id === assignee.id,
			)?.name ??
			"…")
		: l.nobody;
	const chips: Array<{
		key: FilterKey;
		text: string;
		content: React.ReactNode;
	}> = [];
	if (search.status && VIEWS[search.view ?? "open"].statuses.length > 1)
		chips.push({
			key: "status",
			text: m.common.status[search.status],
			content: <StatusBadge status={search.status} />,
		});
	if (search.priority !== undefined) {
		const text = m.common.priority[PRIORITY_LABELS[search.priority] ?? "none"];
		chips.push({
			key: "priority",
			text,
			content: (
				<>
					<PriorityIcon priority={search.priority} />
					{text}
				</>
			),
		});
	}
	if (search.label)
		chips.push({
			key: "label",
			text: search.label,
			content: <LabelChip>{search.label}</LabelChip>,
		});
	if (assignee !== undefined)
		chips.push({
			key: "assignee",
			text: assigneeName,
			content: (
				<>
					{assignee ? (
						<Face
							name={assigneeName}
							id={assignee.id}
							kind={assignee.type}
							size={16}
						/>
					) : (
						<span className="size-4 rounded-full border border-dashed border-control" />
					)}
					{assigneeName}
				</>
			),
		});
	if (chips.length === 0) return null;
	return (
		<ul aria-label={l.activeFilters} className="flex flex-wrap gap-1.5">
			{chips.map((chip) => (
				<li key={chip.key}>
					<button
						type="button"
						onClick={() => onRemove(chip.key)}
						aria-label={l.removeFilter(`${l.filterOn[chip.key]} ${chip.text}`)}
						className="inline-flex h-8 items-center gap-1.5 rounded-md border border-dashed border-control px-2 text-sm hover:bg-raised"
					>
						{chip.content}
						<XIcon className="size-3 text-muted-foreground" aria-hidden />
					</button>
				</li>
			))}
		</ul>
	);
}

function SortMenu({
	value,
	onChange,
}: {
	value: IssueSort;
	onChange: (sort: IssueSort) => void;
}) {
	const { m } = useI18n();
	const l = m.issues.list;
	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button variant="ghost" size="sm" aria-label={l.sortBy(l.sort[value])}>
					<SortIcon className="size-4" />
					{l.sort[value]}
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-52">
				<DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
					{l.sortLabel}
				</DropdownMenuLabel>
				<DropdownMenuRadioGroup
					value={value}
					onValueChange={(next) => onChange(next as IssueSort)}
				>
					{ISSUE_SORTS.map((sort) => (
						<DropdownMenuRadioItem key={sort} value={sort}>
							{l.sort[sort]}
						</DropdownMenuRadioItem>
					))}
				</DropdownMenuRadioGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

function IssuesPage() {
	const { issues, releases } = Route.useLoaderData();
	const { projectId } = Route.useParams();
	const search = Route.useSearch();
	const navigate = useNavigate({ from: Route.fullPath });
	const { newIssue } = useAppActions();
	const { m } = useI18n();
	const l = m.issues.list;
	const view: View = search.view ?? "open";
	const viewLabel = l.view[view];
	const [query, setQuery] = useState(search.q ?? "");
	// Folded groups, for this visit: the Backlog grows fast.
	const [folded, setFolded] = useState<ReadonlySet<IssueStatus>>(new Set());

	useEffect(() => {
		const timer = setTimeout(() => {
			if ((search.q ?? "") !== query)
				void navigate({
					search: (prev) => ({ ...prev, q: query || undefined }),
					replace: true,
				});
		}, 250);
		return () => clearTimeout(timer);
	}, [query, search.q, navigate]);

	const setSearch = (patch: Partial<Search>) =>
		navigate({ search: (prev) => ({ ...prev, ...patch }) });
	const filtered =
		search.status !== undefined ||
		search.priority !== undefined ||
		Boolean(search.label) ||
		search.assignee !== undefined;

	const groups = VIEWS[view].statuses
		.map((status) => ({
			status,
			items: issues.filter((i) => i.status === status),
		}))
		.filter((g) => g.items.length > 0);

	return (
		<>
			<PageHeader
				title={l.title}
				actions={
					<Button onClick={() => newIssue()}>
						<PlusIcon className="size-4" />
						{l.newIssue}
						<kbd className="border-white/20 bg-white/10 text-current dark:border-black/20 dark:bg-black/10">
							C
						</kbd>
					</Button>
				}
			>
				<nav
					aria-label={l.views}
					className="mt-4 flex gap-5 overflow-x-auto border-b"
				>
					{(Object.keys(VIEWS) as View[]).map((key) => (
						<Link
							key={key}
							to="/p/$projectId/issues"
							params={{ projectId }}
							// A status belongs to its view: switching views drops it.
							search={{
								...search,
								status: undefined,
								view: key === "open" ? undefined : key,
							}}
							className={cn(
								"-mb-px flex h-9 flex-none items-center border-b-2 border-transparent text-muted-foreground hover:text-ink",
								view === key && "border-brand font-medium text-ink",
							)}
						>
							{l.view[key]}
						</Link>
					))}
				</nav>
			</PageHeader>

			<div className="flex flex-wrap items-center gap-2 px-6 py-3">
				<label className="relative w-full sm:max-w-[240px]">
					<span className="sr-only">{l.searchLabel}</span>
					<SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
					<input
						id="issue-search"
						value={query}
						onChange={(e) => setQuery(e.target.value)}
						placeholder={l.searchPlaceholder}
						className="h-8 w-full rounded-md border border-control bg-surface pr-3 pl-8 transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
					/>
				</label>
				<div className="flex rounded-md border border-control p-0.5">
					{(
						[
							[undefined, l.typeAll],
							["bug", l.typeBugs],
							["feature", l.typeRequests],
						] as const
					).map(([type, label]) => (
						<Link
							key={type ?? "all"}
							to="/p/$projectId/issues"
							params={{ projectId }}
							search={{ ...search, type }}
							className={cn(
								"rounded px-2.5 py-1 text-muted-foreground hover:text-ink",
								search.type === type && "bg-active font-medium text-ink",
							)}
						>
							{label}
						</Link>
					))}
				</div>
				<FilterMenu projectId={projectId} view={view} onPick={setSearch} />
				{(releases.length > 0 || search.release) && (
					<ReleasePicker
						releases={releases}
						value={search.release}
						onChange={(release) => setSearch({ release })}
						className="max-w-[200px]"
					/>
				)}
				<FilterChips
					projectId={projectId}
					search={search}
					issues={issues}
					onRemove={(key) => setSearch({ [key]: undefined })}
				/>
				<div className="ml-auto flex items-center gap-3">
					<p className="num text-muted-foreground">{l.count(issues.length)}</p>
					<SortMenu
						value={search.sort ?? "updated"}
						onChange={(sort) =>
							setSearch({ sort: sort === "updated" ? undefined : sort })
						}
					/>
				</div>
			</div>

			{groups.length === 0 ? (
				<div className="mx-6 mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed px-5 py-4">
					<p className="text-muted-foreground">
						{search.q
							? l.noMatch(viewLabel, search.q)
							: search.release
								? l.noRelease(viewLabel, search.release)
								: filtered
									? l.noMatchFilters(viewLabel)
									: view === "open"
										? l.noOpen
										: l.emptyView(viewLabel)}
					</p>
					{filtered ? (
						<Button
							variant="outline"
							onClick={() =>
								setSearch({
									status: undefined,
									priority: undefined,
									label: undefined,
									assignee: undefined,
								})
							}
						>
							<XIcon className="size-4" />
							{l.clearFilters}
						</Button>
					) : (
						view === "open" &&
						!search.q &&
						!search.release && (
							<Button variant="outline" onClick={() => newIssue()}>
								<PlusIcon className="size-4" />
								{l.newIssue}
							</Button>
						)
					)}
				</div>
			) : (
				<div className="pb-6">
					{groups.map((group) => {
						const name = m.common.status[group.status];
						const isFolded = folded.has(group.status);
						return (
							<section key={group.status} aria-label={name}>
								<h2 className="sticky top-0 z-[1] bg-raised text-[13px] font-medium">
									<button
										type="button"
										aria-expanded={!isFolded}
										aria-label={
											isFolded ? l.expandGroup(name) : l.collapseGroup(name)
										}
										onClick={() =>
											setFolded((previous) => {
												const next = new Set(previous);
												if (next.has(group.status)) next.delete(group.status);
												else next.add(group.status);
												return next;
											})
										}
										className="flex h-9 w-full items-center gap-2 px-6 text-left hover:bg-active/60"
									>
										<StatusIcon status={group.status} decorative />
										{name}
										<span className="num font-normal text-muted-foreground">
											{group.items.length}
										</span>
										<span className="ml-auto text-muted-foreground">
											{isFolded ? (
												<ChevronRightIcon className="size-3.5" />
											) : (
												<ChevronDownIcon className="size-3.5" />
											)}
										</span>
									</button>
								</h2>
								{!isFolded && (
									<ul className="divide-y divide-rule">
										{group.items.map((issue) => (
											<IssueRow
												key={issue.id}
												issue={issue}
												projectId={projectId}
											/>
										))}
									</ul>
								)}
							</section>
						);
					})}
				</div>
			)}
		</>
	);
}
