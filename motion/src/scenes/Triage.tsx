import {
	BotIcon,
	BugIcon,
	ChartColumnIcon,
	CheckIcon,
	ChevronsUpDownIcon,
	CircleCheckIcon,
	ImageIcon,
	InboxIcon,
	LightbulbIcon,
	ListIcon,
	MaximizeIcon,
	MergeIcon,
	PlusIcon,
	SearchIcon,
	SettingsIcon,
	ShieldIcon,
	UsersIcon,
	XIcon,
} from "lucide-react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp, ease, progress, SPRING, springAt, useVertical } from "../anim";
import { BrandMark } from "../components/Brand";
import { Cursor } from "../components/Cursor";
import { Face, Kbd, PriorityIcon } from "../components/Glyphs";
import { Eyebrow, KineticText, Subline } from "../components/Kinetic";
import { Scene, Split, Tilt } from "../components/Scene";
import { ShopPage } from "../components/Shop";
import { type Copy, useCopy } from "../i18n";
import { dark, fonts, light } from "../theme";

const W = 1600;
const H = 900;
const SIDEBAR = 228;
const TOP = 48;
const SHEET = { x: SIDEBAR, y: TOP, w: W - SIDEBAR - 8, h: H - TOP - 8 };
const QUEUE_W = 384;
const DETAIL_X = SHEET.x + QUEUE_W;
const ROW_H = 64;
const LIST_Y = TOP + 92;
const ASIDE_X = W - 8 - 24 - 300;

const T = {
	newRow: 26,
	select: 52,
	prioClick: 92,
	prioPick: 112,
	assignClick: 134,
	assignPick: 154,
	keyA: 180,
	agent: 206,
};

type Item = {
	n: number;
	who: string;
	when: string;
	title: string;
	type: "bug" | "feature";
	signals?: string;
	shot?: boolean;
};
const newItem = (copy: Copy): Item => ({
	n: 42,
	who: "Marie Dupont",
	when: "now",
	title: copy.report,
	type: "bug",
	signals: "1 error · 1 failed",
	shot: true,
});
const others = (copy: Copy): Item[] => [
	{
		n: 41,
		who: "Thomas Roux",
		when: "2 h",
		title: copy.triage.csv,
		type: "bug",
		signals: "1 failed",
	},
	{
		n: 39,
		who: "Inès Benali",
		when: "Yesterday",
		title: copy.triage.duplicate,
		type: "feature",
	},
];

const NavItem: React.FC<{
	icon: typeof InboxIcon;
	label: string;
	active?: boolean;
	count?: number;
}> = ({ icon: Icon, label, active, count }) => (
	<div
		style={{
			height: 32,
			display: "flex",
			alignItems: "center",
			gap: 10,
			padding: "0 8px",
			borderRadius: 6,
			background: active ? dark.active : "transparent",
			color: active ? dark.text : dark.muted,
		}}
	>
		<Icon size={16} />
		<span style={{ flex: 1 }}>{label}</span>
		{count !== undefined && count > 0 && (
			<span
				style={{
					background: dark.surface,
					color: dark.text,
					borderRadius: 99,
					padding: "0 6px",
					fontSize: 12,
					fontWeight: 500,
					fontVariantNumeric: "tabular-nums",
				}}
			>
				{count}
			</span>
		)}
	</div>
);

const Sidebar: React.FC<{ count: number }> = ({ count }) => (
	<div
		style={{
			position: "absolute",
			left: 0,
			top: 0,
			width: SIDEBAR,
			height: H,
			padding: 12,
			display: "flex",
			flexDirection: "column",
			gap: 20,
		}}
	>
		<div
			style={{
				display: "flex",
				alignItems: "center",
				justifyContent: "space-between",
				padding: "4px 4px 0",
			}}
		>
			<span
				style={{
					display: "flex",
					alignItems: "center",
					gap: 8,
					fontWeight: 600,
				}}
			>
				<BrandMark size={20} holeColor={dark.ground} />
				Tattle
			</span>
			<PlusIcon size={16} color={dark.muted} />
		</div>
		<div
			style={{
				height: 40,
				display: "flex",
				alignItems: "center",
				gap: 10,
				padding: "0 10px",
				borderRadius: 6,
				border: `1px solid ${dark.border}`,
				background: dark.surface,
			}}
		>
			<span
				style={{
					width: 24,
					height: 24,
					borderRadius: 6,
					background: dark.text,
					color: dark.surface,
					display: "grid",
					placeItems: "center",
					fontSize: 12,
					fontWeight: 600,
				}}
			>
				L
			</span>
			<span style={{ flex: 1, lineHeight: 1.2 }}>
				<span style={{ display: "block", fontWeight: 500 }}>Lune</span>
				<span style={{ display: "block", fontSize: 12, color: dark.muted }}>
					Lune Studio
				</span>
			</span>
			<ChevronsUpDownIcon size={16} color={dark.muted} />
		</div>
		<div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
			<NavItem icon={InboxIcon} label="Triage" active count={count} />
			<NavItem icon={ListIcon} label="Issues" />
			<NavItem icon={LightbulbIcon} label="Feature requests" />
			<NavItem icon={ChartColumnIcon} label="Overview" />
			<NavItem icon={SettingsIcon} label="Project settings" />
		</div>
		<div
			style={{
				marginTop: "auto",
				display: "flex",
				flexDirection: "column",
				gap: 2,
			}}
		>
			<NavItem icon={UsersIcon} label="Members" />
			<NavItem icon={BotIcon} label="Agents & API" />
			<NavItem icon={ShieldIcon} label="Privacy" />
			<div
				style={{
					height: 40,
					display: "flex",
					alignItems: "center",
					gap: 10,
					padding: "0 8px",
				}}
			>
				<Face name="Camille Laurent" size={22} />
				<span style={{ lineHeight: 1.2 }}>
					<span style={{ display: "block", fontWeight: 500 }}>
						Camille Laurent
					</span>
					<span style={{ display: "block", fontSize: 12, color: dark.muted }}>
						camille@lune.example
					</span>
				</span>
			</div>
		</div>
	</div>
);

const Row: React.FC<{ item: Item; selected?: boolean; glow?: number }> = ({
	item,
	selected,
	glow = 0,
}) => (
	<div
		style={{
			position: "relative",
			height: ROW_H - 4,
			display: "grid",
			gridTemplateColumns: "20px minmax(0,1fr) auto",
			columnGap: 12,
			rowGap: 2,
			padding: "9px 12px",
			borderRadius: 6,
			background: selected
				? dark.active
				: glow > 0
					? `rgba(79,179,200,${0.12 * glow})`
					: "transparent",
			boxShadow:
				glow > 0 ? `inset 0 0 0 1px rgba(79,179,200,${0.4 * glow})` : undefined,
			alignContent: "start",
		}}
	>
		{selected && (
			<span
				style={{
					position: "absolute",
					left: 0,
					top: 8,
					bottom: 8,
					width: 2,
					borderRadius: 2,
					background: dark.accent,
				}}
			/>
		)}
		<span style={{ gridRow: "span 2", marginTop: 2 }}>
			<Face name={item.who} size={20} />
		</span>
		<span style={{ fontWeight: 600, overflow: "hidden", whiteSpace: "nowrap" }}>
			{item.who}
		</span>
		<span style={{ fontSize: 12, color: dark.muted }}>{item.when}</span>
		<span
			style={{
				color: "rgba(242,242,243,0.8)",
				overflow: "hidden",
				whiteSpace: "nowrap",
				textOverflow: "ellipsis",
			}}
		>
			{item.title}
		</span>
		<span
			style={{
				display: "flex",
				alignItems: "center",
				gap: 6,
				color: dark.muted,
			}}
		>
			{item.shot && <ImageIcon size={14} />}
			{item.type === "bug" ? (
				<BugIcon size={14} />
			) : (
				<LightbulbIcon size={14} />
			)}
		</span>
		{item.signals && (
			<span style={{ gridColumn: 2, fontSize: 12, color: dark.negative }}>
				{item.signals}
			</span>
		)}
	</div>
);

const Button: React.FC<{
	children: React.ReactNode;
	variant: "primary" | "outline" | "ghost";
	pressed?: boolean;
}> = ({ children, variant, pressed }) => (
	<span
		style={{
			height: 32,
			display: "inline-flex",
			alignItems: "center",
			gap: 8,
			padding: "0 12px",
			borderRadius: 6,
			fontWeight: 500,
			background:
				variant === "primary"
					? dark.primary
					: variant === "outline"
						? dark.surface
						: "transparent",
			color: variant === "primary" ? dark.primaryInk : dark.text,
			border:
				variant === "outline"
					? `1px solid ${dark.border}`
					: "1px solid transparent",
			transform: pressed ? "scale(0.95)" : undefined,
			boxShadow: pressed ? "0 0 0 4px rgba(242,242,243,0.18)" : undefined,
		}}
	>
		{children}
	</span>
);

const Picker: React.FC<{
	icon: React.ReactNode;
	label: string;
	hover?: boolean;
}> = ({ icon, label, hover }) => (
	<div
		style={{
			height: 32,
			marginLeft: -8,
			padding: "0 8px",
			display: "flex",
			alignItems: "center",
			gap: 10,
			borderRadius: 6,
			background: hover ? dark.raised : "transparent",
		}}
	>
		{icon}
		<span>{label}</span>
	</div>
);

const Popover: React.FC<{
	x: number;
	y: number;
	items: Array<{ icon: React.ReactNode; label: string }>;
	hover: number;
	t: number;
}> = ({ x, y, items, hover, t }) => (
	<div
		style={{
			position: "absolute",
			left: x,
			top: y,
			width: 230,
			padding: 4,
			background: dark.surface,
			border: `1px solid ${dark.border}`,
			borderRadius: 8,
			boxShadow: "0 20px 50px -10px rgba(0,0,0,0.8)",
			opacity: t,
			transform: `translateY(${(1 - t) * -6}px) scale(${0.97 + 0.03 * t})`,
			transformOrigin: "top left",
			zIndex: 20,
		}}
	>
		{items.map((it, i) => (
			<div
				key={it.label}
				style={{
					height: 32,
					display: "flex",
					alignItems: "center",
					gap: 10,
					padding: "0 8px",
					borderRadius: 5,
					background: i === hover ? dark.active : "transparent",
				}}
			>
				{it.icon}
				{it.label}
			</div>
		))}
	</div>
);

const Detail: React.FC<{
	frame: number;
	fps: number;
	item: Item;
	priority: number;
	assignee: string | null;
	pressed: boolean;
	index: number;
	total: number;
}> = ({ frame, fps, item, priority, assignee, pressed, index, total }) => {
	const copy = useCopy();
	const s = (d: number) => springAt(frame, fps, d, SPRING.soft);
	const stag = (d: number) => ({
		opacity: s(d),
		transform: `translateY(${(1 - s(d)) * 12}px)`,
	});
	const base = item.n === 42 ? T.select + 2 : T.keyA + 10;
	return (
		<div
			style={{
				position: "absolute",
				left: DETAIL_X,
				top: TOP,
				right: 8,
				bottom: 8,
			}}
		>
			<div
				style={{
					height: 56,
					borderBottom: `1px solid ${dark.border}`,
					display: "flex",
					alignItems: "center",
					gap: 8,
					padding: "0 24px",
					...stag(base),
				}}
			>
				<span
					style={{ fontFamily: fonts.mono, fontSize: 12, color: dark.muted }}
				>
					#{item.n}
				</span>
				<span style={{ fontSize: 12, color: dark.muted }}>
					{index} of {total}
				</span>
				<span
					style={{
						marginLeft: "auto",
						display: "flex",
						gap: 8,
						alignItems: "center",
					}}
				>
					<Button variant="primary" pressed={pressed}>
						<CheckIcon size={16} /> Accept
						<Kbd
							style={{
								background: "rgba(0,0,0,0.08)",
								borderColor: "rgba(0,0,0,0.2)",
								color: dark.primaryInk,
							}}
						>
							A
						</Kbd>
					</Button>
					<Button variant="outline">
						<MergeIcon size={16} /> Merge <Kbd>M</Kbd>
					</Button>
					<Button variant="ghost">
						<XIcon size={16} /> Decline <Kbd>X</Kbd>
					</Button>
					<Button variant="ghost">
						<MaximizeIcon size={16} />
					</Button>
				</span>
			</div>
			<div
				style={{
					position: "absolute",
					left: 24,
					top: 80,
					width: ASIDE_X - DETAIL_X - 48,
				}}
			>
				<div
					style={{
						fontSize: 20,
						lineHeight: "28px",
						fontWeight: 600,
						...stag(base + 3),
					}}
				>
					{item.title}
				</div>
				<div
					style={{
						fontSize: 15,
						lineHeight: "24px",
						marginTop: 8,
						...stag(base + 6),
					}}
				>
					{item.n === 42 ? copy.detail : copy.triage.csvDetail}
				</div>
				{item.shot && (
					<div
						style={{
							marginTop: 20,
							height: 300,
							borderRadius: 8,
							border: `1px solid ${dark.border}`,
							overflow: "hidden",
							position: "relative",
							...stag(base + 9),
						}}
					>
						<div
							style={{
								position: "absolute",
								width: 1180,
								height: 716,
								transform: `scale(${(ASIDE_X - DETAIL_X - 48) / 1180})`,
								transformOrigin: "top left",
							}}
						>
							<ShopPage />
							<div
								style={{
									position: "absolute",
									left: 1180 - 30 - 360,
									top: 12,
									width: 370,
									height: 90,
									border: `5px solid ${light.danger}`,
									borderRadius: 12,
								}}
							/>
						</div>
					</div>
				)}
				{item.shot && (
					<div style={{ marginTop: 20, ...stag(base + 12) }}>
						<div
							style={{
								display: "flex",
								gap: 22,
								borderBottom: `1px solid ${dark.border}`,
								fontSize: 13.5,
							}}
						>
							{[
								["Steps", "4"],
								["Console", "1"],
								["Network", "1"],
								["Device", ""],
								["Account", ""],
							].map(([l, c], i) => (
								<span
									key={l}
									style={{
										padding: "0 0 8px",
										borderBottom:
											i === 0
												? `2px solid ${dark.accent}`
												: "2px solid transparent",
										color: i === 0 ? dark.text : dark.muted,
										fontWeight: i === 0 ? 500 : 400,
									}}
								>
									{l} {c && <span style={{ color: dark.muted }}>{c}</span>}
								</span>
							))}
						</div>
						{[
							["14:02:07", "navigate", copy.url.cartPath, false],
							["14:02:15", "click", copy.clickPay, false],
							["14:02:16", "failed", "POST /api/checkout 500", true],
							[
								"14:02:16",
								"error",
								"TypeError: Cannot read properties of undefined",
								true,
							],
						].map(([t, k, m, bad]) => (
							<div
								key={`${t}${k}`}
								style={{
									display: "grid",
									gridTemplateColumns: "64px 64px 1fr",
									gap: 8,
									padding: "5px 0",
									borderBottom: `1px solid ${dark.rule}`,
									fontFamily: fonts.mono,
									fontSize: 12.5,
									color: bad ? dark.negative : dark.text,
								}}
							>
								<span style={{ color: dark.muted }}>{t}</span>
								<span style={{ color: bad ? dark.negative : dark.muted }}>
									{k}
								</span>
								<span>{m}</span>
							</div>
						))}
					</div>
				)}
			</div>
			<div
				style={{
					position: "absolute",
					left: ASIDE_X - DETAIL_X,
					top: 80,
					width: 300,
					bottom: 24,
					borderLeft: `1px solid ${dark.border}`,
					paddingLeft: 24,
					...stag(base + 8),
				}}
			>
				<div style={{ fontSize: 12, color: dark.muted, marginBottom: 4 }}>
					Set before accepting
				</div>
				<Picker
					icon={<PriorityIcon priority={priority} />}
					label={["No priority", "Urgent", "High", "Medium", "Low"][priority]}
					hover={frame > T.prioClick - 8 && frame < T.prioClick + 2}
				/>
				<Picker
					icon={
						assignee ? (
							<Face name={assignee} size={16} />
						) : (
							<span
								style={{
									width: 16,
									height: 16,
									borderRadius: 8,
									border: `1.5px dashed ${dark.muted}`,
								}}
							/>
						)
					}
					label={assignee ?? "Unassigned"}
					hover={frame > T.assignClick - 8 && frame < T.assignClick + 2}
				/>
				<div
					style={{
						marginTop: 24,
						display: "flex",
						flexDirection: "column",
						gap: 10,
						fontSize: 13.5,
					}}
				>
					{(item.n === 42
						? [
								["Page", copy.url.cart],
								["Browser", "Chrome 131"],
								["System", "macOS 15"],
								["Release", "1.4.2"],
								["Sent", "just now"],
							]
						: [
								["Page", copy.url.account],
								["Browser", "Safari 18"],
								["Release", "1.4.2"],
								["Sent", "2 hours ago"],
							]
					).map(([k, v]) => (
						<div
							key={k}
							style={{ display: "flex", justifyContent: "space-between" }}
						>
							<span style={{ color: dark.muted }}>{k}</span>
							<span>{v}</span>
						</div>
					))}
				</div>
			</div>
		</div>
	);
};

const Toast: React.FC<{ t: number }> = ({ t }) => (
	<div
		style={{
			position: "absolute",
			right: 32,
			bottom: 32,
			display: "flex",
			alignItems: "center",
			gap: 10,
			padding: "12px 16px",
			background: dark.raised,
			border: `1px solid ${dark.border}`,
			borderRadius: 8,
			boxShadow: "0 16px 40px -10px rgba(0,0,0,0.7)",
			opacity: t,
			transform: `translateY(${(1 - t) * 24}px)`,
			fontWeight: 500,
			zIndex: 30,
		}}
	>
		<CircleCheckIcon size={18} color={dark.positive} />
		#42 accepted into Backlog
	</div>
);

/** An agent working the queue through the MCP server's tools. */
const AgentCard: React.FC<{ frame: number; fps: number }> = ({
	frame,
	fps,
}) => {
	const s = springAt(frame, fps, T.agent, SPRING.snappy);
	const lines = [
		["list_issues", '{ status: ["triage"] }'],
		["get_report", "#41"],
		["update_issue", "#41 priority: 2"],
	];
	return (
		<div
			style={{
				position: "absolute",
				left: SIDEBAR + 40,
				bottom: 40,
				width: 470,
				padding: 18,
				borderRadius: 14,
				background: "rgba(17,41,47,0.92)",
				border: "1px solid rgba(79,179,200,0.35)",
				boxShadow:
					"0 30px 80px -20px rgba(0,0,0,0.9), 0 0 50px -10px rgba(79,179,200,0.35)",
				backdropFilter: "blur(10px)",
				opacity: s,
				transform: `translateY(${(1 - s) * 40}px) scale(${0.94 + 0.06 * s})`,
				zIndex: 40,
			}}
		>
			<div
				style={{
					display: "flex",
					alignItems: "center",
					gap: 10,
					marginBottom: 12,
				}}
			>
				<span
					style={{
						width: 26,
						height: 26,
						borderRadius: 13,
						background: dark.accentSoft,
						border: "1px solid rgba(79,179,200,0.4)",
						display: "grid",
						placeItems: "center",
						color: dark.accent,
					}}
				>
					<BotIcon size={16} />
				</span>
				<span style={{ fontWeight: 600 }}>triage-bot</span>
				<span
					style={{
						marginLeft: "auto",
						fontFamily: fonts.mono,
						fontSize: 12,
						color: dark.accent,
						border: "1px solid rgba(79,179,200,0.4)",
						borderRadius: 99,
						padding: "2px 8px",
					}}
				>
					MCP
				</span>
			</div>
			{lines.map(([tool, args], i) => {
				const li = progress(frame, T.agent + 10 + i * 12, 10, ease);
				return (
					<div
						key={tool}
						style={{
							fontFamily: fonts.mono,
							fontSize: 14,
							padding: "4px 0",
							opacity: li,
							transform: `translateX(${(1 - li) * -10}px)`,
							display: "flex",
							gap: 10,
						}}
					>
						<span style={{ color: dark.positive }}>✓</span>
						<span style={{ color: dark.accent }}>{tool}</span>
						<span style={{ color: dark.muted }}>{args}</span>
					</div>
				);
			})}
		</div>
	);
};

const KeyCap: React.FC<{ frame: number }> = ({ frame }) => {
	const vis = interpolate(
		frame,
		[T.keyA - 14, T.keyA - 6, T.keyA + 20, T.keyA + 30],
		[0, 1, 1, 0],
		clamp,
	);
	const press = interpolate(
		frame,
		[T.keyA - 2, T.keyA, T.keyA + 5],
		[0, 1, 0],
		clamp,
	);
	if (vis <= 0) return null;
	return (
		<div
			style={{
				position: "absolute",
				left: DETAIL_X + 300,
				top: 560,
				width: 150,
				height: 150,
				opacity: vis,
				transform: `translateY(${(1 - vis) * 20 + press * 8}px)`,
				zIndex: 50,
			}}
		>
			<div
				style={{
					position: "absolute",
					inset: 0,
					top: 14 - press * 10,
					borderRadius: 26,
					background: "#0a0a0b",
				}}
			/>
			<div
				style={{
					position: "absolute",
					left: 0,
					right: 0,
					top: press * 8,
					height: 136,
					borderRadius: 26,
					background: "linear-gradient(180deg, #2c2c30, #1d1d20)",
					border: "1px solid rgba(255,255,255,0.12)",
					boxShadow: `0 30px 60px -10px rgba(0,0,0,0.8), 0 0 ${40 * press}px rgba(79,179,200,0.6)`,
					display: "grid",
					placeItems: "center",
					fontSize: 64,
					fontWeight: 500,
					color: dark.text,
				}}
			>
				A
			</div>
		</div>
	);
};

const Stage: React.FC = () => {
	const copy = useCopy();
	const NEW = newItem(copy);
	const OTHERS = others(copy);
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const insert = springAt(frame, fps, T.newRow, SPRING.snappy);
	const accepted = frame >= T.keyA + 2;
	const exit = springAt(frame, fps, T.keyA + 2, SPRING.soft);
	const selected = frame >= T.select;
	const count = frame < T.newRow ? 2 : accepted && exit > 0.5 ? 2 : 3;
	const glow = interpolate(
		frame,
		[T.newRow, T.newRow + 10, T.select + 20],
		[0, 1, 0],
		clamp,
	);
	const priority = frame >= T.prioPick ? 1 : 0;
	const assignee = frame >= T.assignPick ? "Camille Laurent" : null;
	const prioOpen = frame >= T.prioClick && frame < T.prioPick + 4;
	const assignOpen = frame >= T.assignClick && frame < T.assignPick + 4;
	const detailOut = progress(frame, T.keyA + 2, 8);
	const toast = interpolate(
		frame,
		[T.keyA + 4, T.keyA + 14, 268, 278],
		[0, 1, 1, 0],
		clamp,
	);
	const queueTitleY = TOP + 20;
	// The new row pushes the others down, then leaves once accepted.
	const newRowH = ROW_H * insert * (1 - exit);
	const prioRowY = TOP + 80 + 20;
	const assignRowY = prioRowY + 32;
	const points = [
		{ f: 0, x: 900, y: 820 },
		{ f: T.select - 14, x: 900, y: 820 },
		{ f: T.select - 2, x: SHEET.x + 210, y: LIST_Y + 34 },
		{ f: T.select + 14, x: SHEET.x + 230, y: LIST_Y + 40 },
		{ f: T.prioClick - 2, x: ASIDE_X + 70, y: prioRowY + 16 },
		{ f: T.prioClick + 6, x: ASIDE_X + 76, y: prioRowY + 22 },
		{ f: T.prioPick - 2, x: ASIDE_X + 70, y: prioRowY + 36 + 4 + 32 + 16 },
		{ f: T.assignClick - 2, x: ASIDE_X + 90, y: assignRowY + 16 },
		{ f: T.assignClick + 6, x: ASIDE_X + 96, y: assignRowY + 22 },
		{ f: T.assignPick - 2, x: ASIDE_X + 90, y: assignRowY + 36 + 4 + 32 + 16 },
		{ f: T.keyA - 10, x: ASIDE_X + 160, y: assignRowY + 160 },
	];
	const hoverIdx = (open: number, pick: number) =>
		frame >= pick - 8 ? 1 : frame >= open + 4 ? 0 : -1;
	return (
		<div
			style={{
				position: "relative",
				width: W,
				height: H,
				background: dark.ground,
				borderRadius: 18,
				overflow: "hidden",
				border: "1px solid rgba(255,255,255,0.08)",
				boxShadow:
					"0 60px 140px -30px rgba(0,0,0,0.95), 0 0 100px -30px rgba(79,179,200,0.3)",
				color: dark.text,
				fontSize: 14,
				lineHeight: "20px",
			}}
		>
			<Sidebar count={count} />
			{/* top bar: search centred on the sheet */}
			<div
				style={{
					position: "absolute",
					left: SHEET.x,
					right: 16,
					top: 8,
					height: 32,
					display: "flex",
					justifyContent: "center",
				}}
			>
				<div
					style={{
						width: 548,
						height: 32,
						display: "flex",
						alignItems: "center",
						gap: 8,
						padding: "0 12px",
						borderRadius: 6,
						border: `1px solid ${dark.border}`,
						background: dark.surface,
						color: dark.muted,
					}}
				>
					<SearchIcon size={16} />
					<span style={{ flex: 1 }}>Search issues or jump to…</span>
					<Kbd>⌘K</Kbd>
				</div>
			</div>
			{/* sheet */}
			<div
				style={{
					position: "absolute",
					left: SHEET.x,
					top: SHEET.y,
					width: SHEET.w,
					height: SHEET.h,
					background: dark.surface,
					border: `1px solid ${dark.border}`,
					borderRadius: 16,
				}}
			/>
			<div
				style={{
					position: "absolute",
					left: SHEET.x + QUEUE_W,
					top: SHEET.y,
					height: SHEET.h,
					width: 1,
					background: dark.border,
				}}
			/>
			{/* queue */}
			<div
				style={{ position: "absolute", left: SHEET.x + 20, top: queueTitleY }}
			>
				<div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
					<span
						style={{
							fontSize: 22,
							lineHeight: "28px",
							fontWeight: 600,
							letterSpacing: "-0.01em",
						}}
					>
						Triage
					</span>
					<span
						style={{
							fontSize: 16,
							color: dark.muted,
							fontVariantNumeric: "tabular-nums",
						}}
					>
						{count}
					</span>
				</div>
				<div style={{ color: dark.muted, marginTop: 4 }}>
					{count === 3
						? "2 of 3 came with console errors or failed requests."
						: "1 of 2 came with console errors or failed requests."}
				</div>
			</div>
			<div
				style={{
					position: "absolute",
					left: SHEET.x + 8,
					top: LIST_Y,
					width: QUEUE_W - 16,
				}}
			>
				<div
					style={{
						height: newRowH,
						overflow: "hidden",
						opacity: insert * (1 - exit),
					}}
				>
					<div style={{ transform: `translateX(${exit * -40}px)` }}>
						<Row item={NEW} selected={selected && !accepted} glow={glow} />
					</div>
				</div>
				{OTHERS.map((it, i) => (
					<div key={it.n} style={{ height: ROW_H }}>
						<Row item={it} selected={accepted && i === 0} />
					</div>
				))}
			</div>
			<div
				style={{
					position: "absolute",
					left: SHEET.x,
					width: QUEUE_W,
					bottom: 8,
					height: 41,
					borderTop: `1px solid ${dark.border}`,
					display: "flex",
					alignItems: "center",
					gap: 12,
					padding: "0 20px",
					fontSize: 12,
					color: dark.muted,
				}}
			>
				<span>
					<Kbd>J</Kbd> <Kbd>K</Kbd> move
				</span>
				<span>
					<Kbd>A</Kbd> accept
				</span>
				<span>
					<Kbd>M</Kbd> merge
				</span>
				<span>
					<Kbd>X</Kbd> decline
				</span>
			</div>
			{/* detail */}
			{selected && (
				<div
					style={{ opacity: 1 - detailOut, filter: `blur(${detailOut * 6}px)` }}
				>
					{detailOut < 1 && (
						<Detail
							frame={frame}
							fps={fps}
							item={NEW}
							priority={priority}
							assignee={assignee}
							pressed={frame >= T.keyA - 1 && frame < T.keyA + 5}
							index={1}
							total={3}
						/>
					)}
				</div>
			)}
			{accepted && (
				<Detail
					frame={frame}
					fps={fps}
					item={OTHERS[0]}
					priority={0}
					assignee={null}
					pressed={false}
					index={1}
					total={2}
				/>
			)}
			{!selected && (
				<div
					style={{
						position: "absolute",
						left: DETAIL_X,
						right: 8,
						top: TOP + 360,
						textAlign: "center",
						color: dark.muted,
					}}
				>
					Pick a report to decide on it.
				</div>
			)}
			{prioOpen && (
				<Popover
					x={ASIDE_X - 8}
					y={prioRowY + 36}
					t={
						progress(frame, T.prioClick, 6) *
						(1 - progress(frame, T.prioPick + 1, 3))
					}
					hover={hoverIdx(T.prioClick, T.prioPick)}
					items={[0, 1, 2, 3, 4].map((p) => ({
						icon: <PriorityIcon priority={p} />,
						label: ["No priority", "Urgent", "High", "Medium", "Low"][p],
					}))}
				/>
			)}
			{assignOpen && (
				<Popover
					x={ASIDE_X - 8}
					y={assignRowY + 36}
					t={
						progress(frame, T.assignClick, 6) *
						(1 - progress(frame, T.assignPick + 1, 3))
					}
					hover={hoverIdx(T.assignClick, T.assignPick)}
					items={[
						{
							icon: (
								<span
									style={{
										width: 16,
										height: 16,
										borderRadius: 8,
										border: `1.5px dashed ${dark.muted}`,
									}}
								/>
							),
							label: "Unassigned",
						},
						{
							icon: <Face name="Camille Laurent" size={16} />,
							label: "Camille Laurent",
						},
						{ icon: <Face name="Hugo Petit" size={16} />, label: "Hugo Petit" },
						{
							icon: (
								<span
									style={{
										width: 16,
										height: 16,
										borderRadius: 8,
										background: dark.accentSoft,
										color: dark.accent,
										display: "grid",
										placeItems: "center",
									}}
								>
									<BotIcon size={11} />
								</span>
							),
							label: "triage-bot",
						},
					]}
				/>
			)}
			<KeyCap frame={frame} />
			<Toast t={toast} />
			<AgentCard frame={frame} fps={fps} />
			<Cursor
				points={points}
				clicks={[
					T.select,
					T.prioClick,
					T.prioPick,
					T.assignClick,
					T.assignPick,
				]}
				show={[T.select - 16, T.keyA + 6]}
			/>
		</div>
	);
};

export const Triage: React.FC = () => {
	const t = useCopy().triage;
	const vertical = useVertical();
	const frame = useCurrentFrame();
	const swap = progress(frame, T.agent - 6, 12);
	return (
		<Scene>
			<Split
				mode="top"
				pan={{
					scale: 1.1,
					keys: [
						[0, 420],
						[62, 420],
						[84, 1300],
						[168, 1300],
						[184, 900],
						[204, 560],
					],
				}}
				stageW={W}
				stageH={H}
				caption={
					<div
						style={{
							display: "flex",
							flexDirection: "column",
							alignItems: vertical ? "flex-start" : "center",
							gap: vertical ? 28 : 16,
						}}
					>
						<Eyebrow
							index="03"
							label={t.eyebrow}
							delay={2}
							size={vertical ? 26 : 20}
						/>
						<KineticText
							text={t.title}
							delay={6}
							size={vertical ? 84 : 64}
							align={vertical ? "left" : "center"}
							maxWidth={vertical ? 940 : 1600}
						/>
						<div
							style={{
								position: "relative",
								alignSelf: "stretch",
								height: vertical ? 100 : 40,
							}}
						>
							<div
								style={{ position: "absolute", inset: 0, opacity: 1 - swap }}
							>
								<Subline
									text={t.sub}
									delay={20}
									size={vertical ? 34 : 26}
									align={vertical ? "left" : "center"}
								/>
							</div>
							<div
								style={{
									position: "absolute",
									inset: 0,
									opacity: swap,
									transform: `translateY(${(1 - swap) * 12}px)`,
								}}
							>
								<Subline
									text={t.agent}
									delay={T.agent - 6}
									size={vertical ? 34 : 26}
									align={vertical ? "left" : "center"}
									color={dark.accent}
								/>
							</div>
						</div>
					</div>
				}
				stage={
					<Tilt delay={0} from={{ rx: 18, ry: 0, z: -300 }}>
						<Stage />
					</Tilt>
				}
			/>
		</Scene>
	);
};
