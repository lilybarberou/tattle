import type { Strings } from "../i18n";
import { initials, STEPS, stepOf } from "../progress";
import type { ReporterStatus, ReportSummary, Thread } from "../reporter";
import type { Locale } from "../types";
import { h } from "./dom";

/** The status in the reporter's words; a done idea is "available", a done bug "fixed". */
export function statusLabel(
	t: Strings,
	status: ReporterStatus,
	type: "bug" | "feature",
): string {
	switch (status) {
		case "planned":
			return t.statusPlanned;
		case "in_progress":
			return t.statusInProgress;
		case "fixed":
			return type === "feature" ? t.statusShipped : t.statusFixed;
		case "wont_fix":
			return t.statusWontFix;
		default:
			return t.statusReceived;
	}
}

export function formatDate(iso: string, locale: Locale): string {
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return "";
	try {
		return new Intl.DateTimeFormat(locale, {
			day: "numeric",
			month: "short",
			hour: "numeric",
			minute: "2-digit",
		}).format(date);
	} catch {
		return date.toLocaleString();
	}
}

const statusPill = (
	t: Strings,
	status: ReporterStatus,
	type: "bug" | "feature",
) =>
	h(
		"span",
		{ class: "fb-status", "data-status": status },
		statusLabel(t, status, type),
	);

/** The reporter's reports, newest activity first. Text only, never HTML. */
export function renderList(
	t: Strings,
	locale: Locale,
	reports: ReportSummary[],
	onOpen: (id: string) => void,
): HTMLElement {
	if (reports.length === 0)
		return h("p", { class: "fb-hint fb-empty" }, t.noReports);
	const list = h("ul", { class: "fb-list" });
	for (const report of reports) {
		const unread = report.unread > 0;
		const date = formatDate(report.updatedAt, locale);
		// A reply waiting is said in words, not with a dot in a corner.
		const button = h(
			"button",
			{ type: "button", class: unread ? "fb-item fb-item-unread" : "fb-item" },
			h("span", { class: "fb-item-title" }, report.title),
			statusPill(t, report.status, report.type),
			h(
				"span",
				{ class: "fb-item-meta" },
				unread
					? `${t.unreadReplies} · ${date}`
					: `${report.type === "bug" ? t.typeBug : t.typeFeature} · ${date}`,
			),
		);
		button.addEventListener("click", () => onOpen(report.id));
		list.append(h("li", {}, button));
	}
	return list;
}

/** Received, planned, in progress, fixed: where the report is, as a bar. */
export function renderSteps(
	t: Strings,
	status: ReporterStatus,
	type: "bug" | "feature",
): HTMLElement {
	const current = stepOf(status);
	// Not kept: it left the steps, its pill says so.
	if (current < 0)
		return h("div", { class: "fb-thread-head" }, statusPill(t, status, type));
	return h(
		"ol",
		{ class: "fb-steps", "aria-label": t.progress },
		...STEPS.map((step, i) =>
			h(
				"li",
				{
					"data-done": i <= current,
					"aria-current": i === current ? "step" : undefined,
				},
				statusLabel(t, step, type),
			),
		),
	);
}

/** The report itself, then the conversation. */
export function renderThread(
	t: Strings,
	locale: Locale,
	thread: Thread,
): HTMLElement {
	const meta = (name: string, createdAt: string) =>
		h(
			"span",
			{ class: "fb-msg-meta" },
			`${name} · ${formatDate(createdAt, locale)}`,
		);
	// Mine on the right, tinted; the team's on the left, with a face.
	const bubble = (
		mine: boolean,
		name: string,
		body: string,
		createdAt: string,
	) =>
		mine
			? h("li", { class: "fb-msg fb-msg-mine" }, meta(name, createdAt), body)
			: h(
					"li",
					{ class: "fb-msg-row" },
					h(
						"span",
						{ class: "fb-avatar", "aria-hidden": "true" },
						initials(name),
					),
					h("div", { class: "fb-msg" }, meta(name, createdAt), body),
				);
	return h(
		"div",
		{ class: "fb-field" },
		renderSteps(t, thread.status, thread.type),
		h(
			"ol",
			{ class: "fb-msgs" },
			bubble(true, t.you, thread.message, thread.createdAt),
			...thread.messages.map((m) =>
				bubble(
					m.from === "reporter",
					m.from === "reporter" ? t.you : m.name || t.team,
					m.body,
					m.createdAt,
				),
			),
		),
	);
}
