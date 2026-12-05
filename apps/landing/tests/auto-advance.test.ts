import { describe, expect, it } from "vitest";
import {
	type Clock,
	createAutoAdvance,
	HOVER_IDLE,
	readingTime,
} from "../src/lib/auto-advance";

/** A clock the test moves by hand. */
function fakeClock() {
	let now = 0;
	let next = 1;
	const timers = new Map<number, { at: number; fn: () => void }>();
	const clock: Clock = {
		now: () => now,
		setTimeout: (fn, ms) => {
			const id = next++;
			timers.set(id, { at: now + ms, fn });
			return id;
		},
		clearTimeout: (id) => {
			timers.delete(id as number);
		},
	};
	const tick = (ms: number) => {
		const end = now + ms;
		for (;;) {
			const due = [...timers.entries()]
				.filter(([, t]) => t.at <= end)
				.sort((a, b) => a[1].at - b[1].at)[0];
			if (!due) break;
			timers.delete(due[0]);
			now = due[1].at;
			due[1].fn();
		}
		now = end;
	};
	return { clock, tick };
}

function setup(options: { count?: number; duration?: number } = {}) {
	const { clock, tick } = fakeClock();
	const ctrl = createAutoAdvance({
		count: options.count ?? 3,
		duration: options.duration ?? 1000,
		clock,
	});
	return { ctrl, tick, show: () => ctrl.block("offscreen", false) };
}

describe("createAutoAdvance", () => {
	it("waits until the component is on screen", () => {
		const { ctrl, tick, show } = setup();
		tick(5000);
		expect(ctrl.get().index).toBe(0);
		expect(ctrl.get().running).toBe(false);
		show();
		expect(ctrl.get().running).toBe(true);
		tick(999);
		expect(ctrl.get().index).toBe(0);
		tick(1);
		expect(ctrl.get()).toMatchObject({ index: 1, cause: "auto" });
	});

	it("goes back to the first step after the last", () => {
		const { ctrl, tick, show } = setup({ count: 3 });
		show();
		tick(3000);
		expect(ctrl.get().index).toBe(0);
		tick(1000);
		expect(ctrl.get().index).toBe(1);
	});

	it("holds still off screen and in a hidden tab, and keeps the time spent", () => {
		const { ctrl, tick, show } = setup();
		show();
		tick(600);
		ctrl.block("offscreen", true);
		tick(10_000);
		expect(ctrl.get()).toMatchObject({ index: 0, running: false });
		show();
		tick(399);
		expect(ctrl.get().index).toBe(0);
		tick(1);
		expect(ctrl.get().index).toBe(1);

		ctrl.block("hidden", true);
		tick(10_000);
		expect(ctrl.get().index).toBe(1);
		ctrl.block("hidden", false);
		tick(1000);
		expect(ctrl.get().index).toBe(2);
	});

	it("pauses with the keyboard focus inside", () => {
		const { ctrl, tick, show } = setup();
		show();
		ctrl.block("focus", true);
		tick(5000);
		expect(ctrl.get().index).toBe(0);
		ctrl.block("focus", false);
		tick(1000);
		expect(ctrl.get().index).toBe(1);
	});

	it("is not held by a still cursor the page scrolled under", () => {
		// The hook calls pointerMoved() only for a real movement: a still
		// cursor calls nothing, so the steps go on.
		const { ctrl, tick, show } = setup();
		show();
		tick(1000);
		expect(ctrl.get()).toMatchObject({ index: 1, running: true });
	});

	it("holds while the mouse moves, and goes on once it is still", () => {
		const { ctrl, tick, show } = setup({ duration: 5000 });
		show();
		tick(1000);
		ctrl.pointerMoved();
		expect(ctrl.get().running).toBe(false);
		// Moving again and again keeps it held.
		for (let n = 0; n < 5; n++) {
			tick(2000);
			ctrl.pointerMoved();
		}
		expect(ctrl.get()).toMatchObject({ index: 0, running: false });
		tick(HOVER_IDLE - 1);
		expect(ctrl.get().running).toBe(false);
		tick(1);
		expect(ctrl.get().running).toBe(true);
		// The 1 s spent before the mouse moved is kept.
		tick(3999);
		expect(ctrl.get().index).toBe(0);
		tick(1);
		expect(ctrl.get().index).toBe(1);
	});

	it("goes on at once when the mouse leaves", () => {
		const { ctrl, tick, show } = setup();
		show();
		ctrl.pointerMoved();
		tick(500);
		ctrl.pointerLeft();
		expect(ctrl.get().running).toBe(true);
		tick(1000);
		expect(ctrl.get().index).toBe(1);
		// The idle timer of the movement does nothing more.
		tick(HOVER_IDLE);
		expect(ctrl.get().running).toBe(true);
	});

	it("stops for good when the visitor picks a step", () => {
		const { ctrl, tick, show } = setup();
		show();
		ctrl.go(2);
		expect(ctrl.get()).toMatchObject({
			index: 2,
			cause: "manual",
			auto: false,
			running: false,
		});
		tick(10_000);
		expect(ctrl.get().index).toBe(2);
		ctrl.go(-1);
		expect(ctrl.get().index).toBe(2);
		ctrl.go(3);
		expect(ctrl.get().index).toBe(0);
	});

	it("plays again from the start of the step, even under the mouse", () => {
		const { ctrl, tick, show } = setup();
		show();
		tick(700);
		ctrl.go(1);
		const epoch = ctrl.get().epoch;
		ctrl.pointerMoved();
		ctrl.play();
		expect(ctrl.get()).toMatchObject({ auto: true, running: true });
		expect(ctrl.get().epoch).toBeGreaterThan(epoch);
		tick(999);
		expect(ctrl.get().index).toBe(1);
		tick(1);
		expect(ctrl.get()).toMatchObject({ index: 2, cause: "auto" });
	});

	it("pause keeps the step and play does not run off screen", () => {
		const { ctrl, tick, show } = setup();
		show();
		ctrl.pause();
		tick(5000);
		expect(ctrl.get()).toMatchObject({ index: 0, auto: false });
		ctrl.block("offscreen", true);
		ctrl.play();
		expect(ctrl.get()).toMatchObject({ auto: true, running: false });
		tick(5000);
		expect(ctrl.get().index).toBe(0);
	});

	it("does not start on its own when asked not to (reduced motion)", () => {
		const { clock, tick } = fakeClock();
		const ctrl = createAutoAdvance({
			count: 3,
			duration: 1000,
			auto: false,
			clock,
		});
		ctrl.block("offscreen", false);
		tick(5000);
		expect(ctrl.get()).toMatchObject({ index: 0, running: false });
		ctrl.play();
		tick(1000);
		expect(ctrl.get().index).toBe(1);
	});

	it("gives each step its own length", () => {
		const { clock, tick } = fakeClock();
		const ctrl = createAutoAdvance({
			count: 2,
			duration: (i) => (i === 0 ? 1000 : 3000),
			clock,
		});
		ctrl.block("offscreen", false);
		tick(1000);
		expect(ctrl.get()).toMatchObject({ index: 1, duration: 3000 });
		tick(2999);
		expect(ctrl.get().index).toBe(1);
		tick(1);
		expect(ctrl.get()).toMatchObject({ index: 0, duration: 1000 });
	});

	it("tells its listeners, and a new epoch for each new step", () => {
		const { ctrl, tick, show } = setup();
		let calls = 0;
		const stop = ctrl.subscribe(() => {
			calls++;
		});
		show();
		const epoch = ctrl.get().epoch;
		tick(1000);
		expect(ctrl.get().epoch).toBe(epoch + 1);
		expect(calls).toBeGreaterThanOrEqual(2);
		stop();
		const before = calls;
		tick(1000);
		expect(calls).toBe(before);
	});
});

describe("readingTime", () => {
	it("never goes under the minimum", () => {
		expect(readingTime("Two words", 5000)).toBe(5000);
	});

	it("gives 250 words a minute plus a second, by half seconds", () => {
		const words = Array.from({ length: 30 }, () => "word").join(" ");
		// 30 words: 7.2 s to read, 8.2 s with the look, 8.5 s rounded up.
		expect(readingTime(words, 5000)).toBe(8500);
	});
});
