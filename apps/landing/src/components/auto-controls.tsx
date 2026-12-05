import type { CSSProperties } from "react";
import { PauseIcon, PlayIcon } from "./icons";

/**
 * The two pieces every set of steps that advance on their own shows
 * (lib/use-auto-advance.ts): the time left on the current step, and the
 * button that pauses or plays them (WCAG 2.2.2).
 */

/**
 * A thin bar that fills while the step lasts. Give it `key={epoch}` so it
 * starts again with each step; it stops while the steps are held.
 */
export function AutoTime({
	duration,
	running,
}: {
	duration: number;
	running: boolean;
}) {
	return (
		<span
			className="auto-time"
			data-running={running}
			style={{ "--auto-ms": `${duration}ms` } as CSSProperties}
			aria-hidden="true"
		/>
	);
}

export function AutoToggle({
	auto,
	onToggle,
	pause,
	play,
}: {
	auto: boolean;
	onToggle: () => void;
	/** What the button says while the steps advance. */
	pause: string;
	/** What it says while they stay still. */
	play: string;
}) {
	const label = auto ? pause : play;
	return (
		<button
			type="button"
			className="ib bordered auto-toggle"
			onClick={onToggle}
			aria-label={label}
			title={label}
		>
			{auto ? (
				<PauseIcon size={16} weight="fill" aria-hidden />
			) : (
				<PlayIcon size={16} weight="fill" aria-hidden />
			)}
		</button>
	);
}
