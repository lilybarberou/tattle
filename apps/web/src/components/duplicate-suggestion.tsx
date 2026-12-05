import { Link } from "@tanstack/react-router";
import {
	ArrowRightIcon,
	MergeIcon,
	SparklesIcon,
	TextSearchIcon,
	XIcon,
} from "#/components/icons";
import { Face, StatusIcon } from "#/components/issue-meta";
import { deviceSummary, shortPage } from "#/components/report-evidence";
import { RelativeTime } from "#/components/time";
import { Button } from "#/components/ui/button";
import { useI18n } from "#/i18n/react";
import { cn } from "#/lib/utils";
import type { IssueDto, ReportDto } from "#/server/Issues";
import type { DuplicateSuggestionView } from "#/shared/ai";
import { type IssueStatus, PRIORITY_LABELS } from "#/shared/issues";

/** One of the two issues compared: status, number, title, then a line of facts. */
function Side({
	status,
	number,
	title,
	meta,
	person,
	className,
}: {
	status: IssueStatus;
	number: number;
	title: string;
	meta: React.ReactNode;
	person?: string | null;
	className?: string;
}) {
	return (
		<div
			className={cn(
				"min-w-0 flex-1 rounded-lg border bg-surface px-3.5 py-3",
				className,
			)}
		>
			<p className="flex items-center gap-1.5 text-xs text-muted-foreground">
				<StatusIcon status={status} />
				<span className="num font-mono">#{number}</span>
				{person && <Face name={person} size={18} className="ml-auto" />}
			</p>
			<p className="mt-1.5 line-clamp-2 font-medium text-ink">{title}</p>
			<p className="mt-1 text-xs text-muted-foreground">{meta}</p>
		</div>
	);
}

/**
 * "Probable duplicate of #12": the issue and the one it seems to repeat side
 * by side, the reason, and what merging does. Only a hint: nothing moves
 * until someone merges. Merge is the main button: when a duplicate is found,
 * it is usually the right call.
 */
export function DuplicateSuggestion({
	projectId,
	suggestion,
	current,
	report,
	busy,
	onMerge,
	onDismiss,
	className,
}: {
	projectId: string;
	suggestion: DuplicateSuggestionView;
	/** The issue the suggestion is about. */
	current: IssueDto;
	/** Its latest report, for who sent it, when and from where. */
	report?: ReportDto | null;
	busy?: boolean;
	onMerge: () => void;
	onDismiss: () => void;
	className?: string;
}) {
	const { m } = useI18n();
	const t = m.triage.duplicate;
	const { issue } = suggestion;
	const ai = suggestion.source === "ai";
	const SourceIcon = ai ? SparklesIcon : TextSearchIcon;
	const reports = m.issues.evidence.reports;
	const priority = (value: number) =>
		value > 0 ? m.common.priority[PRIORITY_LABELS[value] ?? "none"] : null;
	const joined = (parts: Array<React.ReactNode>) =>
		parts
			.filter((part) => part !== null && part !== undefined && part !== "")
			.flatMap((part, i) => (i === 0 ? [part] : [" · ", part]));

	const device = report ? deviceSummary(report.device) : null;
	const currentMeta = report
		? joined([
				report.reporter?.name || report.reporter?.email || m.triage.anonymous,
				<RelativeTime key="when" iso={report.createdAt} />,
				device?.mobile ? device.app || device.model : device?.browser,
				shortPage(report),
			])
		: joined([
				reports(current.reportCount),
				m.common.status[current.status as IssueStatus],
				priority(current.priority),
			]);
	const originalMeta = joined([
		reports(issue.reportCount),
		m.common.status[issue.status as IssueStatus],
		priority(issue.priority),
	]);

	return (
		<aside
			aria-label={t.label}
			className={cn(
				"rounded-[10px] border border-brand/30 bg-brand-soft px-4 py-3.5",
				className,
			)}
		>
			<p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
				<SourceIcon
					className="size-4 flex-none text-brand"
					weight={ai ? "fill" : "regular"}
					aria-hidden
				/>
				<span className="font-semibold">{t.probable(issue.number)}</span>
				<span className="text-xs text-muted-foreground">
					· {ai ? t.byAi : t.byText}
				</span>
			</p>
			<div className="my-3 flex items-stretch gap-2.5 max-sm:flex-col">
				<Side
					status={current.status as IssueStatus}
					number={current.number}
					title={current.title}
					meta={currentMeta}
				/>
				<ArrowRightIcon
					aria-hidden
					className="size-4 flex-none self-center text-muted-foreground max-sm:rotate-90"
				/>
				<Link
					to="/p/$projectId/issues/$number"
					params={{ projectId, number: String(issue.number) }}
					className="flex min-w-0 flex-1 rounded-lg hover:[&>div]:border-control focus-visible:outline-2 focus-visible:outline-offset-2"
				>
					<Side
						status={issue.status as IssueStatus}
						number={issue.number}
						title={issue.title}
						meta={originalMeta}
						person={issue.assigneeName}
					/>
				</Link>
			</div>
			<p className="mb-3 text-muted-foreground text-pretty">
				{suggestion.reason}
			</p>
			<div className="flex flex-wrap items-center gap-2">
				<Button onClick={onMerge} disabled={busy} className="max-lg:h-11">
					<MergeIcon />
					{t.mergeInto(issue.number)}
				</Button>
				<Button
					variant="ghost"
					onClick={onDismiss}
					disabled={busy}
					className="max-lg:h-11"
				>
					<XIcon />
					{t.notDuplicate}
				</Button>
				<span className="text-xs text-muted-foreground sm:ml-auto">
					{t.whatHappens(issue.number)}
				</span>
			</div>
		</aside>
	);
}
