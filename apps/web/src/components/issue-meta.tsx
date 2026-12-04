import {
	BotIcon,
	BugIcon,
	LightbulbIcon,
	MessageCircleIcon,
	UserIcon,
} from "#/components/icons";
import { useI18n } from "#/i18n/react";
import { initials } from "#/lib/initials";
import { cn } from "#/lib/utils";
import { type IssueStatus, PRIORITY_LABELS } from "#/shared/issues";

/** Each status's colour; its name is `m.common.status`. */
export const STATUS_META: Record<IssueStatus, { className: string }> = {
	triage: { className: "text-state-triage" },
	backlog: { className: "text-state-open" },
	todo: { className: "text-state-open" },
	in_progress: { className: "text-state-progress" },
	in_review: { className: "text-state-review" },
	done: { className: "text-state-done" },
	canceled: { className: "text-state-closed" },
	duplicate: { className: "text-state-closed" },
};

/** A 14px glyph with its accessible name as a <title>. */
function Glyph({
	label,
	decorative = false,
	className,
	children,
}: {
	label: string;
	decorative?: boolean;
	className?: string;
	children: React.ReactNode;
}) {
	if (decorative)
		return (
			<svg
				width={14}
				height={14}
				viewBox="0 0 14 14"
				fill="none"
				aria-hidden
				className={className}
			>
				{children}
			</svg>
		);
	return (
		<svg
			width={14}
			height={14}
			viewBox="0 0 14 14"
			fill="none"
			role="img"
			aria-label={label}
			className={className}
		>
			<title>{label}</title>
			{children}
		</svg>
	);
}

/** Workflow states as one family of 14px glyphs, so the state reads at a glance. */
export function StatusIcon({
	status,
	className,
	decorative = false,
}: {
	status: IssueStatus;
	className?: string;
	/** Its word is written next to it: screen readers skip the glyph. */
	decorative?: boolean;
}) {
	const { m } = useI18n();
	const meta = STATUS_META[status];
	const common = {
		label: m.common.status[status],
		decorative,
		className: cn("shrink-0", meta.className, className),
	};
	switch (status) {
		case "triage":
			return (
				<Glyph {...common}>
					<circle cx="7" cy="7" r="6" stroke="currentColor" strokeWidth="1.5" />
					<circle cx="7" cy="7" r="2.25" fill="currentColor" />
				</Glyph>
			);
		case "backlog":
			return (
				<Glyph {...common}>
					<circle
						cx="7"
						cy="7"
						r="6"
						stroke="currentColor"
						strokeWidth="1.5"
						strokeDasharray="2.2 1.8"
					/>
				</Glyph>
			);
		case "todo":
			return (
				<Glyph {...common}>
					<circle cx="7" cy="7" r="6" stroke="currentColor" strokeWidth="1.5" />
				</Glyph>
			);
		case "in_progress":
			return (
				<Glyph {...common}>
					<circle cx="7" cy="7" r="6" stroke="currentColor" strokeWidth="1.5" />
					<path d="M7 3.5a3.5 3.5 0 0 1 0 7z" fill="currentColor" />
				</Glyph>
			);
		case "in_review":
			return (
				<Glyph {...common}>
					<circle cx="7" cy="7" r="6" stroke="currentColor" strokeWidth="1.5" />
					<path d="M7 3.5a3.5 3.5 0 1 1-3.5 3.5H7z" fill="currentColor" />
				</Glyph>
			);
		case "done":
			return (
				<Glyph {...common}>
					<circle cx="7" cy="7" r="6.75" fill="currentColor" />
					<path
						d="m4.4 7.2 1.8 1.8 3.5-3.6"
						stroke="var(--surface)"
						strokeWidth="1.5"
						strokeLinecap="round"
						strokeLinejoin="round"
					/>
				</Glyph>
			);
		case "canceled":
			return (
				<Glyph {...common}>
					<circle cx="7" cy="7" r="6.75" fill="currentColor" />
					<path
						d="m4.9 4.9 4.2 4.2m0-4.2-4.2 4.2"
						stroke="var(--surface)"
						strokeWidth="1.5"
						strokeLinecap="round"
					/>
				</Glyph>
			);
		case "duplicate":
			return (
				<Glyph {...common}>
					<circle cx="7" cy="7" r="6.75" fill="currentColor" />
					<path
						d="M4.5 5.8h5m-5 2.4h5"
						stroke="var(--surface)"
						strokeWidth="1.5"
						strokeLinecap="round"
					/>
				</Glyph>
			);
	}
}

/**
 * A status as its glyph and its word, wherever a status is shown: the colour
 * helps, the word carries the meaning.
 */
export function StatusBadge({
	status,
	className,
}: {
	status: IssueStatus;
	className?: string;
}) {
	const { m } = useI18n();
	return (
		<span
			className={cn(
				"inline-flex flex-none items-center gap-1.5 text-xs whitespace-nowrap text-muted-foreground",
				className,
			)}
		>
			<StatusIcon status={status} decorative />
			{m.common.status[status]}
		</span>
	);
}

/** Signal bars for high to low; a filled square for urgent; a dashed line for none. */
export function PriorityIcon({
	priority,
	className,
}: {
	priority: number;
	className?: string;
}) {
	const { m } = useI18n();
	const label = m.common.priority[PRIORITY_LABELS[priority] ?? "none"];
	const common = { label };
	if (priority === 1) {
		return (
			<Glyph {...common} className={cn("shrink-0 text-negative", className)}>
				<rect width="14" height="14" rx="3" fill="currentColor" />
				<path
					d="M7 3.5v4.2"
					stroke="var(--surface)"
					strokeWidth="1.6"
					strokeLinecap="round"
				/>
				<circle cx="7" cy="10.2" r="0.95" fill="var(--surface)" />
			</Glyph>
		);
	}
	if (!priority) {
		return (
			<Glyph
				{...common}
				className={cn("shrink-0 text-muted-foreground", className)}
			>
				<path
					d="M2 7h2.2M5.9 7h2.2M9.8 7H12"
					stroke="currentColor"
					strokeWidth="1.5"
					strokeLinecap="round"
					opacity="0.7"
				/>
			</Glyph>
		);
	}
	const filled = 5 - priority; // high 3, medium 2, low 1
	return (
		<Glyph {...common} className={cn("shrink-0 text-ink", className)}>
			{[0, 1, 2].map((bar) => (
				<rect
					key={bar}
					x={1.5 + bar * 4}
					y={9 - bar * 3}
					width="3"
					height={3.5 + bar * 3}
					rx="1"
					fill="currentColor"
					opacity={bar < filled ? 1 : 0.22}
				/>
			))}
		</Glyph>
	);
}

export function TypeIcon({
	type,
	className,
}: {
	type: "bug" | "feature";
	className?: string;
}) {
	const { m } = useI18n();
	return type === "bug" ? (
		<BugIcon
			aria-label={m.common.type.bug}
			className={cn("size-3.5 shrink-0 text-muted-foreground", className)}
		/>
	) : (
		<LightbulbIcon
			aria-label={m.common.type.feature}
			className={cn("size-3.5 shrink-0 text-muted-foreground", className)}
		/>
	);
}

export function IssueNumber({
	number,
	className,
}: {
	number: number;
	className?: string;
}) {
	return (
		<span
			className={cn(
				"font-mono text-xs text-muted-foreground tabular-nums",
				className,
			)}
		>
			#{number}
		</span>
	);
}

/** A stable hue per name (FNV-1a), so the same person keeps the same tint. */
const hueOf = (key: string) => {
	let hash = 0x811c9dc5;
	for (const char of key) {
		hash ^= char.charCodeAt(0);
		hash = Math.imul(hash, 0x01000193) >>> 0;
	}
	return hash % 360;
};

/** A reporter wrote last in one of the issue's conversations. */
export function AwaitingReply({ className }: { className?: string }) {
	const { m } = useI18n();
	return (
		<span
			className={cn("relative flex-none text-brand", className)}
			title={m.issues.meta.awaitingReplyTitle}
		>
			<MessageCircleIcon className="size-4" />
			<span className="absolute -top-0.5 -right-0.5 size-1.5 rounded-full bg-brand ring-2 ring-surface" />
			<span className="sr-only">{m.issues.meta.awaitingReply}</span>
		</span>
	);
}

export function LabelChip({ children }: { children: string }) {
	return (
		<span className="inline-flex h-5 flex-none items-center gap-1.5 rounded-full border px-2 text-xs whitespace-nowrap text-muted-foreground">
			<span
				aria-hidden
				className="size-1.5 rounded-full"
				style={{ background: `hsl(${hueOf(children)} 45% 50%)` }}
			/>
			{children}
		</span>
	);
}

/**
 * A person or an agent. A person: two initials on a pale tint of their own
 * hue (a deeper one at night). Someone who gave no name: a dashed outline.
 */
export function Face({
	name,
	id,
	kind = "user",
	size = 20,
	anonymous = false,
	className,
}: {
	name: string;
	id?: string | null;
	kind?: "user" | "agent" | "system";
	size?: number;
	/** The reporter left no name or email: `name` is only the fallback word. */
	anonymous?: boolean;
	className?: string;
}) {
	const { m } = useI18n();
	const box = { width: size, height: size };
	if (kind === "agent") {
		return (
			<span
				title={m.common.agentName(name)}
				className={cn(
					"inline-flex flex-none items-center justify-center rounded-full bg-brand-soft text-brand",
					className,
				)}
				style={box}
			>
				<BotIcon style={{ width: size * 0.62, height: size * 0.62 }} />
			</span>
		);
	}
	if (anonymous) {
		return (
			<span
				title={name}
				className={cn(
					"inline-flex flex-none items-center justify-center rounded-full border border-dashed border-control text-muted-foreground",
					className,
				)}
				style={box}
			>
				<UserIcon style={{ width: size * 0.6, height: size * 0.6 }} />
			</span>
		);
	}
	const letters = initials(name);
	return (
		<span
			title={name}
			className={cn(
				"inline-flex flex-none items-center justify-center rounded-full font-medium tracking-[-0.02em] text-face-ink",
				className,
			)}
			style={{
				...box,
				fontSize: Math.max(
					9,
					Math.round(size * (letters.length > 1 ? 0.4 : 0.48)),
				),
				background: `hsl(${hueOf(id ?? name)} var(--face-saturation) var(--face-lightness))`,
			}}
		>
			{letters}
		</span>
	);
}
