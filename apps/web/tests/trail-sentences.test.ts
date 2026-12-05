import { describe, expect, it } from "vitest";
import {
	buildTrail,
	describeStep,
	errorHeadline,
	errorPlace,
	requestPath,
	trailLine,
} from "#/shared/trail";

describe("telling a step as a sentence", () => {
	it("reads what the SDKs record", () => {
		expect(describeStep({ category: "navigation", message: "/cart" })).toEqual({
			action: "open",
			target: "/cart",
		});
		expect(
			describeStep({ category: "click", message: "button “Pay 84,00 €” #pay" }),
		).toEqual({ action: "click", target: "Pay 84,00 €", named: true });
		expect(describeStep({ category: "click", message: "div #root" })).toEqual({
			action: "click",
			target: "div #root",
			named: false,
		});
		expect(
			describeStep({ category: "input", message: "Changed “Postcode” (text)" }),
		).toEqual({ action: "fill", target: "Postcode" });
		expect(describeStep({ category: "app", message: "Left the tab" })).toEqual({
			action: "leave",
			app: false,
		});
		expect(
			describeStep({ category: "app", message: "Came back to the app" }),
		).toEqual({ action: "return", app: true });
	});

	it("keeps a step the app added itself as it is", () => {
		expect(
			describeStep({ category: "checkout", message: "Coupon applied" }),
		).toEqual({
			action: "other",
			category: "checkout",
			target: "Coupon applied",
		});
		expect(describeStep({ category: "input", message: "Typed fast" })).toEqual({
			action: "other",
			category: "input",
			target: "Typed fast",
		});
	});
});

describe("errors and requests in the timeline", () => {
	it("finds the file and line of an error, and its first line", () => {
		expect(
			errorPlace(
				"pay@https://shop.example/assets/checkout.js:212:18\nonClick@https://shop.example/assets/checkout.js:198:5",
			),
		).toBe("checkout.js:212");
		expect(
			errorPlace("    at pay (http://localhost:3000/src/app.tsx:12:4)"),
		).toBe("app.tsx:12");
		expect(errorPlace(undefined)).toBeUndefined();
		expect(errorPlace("no frames here")).toBeUndefined();
		expect(errorHeadline("TypeError: boom\n    at x (a.js:1:1)")).toBe(
			"TypeError: boom",
		);
	});

	it("drops the origin of a request to the page's own site", () => {
		const page = "https://shop.example/checkout";
		expect(requestPath("https://shop.example/api/pay?x=1", page)).toBe(
			"/api/pay?x=1",
		);
		expect(requestPath("https://api.stripe.com/v1/intents", page)).toBe(
			"https://api.stripe.com/v1/intents",
		);
		expect(requestPath("/api/cart", page)).toBe("/api/cart");
		expect(requestPath("not a url", "Checkout")).toBe("not a url");
	});

	it("carries the stack and the duration without changing what agents read", () => {
		const trail = buildTrail({
			breadcrumbs: [],
			console: [
				{ level: "error", message: "boom", stack: "a.js:1:2", timestamp: 1 },
			],
			network: [
				{ method: "GET", url: "/x", status: 500, durationMs: 42, timestamp: 2 },
			],
		});
		expect(trail).toMatchObject([
			{ kind: "error", stack: "a.js:1:2" },
			{ kind: "request", durationMs: 42 },
		]);
		expect(trail.map(trailLine)).toEqual([
			"00:00:00 console error: boom",
			"00:00:00 failed request: GET /x → 500",
		]);
	});
});
