"use client";

import type { ReactNode } from "react";

type TattleGlobal = { open?: (options?: { type?: "bug" | "feature" }) => void };

/** Opens Tattle's own widget, the one bottom right of the page. */
export function FeedbackButton({
	children,
	type,
	className = "inline-btn",
}: {
	children: ReactNode;
	type?: "bug" | "feature";
	className?: string;
}) {
	return (
		<button
			type="button"
			className={className}
			onClick={() =>
				(window as unknown as { Tattle?: TattleGlobal }).Tattle?.open?.(
					type ? { type } : undefined,
				)
			}
		>
			{children}
		</button>
	);
}
