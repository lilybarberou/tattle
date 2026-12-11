import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { clamp, useVertical } from "../anim";
import { KineticText } from "../components/Kinetic";
import { Scene } from "../components/Scene";
import { useCopy } from "../i18n";
import { dark, fonts } from "../theme";

/** Blurred fragments of a broken app, drifting in depth behind the words. */
const Debris: React.FC = () => {
	const t = useCopy().hook;
	const frame = useCurrentFrame();
	const vertical = useVertical();
	const items = [
		{
			x: vertical ? 90 : 180,
			y: vertical ? 260 : 150,
			z: 0.7,
			node: (
				<div
					style={{
						fontFamily: fonts.mono,
						fontSize: 22,
						color: dark.negative,
						background: "rgba(44,26,28,0.85)",
						border: "1px solid rgba(239,107,107,0.25)",
						padding: "12px 18px",
						borderRadius: 10,
						whiteSpace: "nowrap",
					}}
				>
					Uncaught TypeError: Cannot read properties of undefined (reading
					'total')
				</div>
			),
		},
		{
			x: vertical ? 520 : 1320,
			y: vertical ? 1480 : 760,
			z: 0.5,
			node: (
				<div
					style={{
						fontFamily: fonts.mono,
						fontSize: 22,
						color: dark.muted,
						background: dark.raised,
						border: `1px solid ${dark.border}`,
						padding: "12px 18px",
						borderRadius: 10,
						whiteSpace: "nowrap",
					}}
				>
					POST /api/checkout <span style={{ color: dark.negative }}>500</span>
				</div>
			),
		},
		{
			x: vertical ? 60 : 1240,
			y: vertical ? 1660 : 180,
			z: 0.35,
			node: (
				<div
					style={{
						fontSize: 24,
						color: dark.text,
						background: dark.surface,
						border: `1px solid ${dark.border}`,
						padding: "16px 22px",
						borderRadius: 12,
						display: "flex",
						gap: 12,
						alignItems: "center",
					}}
				>
					<span
						style={{
							width: 10,
							height: 10,
							borderRadius: 5,
							background: dark.negative,
						}}
					/>
					{t.toast}
				</div>
			),
		},
		{
			x: vertical ? 300 : 240,
			y: vertical ? 1250 : 800,
			z: 0.25,
			node: (
				<div
					style={{
						width: 220,
						height: 54,
						borderRadius: 12,
						background: "#2b2b2f",
						display: "flex",
						alignItems: "center",
						justifyContent: "center",
						color: "#8a8c8e",
						fontSize: 22,
						fontWeight: 600,
					}}
				>
					{t.pay}
				</div>
			),
		},
	];
	return (
		<AbsoluteFill>
			{items.map((it, i) => {
				const appear = interpolate(frame, [i * 6, i * 6 + 30], [0, 1], clamp);
				const dx = frame * (0.35 + it.z * 0.5) * (i % 2 ? -1 : 1);
				const dy = frame * 0.12 * (i % 2 ? 1 : -1);
				return (
					<div
						// biome-ignore lint/suspicious/noArrayIndexKey: static
						key={i}
						style={{
							position: "absolute",
							left: it.x + dx,
							top: it.y + dy,
							opacity: appear * (0.25 + it.z * 0.45),
							filter: `blur(${(1 - it.z) * 7}px)`,
							transform: `scale(${0.75 + it.z * 0.4}) rotate(${(i % 2 ? 1 : -1) * 3}deg)`,
						}}
					>
						{it.node}
					</div>
				);
			})}
		</AbsoluteFill>
	);
};

export const Hook: React.FC = () => {
	const t = useCopy().hook;
	const vertical = useVertical();
	const size = vertical ? 104 : 112;
	return (
		<Scene enter={1} exit={14}>
			<Debris />
			<AbsoluteFill
				style={{
					justifyContent: "center",
					alignItems: "center",
					padding: vertical ? "0 80px" : "0 200px",
					gap: vertical ? 40 : 18,
				}}
			>
				<KineticText
					text={t.line1}
					delay={6}
					stagger={4}
					size={size}
					align="center"
					maxWidth={vertical ? 900 : 1500}
				/>
				<KineticText
					text={t.line2}
					delay={44}
					stagger={6}
					size={size}
					align="center"
					color={dark.muted}
				/>
			</AbsoluteFill>
		</Scene>
	);
};
