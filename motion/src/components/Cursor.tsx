import { interpolate, useCurrentFrame } from "remotion";
import { clamp, easeInOut } from "../anim";

export type CursorPoint = { f: number; x: number; y: number };

/** Position on a path of keyframes, eased between each pair. */
export function cursorAt(points: CursorPoint[], frame: number) {
	if (frame <= points[0].f) return points[0];
	for (let i = 0; i < points.length - 1; i++) {
		const a = points[i];
		const b = points[i + 1];
		if (frame <= b.f) {
			const t = interpolate(frame, [a.f, b.f], [0, 1], {
				...clamp,
				easing: easeInOut,
			});
			// a slight arc, like a hand
			const arc =
				Math.sin(t * Math.PI) *
				Math.min(40, Math.hypot(b.x - a.x, b.y - a.y) * 0.08);
			return {
				f: frame,
				x: a.x + (b.x - a.x) * t,
				y: a.y + (b.y - a.y) * t - arc,
			};
		}
	}
	return points[points.length - 1];
}

/** A macOS-like arrow with a soft shadow; dips and ripples on each click. */
export const Cursor: React.FC<{
	points: CursorPoint[];
	clicks?: number[];
	show?: [number, number];
	scale?: number;
}> = ({ points, clicks = [], show, scale = 1 }) => {
	const frame = useCurrentFrame();
	const p = cursorAt(points, frame);
	const visible = show
		? interpolate(
				frame,
				[show[0], show[0] + 8, show[1] - 8, show[1]],
				[0, 1, 1, 0],
				clamp,
			)
		: 1;
	let press = 0;
	let ripple: { t: number } | null = null;
	for (const c of clicks) {
		const d = frame - c;
		if (d >= -3 && d <= 6)
			press = Math.max(press, 1 - Math.abs(d) / (d < 0 ? 3 : 6));
		if (d >= 0 && d < 18) ripple = { t: d / 18 };
	}
	return (
		<div
			style={{
				position: "absolute",
				left: p.x,
				top: p.y,
				pointerEvents: "none",
				opacity: visible,
				zIndex: 100,
			}}
		>
			{ripple && (
				<div
					style={{
						position: "absolute",
						left: -22 * scale,
						top: -22 * scale,
						width: 44 * scale,
						height: 44 * scale,
						borderRadius: "50%",
						border: `${2 * scale}px solid rgba(79,179,200,${0.9 * (1 - ripple.t)})`,
						background: `rgba(79,179,200,${0.18 * (1 - ripple.t)})`,
						transform: `scale(${0.4 + ripple.t * 1.1})`,
					}}
				/>
			)}
			<svg
				aria-hidden="true"
				width={30 * scale}
				height={30 * scale}
				viewBox="0 0 24 24"
				style={{
					position: "absolute",
					left: -4 * scale,
					top: -2 * scale,
					transform: `scale(${1 - press * 0.16})`,
					transformOrigin: "4px 2px",
					filter:
						"drop-shadow(0 6px 10px rgba(0,0,0,0.45)) drop-shadow(0 1px 2px rgba(0,0,0,0.5))",
				}}
			>
				<path
					d="M4.5 2.2 19.6 13.4c.5.4.2 1.2-.4 1.2h-6.6l-3.9 6.1c-.4.6-1.3.4-1.4-.3L4.5 2.2Z"
					fill="#fff"
					stroke="#111"
					strokeWidth="1.3"
					strokeLinejoin="round"
				/>
			</svg>
		</div>
	);
};
