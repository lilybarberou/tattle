import { createFileRoute, Link } from "@tanstack/react-router";
import { MessageCircleIcon } from "#/components/icons";
import { Face, IssueNumber, StatusBadge } from "#/components/issue-meta";
import { RelativeTime } from "#/components/time";
import { useI18n } from "#/i18n/react";
import { listAwaitingRepliesFn } from "#/server/fns";

/**
 * To answer: the people who wrote last in their conversation and wait for
 * the team, the longest waiting first. Answering one takes it off the list;
 * the sidebar count and the "Waiting for your reply" pill follow the same
 * rule.
 */
export const Route = createFileRoute("/_app/p/$projectId/replies")({
	loader: ({ params }) =>
		listAwaitingRepliesFn({ data: { projectId: params.projectId } }),
	component: RepliesPage,
});

function RepliesPage() {
	const { m } = useI18n();
	const r = m.triage.replies;
	const items = Route.useLoaderData();
	const { projectId } = Route.useParams();
	return (
		<div className="mx-auto max-w-3xl px-4 pt-4 pb-10 lg:px-6 lg:pt-5">
			<header className="px-1 pb-3">
				<h1 className="flex items-baseline gap-2 text-[22px] leading-7 font-semibold tracking-[-0.01em]">
					{r.title}
					<span className="num text-base font-normal text-muted-foreground">
						{items.length}
					</span>
				</h1>
				<p className="mt-1 text-muted-foreground">
					{items.length === 0 ? r.nobody : r.waiting(items.length)}
				</p>
			</header>
			{items.length === 0 ? (
				<div className="flex flex-col items-start gap-3 rounded-lg border border-dashed p-5">
					<MessageCircleIcon className="size-5 text-muted-foreground" />
					<p>{r.emptyText}</p>
				</div>
			) : (
				<ul aria-label={r.queueLabel} className="space-y-0.5">
					{items.map((item) => {
						const name =
							item.reporter?.name || item.reporter?.email || m.triage.anonymous;
						return (
							<li key={item.reportId}>
								<Link
									to="/p/$projectId/issues/$number"
									params={{ projectId, number: String(item.issue.number) }}
									search={{ report: item.reportId, from: "replies" }}
									className="grid grid-cols-[24px_minmax(0,1fr)_auto] gap-x-2.5 gap-y-1 rounded-lg px-3 py-3 hover:bg-raised"
								>
									<Face
										name={name}
										id={item.reporter?.id ?? item.reporter?.email}
										anonymous={!item.reporter?.name && !item.reporter?.email}
										size={24}
										className="row-span-3 mt-px"
									/>
									<span className="truncate font-semibold">{name}</span>
									<span className="text-xs text-muted-foreground">
										<RelativeTime iso={item.waitingSince} />
									</span>
									<span className="col-span-2 line-clamp-2 break-words">
										{r.quote(item.message)}
									</span>
									<span
										className="col-span-2 flex min-w-0 items-center gap-2 text-muted-foreground"
										title={r.about(item.issue.number, item.issue.title)}
									>
										<StatusBadge status={item.issue.status} />
										<IssueNumber number={item.issue.number} />
										<span className="truncate">{item.issue.title}</span>
									</span>
								</Link>
							</li>
						);
					})}
				</ul>
			)}
		</div>
	);
}
