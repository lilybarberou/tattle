import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { dark } from "../theme";

/**
 * One continuous backdrop under every scene: the dashboard's dark ground, two
 * slow teal glows, a faint dotted grid that fades at the edges, and grain.
 */
export const Background: React.FC = () => {
	const frame = useCurrentFrame();
	const { width, height } = useVideoConfig();
	const t = frame / 30;
	const ax = 30 + Math.sin(t * 0.21) * 12;
	const ay = 25 + Math.cos(t * 0.17) * 10;
	const bx = 72 + Math.cos(t * 0.19) * 12;
	const by = 78 + Math.sin(t * 0.23) * 8;
	return (
		<AbsoluteFill style={{ background: dark.ground, overflow: "hidden" }}>
			<AbsoluteFill
				style={{
					background: `radial-gradient(60% 55% at ${ax}% ${ay}%, rgba(79,179,200,0.16), transparent 70%),
						radial-gradient(50% 50% at ${bx}% ${by}%, rgba(27,108,128,0.22), transparent 70%),
						radial-gradient(40% 40% at 50% 120%, rgba(79,179,200,0.08), transparent 70%)`,
				}}
			/>
			<AbsoluteFill
				style={{
					backgroundImage:
						"radial-gradient(rgba(255,255,255,0.075) 1px, transparent 1px)",
					backgroundSize: "28px 28px",
					backgroundPosition: `${(frame * 0.15) % 28}px ${(frame * 0.1) % 28}px`,
					maskImage:
						"radial-gradient(ellipse 70% 65% at 50% 50%, black 10%, transparent 75%)",
					WebkitMaskImage:
						"radial-gradient(ellipse 70% 65% at 50% 50%, black 10%, transparent 75%)",
				}}
			/>
			<AbsoluteFill
				style={{
					background:
						"radial-gradient(ellipse 85% 80% at 50% 50%, transparent 55%, rgba(0,0,0,0.55) 100%)",
				}}
			/>
			<svg
				aria-hidden="true"
				width={width}
				height={height}
				style={{
					position: "absolute",
					inset: 0,
					opacity: 0.07,
					mixBlendMode: "overlay",
				}}
			>
				<filter id="grain">
					<feTurbulence
						type="fractalNoise"
						baseFrequency="0.9"
						numOctaves="2"
						seed={frame % 6}
						stitchTiles="stitch"
					/>
					<feColorMatrix type="saturate" values="0" />
				</filter>
				<rect width="100%" height="100%" filter="url(#grain)" />
			</svg>
		</AbsoluteFill>
	);
};
