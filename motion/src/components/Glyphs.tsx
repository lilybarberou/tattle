import { dark } from "../theme";

// Status and priority glyphs, redrawn from apps/web/src/components/issue-meta.tsx.

export type Status =
	| "triage"
	| "backlog"
	| "in_review"
	| "done"
	| "in_progress";

const STATUS_COLOR: Record<Status, string> = {
	triage: dark.stateTriage,
	backlog: dark.stateOpen,
	in_progress: dark.stateProgress,
	in_review: dark.stateReview,
	done: dark.stateDone,
};

export const StatusIcon: React.FC<{
	status: Status;
	size?: number;
	surface?: string;
}> = ({ status, size = 14, surface = dark.surface }) => {
	const c = STATUS_COLOR[status];
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 14 14"
			fill="none"
			style={{ flexShrink: 0 }}
		>
			{status === "triage" && (
				<>
					<circle cx="7" cy="7" r="6" stroke={c} strokeWidth="1.5" />
					<circle cx="7" cy="7" r="2.25" fill={c} />
				</>
			)}
			{status === "backlog" && (
				<circle
					cx="7"
					cy="7"
					r="6"
					stroke={c}
					strokeWidth="1.5"
					strokeDasharray="2.2 1.8"
				/>
			)}
			{status === "in_progress" && (
				<>
					<circle cx="7" cy="7" r="6" stroke={c} strokeWidth="1.5" />
					<path d="M7 3.5a3.5 3.5 0 0 1 0 7z" fill={c} />
				</>
			)}
			{status === "in_review" && (
				<>
					<circle cx="7" cy="7" r="6" stroke={c} strokeWidth="1.5" />
					<path d="M7 3.5a3.5 3.5 0 1 1-3.5 3.5H7z" fill={c} />
				</>
			)}
			{status === "done" && (
				<>
					<circle cx="7" cy="7" r="6.75" fill={c} />
					<path
						d="m4.4 7.2 1.8 1.8 3.5-3.6"
						stroke={surface}
						strokeWidth="1.5"
						strokeLinecap="round"
						strokeLinejoin="round"
					/>
				</>
			)}
		</svg>
	);
};

export const PriorityIcon: React.FC<{
	priority: number;
	size?: number;
	surface?: string;
}> = ({ priority, size = 14, surface = dark.surface }) => {
	if (priority === 1)
		return (
			<svg
				aria-hidden="true"
				width={size}
				height={size}
				viewBox="0 0 14 14"
				style={{ flexShrink: 0 }}
			>
				<rect width="14" height="14" rx="3" fill={dark.negative} />
				<path
					d="M7 3.5v4.2"
					stroke={surface}
					strokeWidth="1.6"
					strokeLinecap="round"
				/>
				<circle cx="7" cy="10.2" r="0.95" fill={surface} />
			</svg>
		);
	if (!priority)
		return (
			<svg
				aria-hidden="true"
				width={size}
				height={size}
				viewBox="0 0 14 14"
				style={{ flexShrink: 0 }}
			>
				<path
					d="M2 7h2.2M5.9 7h2.2M9.8 7H12"
					stroke={dark.muted}
					strokeWidth="1.5"
					strokeLinecap="round"
					opacity="0.7"
				/>
			</svg>
		);
	const filled = 5 - priority;
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 14 14"
			style={{ flexShrink: 0 }}
		>
			{[0, 1, 2].map((bar) => (
				<rect
					key={bar}
					x={1.5 + bar * 4}
					y={9 - bar * 3}
					width="3"
					height={3.5 + bar * 3}
					rx="1"
					fill={dark.text}
					opacity={bar < filled ? 1 : 0.22}
				/>
			))}
		</svg>
	);
};

/** A stable hue per name (FNV-1a), as in the app. */
const hueOf = (key: string) => {
	let hash = 0x811c9dc5;
	for (const char of key) {
		hash ^= char.charCodeAt(0);
		hash = Math.imul(hash, 0x01000193) >>> 0;
	}
	return hash % 360;
};

export const Face: React.FC<{ name: string; size?: number }> = ({
	name,
	size = 20,
}) => (
	<span
		style={{
			width: size,
			height: size,
			borderRadius: "50%",
			display: "inline-flex",
			alignItems: "center",
			justifyContent: "center",
			flex: "none",
			fontWeight: 500,
			color: "#1f2328",
			fontSize: Math.max(10, Math.round(size * 0.48)),
			background: `hsl(${hueOf(name)} 60% 86%)`,
		}}
	>
		{name[0]?.toUpperCase()}
	</span>
);

export const Kbd: React.FC<{
	children: React.ReactNode;
	size?: number;
	style?: React.CSSProperties;
}> = ({ children, size = 11, style }) => (
	<span
		style={{
			display: "inline-flex",
			alignItems: "center",
			justifyContent: "center",
			height: size * 1.8,
			minWidth: size * 1.8,
			padding: "0 4px",
			borderRadius: 4,
			border: `1px solid ${dark.border}`,
			background: dark.surface,
			color: dark.muted,
			fontSize: size,
			fontWeight: 500,
			...style,
		}}
	>
		{children}
	</span>
);
