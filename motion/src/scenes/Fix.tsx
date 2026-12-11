import { BugIcon, GitMergeIcon, GitPullRequestIcon } from "lucide-react";
import {
	AbsoluteFill,
	interpolate,
	useCurrentFrame,
	useVideoConfig,
} from "remotion";
import { clamp, ease, progress, SPRING, springAt, useVertical } from "../anim";
import { StatusIcon } from "../components/Glyphs";
import { Eyebrow, KineticText, Subline } from "../components/Kinetic";
import { Scene } from "../components/Scene";
import { WIcon } from "../components/WidgetIcons";
import { useCopy } from "../i18n";
import { dark, fonts, light } from "../theme";

const T = {
	merged: 34,
	beam1: 42,
	done: 64,
	beam2: 80,
	fixed: 102,
	reply: 118,
};
const CARD_W = 520;
const MERGED = "#a371f7";
const OPEN = "#3fb950";

type Box = { x: number; y: number; w: number };
const LAYOUT = {
	landscape: {
		pr: { x: 90, y: 470, w: 540 },
		issue: { x: 690, y: 492, w: 540 },
		widget: { x: 1290, y: 466, w: 540 },
		beams: "h" as const,
	},
	portrait: {
		pr: { x: 150, y: 640, w: 780 },
		issue: { x: 150, y: 1040, w: 780 },
		widget: { x: 150, y: 1380, w: 780 },
		beams: "v" as const,
	},
};
const HEIGHTS = { pr: 210, issue: 186, widget: 232 };

const Card: React.FC<{
	box: Box;
	delay: number;
	children: React.ReactNode;
	lightCard?: boolean;
}> = ({ box, delay, children, lightCard }) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const s = springAt(frame, fps, delay, SPRING.snappy);
	const k = box.w / CARD_W;
	return (
		<div
			style={{
				position: "absolute",
				left: box.x,
				top: box.y,
				width: CARD_W,
				transform: `scale(${k}) translateY(${(1 - s) * 40}px)`,
				transformOrigin: "top left",
				opacity: s,
				filter: `blur(${(1 - s) * 10}px)`,
				background: lightCard ? light.bg : dark.surface,
				color: lightCard ? light.text : dark.text,
				border: `1px solid ${lightCard ? light.border : dark.border}`,
				borderRadius: 16,
				padding: 22,
				boxShadow: "0 40px 90px -30px rgba(0,0,0,0.9)",
			}}
		>
			{children}
		</div>
	);
};

const Pill: React.FC<{
	color: string;
	bg: string;
	children: React.ReactNode;
	pop?: number;
}> = ({ color, bg, children, pop = 0 }) => (
	<span
		style={{
			display: "inline-flex",
			alignItems: "center",
			gap: 6,
			padding: "4px 12px",
			borderRadius: 99,
			color,
			background: bg,
			fontWeight: 600,
			fontSize: 14,
			transform: `scale(${1 + pop * 0.12})`,
		}}
	>
		{children}
	</span>
);

const PrCard: React.FC<{ box: Box; frame: number }> = ({ box, frame }) => {
	const merged = frame >= T.merged;
	const pop = interpolate(
		frame,
		[T.merged, T.merged + 4, T.merged + 12],
		[0, 1, 0],
		clamp,
	);
	const c = merged ? MERGED : OPEN;
	return (
		<Card box={box} delay={4}>
			<div
				style={{
					display: "flex",
					alignItems: "center",
					gap: 10,
					color: dark.muted,
					fontSize: 14,
				}}
			>
				<span style={{ fontFamily: fonts.mono }}>lune/storefront</span>
				<span>·</span>
				<span style={{ fontFamily: fonts.mono }}>#318</span>
				<span
					style={{ marginLeft: "auto", fontFamily: fonts.mono, fontSize: 13 }}
				>
					GitHub
				</span>
			</div>
			<div
				style={{
					fontSize: 21,
					fontWeight: 600,
					marginTop: 12,
					letterSpacing: "-0.01em",
					lineHeight: 1.3,
				}}
			>
				Fix checkout total when the cart has a discount
			</div>
			<div
				style={{
					marginTop: 14,
					padding: "10px 14px",
					borderRadius: 10,
					background: dark.raised,
					border: `1px solid ${dark.border}`,
					fontFamily: fonts.mono,
					fontSize: 15,
					color: dark.muted,
				}}
			>
				Handle empty discounts.{" "}
				<span
					style={{
						color: dark.accent,
						background: "rgba(79,179,200,0.12)",
						borderRadius: 4,
						padding: "1px 4px",
					}}
				>
					Fixes Tattle #42
				</span>
			</div>
			<div
				style={{
					display: "flex",
					alignItems: "center",
					gap: 12,
					marginTop: 16,
				}}
			>
				<Pill color="#fff" bg={c} pop={pop}>
					{merged ? (
						<GitMergeIcon size={16} />
					) : (
						<GitPullRequestIcon size={16} />
					)}
					{merged ? "Merged" : "Open"}
				</Pill>
				<span style={{ color: dark.muted, fontSize: 14 }}>
					{merged ? "into main" : "wants to merge into main"}
				</span>
			</div>
		</Card>
	);
};

const IssueCard: React.FC<{ box: Box; frame: number; fps: number }> = ({
	box,
	frame,
	fps,
}) => {
	const copy = useCopy();
	const done = frame >= T.done;
	const pop = springAt(frame, fps, T.done, SPRING.bouncy);
	const ring = progress(frame, T.done, 22);
	const act = springAt(frame, fps, T.done + 8, SPRING.soft);
	return (
		<Card box={box} delay={10}>
			<div
				style={{
					display: "flex",
					alignItems: "center",
					gap: 10,
					color: dark.muted,
					fontSize: 14,
				}}
			>
				<BugIcon size={15} />
				<span style={{ fontFamily: fonts.mono }}>#42</span>
				<span style={{ marginLeft: "auto" }}>Tattle</span>
			</div>
			<div
				style={{
					fontSize: 20,
					fontWeight: 600,
					marginTop: 12,
					lineHeight: 1.3,
				}}
			>
				{copy.report}
			</div>
			<div
				style={{
					display: "flex",
					alignItems: "center",
					gap: 10,
					marginTop: 16,
					fontSize: 16,
				}}
			>
				<span
					style={{
						position: "relative",
						width: 20,
						height: 20,
						display: "grid",
						placeItems: "center",
					}}
				>
					{done && (
						<span
							style={{
								position: "absolute",
								inset: 0,
								borderRadius: "50%",
								border: `2px solid ${dark.stateDone}`,
								transform: `scale(${1 + ring * 2})`,
								opacity: 1 - ring,
							}}
						/>
					)}
					<span
						style={{
							transform: `scale(${done ? 0.6 + 0.4 * pop : 1})`,
							display: "grid",
						}}
					>
						<StatusIcon status={done ? "done" : "in_review"} size={20} />
					</span>
				</span>
				<span style={{ fontWeight: 500 }}>{done ? "Done" : "In review"}</span>
			</div>
			<div
				style={{
					marginTop: 12,
					paddingTop: 12,
					borderTop: `1px solid ${dark.border}`,
					display: "flex",
					alignItems: "center",
					gap: 8,
					fontSize: 14,
					color: dark.muted,
					opacity: act,
					transform: `translateY(${(1 - act) * 8}px)`,
				}}
			>
				<GitMergeIcon size={15} color={dark.text} />
				<span>
					<span style={{ color: dark.text, fontWeight: 500 }}>GitHub</span>{" "}
					moved it to Done · just now
				</span>
			</div>
		</Card>
	);
};

const InboxCard: React.FC<{ box: Box; frame: number; fps: number }> = ({
	box,
	frame,
	fps,
}) => {
	const copy = useCopy();
	const t = copy.fix;
	const fixed = frame >= T.fixed;
	const pop = interpolate(
		frame,
		[T.fixed, T.fixed + 4, T.fixed + 12],
		[0, 1, 0],
		clamp,
	);
	const reply = springAt(frame, fps, T.reply, SPRING.snappy);
	const accent = light.accent;
	return (
		<Card box={box} delay={16} lightCard>
			<div
				style={{
					display: "flex",
					alignItems: "center",
					gap: 4,
					margin: "-6px -6px 10px -10px",
				}}
			>
				<span
					style={{
						width: 32,
						height: 32,
						display: "grid",
						placeItems: "center",
						color: light.muted,
					}}
				>
					<WIcon name="back" size={20} />
				</span>
				<span style={{ fontSize: 15, fontWeight: 650 }}>{t.myReports}</span>
				<span
					style={{
						marginLeft: "auto",
						width: 32,
						height: 32,
						display: "grid",
						placeItems: "center",
						color: light.muted,
					}}
				>
					<WIcon name="close" size={20} />
				</span>
			</div>
			<div
				style={{
					display: "flex",
					justifyContent: "space-between",
					gap: 10,
					alignItems: "flex-start",
				}}
			>
				<span style={{ fontWeight: 650, fontSize: 15 }}>{copy.report}</span>
				<span
					style={{
						flex: "none",
						padding: "2px 9px",
						borderRadius: 99,
						fontSize: 12.5,
						fontWeight: 600,
						background: fixed ? `${accent}24` : `${accent}24`,
						color: accent,
						transform: `scale(${1 + pop * 0.2})`,
					}}
				>
					{fixed ? t.fixed : t.inProgress}
				</span>
			</div>
			<div
				style={{
					display: "flex",
					flexDirection: "column",
					gap: 8,
					marginTop: 14,
					fontSize: 14,
				}}
			>
				<div
					style={{
						alignSelf: "flex-end",
						maxWidth: "88%",
						padding: "8px 11px",
						borderRadius: 10,
						background: "#e8f0f2",
					}}
				>
					<span
						style={{
							display: "block",
							fontSize: 11.5,
							color: light.muted,
							marginBottom: 2,
						}}
					>
						{t.you}
					</span>
					{copy.detail}
				</div>
				<div
					style={{
						alignSelf: "flex-start",
						maxWidth: "88%",
						padding: "8px 11px",
						borderRadius: 10,
						background: light.subtle,
						opacity: reply,
						transform: `translateY(${(1 - reply) * 14}px) scale(${0.96 + 0.04 * reply})`,
						transformOrigin: "bottom left",
					}}
				>
					<span
						style={{
							display: "block",
							fontSize: 11.5,
							color: light.muted,
							marginBottom: 2,
						}}
					>
						{t.team}
					</span>
					{t.reply}
				</div>
			</div>
		</Card>
	);
};

const Beam: React.FC<{
	from: [number, number];
	to: [number, number];
	start: number;
	frame: number;
	vertical: boolean;
}> = ({ from, to, start, frame, vertical }) => {
	const p = progress(frame, start, 18, ease);
	const [x1, y1] = from;
	const [x2, y2] = to;
	const d = vertical
		? `M${x1},${y1} C${x1},${(y1 + y2) / 2} ${x2},${(y1 + y2) / 2} ${x2},${y2}`
		: `M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}`;
	return (
		<g>
			<path
				d={d}
				stroke="rgba(79,179,200,0.25)"
				strokeWidth={2}
				fill="none"
				strokeDasharray="4 6"
			/>
			<path
				d={d}
				stroke="#4fb3c8"
				strokeWidth={2.5}
				fill="none"
				pathLength={1}
				strokeDasharray="1"
				strokeDashoffset={1 - p}
				strokeLinecap="round"
			/>
			{p > 0 && p < 1 && (
				<path
					d={d}
					stroke="#bff3fb"
					strokeWidth={6}
					fill="none"
					pathLength={1}
					strokeDasharray="0.05 1"
					strokeDashoffset={-(p - 0.05)}
					strokeLinecap="round"
					style={{ filter: "drop-shadow(0 0 6px #4fb3c8)" }}
				/>
			)}
		</g>
	);
};

export const Fix: React.FC = () => {
	const t = useCopy().fix;
	const frame = useCurrentFrame();
	const { fps, width, height } = useVideoConfig();
	const vertical = useVertical();
	const L = vertical ? LAYOUT.portrait : LAYOUT.landscape;
	const k = (b: Box) => b.w / CARD_W;
	const right = (b: Box, h: number): [number, number] => [
		b.x + b.w,
		b.y + (h * k(b)) / 2,
	];
	const left = (b: Box, h: number): [number, number] => [
		b.x,
		b.y + (h * k(b)) / 2,
	];
	const bottom = (b: Box, h: number): [number, number] => [
		b.x + b.w / 2,
		b.y + h * k(b),
	];
	const top = (b: Box): [number, number] => [b.x + b.w / 2, b.y];
	const b1 = vertical
		? { from: bottom(L.pr, HEIGHTS.pr), to: top(L.issue) }
		: { from: right(L.pr, HEIGHTS.pr), to: left(L.issue, HEIGHTS.issue) };
	const b2 = vertical
		? { from: bottom(L.issue, HEIGHTS.issue), to: top(L.widget) }
		: {
				from: right(L.issue, HEIGHTS.issue),
				to: left(L.widget, HEIGHTS.widget),
			};
	return (
		<Scene>
			<AbsoluteFill>
				<div
					style={{
						position: "absolute",
						left: vertical ? 72 : 0,
						right: vertical ? 72 : 0,
						top: vertical ? 190 : 70,
						display: "flex",
						flexDirection: "column",
						alignItems: vertical ? "flex-start" : "center",
						gap: vertical ? 28 : 16,
					}}
				>
					<Eyebrow
						index="04"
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
					<Subline
						text={t.sub}
						delay={T.fixed - 10}
						size={vertical ? 34 : 26}
						align={vertical ? "left" : "center"}
					/>
				</div>
				<svg
					aria-hidden="true"
					width={width}
					height={height}
					style={{ position: "absolute", inset: 0 }}
				>
					<Beam {...b1} start={T.beam1} frame={frame} vertical={vertical} />
					<Beam {...b2} start={T.beam2} frame={frame} vertical={vertical} />
				</svg>
				<PrCard box={L.pr} frame={frame} />
				<IssueCard box={L.issue} frame={frame} fps={fps} />
				<InboxCard box={L.widget} frame={frame} fps={fps} />
			</AbsoluteFill>
		</Scene>
	);
};
