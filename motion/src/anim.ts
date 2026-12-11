import {
	Easing,
	interpolate,
	spring,
	useCurrentFrame,
	useVideoConfig,
} from "remotion";

export const ease = Easing.bezier(0.22, 1, 0.36, 1); // easeOutQuint-like
export const easeInOut = Easing.bezier(0.65, 0, 0.35, 1);

export const clamp = {
	extrapolateLeft: "clamp",
	extrapolateRight: "clamp",
} as const;

/** 0→1 eased progress between two frames. */
export const progress = (
	frame: number,
	start: number,
	duration: number,
	easing = ease,
) =>
	interpolate(frame, [start, start + duration], [0, 1], { ...clamp, easing });

type SpringOpts = { damping?: number; stiffness?: number; mass?: number };

export const SPRING = {
	soft: { damping: 200, stiffness: 120, mass: 1 },
	snappy: { damping: 18, stiffness: 170, mass: 0.7 },
	bouncy: { damping: 11, stiffness: 140, mass: 0.8 },
} satisfies Record<string, SpringOpts>;

export function useSpring(delay: number, config: SpringOpts = SPRING.snappy) {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	return spring({ frame: frame - delay, fps, config });
}

export function springAt(
	frame: number,
	fps: number,
	delay: number,
	config: SpringOpts = SPRING.snappy,
) {
	return spring({ frame: frame - delay, fps, config });
}

export function useVertical() {
	const { width, height } = useVideoConfig();
	return height > width;
}

/** Characters of `text` visible at `frame` when typing from `start` at `cps` chars/second. */
export function typed(
	text: string,
	frame: number,
	start: number,
	perFrame = 1.2,
) {
	const n = Math.max(0, Math.floor((frame - start) * perFrame));
	return text.slice(0, n);
}
