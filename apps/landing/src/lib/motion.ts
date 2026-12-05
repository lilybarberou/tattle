/**
 * The dashboard's motion (apps/web/src/lib/motion.ts), unchanged: the same
 * durations, curves and springs as the tokens of styles/base.css, for code
 * that animates frame by frame (the logo, the bubbles of a big moment).
 */

export const DURATIONS = {
	/** A press, a menu closing. */
	instant: 100,
	/** Colour, hover, a menu opening, a status. */
	quick: 150,
	/** The widget panel, a row leaving Triage. */
	panel: 180,
	/** A bottom sheet, a toast. */
	sheet: 240,
	/** A big moment: 900 to 1500ms, never more. */
	moment: 1200,
} as const;

export const EASINGS = {
	/** What comes in. */
	out: "cubic-bezier(0.2, 0.8, 0.3, 1)",
	/** What goes out. */
	in: "cubic-bezier(0.4, 0, 1, 1)",
	/** What changes in place. */
	std: "cubic-bezier(0.4, 0, 0.2, 1)",
} as const;

export type SpringConfig = {
	damping: number;
	stiffness: number;
	mass: number;
};

/** The promo video's springs (motion/src/anim.ts), unchanged. */
export const SPRINGS = {
	/** The logo's letters. */
	snappy: { damping: 18, stiffness: 170, mass: 0.7 },
	/** The logo, a Done or Sent tick. */
	bouncy: { damping: 11, stiffness: 140, mass: 0.8 },
	/** Text that follows. */
	soft: { damping: 200, stiffness: 120, mass: 1 },
} as const satisfies Record<string, SpringConfig>;

/** The video's frame rate: gestures are written in frames, like the video. */
export const FPS = 30;

/**
 * Remotion's spring(): a damped oscillator from 0 to 1 (it may overshoot),
 * at `frame`, starting `delay` frames late. Same formula as the video, so the
 * logo moves the same way here.
 */
export function spring(
	frame: number,
	delay = 0,
	config: SpringConfig = SPRINGS.snappy,
	fps = FPS,
): number {
	const t = Math.max(0, (frame - delay) / fps);
	if (t === 0) return 0;
	const { damping, stiffness, mass } = config;
	const zeta = damping / (2 * Math.sqrt(stiffness * mass));
	const w0 = Math.sqrt(stiffness / mass);
	if (zeta < 1) {
		const w1 = w0 * Math.sqrt(1 - zeta * zeta);
		const decay = Math.exp(-zeta * w0 * t);
		return (
			1 - decay * (Math.sin(w1 * t) * ((zeta * w0) / w1) + Math.cos(w1 * t))
		);
	}
	const decay = Math.exp(-w0 * t);
	return 1 - decay * (1 + w0 * t);
}

/** The person asked their system for less motion. False on the server. */
export const prefersReducedMotion = () =>
	typeof window !== "undefined" &&
	typeof window.matchMedia === "function" &&
	window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Draws `frames` frames (at 30 per second) on the next animation frames, then
 * resolves. Under reduced motion, or without a browser, draws the last frame
 * at once. `stop()` ends it early, on its last frame.
 */
export function play(
	frames: number,
	draw: (frame: number) => void,
	{ loop = false }: { loop?: boolean } = {},
): { done: Promise<void>; stop: () => void } {
	let stopped = false;
	let handle = 0;
	let finish = () => {};
	const done = new Promise<void>((resolve) => {
		finish = resolve;
	});
	const end = () => {
		if (handle) cancelAnimationFrame(handle);
		handle = 0;
		draw(frames);
		finish();
	};
	if (typeof requestAnimationFrame !== "function" || prefersReducedMotion()) {
		end();
		return { done, stop: () => {} };
	}
	const start = performance.now();
	const step = (now: number) => {
		if (stopped) return;
		const frame = ((now - start) / 1000) * FPS;
		if (loop) {
			draw(frame % frames);
			handle = requestAnimationFrame(step);
		} else if (frame < frames) {
			draw(frame);
			handle = requestAnimationFrame(step);
		} else end();
	};
	handle = requestAnimationFrame(step);
	return {
		done,
		stop: () => {
			if (stopped) return;
			stopped = true;
			end();
		},
	};
}
