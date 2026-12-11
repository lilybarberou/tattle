import {
	GlobeIcon,
	ImageIcon,
	ListOrderedIcon,
	MonitorIcon,
	TagIcon,
	TerminalIcon,
	UserIcon,
} from "lucide-react";
import {
	AbsoluteFill,
	interpolate,
	useCurrentFrame,
	useVideoConfig,
} from "remotion";
import { clamp, ease, progress, SPRING, springAt, useVertical } from "../anim";
import { Face } from "../components/Glyphs";
import { Eyebrow, KineticText, Subline } from "../components/Kinetic";
import { Scene } from "../components/Scene";
import { ShopPage } from "../components/Shop";
import { type Copy, useCopy } from "../i18n";
import { dark, fonts, light } from "../theme";

type Box = { x: number; y: number; w: number; h: number };

const Mono: React.FC<{
	children: React.ReactNode;
	color?: string;
	size?: number;
}> = ({ children, color = dark.text, size = 16 }) => (
	<span style={{ fontFamily: fonts.mono, fontSize: size, color }}>
		{children}
	</span>
);

const steps = (
	copy: Copy,
): Array<{ t: string; k: string; m: React.ReactNode; bad?: boolean }> => [
	{ t: "14:02:07", k: "navigate", m: copy.url.cartPath },
	{ t: "14:02:15", k: "click", m: copy.clickPay },
	{ t: "14:02:16", k: "failed", m: "POST /api/checkout 500", bad: true },
	{ t: "14:02:16", k: "error", m: "TypeError: … 'total'", bad: true },
	{ t: "", k: "sent", m: "The report was sent." },
];

const cards = (
	copy: Copy,
): Array<{
	id: string;
	title: string;
	icon: typeof GlobeIcon;
	body: React.ReactNode;
}> => [
	{
		id: "steps",
		title: copy.context.steps,
		icon: ListOrderedIcon,
		body: (
			<div style={{ display: "flex", flexDirection: "column" }}>
				{steps(copy).map((s) => (
					<div
						key={s.t + s.k}
						style={{
							display: "grid",
							gridTemplateColumns: "88px 76px 1fr",
							gap: 6,
							padding: "6px 0",
							borderBottom: s.k === "sent" ? "none" : `1px solid ${dark.rule}`,
							fontFamily: fonts.mono,
							fontSize: 14.5,
							color: s.bad ? dark.negative : dark.text,
							whiteSpace: "nowrap",
						}}
					>
						<span style={{ color: dark.muted }}>{s.t}</span>
						<span style={{ color: s.bad ? dark.negative : dark.muted }}>
							{s.k}
						</span>
						<span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
							{s.m}
						</span>
					</div>
				))}
			</div>
		),
	},
	{
		id: "console",
		title: copy.context.console,
		icon: TerminalIcon,
		body: (
			<Mono color={dark.negative} size={15}>
				TypeError: Cannot read properties of undefined (reading 'total')
			</Mono>
		),
	},
	{
		id: "network",
		title: copy.context.network,
		icon: GlobeIcon,
		body: (
			<div style={{ display: "flex", alignItems: "center", gap: 12 }}>
				<Mono size={16}>POST /api/checkout</Mono>
				<span
					style={{
						marginLeft: "auto",
						fontFamily: fonts.mono,
						fontSize: 14,
						color: dark.negative,
						background: dark.pillNegativeBg,
						borderRadius: 99,
						padding: "2px 10px",
					}}
				>
					500 · 412 ms
				</span>
			</div>
		),
	},
	{
		id: "device",
		title: copy.context.device,
		icon: MonitorIcon,
		body: (
			<Rows
				rows={[
					[copy.context.browser, "Chrome 131"],
					[copy.context.system, "macOS 15"],
					[copy.context.screen, "1440 × 900"],
				]}
			/>
		),
	},
	{
		id: "account",
		title: copy.context.account,
		icon: UserIcon,
		body: (
			<Rows
				rows={[
					["id", "u_8f2c"],
					["email", copy.email],
					["plan", "Pro"],
				]}
				mono
			/>
		),
	},
	{
		id: "release",
		title: copy.context.release,
		icon: TagIcon,
		body: (
			<div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
				<span
					style={{ fontSize: 34, fontWeight: 600, letterSpacing: "-0.02em" }}
				>
					1.4.2
				</span>
				<Mono color={dark.muted} size={14}>
					data-release
				</Mono>
			</div>
		),
	},
];

function Rows({
	rows,
	mono,
}: {
	rows: Array<[string, string]>;
	mono?: boolean;
}) {
	return (
		<div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
			{rows.map(([k, v]) => (
				<div
					key={k}
					style={{
						display: "flex",
						justifyContent: "space-between",
						fontSize: 16,
					}}
				>
					<span
						style={{
							color: dark.muted,
							fontFamily: mono ? fonts.mono : undefined,
							fontSize: mono ? 14.5 : 16,
						}}
					>
						{k}
					</span>
					<span
						style={{
							fontFamily: mono ? fonts.mono : undefined,
							fontSize: mono ? 14.5 : 16,
						}}
					>
						{v}
					</span>
				</div>
			))}
		</div>
	);
}

const LAYOUT = {
	landscape: {
		center: { x: 690, y: 500, w: 540, h: 330 } as Box,
		cards: {
			steps: { x: 110, y: 340, w: 470, h: 250 },
			console: { x: 110, y: 630, w: 470, h: 110 },
			network: { x: 110, y: 780, w: 470, h: 96 },
			device: { x: 1340, y: 340, w: 470, h: 160 },
			account: { x: 1340, y: 540, w: 470, h: 160 },
			release: { x: 1340, y: 740, w: 470, h: 136 },
		} as Record<string, Box>,
	},
	portrait: {
		center: { x: 150, y: 960, w: 780, h: 476 } as Box,
		cards: {
			steps: { x: 60, y: 640, w: 470, h: 250 },
			console: { x: 560, y: 640, w: 460, h: 120 },
			network: { x: 560, y: 790, w: 460, h: 100 },
			device: { x: 60, y: 1500, w: 470, h: 160 },
			account: { x: 560, y: 1500, w: 460, h: 160 },
			release: { x: 310, y: 1690, w: 460, h: 120 },
		} as Record<string, Box>,
	},
};

const ReportCard: React.FC<{ box: Box; frame: number; fps: number }> = ({
	box,
	frame,
	fps,
}) => {
	const copy = useCopy();
	const s = springAt(frame, fps, 8, SPRING.snappy);
	const scale = box.w / 540;
	const glow = 0.5 + 0.5 * Math.sin(frame / 12);
	return (
		<div
			style={{
				position: "absolute",
				left: box.x,
				top: box.y,
				width: 540,
				height: 330,
				transform: `scale(${scale * (0.85 + 0.15 * s)})`,
				transformOrigin: "top left",
				opacity: s,
				background: dark.surface,
				border: `1px solid ${dark.border}`,
				borderRadius: 16,
				padding: 22,
				color: dark.text,
				boxShadow: `0 40px 100px -30px rgba(0,0,0,0.9), 0 0 0 1px rgba(79,179,200,${0.15 + glow * 0.2}), 0 0 60px -10px rgba(79,179,200,${0.18 + glow * 0.12})`,
				display: "flex",
				flexDirection: "column",
				gap: 14,
			}}
		>
			<div style={{ display: "flex", alignItems: "center", gap: 10 }}>
				<Face name="Marie Dupont" size={28} />
				<div style={{ flex: 1 }}>
					<div style={{ fontWeight: 600, fontSize: 16 }}>Marie Dupont</div>
					<div style={{ color: dark.muted, fontSize: 13 }}>{copy.email}</div>
				</div>
				<span
					style={{
						fontSize: 12.5,
						fontWeight: 500,
						color: dark.stateTriage,
						background: "#2a2214",
						borderRadius: 99,
						padding: "3px 10px",
					}}
				>
					{copy.context.badge}
				</span>
			</div>
			<div
				style={{
					fontSize: 18.5,
					fontWeight: 600,
					lineHeight: 1.35,
					letterSpacing: "-0.01em",
				}}
			>
				{copy.report}
			</div>
			<div
				style={{ display: "flex", gap: 14, alignItems: "flex-end", flex: 1 }}
			>
				<div
					style={{
						width: 290,
						height: 172,
						borderRadius: 10,
						border: `1px solid ${dark.border}`,
						overflow: "hidden",
						position: "relative",
						flex: "none",
					}}
				>
					<div
						style={{
							position: "absolute",
							width: 1180,
							height: 716,
							transform: `scale(${290 / 1180})`,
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
								border: `10px solid ${light.danger}`,
								borderRadius: 16,
							}}
						/>
					</div>
				</div>
				<div
					style={{
						display: "flex",
						flexDirection: "column",
						gap: 8,
						fontSize: 13.5,
						color: dark.muted,
					}}
				>
					<span style={{ display: "flex", gap: 7, alignItems: "center" }}>
						<ImageIcon size={15} /> {copy.context.shot}
					</span>
					<span style={{ color: dark.negative }}>1 error · 1 failed</span>
					<span>{copy.url.cart}</span>
				</div>
			</div>
		</div>
	);
};

const InfoCard: React.FC<{
	box: Box;
	title: string;
	icon: typeof GlobeIcon;
	children: React.ReactNode;
	delay: number;
	frame: number;
	fps: number;
	index: number;
}> = ({ box, title, icon: Icon, children, delay, frame, fps, index }) => {
	const s = springAt(frame, fps, delay, SPRING.soft);
	const float = Math.sin((frame + index * 20) / 40) * 4;
	return (
		<div
			style={{
				position: "absolute",
				left: box.x,
				top: box.y + float,
				width: box.w,
				height: box.h,
				transform: `perspective(1600px) translateZ(${(1 - s) * -700}px) rotateY(${(1 - s) * (box.x < 900 ? 25 : -25)}deg)`,
				opacity: Math.min(1, s * 1.3),
				filter: `blur(${(1 - s) * 14}px)`,
				background: "rgba(20,20,21,0.86)",
				backdropFilter: "blur(12px)",
				border: `1px solid ${dark.border}`,
				borderRadius: 14,
				padding: "14px 18px",
				boxShadow: "0 24px 60px -24px rgba(0,0,0,0.8)",
				color: dark.text,
				display: "flex",
				flexDirection: "column",
				gap: 10,
				overflow: "hidden",
			}}
		>
			<div
				style={{
					display: "flex",
					alignItems: "center",
					gap: 8,
					fontSize: 13,
					fontWeight: 500,
					letterSpacing: "0.06em",
					textTransform: "uppercase",
					color: dark.accent,
					fontFamily: fonts.mono,
				}}
			>
				<Icon size={15} />
				{title}
			</div>
			{children}
		</div>
	);
};

const Connectors: React.FC<{
	center: Box;
	cards: Record<string, Box>;
	frame: number;
	delays: Record<string, number>;
	vertical: boolean;
	width: number;
	height: number;
}> = ({ center, cards, frame, delays, vertical, width, height }) => {
	const ids = Object.keys(cards);
	return (
		<svg
			aria-hidden="true"
			width={width}
			height={height}
			style={{ position: "absolute", inset: 0 }}
		>
			<defs>
				<linearGradient id="beam" x1="0" x2="1">
					<stop offset="0" stopColor="#4fb3c8" stopOpacity="0.15" />
					<stop offset="1" stopColor="#4fb3c8" stopOpacity="0.7" />
				</linearGradient>
			</defs>
			{ids.map((id) => {
				const b = cards[id];
				let x1: number;
				let y1: number;
				let x2: number;
				let y2: number;
				let d: string;
				if (!vertical) {
					const left = b.x < center.x;
					x1 = left ? b.x + b.w : b.x;
					y1 = b.y + b.h / 2;
					x2 = left ? center.x : center.x + center.w;
					y2 = center.y + center.h * (0.25 + 0.5 * ((y1 - 340) / 540));
					const dx = (x2 - x1) * 0.5;
					d = `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`;
				} else {
					const above = b.y < center.y;
					x1 = b.x + b.w / 2;
					y1 = above ? b.y + b.h : b.y;
					x2 = center.x + center.w * (0.2 + 0.6 * ((x1 - 60) / 960));
					y2 = above ? center.y : center.y + center.h;
					const dy = (y2 - y1) * 0.5;
					d = `M${x1},${y1} C${x1},${y1 + dy} ${x2},${y2 - dy} ${x2},${y2}`;
				}
				const p = progress(frame, delays[id] + 10, 18, ease);
				const pulse = ((frame - delays[id] - 28) % 45) / 45;
				return (
					<g key={id}>
						<path
							d={d}
							fill="none"
							stroke="url(#beam)"
							strokeWidth={1.6}
							pathLength={1}
							strokeDasharray="1"
							strokeDashoffset={1 - p}
						/>
						{p >= 1 && pulse >= 0 && (
							<path
								d={d}
								fill="none"
								stroke="#8fe3f2"
								strokeWidth={3}
								strokeLinecap="round"
								pathLength={1}
								strokeDasharray="0.06 1"
								strokeDashoffset={-pulse * 1.06 + 0.06}
								opacity={0.9}
							/>
						)}
						<circle cx={x2} cy={y2} r={4 * p} fill="#4fb3c8" />
						<circle cx={x1} cy={y1} r={3 * p} fill="#4fb3c8" opacity={0.6} />
					</g>
				);
			})}
		</svg>
	);
};

export const Context: React.FC = () => {
	const copy = useCopy();
	const t = copy.context;
	const frame = useCurrentFrame();
	const { fps, width, height } = useVideoConfig();
	const vertical = useVertical();
	const L = vertical ? LAYOUT.portrait : LAYOUT.landscape;
	const order = ["steps", "console", "network", "device", "account", "release"];
	const delays = Object.fromEntries(order.map((id, i) => [id, 34 + i * 11]));
	const push = interpolate(frame, [0, 230], [1, 1.045], clamp);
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
						gap: vertical ? 28 : 18,
					}}
				>
					<Eyebrow
						index="02"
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
						delay={20}
						size={vertical ? 34 : 26}
						align={vertical ? "left" : "center"}
						maxWidth={vertical ? 900 : undefined}
					/>
				</div>
				<AbsoluteFill
					style={{ transform: `scale(${push})`, transformOrigin: "50% 60%" }}
				>
					<Connectors
						center={L.center}
						cards={L.cards}
						frame={frame}
						delays={delays}
						vertical={vertical}
						width={width}
						height={height}
					/>
					{cards(copy).map((c, i) => (
						<InfoCard
							key={c.id}
							box={L.cards[c.id]}
							title={c.title}
							icon={c.icon}
							delay={delays[c.id]}
							frame={frame}
							fps={fps}
							index={i}
						>
							{c.body}
						</InfoCard>
					))}
					<ReportCard box={L.center} frame={frame} fps={fps} />
				</AbsoluteFill>
			</AbsoluteFill>
		</Scene>
	);
};
