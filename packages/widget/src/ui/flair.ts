/**
 * The widget's small moments: the check of a sent report arrives on a spring
 * with a burst of bubbles, the launcher jumps when the team replies. They
 * never block anything (the elements are usable from the first frame, the
 * bubbles take no pointer) and the caller skips them with
 * `prefers-reduced-motion`.
 */

/** A spring that overshoots a little, then settles. */
export const SPRING = "cubic-bezier(.34, 1.56, .64, 1)";
const EASE_OUT = "cubic-bezier(.2, .8, .3, 1)";
const COLORS = ["#1b6c80", "#4fb3c8", "#eb6834", "#2f70bb", "#1e7b4f"];

const canAnimate = (el: Element) => typeof el.animate === "function";

/** The element grows from `from` to its size, and fades in. */
export function popIn(el: HTMLElement, from = 0.3, delay = 0): Animation[] {
	if (!canAnimate(el)) return [];
	return [
		el.animate(
			[
				{ transform: `scale(${from})`, opacity: 0 },
				{ transform: "scale(1.08)", opacity: 1, offset: 0.6 },
				{ transform: "scale(1)", opacity: 1 },
			],
			{ duration: 520, delay, easing: SPRING, fill: "backwards" },
		),
	];
}

/** Each element rises 6px and fades in, one after the other. */
export function riseIn(
	els: HTMLElement[],
	delay = 200,
	step = 70,
): Animation[] {
	return els.filter(canAnimate).map((el, i) =>
		el.animate(
			[
				{ transform: "translateY(6px)", opacity: 0 },
				{ transform: "none", opacity: 1 },
			],
			{
				duration: 280,
				delay: delay + i * step,
				easing: EASE_OUT,
				fill: "backwards",
			},
		),
	);
}

/** A short jump: up, then back on a spring. */
export function jump(el: HTMLElement, height = 10): Animation[] {
	if (!canAnimate(el)) return [];
	return [
		el.animate(
			[
				{ transform: "translateY(0)" },
				{ transform: `translateY(-${height}px)`, offset: 0.4 },
				{ transform: "translateY(0)" },
			],
			{ duration: 480, easing: SPRING },
		),
	];
}

/** A pulse of the whole element, e.g. the launcher once a report is sent. */
export function pulse(el: HTMLElement, delay = 250): Animation[] {
	if (!canAnimate(el)) return [];
	return [
		el.animate(
			[
				{ transform: "scale(1)" },
				{ transform: "scale(1.12)" },
				{ transform: "scale(1)" },
			],
			{ duration: 420, delay, easing: SPRING },
		),
	];
}

/**
 * Bubbles and confetti thrown up from (x, y) inside `host`, which must be
 * positioned. Each one removes itself when it lands.
 */
export function burst(
	host: HTMLElement,
	x: number,
	y: number,
	count = 18,
	random: () => number = Math.random,
): Animation[] {
	if (!canAnimate(host)) return [];
	const animations: Animation[] = [];
	for (let i = 0; i < count; i++) {
		const piece = document.createElement("span");
		const size = 9 * (0.7 + random() * 0.6);
		piece.className = "fb-confetti";
		piece.setAttribute("aria-hidden", "true");
		piece.style.cssText = `left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;background:${COLORS[i % COLORS.length]};border-radius:${i % 3 === 0 ? "50%" : i % 2 ? "50% 50% 50% 0" : "2px"}`;
		host.append(piece);
		const angle = -Math.PI / 2 + (random() - 0.5) * Math.PI * 1.6;
		const distance = 40 + random() * 90;
		const dx = Math.cos(angle) * distance;
		const dy = Math.sin(angle) * distance;
		const turn = (random() - 0.5) * 300;
		const animation = piece.animate(
			[
				{ transform: "translate(0, 0) scale(.4) rotate(0)", opacity: 1 },
				{
					transform: `translate(${dx}px, ${dy}px) scale(1) rotate(${turn}deg)`,
					opacity: 1,
					offset: 0.55,
				},
				{
					transform: `translate(${dx * 1.1}px, ${dy + distance * 0.5}px) scale(.8) rotate(${turn * 1.6}deg)`,
					opacity: 0,
				},
			],
			{ duration: 900 + random() * 300, easing: EASE_OUT, fill: "forwards" },
		);
		const remove = () => piece.remove();
		animation.addEventListener?.("finish", remove);
		animation.addEventListener?.("cancel", remove);
		animations.push(animation);
	}
	return animations;
}
