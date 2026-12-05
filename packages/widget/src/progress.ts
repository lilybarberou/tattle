import type { ReporterStatus } from "./reporter";

/** The four steps a report goes through, as the reporter sees them. */
export const STEPS = ["received", "planned", "in_progress", "fixed"] as const;

/**
 * Where a report is among `STEPS`, from 0 to 3, or -1 when it left them
 * (not kept: "wont_fix").
 */
export function stepOf(status: ReporterStatus): number {
	if (status === "wont_fix") return -1;
	const index = STEPS.indexOf(status as (typeof STEPS)[number]);
	return index === -1 ? 0 : index;
}

/** Up to two initials of a name, e.g. "Camille Roux" → "CR". */
export function initials(name: string): string {
	const words = name
		.replace(/[^\p{L}\p{N}\s'’-]/gu, " ")
		.split(/[\s-]+/)
		.map((word) => word.replace(/^\p{L}['’]/u, ""))
		.filter(Boolean);
	const letters = words
		.slice(0, 2)
		.map((word) => Array.from(word)[0] ?? "")
		.join("");
	return letters.toLocaleUpperCase() || "?";
}

/** Shows the message counter only as the limit comes near. */
export const COUNTER_FROM = 0.9;
