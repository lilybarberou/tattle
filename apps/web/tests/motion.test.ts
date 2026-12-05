import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DURATIONS, EASINGS, play, SPRINGS, spring } from "#/lib/motion";

const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const token = (name: string) =>
	css.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1]?.trim();

describe("motion tokens", () => {
	it("match styles.css", () => {
		for (const [name, ms] of Object.entries(DURATIONS)) {
			expect(token(`duration-${name}`)).toBe(`${ms}ms`);
		}
		for (const [name, curve] of Object.entries(EASINGS)) {
			expect(token(`ease-${name}`)).toBe(curve);
		}
		for (const [name, config] of Object.entries(SPRINGS)) {
			expect(Number(token(`spring-${name}-damping`))).toBe(config.damping);
			expect(Number(token(`spring-${name}-stiffness`))).toBe(config.stiffness);
			expect(Number(token(`spring-${name}-mass`))).toBe(config.mass);
		}
	});

	it("keep a big moment under 1.5s", () => {
		expect(DURATIONS.moment).toBeGreaterThanOrEqual(900);
		expect(DURATIONS.moment).toBeLessThanOrEqual(1500);
	});
});

describe("spring", () => {
	it("starts at 0, after its delay, and settles at 1", () => {
		expect(spring(0)).toBe(0);
		expect(spring(4, 4, SPRINGS.bouncy)).toBe(0);
		expect(spring(90, 0, SPRINGS.bouncy)).toBeCloseTo(1, 3);
		expect(spring(90, 0, SPRINGS.soft)).toBeCloseTo(1, 2);
	});

	it("overshoots on the bouncy spring, never on the soft one", () => {
		const frames = Array.from({ length: 60 }, (_, f) => f);
		const bouncy = Math.max(...frames.map((f) => spring(f, 0, SPRINGS.bouncy)));
		const soft = Math.max(...frames.map((f) => spring(f, 0, SPRINGS.soft)));
		expect(bouncy).toBeGreaterThan(1.05);
		expect(soft).toBeLessThanOrEqual(1);
	});

	it("is Remotion's damped oscillator", () => {
		// Underdamped: 1 - e^(-ζω0t) (sin(ω1t) ζω0/ω1 + cos(ω1t)).
		const { damping, stiffness, mass } = SPRINGS.snappy;
		const zeta = damping / (2 * Math.sqrt(stiffness * mass));
		const w0 = Math.sqrt(stiffness / mass);
		const w1 = w0 * Math.sqrt(1 - zeta * zeta);
		const t = 10 / 30;
		const expected =
			1 -
			Math.exp(-zeta * w0 * t) *
				(Math.sin(w1 * t) * ((zeta * w0) / w1) + Math.cos(w1 * t));
		expect(spring(10, 0, SPRINGS.snappy)).toBeCloseTo(expected, 10);
	});
});

describe("play", () => {
	it("draws the last frame at once without a browser", async () => {
		const drawn: number[] = [];
		const { done } = play(40, (frame) => drawn.push(frame));
		await done;
		expect(drawn).toEqual([40]);
	});
});
