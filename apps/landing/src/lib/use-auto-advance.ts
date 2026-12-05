"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createAutoAdvance } from "./auto-advance";
import { prefersReducedMotion } from "./motion";

/**
 * Steps that advance on their own (lib/auto-advance.ts), plugged into the
 * page: the element behind `ref` must be at least half on screen, the tab
 * shown, the mouse elsewhere and the keyboard focus outside. Under reduced
 * motion nothing starts on its own; the play button still does.
 *
 * Rendered on the server with `auto` off, so a page without script shows
 * the first step and no timer.
 */
export function useAutoAdvance<T extends HTMLElement>({
	count,
	duration,
}: {
	count: number;
	duration: number | ((index: number) => number);
}) {
	const ref = useRef<T>(null);
	const [ctrl] = useState(() =>
		createAutoAdvance({ count, duration, auto: false }),
	);
	const state = useSyncExternalStore(ctrl.subscribe, ctrl.get, ctrl.get);

	useEffect(() => {
		const el = ref.current;
		if (!el) return;

		// Half of the component, or half of the screen when it is taller.
		const io = new IntersectionObserver(
			([entry]) => {
				const shown = entry.intersectionRect.height;
				const room = Math.min(
					entry.boundingClientRect.height,
					entry.rootBounds?.height ?? window.innerHeight,
				);
				ctrl.block("offscreen", !(room > 0 && shown / room >= 0.5));
			},
			{ threshold: [0, 0.25, 0.5, 0.75, 1] },
		);
		io.observe(el);

		const onVisibility = () => ctrl.block("hidden", document.hidden);
		onVisibility();
		document.addEventListener("visibilitychange", onVisibility);

		// The mouse only: a finger lifting off a touch screen is not a hover.
		const onEnter = (e: PointerEvent) => {
			if (e.pointerType === "mouse") ctrl.block("hover", true);
		};
		const onLeave = (e: PointerEvent) => {
			if (e.pointerType === "mouse") ctrl.block("hover", false);
		};
		el.addEventListener("pointerenter", onEnter);
		el.addEventListener("pointerleave", onLeave);

		// The keyboard only: a click also focuses a button, and a click on a
		// step already stops the steps.
		const onFocusIn = (e: FocusEvent) => {
			const target = e.target as Element | null;
			if (target?.matches?.(":focus-visible")) ctrl.block("focus", true);
		};
		const onFocusOut = (e: FocusEvent) => {
			if (!el.contains(e.relatedTarget as Node | null))
				ctrl.block("focus", false);
		};
		el.addEventListener("focusin", onFocusIn);
		el.addEventListener("focusout", onFocusOut);

		if (!prefersReducedMotion()) ctrl.play();

		return () => {
			io.disconnect();
			document.removeEventListener("visibilitychange", onVisibility);
			el.removeEventListener("pointerenter", onEnter);
			el.removeEventListener("pointerleave", onLeave);
			el.removeEventListener("focusin", onFocusIn);
			el.removeEventListener("focusout", onFocusOut);
			ctrl.pause();
			ctrl.block("offscreen", true);
		};
	}, [ctrl]);

	return {
		ref,
		...state,
		go: ctrl.go,
		toggle: () => (ctrl.get().auto ? ctrl.pause() : ctrl.play()),
	};
}
