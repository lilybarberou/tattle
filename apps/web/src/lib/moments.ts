import { useEffect, useRef } from "react";
import { DURATIONS, EASINGS, prefersReducedMotion } from "./motion";

/**
 * The five big moments, where Tattle celebrates a happy end: a burst of
 * small bubbles (the logo's shape) and dots, and on a phone a short
 * vibration. Calm every day, a party at the big moments:
 *
 * - never blocking: the bubbles sit in a layer that takes no click, and
 *   nothing waits for them;
 * - never while decisions are being chained in Triage (a decision there
 *   holds every moment back for a few seconds), except Triage emptied,
 *   which is the end of that chain;
 * - nothing under prefers-reduced-motion: the screen simply shows its
 *   final state;
 * - 1.5s at most.
 *
 * The other parts call `celebrate(moment, element)` when one happens; the
 * logo's own gesture is played by <AnimatedLogo>.
 */
export const MOMENTS = [
	/** The last decision taken, Triage is empty. */
	"triage-empty",
	/** After installing, the project's first report arrives. */
	"first-report",
	/** A report or a message is sent. */
	"sent",
	/** An issue is done (its pull request was merged). */
	"done",
	/** The team replied to a reporter. */
	"reply",
] as const;
export type Moment = (typeof MOMENTS)[number];

/** How long a Triage decision holds the moments back. */
export const DECISION_QUIET_MS = 4000;

let lastDecisionAt = Number.NEGATIVE_INFINITY;

/** Call on each Triage decision (accept, merge, decline). */
export function noteTriageDecision(now = Date.now()) {
	lastDecisionAt = now;
}

/** Whether a moment may play now. */
export function shouldCelebrate(
	moment: Moment,
	{
		now = Date.now(),
		decidedAt = lastDecisionAt,
		reducedMotion = prefersReducedMotion(),
	}: { now?: number; decidedAt?: number; reducedMotion?: boolean } = {},
) {
	if (reducedMotion) return false;
	if (moment === "triage-empty") return true;
	return now - decidedAt >= DECISION_QUIET_MS;
}

type Burst = {
	count: number;
	/** CSS colour tokens the bubbles take. */
	colors: string[];
	distance: [number, number];
	size: number;
	/** navigator.vibrate pattern on a touch screen. */
	vibrate?: number[];
};

const PARTY = [
	"--accent",
	"--series-feature",
	"--state-progress",
	"--positive",
];
const BURSTS: Record<Moment, Burst> = {
	"triage-empty": {
		count: 26,
		colors: PARTY,
		distance: [60, 170],
		size: 9,
	},
	"first-report": {
		count: 22,
		colors: PARTY,
		distance: [40, 140],
		size: 9,
	},
	sent: {
		count: 22,
		colors: PARTY,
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
	// A reply is news, not a party: no bubbles, one light tap.
	reply: { count: 0, colors: [], distance: [0, 0], size: 0, vibrate: [10] },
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
	if (!shouldCelebrate(moment)) return false;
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
	if (burst.count === 0) return true;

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

/**
 * Plays `moment` when `reached` turns true while the screen is open: an
 * issue becoming done before your eyes, not one already done when opened.
 */
export function useMomentWhen(
	reached: boolean,
	moment: Moment,
	anchor: React.RefObject<Element | null>,
) {
	const before = useRef(reached);
	useEffect(() => {
		if (reached && !before.current) celebrate(moment, anchor.current);
		before.current = reached;
	}, [reached, moment, anchor]);
}
