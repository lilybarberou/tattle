import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp, SPRING, springAt } from "../anim";

/**
 * Words rise out of a blur one after the other, on a spring.
 * Wrap a word in *asterisks* to paint it in the accent.
 */
export const KineticText: React.FC<{
	text: string;
	delay?: number;
	stagger?: number;
	size: number;
	weight?: number;
	color?: string;
	accent?: string;
	lineHeight?: number;
	align?: "left" | "center";
	maxWidth?: number;
	exitAt?: number;
	letterSpacing?: string;
}> = ({
	text,
	delay = 0,
	stagger = 3,
	size,
	weight = 600,
	color = "#f2f2f3",
	accent = "#4fb3c8",
	lineHeight = 1.08,
	align = "left",
	maxWidth,
	exitAt,
	letterSpacing = "-0.035em",
}) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	// "|" forces a line break
	const words = text.replace(/\|/g, " | ").split(" ").filter(Boolean);
	return (
		<div
			style={{
				fontSize: size,
				fontWeight: weight,
				lineHeight,
				letterSpacing,
				color,
				textAlign: align,
				maxWidth,
				display: "flex",
				flexWrap: "wrap",
				justifyContent: align === "center" ? "center" : "flex-start",
				columnGap: size * 0.26,
				textWrap: "balance",
			}}
		>
			{words.map((raw, i) => {
				if (raw === "|")
					// biome-ignore lint/suspicious/noArrayIndexKey: words are static
					return <span key={i} style={{ flexBasis: "100%", height: 0 }} />;
				const accented = raw.startsWith("*");
				const word = raw.replace(/\*/g, "");
				const s = springAt(frame, fps, delay + i * stagger, SPRING.snappy);
				const out =
					exitAt === undefined
						? 0
						: interpolate(
								frame,
								[exitAt + i * 1.5, exitAt + 10 + i * 1.5],
								[0, 1],
								clamp,
							);
				return (
					<span
						// biome-ignore lint/suspicious/noArrayIndexKey: words are static
						key={i}
						style={{
							display: "inline-block",
							paddingBottom: size * 0.08,
							overflow: "visible",
						}}
					>
						<span
							style={{
								display: "inline-block",
								color: accented ? accent : undefined,
								opacity: Math.min(1, s * 1.4) * (1 - out),
								transform: `translateY(${(1 - s) * size * 0.55 - out * size * 0.3}px)`,
								filter: `blur(${(1 - Math.min(1, s)) * 14 + out * 10}px)`,
							}}
						>
							{word}
						</span>
					</span>
				);
			})}
		</div>
	);
};

/** "01 — Signaler": a small mono label with a growing rule. */
export const Eyebrow: React.FC<{
	index: string;
	label: string;
	delay?: number;
	size?: number;
}> = ({ index, label, delay = 0, size = 20 }) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const s = springAt(frame, fps, delay, SPRING.soft);
	return (
		<div
			style={{
				display: "flex",
				alignItems: "center",
				gap: 14,
				fontFamily: "IBM Plex Mono, monospace",
				fontSize: size,
				letterSpacing: "0.08em",
				textTransform: "uppercase",
				color: "#4fb3c8",
				opacity: s,
				transform: `translateX(${(1 - s) * -16}px)`,
			}}
		>
			<span>{index}</span>
			<span
				style={{
					height: 1,
					width: 44 * s,
					background: "rgba(79,179,200,0.6)",
				}}
			/>
			<span style={{ color: "#a3a3a8" }}>{label}</span>
		</div>
	);
};

/** A quiet supporting line that fades up. */
export const Subline: React.FC<{
	text: string;
	delay?: number;
	size: number;
	align?: "left" | "center";
	maxWidth?: number;
	color?: string;
}> = ({
	text,
	delay = 0,
	size,
	align = "left",
	maxWidth,
	color = "#a3a3a8",
}) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const s = springAt(frame, fps, delay, SPRING.soft);
	return (
		<div
			style={{
				fontSize: size,
				lineHeight: 1.4,
				color,
				textAlign: align,
				maxWidth,
				opacity: s,
				transform: `translateY(${(1 - s) * 14}px)`,
				filter: `blur(${(1 - s) * 6}px)`,
				textWrap: "balance",
			}}
		>
			{text}
		</div>
	);
};
