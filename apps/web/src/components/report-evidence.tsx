import { useEffect, useId, useRef, useState } from "react";
import {
	ExternalLinkIcon,
	ImageOffIcon,
	MaximizeIcon,
	MonitorIcon,
	PackageIcon,
	UserIcon,
} from "#/components/icons";
import { useI18n } from "#/i18n/react";
import { cn } from "#/lib/utils";
import type { ReportDto, SeenInRelease } from "#/server/Issues";
import {
	buildTrail,
	describeStep,
	errorHeadline,
	errorPlace,
	isFailedRequest,
	requestPath,
	type TrailItem,
} from "#/shared/trail";
import { ClockTime, relativeTime, useHydrated } from "./time";

// Loads an image through fetch(). In development, Nitro hands requests made by
// <img> (sec-fetch-dest: image) to Vite's static file server instead of the app
// routes, so a plain <img src> to /api/v1/files would 404.
function useFetchedImage(url: string | null) {
	const [objectUrl, setObjectUrl] = useState<string | null>(null);
	const [failed, setFailed] = useState(false);
	useEffect(() => {
		setObjectUrl(null);
		setFailed(false);
		if (!url) return;
		let cancelled = false;
		let created: string | null = null;
		fetch(url)
			.then((response) => (response.ok ? response.blob() : null))
			.then((blob) => {
				if (cancelled) return;
				if (!blob) return setFailed(true);
				created = URL.createObjectURL(blob);
				setObjectUrl(created);
			})
			.catch(() => !cancelled && setFailed(true));
		return () => {
			cancelled = true;
			if (created) URL.revokeObjectURL(created);
		};
	}, [url]);
	return { objectUrl, failed };
}

const str = (value: unknown) => (typeof value === "string" ? value : undefined);
const record = (value: unknown) =>
	value && typeof value === "object" && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: undefined;

/** True when the page is a web address, false for a mobile app's screen name. */
export const isWebPage = (pageUrl: string) => /^https?:\/\//i.test(pageUrl);

/**
 * Short labels for a report's device. Web reports describe a browser; mobile
 * SDKs send `app` (name, version, build) and `model` instead.
 */
export const deviceSummary = (device: ReportDto["device"]) => {
	const browser = record(device.browser);
	const app = record(device.app);
	const os = record(device.os);
	const viewport = record(device.viewport);
	const model = [str(device.manufacturer), str(device.model)]
		.filter(Boolean)
		.join(" ");
	const appVersion = [
		str(app?.version),
		str(app?.build) ? `(${str(app?.build)})` : undefined,
	]
		.filter(Boolean)
		.join(" ");
	return {
		mobile:
			!browser && (device.platform === "ios" || device.platform === "android"),
		browser: browser
			? `${str(browser.name) ?? ""} ${str(browser.version)?.split(".")[0] ?? ""}`.trim()
			: undefined,
		app: app
			? `${str(app.name) ?? ""} ${appVersion}`.trim() || undefined
			: undefined,
		model: model || undefined,
		os: os
			? `${str(os.name) ?? ""} ${str(os.version) ?? ""}`.trim()
			: undefined,
		viewport: viewport?.width
			? `${viewport.width} × ${viewport.height}`
			: undefined,
	};
};

/**
 * Where the report was sent from, short: a web page's path and query, or a
 * mobile app's screen name.
 */
export const shortPage = (report: Pick<ReportDto, "pageUrl" | "pageTitle">) => {
	if (!isWebPage(report.pageUrl)) return report.pageTitle || report.pageUrl;
	try {
		const url = new URL(report.pageUrl);
		return `${url.pathname}${url.search}`;
	} catch {
		return report.pageUrl;
	}
};

/** The message without its first line when that line already is the issue title. */
export const messageBody = (message: string, title: string) => {
	const [first = "", ...rest] = message.trim().split("\n");
	const sameAsTitle =
		first.trim() === title.trim() ||
		(title.endsWith("…") && first.startsWith(title.slice(0, -1)));
	return (sameAsTitle ? rest.join("\n") : message).trim();
};

export const countErrors = (report: ReportDto) => ({
	errors: report.console.filter((c) => c.level === "error").length,
	failed: report.network.filter(isFailedRequest).length,
});

/**
 * The annotated screenshot, large, opening the full-size file in a new tab.
 * Its height is capped so a phone screenshot doesn't push the logs off screen;
 * a desktop one still fills the column.
 */
export function Screenshot({ report }: { report: ReportDto }) {
	const { m } = useI18n();
	const { objectUrl, failed } = useFetchedImage(report.screenshotUrl);
	if (!report.screenshotUrl) return null;
	return (
		<a
			href={objectUrl ?? report.screenshotUrl}
			target="_blank"
			rel="noreferrer"
			className={cn(
				"block overflow-hidden rounded-lg border bg-raised",
				objectUrl && "w-fit max-w-full",
			)}
		>
			{objectUrl ? (
				<img
					src={objectUrl}
					alt={m.issues.evidence.screenshotAlt}
					className="max-h-[32rem] w-auto max-w-full"
				/>
			) : (
				<div className="flex aspect-[16/10] w-full items-center justify-center text-muted-foreground">
					{failed && (
						<span className="flex items-center gap-2">
							<ImageOffIcon className="size-4" />
							{m.issues.evidence.screenshotFailed}
						</span>
					)}
				</div>
			)}
		</a>
	);
}

type Tab = "console" | "network" | "device" | "context";

const levelClass: Record<string, string> = {
	error: "text-negative",
	warn: "text-pill-warning-ink",
	info: "text-ink",
	log: "text-ink",
	debug: "text-muted-foreground",
};

// Log rows are append-only and never reordered, so their position is a stable id.
const withRowIds = <T,>(entries: T[]) =>
	entries.map((entry, index) => ({ entry, rowId: `row-${index}` }));

/**
 * Console, network, device and account data, behind underline tabs. The
 * steps are told by "What happened", next to the screenshot.
 */
export function ReportLogs({ report }: { report: ReportDto }) {
	const { m, number } = useI18n();
	const e = m.issues.evidence;
	const { errors, failed } = countErrors(report);
	const [tab, setTab] = useState<Tab>(
		errors > 0 ? "console" : failed > 0 ? "network" : "console",
	);
	const tabs: Array<{
		id: Tab;
		label: string;
		count?: number;
		alert?: number;
	}> = [
		{
			id: "console",
			label: e.tabs.console,
			count: report.console.length,
			alert: errors,
		},
		{
			id: "network",
			label: e.tabs.network,
			count: report.network.length,
			alert: failed,
		},
		{ id: "device", label: e.tabs.device },
		{ id: "context", label: e.tabs.context },
	];
	const ids = useId();
	const tabRefs = useRef(new Map<Tab, HTMLButtonElement>());
	// Arrow keys, Home and End move between tabs (WAI-ARIA tabs pattern): only
	// the selected tab is in the Tab order, the next Tab stop is its panel.
	const onTabKeyDown = (event: React.KeyboardEvent) => {
		const index = tabs.findIndex((t) => t.id === tab);
		const next =
			event.key === "ArrowRight"
				? (index + 1) % tabs.length
				: event.key === "ArrowLeft"
					? (index - 1 + tabs.length) % tabs.length
					: event.key === "Home"
						? 0
						: event.key === "End"
							? tabs.length - 1
							: null;
		if (next === null) return;
		event.preventDefault();
		const id = tabs[next].id;
		setTab(id);
		tabRefs.current.get(id)?.focus();
	};
	return (
		<section aria-label={e.logsLabel}>
			<div className="flex items-end">
				<div
					role="tablist"
					aria-label={e.logsLabel}
					className="flex max-w-full flex-none gap-5 overflow-x-auto border-b"
				>
					{tabs.map((t) => (
						<button
							key={t.id}
							ref={(node) => {
								if (node) tabRefs.current.set(t.id, node);
								else tabRefs.current.delete(t.id);
							}}
							id={`${ids}-tab-${t.id}`}
							type="button"
							role="tab"
							aria-selected={tab === t.id}
							aria-controls={`${ids}-panel`}
							tabIndex={tab === t.id ? 0 : -1}
							onKeyDown={onTabKeyDown}
							onClick={() => setTab(t.id)}
							className={cn(
								"-mb-px flex h-9 flex-none items-center gap-1.5 border-b-2 border-transparent text-muted-foreground hover:text-ink",
								tab === t.id && "border-brand font-medium text-ink",
							)}
						>
							{t.label}
							{t.count !== undefined && (
								<span className="num text-xs text-muted-foreground">
									{t.count}
								</span>
							)}
							{t.alert ? (
								<span className="num rounded-full bg-pill-negative px-1.5 text-xs font-medium text-pill-negative-ink">
									{t.id === "console" ? e.errors(t.alert) : e.failed(t.alert)}
								</span>
							) : null}
						</button>
					))}
				</div>
				{/* The errors and failed requests are told in What happened too:
				    the tabs hold the rest. */}
				{errors + failed > 0 && (
					<p
						className="hidden h-9 min-w-0 flex-1 items-center justify-end truncate border-b pl-4 text-xs text-muted-foreground sm:flex"
						title={e.alsoInWhatHappened}
					>
						<span className="truncate">{e.alsoInWhatHappened}</span>
					</p>
				)}
			</div>
			{/* Focusable, so the logs scroll with the keyboard too. */}
			<div
				id={`${ids}-panel`}
				role="tabpanel"
				aria-labelledby={`${ids}-tab-${tab}`}
				// biome-ignore lint/a11y/noNoninteractiveTabindex: a tab panel that scrolls must be reachable from the keyboard
				tabIndex={0}
				className="max-h-80 overflow-auto pt-2 font-mono text-xs leading-5 focus-visible:outline-2 focus-visible:outline-offset-2"
			>
				{tab === "console" &&
					(report.console.length === 0 ? (
						<p className="py-3 font-sans text-muted-foreground">
							{e.noConsole}
						</p>
					) : (
						<ul>
							{withRowIds(report.console).map(({ entry, rowId }) => (
								<li
									key={rowId}
									className={cn(
										"grid grid-cols-[64px_40px_minmax(0,1fr)] gap-2 border-b border-rule py-1",
										levelClass[entry.level],
									)}
								>
									<span className="num text-muted-foreground">
										<ClockTime timestamp={entry.timestamp} />
									</span>
									<span className="text-muted-foreground">{entry.level}</span>
									<span className="min-w-0 break-words whitespace-pre-wrap">
										{entry.message}
										{entry.stack && (
											<span className="block text-muted-foreground">
												{entry.stack}
											</span>
										)}
									</span>
								</li>
							))}
						</ul>
					))}
				{tab === "network" &&
					(report.network.length === 0 ? (
						<p className="py-3 font-sans text-muted-foreground">
							{e.noNetwork}
						</p>
					) : (
						<table className="w-full">
							<tbody>
								{withRowIds(report.network).map(({ entry, rowId }) => {
									const bad = isFailedRequest(entry);
									return (
										<tr key={rowId} className="border-b border-rule">
											<td
												className={cn(
													"num w-12 py-1 pr-2",
													bad ? "text-negative" : "text-muted-foreground",
												)}
											>
												{entry.status || "ERR"}
											</td>
											<td className="w-14 py-1 pr-2 text-muted-foreground">
												{entry.method}
											</td>
											<td className="max-w-0 truncate py-1" title={entry.url}>
												{entry.url}
											</td>
											<td className="num w-16 py-1 text-right text-muted-foreground">
												{e.ms(number(Math.round(entry.durationMs)))}
											</td>
										</tr>
									);
								})}
							</tbody>
						</table>
					))}
				{tab === "device" && (
					<pre className="py-2 break-words whitespace-pre-wrap">
						{JSON.stringify(report.device, null, 2)}
					</pre>
				)}
				{tab === "context" && (
					<pre className="py-2 break-words whitespace-pre-wrap">
						{JSON.stringify(
							{ reporter: report.reporter, context: report.context },
							null,
							2,
						)}
					</pre>
				)}
			</div>
		</section>
	);
}

/** How long before sending the trail starts: "40 s", "3 min", "2 h". */
const spanOf = (
	ms: number,
	w: {
		seconds: (n: number) => string;
		minutes: (n: number) => string;
		hours: (n: number) => string;
	},
) =>
	ms < 60_000
		? w.seconds(Math.max(1, Math.round(ms / 1000)))
		: ms < 3_600_000
			? w.minutes(Math.round(ms / 60_000))
			: w.hours(Math.round(ms / 3_600_000));

/** The last steps shown by default where space is short. */
const COMPACT_STEPS = 6;

/**
 * What happened before the report, in sentences: the steps ("Clicks
 * “Pay”"), with the console errors and failed requests where they
 * happened, and the report being sent. Read top to bottom; the dot of an
 * error is red, a failed request's is a red square.
 */
export function WhatHappened({
	report,
	compact = false,
}: {
	report: ReportDto;
	/** Only the last steps at first, with a button for the earlier ones. */
	compact?: boolean;
}) {
	const { m, number } = useI18n();
	const e = m.issues.evidence;
	const w = e.whatHappened;
	const trail = buildTrail(report);
	const [expanded, setExpanded] = useState(false);
	const shown = compact && !expanded ? trail.slice(-COMPACT_STEPS) : trail;
	const hidden = trail.length - shown.length;
	const sentAt = Date.parse(report.createdAt);
	const first = trail[0]?.timestamp;
	const span =
		first !== undefined && sentAt > first ? spanOf(sentAt - first, w) : null;

	const say = (item: TrailItem): { text: string; detail?: string } => {
		if (item.kind === "error")
			return {
				text: errorHeadline(item.message),
				detail: errorPlace(item.stack),
			};
		if (item.kind === "request")
			return {
				text: `${item.method} ${requestPath(item.url, report.pageUrl)} → ${item.status || item.error || e.noResponse}`,
				detail:
					item.durationMs !== undefined
						? e.ms(number(Math.round(item.durationMs)))
						: undefined,
			};
		const step = describeStep(item);
		switch (step.action) {
			case "open":
				return { text: w.opens(step.target) };
			case "click":
				return {
					text: step.named ? w.clicks(step.target) : w.clicksOn(step.target),
				};
			case "fill":
				return { text: w.fills(step.target) };
			case "leave":
				return { text: step.app ? w.leavesApp : w.leavesTab };
			case "return":
				return { text: step.app ? w.returnsApp : w.returnsTab };
			default:
				return { text: step.target, detail: step.category };
		}
	};

	return (
		<section aria-label={w.label} className="min-w-0">
			<p className="mb-1.5 font-semibold">
				{w.title}
				{span && (
					<span className="font-normal text-muted-foreground">
						{" "}
						· {w.before(span)}
					</span>
				)}
			</p>
			{trail.length === 0 ? (
				<p className="text-muted-foreground">{w.empty}</p>
			) : (
				<>
					{compact && (hidden > 0 || expanded) && (
						<button
							type="button"
							onClick={() => setExpanded(!expanded)}
							className="mb-1 ml-[22px] text-xs font-medium text-muted-foreground underline-offset-4 hover:text-ink hover:underline"
						>
							{expanded ? w.showLess : w.showEarlier(hidden)}
						</button>
					)}
					<ol className="relative pl-[22px] before:absolute before:top-1.5 before:bottom-1.5 before:left-1.5 before:w-px before:bg-border">
						{withRowIds(shown).map(({ entry, rowId }) => {
							const bad = entry.kind !== "step";
							const { text, detail } = say(entry);
							return (
								<li key={rowId} className="relative py-[3px]">
									<span
										aria-hidden
										className={cn(
											"absolute top-2 -left-5 size-[9px] rounded-full bg-control ring-[3px] ring-surface",
											bad && "bg-negative",
											entry.kind === "request" && "rounded-[2px]",
										)}
									/>
									<TrailRow timestamp={entry.timestamp} bad={bad}>
										<span className="line-clamp-3 break-words">
											{text}
											{detail && (
												<span className="ml-1.5 font-mono text-xs font-normal text-muted-foreground">
													{detail}
												</span>
											)}
										</span>
									</TrailRow>
								</li>
							);
						})}
						<li className="relative py-[3px]">
							<span
								aria-hidden
								className="absolute top-2 -left-5 size-[9px] rounded-full bg-brand ring-[3px] ring-surface"
							/>
							<TrailRow timestamp={sentAt}>{w.sends}</TrailRow>
						</li>
					</ol>
				</>
			)}
		</section>
	);
}

function TrailRow({
	timestamp,
	bad = false,
	children,
}: {
	timestamp: number;
	bad?: boolean;
	children: React.ReactNode;
}) {
	return (
		<div className="flex items-baseline gap-2.5">
			<span className="num w-[58px] flex-none font-mono text-xs text-muted-foreground">
				<ClockTime timestamp={timestamp} />
			</span>
			<span
				className={cn(
					"min-w-0 flex-1 leading-[18px]",
					bad && "font-medium text-negative",
				)}
			>
				{children}
			</span>
		</div>
	);
}

/**
 * The device and the page on one line: browser and system (or app and
 * phone), page, window, release, email. Everything else is in the Device
 * and Account tabs.
 */
export function ReportFactsLine({ report }: { report: ReportDto }) {
	const { m } = useI18n();
	const e = m.issues.evidence;
	const device = deviceSummary(report.device);
	const reporter = report.reporter;
	const web = isWebPage(report.pageUrl);
	const page = shortPage(report);
	const items: Array<{
		key: string;
		icon: typeof MonitorIcon;
		label: string;
		text: React.ReactNode;
	}> = [];
	const system = device.mobile
		? [device.app, device.model, device.os].filter(Boolean).join(" · ")
		: [device.browser, device.os].filter(Boolean).join(" · ");
	if (system)
		items.push({
			key: "system",
			icon: MonitorIcon,
			label: device.mobile ? e.facts.device : e.facts.browser,
			text: system,
		});
	if (page)
		items.push({
			key: "page",
			icon: ExternalLinkIcon,
			label: web ? e.facts.page : e.facts.screen,
			text: web ? (
				<a
					href={report.pageUrl}
					target="_blank"
					rel="noreferrer"
					title={report.pageTitle || report.pageUrl}
					className="hover:text-ink hover:underline"
				>
					{page}
				</a>
			) : (
				page
			),
		});
	if (device.viewport)
		items.push({
			key: "viewport",
			icon: MaximizeIcon,
			label: device.mobile ? e.facts.screenSize : e.facts.window,
			text: <span className="num">{device.viewport}</span>,
		});
	if (report.release && !device.app?.includes(report.release))
		items.push({
			key: "release",
			icon: PackageIcon,
			label: e.facts.release,
			text: report.release,
		});
	if (reporter?.email)
		items.push({
			key: "email",
			icon: UserIcon,
			label: e.facts.email,
			text: reporter.email,
		});
	if (items.length === 0) return null;
	return (
		<ul
			aria-label={e.whatHappened.factsLabel}
			className="flex flex-wrap gap-x-3.5 gap-y-1.5 text-xs text-muted-foreground"
		>
			{items.map(({ key, icon: ItemIcon, label, text }) => (
				<li key={key} className="flex min-w-0 items-center gap-1.5">
					<ItemIcon className="size-3.5 flex-none" aria-hidden />
					<span className="sr-only">{label}: </span>
					<span className="min-w-0 truncate">{text}</span>
				</li>
			))}
		</ul>
	);
}

/**
 * The screenshot with "What happened" beside it (under it on a phone), then
 * the console, network, device and account tabs. The same reading in Triage
 * and on an issue's page.
 */
export function ReportEvidence({
	report,
	compact = false,
}: {
	report: ReportDto;
	compact?: boolean;
}) {
	return (
		<div className="space-y-4">
			<div
				className={cn(
					"grid items-start gap-4",
					report.screenshotUrl &&
						"sm:grid-cols-[minmax(0,200px)_minmax(0,1fr)] sm:gap-5",
				)}
			>
				<Screenshot report={report} />
				<WhatHappened report={report} compact={compact} />
			</div>
			<ReportLogs report={report} />
		</div>
	);
}

/**
 * The release an issue was first reported from, and the last one when it
 * differs: "1.4.0 → 1.5.2". Hovering lists every release with its reports.
 */
export function SeenIn({ releases }: { releases: SeenInRelease[] }) {
	const { m, locale } = useI18n();
	const e = m.issues.evidence;
	// "last 2 days ago" depends on the reader's clock: only once hydrated.
	const hydrated = useHydrated();
	const first = releases[0];
	if (!first) return <span className="text-muted-foreground">—</span>;
	const last = releases.reduce((a, b) => (b.lastSeen > a.lastSeen ? b : a));
	const details = releases
		.map(
			(r) =>
				`${e.seenInDetail(r.release, e.reports(r.reports))}${hydrated ? e.lastSeen(relativeTime(r.lastSeen, Date.now(), locale)) : ""}`,
		)
		.join("\n");
	return (
		<span title={details} className="flex min-w-0 items-center gap-1.5">
			<span className="truncate">{first.release}</span>
			{last.release !== first.release && (
				<>
					<span aria-hidden className="text-muted-foreground">
						→
					</span>
					<span className="sr-only">{e.lastSeenIn}</span>
					<span className="truncate">{last.release}</span>
				</>
			)}
		</span>
	);
}
