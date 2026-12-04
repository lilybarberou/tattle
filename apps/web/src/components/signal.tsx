import {
	DuplicateIcon,
	HistoryIcon,
	type Icon,
	ImageIcon,
	MessageCircleIcon,
	TerminalIcon,
	WifiOffIcon,
} from "#/components/icons";
import { useI18n } from "#/i18n/react";
import { cn } from "#/lib/utils";

/**
 * What a report or an issue carries that helps decide: console errors,
 * failed requests, a probable duplicate, a regression, a person waiting for
 * a reply, a screenshot. Each is a small pill with an icon and its words, so
 * the meaning never rests on the colour alone.
 */
export type SignalProps =
	| { kind: "errors"; count: number }
	| { kind: "failed"; count: number }
	| { kind: "duplicate"; number: number }
	| { kind: "regression"; release?: string | null }
	| { kind: "reply" }
	| { kind: "screenshot" };

type Tone = "negative" | "accent" | "neutral";

const LOOK: Record<SignalProps["kind"], { icon: Icon; tone: Tone }> = {
	errors: { icon: TerminalIcon, tone: "negative" },
	failed: { icon: WifiOffIcon, tone: "negative" },
	duplicate: { icon: DuplicateIcon, tone: "accent" },
	regression: { icon: HistoryIcon, tone: "negative" },
	reply: { icon: MessageCircleIcon, tone: "accent" },
	screenshot: { icon: ImageIcon, tone: "neutral" },
};

const TONE: Record<Tone, string> = {
	negative: "bg-pill-negative text-pill-negative-ink",
	accent: "bg-brand-soft text-brand",
	neutral: "bg-pill-neutral text-pill-neutral-ink",
};

export function Signal({
	className,
	compact = false,
	...signal
}: SignalProps & {
	className?: string;
	/** Only the icon, its words as its name: for the screenshot in a dense row. */
	compact?: boolean;
}) {
	const { m } = useI18n();
	const t = m.common.signal;
	const text = (() => {
		switch (signal.kind) {
			case "errors":
				return t.errors(signal.count);
			case "failed":
				return t.failed(signal.count);
			case "duplicate":
				return t.duplicateOf(signal.number);
			case "regression":
				return signal.release ? t.regressedIn(signal.release) : t.regressed;
			case "reply":
				return t.awaitingReply;
			case "screenshot":
				return t.screenshot;
		}
	})();
	const { icon: SignalIcon, tone } = LOOK[signal.kind];
	if (compact)
		return (
			<span
				role="img"
				aria-label={text}
				title={text}
				className={cn(
					"inline-flex flex-none text-muted-foreground",
					tone === "negative" && "text-negative",
					tone === "accent" && "text-brand",
					className,
				)}
			>
				<SignalIcon className="size-3.5" aria-hidden />
			</span>
		);
	return (
		<span
			className={cn(
				"inline-flex h-5 flex-none items-center gap-1 rounded-full px-2 text-xs font-medium whitespace-nowrap",
				TONE[tone],
				className,
			)}
		>
			<SignalIcon className="size-3" aria-hidden />
			{text}
		</span>
	);
}
