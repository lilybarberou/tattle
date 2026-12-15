import { dark } from "../theme";

/**
 * The product mark from apps/web/src/components/brand.tsx: a speech bubble
 * whose tail is a pin. `hole` (0→1) pops the pin's eye in.
 */
export const BrandMark: React.FC<{
	size: number;
	color?: string;
	hole?: number;
	holeColor?: string;
}> = ({ size, color = dark.accent, hole = 1, holeColor = dark.ground }) => (
	<svg width={size} height={size} viewBox="1 1.35 18 18" aria-hidden>
		<path
			d="M4 2.5h12A2.5 2.5 0 0 1 18.5 5v7.5A2.5 2.5 0 0 1 16 15h-6.2L6 18.2V15H4a2.5 2.5 0 0 1-2.5-2.5V5A2.5 2.5 0 0 1 4 2.5Z"
			fill={color}
		/>
		<circle cx="10" cy="8.75" r={2.4 * hole} fill={holeColor} />
	</svg>
);

export const Wordmark: React.FC<{
	size: number;
	color?: string;
	gap?: number;
}> = ({ size, color = dark.text, gap }) => (
	<span
		style={{
			display: "inline-flex",
			alignItems: "center",
			gap: gap ?? size * 0.4,
			fontWeight: 600,
			fontSize: size,
			color,
			letterSpacing: "-0.02em",
		}}
	>
		<BrandMark size={size * 1.05} holeColor="#141415" />
		Tattle
	</span>
);
