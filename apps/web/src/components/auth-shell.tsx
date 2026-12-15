import type { Messages } from "#/i18n";
import { cn } from "#/lib/utils";
import { AnimatedLogo } from "./animated-logo";
import { LanguageSwitcher } from "./language-switcher";

/**
 * A Better Auth error in the reader's language: its code when we know it,
 * else its own message (the server's hooks already write theirs in the
 * reader's language), else the fallback.
 */
export const authErrorMessage = (
	m: Messages,
	error: { code?: string; message?: string; status?: number },
	fallback: string,
) => {
	if (error.status === 429) return m.auth.tooManyAttempts;
	const known = error.code
		? (m.auth.errorCodes as Record<string, string>)[error.code]
		: undefined;
	return known ?? error.message ?? fallback;
};

/** The frame of the signed-out pages: the mark above one white card. */
export function AuthShell({
	title,
	intro,
	children,
	languages = true,
	wide = false,
}: {
	title: string;
	intro?: React.ReactNode;
	children: React.ReactNode;
	/** The EN / FR selector; off on pages only reached signed in. */
	languages?: boolean;
	/** A wider card, for a page with a form to read. */
	wide?: boolean;
}) {
	return (
		<main className="relative flex min-h-dvh flex-col items-center justify-center gap-6 bg-ground px-4 py-10">
			{languages && <LanguageSwitcher className="absolute top-4 right-4" />}
			{/* The promo video's arrival: the first thing Tattle shows. */}
			<AnimatedLogo word gesture="arrive" className="text-base" />
			<div
				className={cn(
					"w-full space-y-6 rounded-2xl border bg-surface p-7",
					wide ? "max-w-md" : "max-w-sm",
				)}
			>
				<div className="space-y-1">
					<h1 className="text-xl font-semibold">{title}</h1>
					{intro && <p className="text-muted-foreground">{intro}</p>}
				</div>
				{children}
			</div>
		</main>
	);
}
