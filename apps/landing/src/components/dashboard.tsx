import type { ReactNode } from "react";
import type { Copy, Lang } from "@/i18n";
import { BotIcon } from "./icons";

/**
 * Small pieces of the dashboard, drawn the same way (apps/web/src/components/
 * issue-meta.tsx): the state glyphs, the priority bars, the faces, the
 * pills. They take the visitor's language: the dashboard speaks both.
 */
export type IssueState =
	| "triage"
	| "todo"
	| "in_progress"
	| "in_review"
	| "done";

const STATE_WORDS: Copy<Record<IssueState, string>> = {
	en: {
		triage: "Triage",
		todo: "Todo",
		in_progress: "In progress",
		in_review: "In review",
		done: "Done",
	},
	fr: {
		triage: "Triage",
		todo: "À faire",
		in_progress: "En cours",
		in_review: "En revue",
		done: "Terminé",
	},
};

export const STATE_COLOR: Record<IssueState, string> = {
	triage: "var(--state-triage)",
	todo: "var(--state-open)",
	in_progress: "var(--state-progress)",
	in_review: "var(--state-review)",
	done: "var(--state-done)",
};

/** A 14px state glyph; the colour helps, the word next to it carries the meaning. */
export function StateGlyph({ state }: { state: IssueState }) {
	const c = STATE_COLOR[state];
	return (
		<svg
			width={14}
			height={14}
			viewBox="0 0 14 14"
			fill="none"
			aria-hidden="true"
			className="glyph"
		>
			{state === "done" ? (
				<>
					<circle cx="7" cy="7" r="6.75" fill={c} />
					<path
						d="m4.4 7.2 1.8 1.8 3.5-3.6"
						stroke="var(--surface)"
						strokeWidth="1.5"
						strokeLinecap="round"
						strokeLinejoin="round"
					/>
				</>
			) : (
				<>
					<circle cx="7" cy="7" r="6" stroke={c} strokeWidth="1.5" />
					{state === "triage" && <circle cx="7" cy="7" r="2.25" fill={c} />}
					{state === "in_progress" && (
						<path d="M7 3.5a3.5 3.5 0 0 1 0 7z" fill={c} />
					)}
					{state === "in_review" && (
						<path d="M7 3.5a3.5 3.5 0 1 1-3.5 3.5H7z" fill={c} />
					)}
				</>
			)}
		</svg>
	);
}

/** A state as its glyph and its word. */
export function State({ state, lang }: { state: IssueState; lang: Lang }) {
	return (
		<span className="state">
			<StateGlyph state={state} />
			{STATE_WORDS[lang][state]}
		</span>
	);
}

/** No priority (three dashes) or Urgent (the red square). */
export function Priority({ urgent }: { urgent: boolean }) {
	return urgent ? (
		<svg
			width="14"
			height="14"
			viewBox="0 0 14 14"
			aria-hidden="true"
			style={{ color: "var(--negative)", flex: "none" }}
		>
			<rect width="14" height="14" rx="3" fill="currentColor" />
			<path
				d="M7 3.5v4.2"
				stroke="var(--surface)"
				strokeWidth="1.6"
				strokeLinecap="round"
			/>
			<circle cx="7" cy="10.2" r=".95" fill="var(--surface)" />
		</svg>
	) : (
		<svg
			width="14"
			height="14"
			viewBox="0 0 14 14"
			aria-hidden="true"
			style={{ color: "var(--muted)", flex: "none" }}
		>
			<path
				d="M2 7h2.2M5.9 7h2.2M9.8 7H12"
				stroke="currentColor"
				strokeWidth="1.5"
				strokeLinecap="round"
				opacity=".7"
			/>
		</svg>
	);
}

/** The dashboard's hue for a name (apps/web/src/shared/labels.ts). */
export const hueOf = (key: string) => {
	let hash = 0x811c9dc5;
	for (const char of key) {
		hash ^= char.charCodeAt(0);
		hash = Math.imul(hash, 0x01000193) >>> 0;
	}
	return hash % 360;
};

/** Two initials on the name's hue, or the robot of an agent. */
export function Face({
	name,
	size = 20,
	agent = false,
}: {
	name: string;
	size?: number;
	agent?: boolean;
}) {
	const box = { width: size, height: size };
	if (agent)
		return (
			<span className="face agent" style={box} aria-hidden="true">
				<BotIcon size={Math.round(size * 0.62)} />
			</span>
		);
	const letters = name
		.split(/\s+/)
		.map((w) => w[0])
		.join("")
		.slice(0, 2)
		.toUpperCase();
	return (
		<span
			className="face"
			aria-hidden="true"
			style={{
				...box,
				fontSize: Math.max(9, Math.round(size * 0.4)),
				background: `hsl(${hueOf(name)} var(--face-saturation) var(--face-lightness))`,
			}}
		>
			{letters}
		</span>
	);
}

export function Pill({
	tone,
	icon,
	children,
}: {
	tone: "neg" | "acc" | "neu" | "pos";
	icon?: ReactNode;
	children: ReactNode;
}) {
	return (
		<span className={`pill ${tone}`}>
			{icon}
			{children}
		</span>
	);
}
