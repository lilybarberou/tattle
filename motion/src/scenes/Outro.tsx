import {
	AbsoluteFill,
	interpolate,
	useCurrentFrame,
	useVideoConfig,
} from "remotion";
import { clamp, SPRING, springAt, useVertical } from "../anim";
import { BrandMark } from "../components/Brand";
import { KineticText } from "../components/Kinetic";
import { Scene } from "../components/Scene";
import { useCopy } from "../i18n";
import { dark, fonts } from "../theme";

export const Outro: React.FC = () => {
	const t = useCopy().outro;
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const vertical = useVertical();
	const mark = springAt(frame, fps, 2, SPRING.bouncy);
	const glow = interpolate(frame, [0, 50], [0, 1], clamp);
	const cmd = springAt(frame, fps, 58, SPRING.soft);
	return (
		<Scene exit={1}>
			<AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
				<div
					style={{
						position: "absolute",
						width: 1100,
						height: 1100,
						borderRadius: "50%",
						background:
							"radial-gradient(circle, rgba(79,179,200,0.22), transparent 60%)",
						opacity: glow,
						filter: "blur(40px)",
					}}
				/>
				<div
					style={{
						display: "flex",
						flexDirection: "column",
						alignItems: "center",
						gap: vertical ? 48 : 34,
						padding: vertical ? "0 60px" : 0,
					}}
				>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							gap: 22,
							transform: `scale(${0.8 + 0.2 * mark})`,
							opacity: mark,
						}}
					>
						<BrandMark size={vertical ? 96 : 84} holeColor={dark.ground} />
						<span
							style={{
								fontSize: vertical ? 96 : 88,
								fontWeight: 600,
								letterSpacing: "-0.045em",
								color: dark.text,
							}}
						>
							Tattle
						</span>
					</div>
					<KineticText
						text={vertical ? t.lineVertical : t.line}
						delay={12}
						stagger={7}
						size={vertical ? 110 : 96}
						align="center"
					/>
					<div
						style={{
							display: "flex",
							flexWrap: "wrap",
							justifyContent: "center",
							gap: 14,
							maxWidth: vertical ? 900 : undefined,
						}}
					>
						{t.pills.map((p, i) => {
							const s = springAt(frame, fps, 40 + i * 5, SPRING.snappy);
							return (
								<span
									key={p}
									style={{
										padding: vertical ? "12px 24px" : "10px 22px",
										borderRadius: 99,
										border: `1px solid ${dark.border}`,
										background: "rgba(28,28,30,0.7)",
										color: dark.text,
										fontSize: vertical ? 32 : 26,
										opacity: s,
										transform: `translateY(${(1 - s) * 16}px)`,
									}}
								>
									{p}
								</span>
							);
						})}
					</div>
					<div
						style={{
							marginTop: vertical ? 20 : 6,
							fontFamily: fonts.mono,
							fontSize: vertical ? 30 : 24,
							color: dark.muted,
							opacity: cmd,
							transform: `translateY(${(1 - cmd) * 10}px)`,
							display: "flex",
							gap: 14,
							alignItems: "center",
						}}
					>
						<span style={{ color: dark.accent }}>$</span>
						docker pull ghcr.io/lilybarberou/tattle
					</div>
				</div>
			</AbsoluteFill>
		</Scene>
	);
};
