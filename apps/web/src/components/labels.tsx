import { useRouter } from "@tanstack/react-router";
import { createContext, use, useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import { useI18n } from "#/i18n/react";
import { cn } from "#/lib/utils";
import { setLabelColorFn } from "#/server/fns";
import {
	hueOf,
	type LabelColor,
	nextLabelColor,
	normalizeLabel,
} from "#/shared/labels";

/** The token class of each colour (styles.css, --label-*). */
export const LABEL_DOT_CLASS: Record<LabelColor, string> = {
	red: "bg-label-red",
	orange: "bg-label-orange",
	blue: "bg-label-blue",
	purple: "bg-label-purple",
	teal: "bg-label-teal",
	green: "bg-label-green",
	gold: "bg-label-gold",
	pink: "bg-label-pink",
};

type LabelColors = {
	projectId: string | null;
	colors: Readonly<Record<string, LabelColor>>;
	/** Sets a label's colour: shown at once, saved for the whole project. */
	setColor: (label: string, color: LabelColor) => Promise<void>;
	/** The colour a new label gets unless another is picked. */
	nextColor: LabelColor;
};

const LabelColorsContext = createContext<LabelColors>({
	projectId: null,
	colors: {},
	setColor: async () => {},
	nextColor: "red",
});

export const useLabelColors = () => use(LabelColorsContext);

/** The current project's label colours, for every chip and picker below it. */
export function LabelColorsProvider({
	projectId,
	colors,
	children,
}: {
	projectId: string | null;
	colors: Readonly<Record<string, LabelColor>>;
	children: React.ReactNode;
}) {
	const router = useRouter();
	const { m } = useI18n();
	// Chosen in this tab and not yet reloaded: shown straight away.
	const [chosen, setChosen] = useState<Record<string, LabelColor>>({});
	const merged = useMemo(() => ({ ...colors, ...chosen }), [colors, chosen]);
	const setColor = useCallback(
		async (label: string, color: LabelColor) => {
			if (!projectId) return;
			const key = normalizeLabel(label);
			setChosen((current) => ({ ...current, [key]: color }));
			try {
				await setLabelColorFn({ data: { projectId, label: key, color } });
				await router.invalidate();
			} catch (error) {
				setChosen(({ [key]: _, ...rest }) => rest);
				toast.error(
					error instanceof Error ? error.message : m.common.errors.generic,
				);
			}
		},
		[projectId, router, m],
	);
	const value = useMemo(
		() => ({
			projectId,
			colors: merged,
			setColor,
			nextColor: nextLabelColor(merged),
		}),
		[projectId, merged, setColor],
	);
	return <LabelColorsContext value={value}>{children}</LabelColorsContext>;
}

/**
 * A label's colour dot: its chosen colour, else the hue computed from its
 * name (how every label looked before colours were chosen).
 */
export function LabelDot({
	label,
	color,
	className,
}: {
	label: string;
	/** Shown instead of the label's own: a colour about to be chosen. */
	color?: LabelColor;
	className?: string;
}) {
	const { colors } = useLabelColors();
	const chosen = color ?? colors[normalizeLabel(label)];
	return (
		<span
			aria-hidden
			className={cn(
				"size-1.5 flex-none rounded-full",
				chosen && LABEL_DOT_CLASS[chosen],
				className,
			)}
			style={
				chosen ? undefined : { background: `hsl(${hueOf(label)} 45% 50%)` }
			}
		/>
	);
}

export function LabelChip({ children }: { children: string }) {
	return (
		<span className="inline-flex h-5 flex-none items-center gap-1.5 rounded-full border px-2 text-xs whitespace-nowrap text-muted-foreground">
			<LabelDot label={children} />
			{children}
		</span>
	);
}
