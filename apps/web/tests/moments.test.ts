import { describe, expect, it } from "vitest";
import {
	celebrate,
	DECISION_QUIET_MS,
	MOMENTS,
	noteTriageDecision,
	shouldCelebrate,
} from "#/lib/moments";

describe("big moments", () => {
	it("are the five of the design", () => {
		expect(MOMENTS).toEqual([
			"triage-empty",
			"first-report",
			"sent",
			"done",
			"reply",
		]);
	});

	it("never play under reduced motion", () => {
		for (const moment of MOMENTS) {
			expect(shouldCelebrate(moment, { reducedMotion: true })).toBe(false);
		}
	});

	it("wait while Triage decisions are being chained", () => {
		const decidedAt = 1_000_000;
		const during = { decidedAt, now: decidedAt + 1500, reducedMotion: false };
		const after = {
			decidedAt,
			now: decidedAt + DECISION_QUIET_MS,
			reducedMotion: false,
		};
		expect(shouldCelebrate("done", during)).toBe(false);
		expect(shouldCelebrate("first-report", during)).toBe(false);
		expect(shouldCelebrate("done", after)).toBe(true);
		// Triage emptied is the end of the chain: it plays right after.
		expect(shouldCelebrate("triage-empty", during)).toBe(true);
	});

	it("play with no decision taken", () => {
		expect(shouldCelebrate("sent", { reducedMotion: false })).toBe(true);
	});

	it("hold back after a recorded decision", () => {
		noteTriageDecision(5_000);
		expect(shouldCelebrate("reply", { now: 6_000, reducedMotion: false })).toBe(
			false,
		);
		noteTriageDecision(Number.NEGATIVE_INFINITY);
	});

	it("do nothing without a browser", () => {
		expect(celebrate("sent")).toBe(false);
	});
});
