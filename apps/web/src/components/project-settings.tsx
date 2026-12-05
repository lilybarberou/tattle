import {
	getRouteApi,
	Link,
	useRouter,
	useRouterState,
} from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { CheckIcon, CopyIcon } from "#/components/icons";
import { Button } from "#/components/ui/button";
import type { Locale } from "#/i18n/locales";
import { useI18n } from "#/i18n/react";
import { cn } from "#/lib/utils";
import { updateProjectFn } from "#/server/fns";
import type { WidgetAppearance } from "#/shared/widget-appearance";

/**
 * The project settings, one section per address (/p/:id/settings/<id>),
 * in the order of the left-hand list.
 */
export const SETTINGS_SECTIONS = [
	"general",
	"install",
	"widget",
	"keys",
	"origins",
	"chat",
	"webhooks",
	"github",
	"portal",
	"members",
	"danger",
] as const;
export type SettingsSectionId = (typeof SETTINGS_SECTIONS)[number];

/** Each section's route, spelled out for the router's types. */
export const SECTION_PATHS = {
	general: "/p/$projectId/settings/general",
	install: "/p/$projectId/settings/install",
	widget: "/p/$projectId/settings/widget",
	keys: "/p/$projectId/settings/keys",
	origins: "/p/$projectId/settings/origins",
	chat: "/p/$projectId/settings/chat",
	webhooks: "/p/$projectId/settings/webhooks",
	github: "/p/$projectId/settings/github",
	portal: "/p/$projectId/settings/portal",
	members: "/p/$projectId/settings/members",
	danger: "/p/$projectId/settings/danger",
} as const satisfies Record<SettingsSectionId, string>;

/**
 * The anchors of the single settings page they replace: links in emails
 * and notes (#webhooks, #notifications…) still open the right section.
 */
export const LEGACY_ANCHORS: Record<string, SettingsSectionId> = {
	general: "general",
	install: "install",
	widget: "widget",
	origins: "origins",
	identity: "keys",
	keys: "keys",
	notifications: "chat",
	chat: "chat",
	webhooks: "webhooks",
	github: "github",
	portal: "portal",
	members: "members",
	danger: "danger",
};

const projectRoute = getRouteApi("/_app/p/$projectId");

/** The list of sections: a column on a computer, a scrolling row on a phone. */
export function SettingsNav() {
	const project = projectRoute.useLoaderData();
	const { m } = useI18n();
	const t = m.settings;
	// Deleting is for owners and admins: plain members do not see it.
	const sections = SETTINGS_SECTIONS.filter(
		(id) => id !== "danger" || project.canManage,
	);
	// On a phone the list scrolls sideways: keep the open section in view.
	const list = useRef<HTMLUListElement>(null);
	const pathname = useRouterState({ select: (s) => s.location.pathname });
	useEffect(() => {
		if (!pathname) return;
		const current = list.current?.querySelector<HTMLElement>(
			"[aria-current=page]",
		);
		const row = list.current;
		if (!current || !row || row.scrollWidth <= row.clientWidth) return;
		row.scrollLeft =
			current.offsetLeft - row.clientWidth / 2 + current.offsetWidth / 2;
	}, [pathname]);
	return (
		<nav
			aria-label={t.navLabel}
			className="border-b lg:border-r lg:border-b-0 lg:px-3 lg:py-5"
		>
			<p className="mb-2 ml-2.5 hidden font-semibold lg:block">{t.navTitle}</p>
			<ul
				ref={list}
				className="flex gap-1 overflow-x-auto px-4 py-2 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:p-0"
			>
				{sections.map((id) => (
					<li key={id} className="shrink-0">
						<Link
							to={SECTION_PATHS[id]}
							params={{ projectId: project.id }}
							className="flex h-11 items-center rounded-md px-2.5 whitespace-nowrap text-muted-foreground hover:bg-active/70 hover:text-ink lg:h-8"
							activeProps={{
								className: "bg-active font-medium text-ink",
								"aria-current": "page",
							}}
						>
							{t.nav[id]}
						</Link>
					</li>
				))}
			</ul>
		</nav>
	);
}

/** The title of a section: its name, one grey line, actions on the right. */
export function SettingsHeading({
	title,
	description,
	actions,
}: {
	title: React.ReactNode;
	description?: React.ReactNode;
	actions?: React.ReactNode;
}) {
	return (
		<header className="mb-5 flex flex-wrap items-start gap-x-4 gap-y-2">
			<div className="min-w-0 flex-1">
				<h1 className="text-[22px] leading-7 font-semibold tracking-[-0.01em]">
					{title}
				</h1>
				{description && (
					<div className="mt-1 text-pretty text-muted-foreground">
						{description}
					</div>
				)}
			</div>
			{actions && <div className="flex items-center gap-2">{actions}</div>}
		</header>
	);
}

/** A sub-title inside a section. */
export function SettingsSubheading({
	children,
	description,
}: {
	children: React.ReactNode;
	description?: React.ReactNode;
}) {
	return (
		<div className="mt-8 mb-3">
			<h2 className="text-base font-semibold">{children}</h2>
			{description && (
				<div className="mt-1 text-pretty text-muted-foreground">
					{description}
				</div>
			)}
		</div>
	);
}

/** Saves the project's own fields, then reloads what shows them. */
export function useSaveProject() {
	const project = projectRoute.useLoaderData();
	const router = useRouter();
	const { m } = useI18n();
	return async (
		data: {
			name?: string;
			allowedOrigins?: string[];
			portalEnabled?: boolean;
			portalSlug?: string;
			chatLocale?: Locale;
			widgetAppearance?: WidgetAppearance | null;
		},
		done: string = m.common.actions.saved,
	) => {
		try {
			await updateProjectFn({ data: { projectId: project.id, ...data } });
			toast.success(done);
			await router.invalidate();
			return true;
		} catch (error) {
			toast.error(
				error instanceof Error ? error.message : m.common.errors.couldNotSave,
			);
			return false;
		}
	};
}

/** In place of a setting's Save button, for plain members. */
export function OwnersAndAdminsOnly() {
	const { m } = useI18n();
	return (
		<p className="text-muted-foreground">{m.settings.ownersAndAdminsOnly}</p>
	);
}

export type StepState = "done" | "todo" | "wait";

/**
 * One step of a checklist that checks itself off: a green check when done,
 * a breathing dot while Tattle waits for it, its number otherwise.
 */
export function Step({
	state,
	number,
	title,
	children,
	stepRef,
}: {
	state: StepState;
	number: number;
	title: React.ReactNode;
	children?: React.ReactNode;
	/** Where a big moment's bubbles start. */
	stepRef?: React.Ref<HTMLSpanElement>;
}) {
	return (
		<li className="flex items-start gap-3 py-2.5">
			<span
				ref={stepRef}
				aria-hidden="true"
				className={cn(
					"mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-medium transition-colors",
					state === "done" && "bg-pill-positive text-pill-positive-ink",
					state === "wait" && "border-2 border-brand",
					state === "todo" && "border-2 border-control text-muted-foreground",
				)}
			>
				{state === "done" ? (
					<CheckIcon className="size-3" weight="bold" />
				) : state === "wait" ? (
					<span className="size-2 rounded-full bg-brand motion-safe:animate-pulse" />
				) : (
					number
				)}
			</span>
			<div className="min-w-0 flex-1">
				<p className="font-medium">{title}</p>
				{children && (
					<div className="mt-0.5 text-pretty text-muted-foreground">
						{children}
					</div>
				)}
			</div>
		</li>
	);
}

/** A state dot: green when it works, red when it fails, grey otherwise. */
export function StateDot({ tone }: { tone: "ok" | "bad" | "idle" | "busy" }) {
	return (
		<span
			aria-hidden="true"
			className={cn(
				"size-2 shrink-0 rounded-full",
				tone === "ok" && "bg-positive",
				tone === "bad" && "bg-negative",
				tone === "busy" && "bg-state-progress",
				tone === "idle" && "bg-control",
			)}
		/>
	);
}

/** A small rounded state, in the pill colours. */
export function Pill({
	tone,
	children,
	className,
}: {
	tone: "positive" | "negative" | "warning" | "neutral";
	children: React.ReactNode;
	className?: string;
}) {
	return (
		<span
			className={cn(
				"inline-flex h-5 shrink-0 items-center gap-1 rounded-full px-2 text-xs font-medium whitespace-nowrap",
				tone === "positive" && "bg-pill-positive text-pill-positive-ink",
				tone === "negative" && "bg-pill-negative text-pill-negative-ink",
				tone === "warning" && "bg-pill-warning text-pill-warning-ink",
				tone === "neutral" && "bg-pill-neutral text-pill-neutral-ink",
				className,
			)}
		>
			{children}
		</span>
	);
}

/** A small "Copy" button, for a value shown in a line of text. */
export function CopyButton({ value, label }: { value: string; label: string }) {
	const { m } = useI18n();
	const [copied, setCopied] = useState(false);
	return (
		<Button
			type="button"
			size="sm"
			variant="ghost"
			aria-label={label}
			className="h-7 gap-1 px-2 text-xs"
			onClick={async () => {
				await navigator.clipboard.writeText(value);
				setCopied(true);
				setTimeout(() => setCopied(false), 1500);
			}}
		>
			{copied ? (
				<CheckIcon className="size-3.5" />
			) : (
				<CopyIcon className="size-3.5" />
			)}
			{m.app.code.copy}
			<span role="status" className="sr-only">
				{copied ? m.app.code.copied : ""}
			</span>
		</Button>
	);
}
