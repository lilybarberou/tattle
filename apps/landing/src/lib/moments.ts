import { DURATIONS, EASINGS, prefersReducedMotion } from "./motion";

/**
 * The dashboard's big moments (apps/web/src/lib/moments.ts), the two the
 * landing shows: a report sent from the demo, and an issue done at the end
 * of "From report to fix". A burst of small bubbles (the logo's shape) and
 * dots, in a layer that takes no click; nothing under reduced motion;
 * 1.5s at most.
 */
export type Moment = "sent" | "done";

type Burst = {
	count: number;
	/** CSS colour tokens the bubbles take. */
	colors: string[];
	distance: [number, number];
	size: number;
	/** navigator.vibrate pattern on a touch screen. */
	vibrate?: number[];
};

const BURSTS: Record<Moment, Burst> = {
	sent: {
		count: 22,
		colors: ["--accent", "--series-feature", "--state-progress", "--positive"],
		distance: [40, 130],
		size: 9,
		vibrate: [12, 60, 18],
	},
	done: {
		count: 14,
		colors: ["--positive", "--state-done", "--accent"],
		distance: [30, 90],
		size: 7,
	},
};

const MARK =
	"M4 2.5h12A2.5 2.5 0 0 1 18.5 5v7.5A2.5 2.5 0 0 1 16 15h-6.2L6 18.2V15H4a2.5 2.5 0 0 1-2.5-2.5V5A2.5 2.5 0 0 1 4 2.5Z";

/** The layer the bubbles fly in: over everything, deaf to the pointer. */
function layer() {
	let el = document.querySelector<HTMLDivElement>("[data-moment-layer]");
	if (!el) {
		el = document.createElement("div");
		el.dataset.momentLayer = "";
		el.setAttribute("aria-hidden", "true");
		el.style.cssText =
			"position:fixed;inset:0;pointer-events:none;z-index:2147483000;overflow:hidden;contain:strict";
		document.body.append(el);
	}
	return el;
}

/**
 * Plays a big moment from `anchor` (the centre of the screen without one).
 * Returns false when it was held back (reduced motion, Triage decisions in
 * progress, no browser).
 */
export function celebrate(moment: Moment, anchor?: Element | null): boolean {
	if (typeof document === "undefined") return false;
	if (prefersReducedMotion()) return false;
	const burst = BURSTS[moment];
	if (burst.vibrate && window.matchMedia?.("(pointer: coarse)").matches)
		navigator.vibrate?.(burst.vibrate);
	if (typeof Element.prototype.animate !== "function") return true;
	// Done: a green glow passes over the line, then fades.
	if (moment === "done" && anchor instanceof HTMLElement)
		anchor.animate(
			[
				{ backgroundColor: "var(--pill-positive-bg)" },
				{ backgroundColor: "transparent" },
			],
			{ duration: 800, easing: EASINGS.in },
		);

	const box = anchor?.getBoundingClientRect();
	const x = box ? box.left + box.width / 2 : window.innerWidth / 2;
	const y = box ? box.top + box.height / 2 : window.innerHeight / 2;
	const style = getComputedStyle(document.documentElement);
	const colors = burst.colors.map(
		(token) => style.getPropertyValue(token).trim() || "currentColor",
	);
	const host = layer();
	let left = burst.count;
	for (let i = 0; i < burst.count; i++) {
		const size = burst.size * (0.7 + Math.random() * 0.6);
		const bit = document.createElement("span");
		bit.style.cssText = `position:absolute;left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;color:${colors[i % colors.length]};will-change:transform,opacity`;
		// One in three is a little bubble, the logo's shape; the others dots and squares.
		bit.innerHTML =
			i % 3 === 0
				? `<svg viewBox="0 0 20 20" width="100%" height="100%"><path d="${MARK}" fill="currentColor"/></svg>`
				: `<span style="display:block;width:100%;height:100%;background:currentColor;border-radius:${i % 2 ? "50%" : "2px"}"></span>`;
		host.append(bit);
		const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.6;
		const [near, far] = burst.distance;
		const d = near + Math.random() * (far - near);
		const dx = Math.cos(angle) * d;
		const dy = Math.sin(angle) * d;
		const spin = (Math.random() - 0.5) * 300;
		bit
			.animate(
				[
					{ transform: "translate(0,0) scale(.4) rotate(0)", opacity: 1 },
					{
						transform: `translate(${dx}px,${dy}px) scale(1) rotate(${spin}deg)`,
						opacity: 1,
						offset: 0.55,
					},
					{
						transform: `translate(${dx * 1.1}px,${dy + d * 0.5}px) scale(.8) rotate(${spin * 1.6}deg)`,
						opacity: 0,
					},
				],
				{
					// 0.9 to 1.2s: a big moment never lasts more than 1.5s.
					duration: DURATIONS.moment * 0.75 + Math.random() * 300,
					easing: EASINGS.out,
					fill: "forwards",
				},
			)
			.finished.catch(() => undefined)
			.finally(() => {
				bit.remove();
				left -= 1;
				if (left === 0 && host.childElementCount === 0) host.remove();
			});
	}
	return true;
}
