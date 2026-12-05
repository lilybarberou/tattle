"use client";

import { type ReactNode, useEffect, useRef } from "react";

/**
 * The phone's menu: a <details>, so it opens without script. With script it
 * also closes on a link, on Escape and on a click outside.
 */
export function Menu({
	label,
	children,
}: {
	label: ReactNode;
	children: ReactNode;
}) {
	const ref = useRef<HTMLDetailsElement>(null);
	useEffect(() => {
		const el = ref.current;
		if (!el) return;
		const close = () => el.removeAttribute("open");
		const onClick = (e: MouseEvent) => {
			const target = e.target as Element;
			if (!el.contains(target) || target.closest(".menu-panel a")) close();
		};
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape" && el.open) {
				close();
				el.querySelector("summary")?.focus();
			}
		};
		document.addEventListener("click", onClick);
		document.addEventListener("keydown", onKey);
		return () => {
			document.removeEventListener("click", onClick);
			document.removeEventListener("keydown", onKey);
		};
	}, []);
	return (
		<details className="menu" ref={ref}>
			{label}
			{children}
		</details>
	);
}
