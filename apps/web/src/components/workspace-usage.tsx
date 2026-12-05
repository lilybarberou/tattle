import { useI18n } from "#/i18n/react";
import { cn } from "#/lib/utils";
import type { Usage } from "#/server/Limits";
import { SettingsSection } from "./settings-section";

const MB = 1024 * 1024;

/** True when at least one of the server's limits applies to the workspace. */
export const hasLimits = (usage: Usage) =>
	!usage.exempt &&
	[
		usage.projects.max,
		usage.members.max,
		usage.reportsThisMonth.max,
		usage.storage.maxBytes,
	].some((max) => max !== null);

/** One line: what it is, "3 of 5", and a bar that fills up. */
function UsageRow({
	label,
	used,
	max,
	usedText,
	maxText,
}: {
	label: string;
	used: number;
	max: number | null;
	usedText: string;
	maxText: string | null;
}) {
	const { m } = useI18n();
	const t = m.workspace.usage;
	const share = max === null ? 0 : max === 0 ? 1 : Math.min(1, used / max);
	const full = max !== null && used >= max;
	return (
		<li className="space-y-1.5 px-4 py-3">
			<div className="flex items-baseline justify-between gap-3">
				<span className="font-medium">{label}</span>
				<span className={cn("text-muted-foreground", full && "text-negative")}>
					{maxText === null ? usedText : t.ofMax(usedText, maxText)}
					{full && ` · ${t.reached}`}
				</span>
			</div>
			{max !== null && (
				// biome-ignore lint/a11y/useSemanticElements: a styled bar, which <meter> cannot draw the same in every browser
				<div
					role="meter"
					aria-label={label}
					aria-valuemin={0}
					aria-valuemax={max}
					aria-valuenow={Math.min(used, max)}
					className="h-1 overflow-hidden rounded-full bg-rule"
				>
					<div
						className={cn(
							"h-full rounded-full",
							full
								? "bg-negative"
								: share >= 0.8
									? "bg-state-progress"
									: "bg-brand",
						)}
						style={{ width: `${share * 100}%` }}
					/>
				</div>
			)}
		</li>
	);
}

/**
 * The workspace's usage next to the server's limits (LIMIT_*). Shown only
 * when one applies: a server without limits, or an exempt workspace, has
 * nothing to show.
 */
export function WorkspaceUsage({ usage }: { usage: Usage }) {
	const { m, number } = useI18n();
	const t = m.workspace.usage;
	if (!hasLimits(usage)) return null;
	const count = (value: number | null) =>
		value === null ? null : number(value);
	const megabytes = (bytes: number) =>
		t.megabytes(
			number(bytes / MB, {
				maximumFractionDigits: bytes > 0 && bytes < 10 * MB ? 1 : 0,
			}),
		);
	return (
		<SettingsSection id="usage" title={t.title} description={t.description}>
			<ul className="divide-y divide-rule rounded-lg border">
				<UsageRow
					label={t.projects}
					used={usage.projects.used}
					max={usage.projects.max}
					usedText={number(usage.projects.used)}
					maxText={count(usage.projects.max)}
				/>
				<UsageRow
					label={t.members}
					used={usage.members.used}
					max={usage.members.max}
					usedText={number(usage.members.used)}
					maxText={count(usage.members.max)}
				/>
				<UsageRow
					label={t.reports}
					used={usage.reportsThisMonth.used}
					max={usage.reportsThisMonth.max}
					usedText={number(usage.reportsThisMonth.used)}
					maxText={count(usage.reportsThisMonth.max)}
				/>
				<UsageRow
					label={t.storage}
					used={usage.storage.usedBytes}
					max={usage.storage.maxBytes}
					usedText={megabytes(usage.storage.usedBytes)}
					maxText={
						usage.storage.maxBytes === null
							? null
							: megabytes(usage.storage.maxBytes)
					}
				/>
			</ul>
		</SettingsSection>
	);
}
