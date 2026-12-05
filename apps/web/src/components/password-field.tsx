import { useState } from "react";
import { EyeIcon, EyeOffIcon } from "#/components/icons";
import { Input } from "#/components/ui/input";
import { useI18n } from "#/i18n/react";
import { passwordStrength } from "#/lib/password-strength";
import { cn } from "#/lib/utils";

/** A password field with an eye to show what was typed. */
export function PasswordInput({
	className,
	...props
}: Omit<React.ComponentProps<typeof Input>, "type">) {
	const { m } = useI18n();
	const [shown, setShown] = useState(false);
	return (
		<div className="relative">
			<Input
				type={shown ? "text" : "password"}
				className={cn("pr-11", className)}
				{...props}
			/>
			<button
				type="button"
				aria-label={
					shown ? m.auth.login.hidePassword : m.auth.login.showPassword
				}
				aria-pressed={shown}
				onClick={() => setShown(!shown)}
				className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-muted-foreground hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2"
			>
				{shown ? (
					<EyeOffIcon className="size-4" />
				) : (
					<EyeIcon className="size-4" />
				)}
			</button>
		</div>
	);
}

/**
 * Four bars under a new password, and a word: a hint while typing, before
 * the server's rule is met or missed at sending.
 */
export function PasswordStrength({
	password,
	minLength,
	id,
}: {
	password: string;
	minLength: number;
	id?: string;
}) {
	const { m } = useI18n();
	const t = m.auth.login.strength;
	const score = passwordStrength(password, minLength);
	const words = [t.short(minLength), t.weak, t.fair, t.good, t.strong];
	return (
		<div id={id} className="space-y-1.5">
			{/* biome-ignore lint/a11y/useSemanticElements: four styled bars, which <meter> cannot draw the same in every browser */}
			<div
				role="meter"
				aria-label={t.label}
				aria-valuemin={0}
				aria-valuemax={4}
				aria-valuenow={score}
				aria-valuetext={words[score]}
				className="flex gap-1"
			>
				{[1, 2, 3, 4].map((bar) => (
					<span
						key={bar}
						className={cn(
							"h-1 flex-1 rounded-full bg-rule transition-colors",
							bar <= score &&
								(score === 1
									? "bg-negative"
									: score === 2
										? "bg-state-progress"
										: "bg-brand"),
						)}
					/>
				))}
			</div>
			<p className="text-xs text-muted-foreground">
				{password ? words[score] : m.auth.login.minLength(minLength)}
			</p>
		</div>
	);
}
