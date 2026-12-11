import {
	AbsoluteFill,
	interpolate,
	useCurrentFrame,
	useVideoConfig,
} from "remotion";
import { clamp, SPRING, springAt, useVertical } from "../anim";
import { BrandMark } from "../components/Brand";
import { Subline } from "../components/Kinetic";
import { Scene } from "../components/Scene";
import { useCopy } from "../i18n";
import { dark } from "../theme";

export const Logo: React.FC = () => {
	const t = useCopy().logo;
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const vertical = useVertical();
	const mark = springAt(frame, fps, 4, SPRING.bouncy);
	const hole = springAt(frame, fps, 16, SPRING.bouncy);
	const word = springAt(frame, fps, 14, SPRING.snappy);
	const glow = interpolate(frame, [0, 40], [0, 1], clamp);
	const markSize = vertical ? 150 : 140;
	const wordSize = vertical ? 150 : 150;
	const letters = "Tattle".split("");
	return (
		<Scene enter={6} exit={14}>
			<AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
				<div
					style={{
						position: "absolute",
						width: 900,
						height: 900,
						borderRadius: "50%",
						background:
							"radial-gradient(circle, rgba(79,179,200,0.28), transparent 62%)",
						opacity: glow,
						transform: `scale(${0.6 + glow * 0.5})`,
						filter: "blur(30px)",
					}}
				/>
				<div
					style={{
						display: "flex",
						alignItems: "center",
						gap: 36,
						transform: `translateX(${(1 - word) * (markSize / 2 + 20)}px)`,
					}}
				>
					<div
						style={{
							transform: `scale(${mark}) rotate(${(1 - mark) * -18}deg)`,
							filter: `drop-shadow(0 20px 60px rgba(79,179,200,${0.45 * mark}))`,
						}}
					>
						<BrandMark size={markSize} hole={hole} holeColor={dark.ground} />
					</div>
					<div
						style={{
							display: "flex",
							fontSize: wordSize,
							fontWeight: 600,
							letterSpacing: "-0.045em",
							color: dark.text,
							overflow: "hidden",
							paddingBottom: 12,
							marginTop: -8,
						}}
					>
						{letters.map((l, i) => {
							const s = springAt(frame, fps, 14 + i * 2, SPRING.snappy);
							return (
								<span
									// biome-ignore lint/suspicious/noArrayIndexKey: static
									key={i}
									style={{
										display: "inline-block",
										transform: `translateY(${(1 - s) * 110}%)`,
										opacity: s,
									}}
								>
									{l}
								</span>
							);
						})}
					</div>
				</div>
				<div
					style={{
						position: "absolute",
						top: vertical ? 1120 : 690,
						left: 0,
						right: 0,
					}}
				>
					<Subline
						text={t.tagline}
						delay={30}
						size={vertical ? 46 : 40}
						align="center"
						color={dark.muted}
						maxWidth={undefined}
					/>
				</div>
			</AbsoluteFill>
		</Scene>
	);
};
