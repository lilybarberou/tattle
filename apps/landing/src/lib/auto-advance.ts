/**
 * Steps that advance on their own, without React and without a DOM: what the
 * widget tour and "From report to fix" share (components/use-auto-advance.ts
 * plugs it into the page).
 *
 * The steps move only while everything allows it: the visitor has not taken
 * over (`auto`), the component is on screen, the tab is shown, the mouse is
 * not moving over it, and the keyboard focus is not inside it. A pause keeps the time
 * already spent on the step; going to a step by hand stops the automatic
 * advance for good, until `play()`.
 */

/** Why the step changed: on its own, or because the visitor asked. */
export type Cause = "auto" | "manual";

export type AutoAdvanceState = {
	index: number;
	cause: Cause;
	/** The visitor lets the steps advance (the play/pause button). */
	auto: boolean;
	/** The time of the current step is running right now. */
	running: boolean;
	/** Milliseconds this step lasts. */
	duration: number;
	/** Changes each time the current step's time starts again from zero. */
	epoch: number;
};

export type Blocker = "offscreen" | "hidden" | "hover" | "focus";

export type Clock = {
	now: () => number;
	setTimeout: (fn: () => void, ms: number) => unknown;
	clearTimeout: (handle: unknown) => void;
};

export type AutoAdvanceOptions = {
	count: number;
	/** Milliseconds per step, the same for all or step by step. */
	duration: number | ((index: number) => number);
	/** Starts advancing on its own (false under reduced motion). */
	auto?: boolean;
	clock?: Clock;
};

/**
 * A mouse that stops moving over the component no longer holds the steps
 * after this long: a cursor left there while the page scrolls is not
 * someone looking.
 */
export const HOVER_IDLE = 2500;

const systemClock: Clock = {
	now: () => performance.now(),
	setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
	clearTimeout: (handle) =>
		globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>),
};

export function createAutoAdvance({
	count,
	duration,
	auto = true,
	clock = systemClock,
}: AutoAdvanceOptions) {
	const lengthOf = (i: number) =>
		typeof duration === "function" ? duration(i) : duration;
	// Off screen until told otherwise: nothing moves before it is seen.
	const blockers = new Set<Blocker>(["offscreen"]);
	const listeners = new Set<() => void>();
	let state: AutoAdvanceState = {
		index: 0,
		cause: "manual",
		auto,
		running: false,
		duration: lengthOf(0),
		epoch: 0,
	};
	/** Time spent on the current step before the last pause. */
	let spent = 0;
	let startedAt = 0;
	let timer: unknown = null;
	/** Lifts the hover pause once the mouse has been still long enough. */
	let idle: unknown = null;

	const stopIdle = () => {
		if (idle !== null) clock.clearTimeout(idle);
		idle = null;
	};

	const emit = (next: Partial<AutoAdvanceState>) => {
		state = { ...state, ...next };
		for (const listener of listeners) listener();
	};

	const stopTimer = () => {
		if (timer !== null) clock.clearTimeout(timer);
		timer = null;
	};

	/** Starts or stops the clock to match what is allowed now. */
	const sync = () => {
		const shouldRun = state.auto && blockers.size === 0;
		if (shouldRun === state.running) return;
		if (shouldRun) {
			startedAt = clock.now();
			timer = clock.setTimeout(advance, Math.max(0, state.duration - spent));
		} else {
			spent += clock.now() - startedAt;
			stopTimer();
		}
		emit({ running: shouldRun });
	};

	function advance() {
		timer = null;
		const index = (state.index + 1) % count;
		spent = 0;
		startedAt = clock.now();
		const length = lengthOf(index);
		emit({ index, cause: "auto", duration: length, epoch: state.epoch + 1 });
		timer = clock.setTimeout(advance, length);
	}

	return {
		get: () => state,
		subscribe(listener: () => void) {
			listeners.add(listener);
			return () => {
				listeners.delete(listener);
			};
		},
		/** Something keeps the steps still (`on`), or no longer does. */
		block(blocker: Blocker, on: boolean) {
			if (on) blockers.add(blocker);
			else blockers.delete(blocker);
			sync();
		},
		/**
		 * The mouse really moved over the component: the steps hold, until it
		 * leaves or stays still for `HOVER_IDLE`. A cursor that only finds
		 * itself over the component (the page scrolled under it) never calls
		 * this.
		 */
		pointerMoved() {
			stopIdle();
			idle = clock.setTimeout(() => {
				idle = null;
				blockers.delete("hover");
				sync();
			}, HOVER_IDLE);
			if (blockers.has("hover")) return;
			blockers.add("hover");
			sync();
		},
		/** The mouse left the component. */
		pointerLeft() {
			stopIdle();
			blockers.delete("hover");
			sync();
		},
		/** The visitor chose a step: it shows, and nothing moves on its own. */
		go(index: number) {
			const target = ((index % count) + count) % count;
			stopTimer();
			spent = 0;
			emit({
				index: target,
				cause: "manual",
				auto: false,
				running: false,
				duration: lengthOf(target),
				epoch: state.epoch + 1,
			});
		},
		/**
		 * The play button: the steps advance again, from the start of the
		 * current one. Being over or in the component no longer holds them:
		 * the person who pressed play is there.
		 */
		play() {
			stopTimer();
			spent = 0;
			stopIdle();
			blockers.delete("hover");
			blockers.delete("focus");
			emit({ auto: true, running: false, epoch: state.epoch + 1 });
			sync();
		},
		/** The pause button: the steps stay where they are. */
		pause() {
			if (!state.auto) return;
			stopTimer();
			spent = 0;
			emit({ auto: false, running: false });
		},
	};
}

export type AutoAdvance = ReturnType<typeof createAutoAdvance>;

/**
 * How long a step stays: its words read at 250 a minute, plus a second to
 * look at what changed, rounded up to half a second, never less than `min`.
 */
export function readingTime(text: string, min: number): number {
	const words = text.trim().split(/\s+/).filter(Boolean).length;
	const ms = (words * 60_000) / 250 + 1000;
	return Math.max(min, Math.ceil(ms / 500) * 500);
}
