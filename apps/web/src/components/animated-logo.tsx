import { useEffect, useImperativeHandle, useRef } from "react";
import { useI18n } from "#/i18n/react";
import { play, prefersReducedMotion, SPRINGS, spring } from "#/lib/motion";
import { cn } from "#/lib/utils";

/**
 * The living logo: the bubble-pin of the brand mark, moved by the promo
 * video's springs (motion/src/anim.ts, same formula and settings).
 *
 * - `arrive`: the video's choreography (motion/src/scenes/Logo.tsx). The
 *   bubble drops in tilted 18° on the bouncy spring, the eye opens 0.4s
 *   later, the letters rise one by one on the snappy spring. Sign-in, and
 *   an emptied Triage.
 * - `load`: the eye breathes, one breath a second, while something loads.
 *   The only gesture that loops.
 * - `success`: a small jump and a wink. Something was sent.
 * - `error`: the bubble tilts its head, then comes back. A page that is
 *   lost or did not load.
 * - `ping`: the eye grows once, then settles. A reply came in.
 *
 * Nothing moves under prefers-reduced-motion: the logo shows its final
 * state. Nothing waits for a gesture: they are decoration, never a step.
 */
export type LogoGesture = "arrive" | "load" | "success" | "error" | "ping";

export type AnimatedLogoHandle = {
	/** Plays a gesture now, from wherever the logo is. */
	play: (gesture: LogoGesture) => Promise<void>;
	/** The logo on the page: where a big moment's bubbles start. */
	element: () => HTMLElement | null;
};

const MARK =
	"M4 2.5h12A2.5 2.5 0 0 1 18.5 5v7.5A2.5 2.5 0 0 1 16 15h-6.2L6 18.2V15H4a2.5 2.5 0 0 1-2.5-2.5V5A2.5 2.5 0 0 1 4 2.5Z";
const EYE = 2.4;

type Parts = {
	bubble: SVGGElement;
	eye: SVGCircleElement;
	letters: HTMLSpanElement[];
};

/** The logo at rest. */
function rest({ bubble, eye, letters }: Parts) {
	bubble.style.transform = "";
	eye.setAttribute("r", String(EYE));
	for (const letter of letters) {
		letter.style.transform = "";
		letter.style.opacity = "";
	}
}

/** Each gesture: its length in frames (30 a second) and its drawing. */
const GESTURES: Record<
	LogoGesture,
	{ frames: (parts: Parts) => number; draw: (parts: Parts, f: number) => void }
> = {
	arrive: {
		frames: (parts) => (parts.letters.length > 0 ? 50 : 40),
		draw: ({ bubble, eye, letters }, f) => {
			const mark = spring(f, 4, SPRINGS.bouncy);
			const opening = spring(f, 16, SPRINGS.bouncy);
			bubble.style.transform = `scale(${mark}) rotate(${(1 - mark) * -18}deg)`;
			eye.setAttribute("r", String(Math.max(0, EYE * opening)));
			letters.forEach((letter, i) => {
				const s = spring(f, 14 + i * 2, SPRINGS.snappy);
				letter.style.transform = `translateY(${(1 - s) * 110}%)`;
				letter.style.opacity = String(Math.min(1, Math.max(0, s)));
			});
		},
	},
	load: {
		frames: () => 30,
		draw: ({ eye }, f) => {
			const x = (f % 30) / 30;
			eye.setAttribute(
				"r",
				String(EYE * (0.55 + 0.45 * Math.cos(x * Math.PI * 2))),
			);
		},
	},
	success: {
		frames: () => 40,
		draw: ({ bubble, eye }, f) => {
			const up = spring(f, 0, SPRINGS.snappy) - spring(f, 8, SPRINGS.bouncy);
			bubble.style.transform = `translateY(${-up * 4}px) scale(${1 + up * 0.08})`;
			const wink = Math.max(0, Math.sin(Math.min(1, f / 14) * Math.PI));
			eye.setAttribute("r", String(EYE * (1 - 0.8 * wink)));
		},
	},
	error: {
		frames: () => 46,
		draw: ({ bubble }, f) => {
			const a = spring(f, 0, SPRINGS.snappy) - spring(f, 22, SPRINGS.snappy);
			bubble.style.transform = `rotate(${-14 * a}deg) translateY(${2 * a}px)`;
		},
	},
	ping: {
		frames: () => 36,
		draw: ({ bubble, eye }, f) => {
			const s = spring(f, 0, SPRINGS.bouncy);
			const grow = Math.sin(Math.min(1, s) * Math.PI) * (1 - f / 36);
			eye.setAttribute("r", String(EYE + 1.2 * grow));
			bubble.style.transform = `scale(${1 + 0.06 * Math.sin(Math.min(1, f / 12) * Math.PI)})`;
		},
	},
};

export function AnimatedLogo({
	size = 20,
	word = false,
	gesture,
	hole = "var(--surface)",
	decorative = false,
	className,
	ref,
}: {
	/** The mark's size in pixels; the word takes the surrounding font. */
	size?: number;
	/** With "Tattle" after the mark. */
	word?: boolean;
	/** Played once when the logo appears (`load` repeats until it goes). */
	gesture?: LogoGesture;
	/** The eye's colour: the background the logo sits on. */
	hole?: string;
	/** Next to a name that says it already: hidden from screen readers. */
	decorative?: boolean;
	className?: string;
	ref?: React.Ref<AnimatedLogoHandle>;
}) {
	const { m } = useI18n();
	const root = useRef<HTMLSpanElement>(null);
	const bubble = useRef<SVGGElement>(null);
	const eye = useRef<SVGCircleElement>(null);
	const stop = useRef<(() => void) | null>(null);

	const parts = (): Parts | null => {
		if (!bubble.current || !eye.current) return null;
		return {
			bubble: bubble.current,
			eye: eye.current,
			letters: [
				...(root.current?.querySelectorAll<HTMLSpanElement>("[data-letter]") ??
					[]),
			],
		};
	};

	const run = (name: LogoGesture) => {
		const p = parts();
		stop.current?.();
		if (!p) return Promise.resolve();
		// Hidden by CSS until the first frame, so the arrival never flashes.
		root.current?.removeAttribute("data-logo-pending");
		if (prefersReducedMotion()) {
			rest(p);
			return Promise.resolve();
		}
		const g = GESTURES[name];
		const playing = play(g.frames(p), (f) => g.draw(p, f), {
			loop: name === "load",
		});
		stop.current = playing.stop;
		return playing.done.then(() => {
			if (stop.current === playing.stop) stop.current = null;
			rest(p);
		});
	};

	useImperativeHandle(ref, () => ({ play: run, element: () => root.current }));

	// biome-ignore lint/correctness/useExhaustiveDependencies: once, on appearance
	useEffect(() => {
		if (gesture) void run(gesture);
		return () => stop.current?.();
	}, []);

	return (
		<span
			ref={root}
			{...(decorative
				? { "aria-hidden": true }
				: { role: "img", "aria-label": m.common.product })}
			data-logo-pending={gesture === "arrive" ? "" : undefined}
			className={cn("tattle-logo inline-flex items-center", className)}
			style={{ gap: size * 0.4 }}
		>
			<svg
				viewBox="0 0 20 20"
				width={size}
				height={size}
				aria-hidden
				className="flex-none overflow-visible text-brand"
			>
				<g ref={bubble} data-logo-bubble>
					<path d={MARK} fill="currentColor" />
					<circle ref={eye} cx="10" cy="8.75" r={EYE} fill={hole} />
				</g>
			</svg>
			{word && (
				<span
					aria-hidden
					className="inline-flex overflow-hidden pb-[0.15em] font-semibold text-ink"
				>
					{m.common.product.split("").map((letter, i) => (
						<span
							// biome-ignore lint/suspicious/noArrayIndexKey: letters of a fixed word
							key={i}
							data-letter
							className="inline-block will-change-transform"
						>
							{letter}
						</span>
					))}
				</span>
			)}
		</span>
	);
}
