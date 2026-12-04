import { useRef, useState } from "react";
import { Input } from "#/components/ui/input";
import { useI18n } from "#/i18n/react";
import { splitSetupCode } from "#/lib/password-strength";

/**
 * The server's setup code in three boxes of four: typing moves to the next
 * box, the dashes come by themselves, a whole code pasted anywhere fills the
 * three. A code of another shape (SETUP_CODE set by hand) turns the boxes
 * into one plain field. The form reads it as `setupCode`.
 */
const BOX_KEYS = ["first", "second", "third"];

export function SetupCodeField({
	describedBy,
	invalid,
}: {
	describedBy?: string;
	invalid?: boolean;
}) {
	const { m } = useI18n();
	const [parts, setParts] = useState<[string, string, string]>(["", "", ""]);
	const [free, setFree] = useState<string | null>(null);
	const boxes = [
		useRef<HTMLInputElement>(null),
		useRef<HTMLInputElement>(null),
		useRef<HTMLInputElement>(null),
	];

	if (free !== null)
		return (
			<Input
				id="setupCode"
				name="setupCode"
				value={free}
				onChange={(e) => setFree(e.target.value)}
				required
				autoComplete="off"
				spellCheck={false}
				autoFocus
				className="font-mono max-md:h-11"
				aria-describedby={describedBy}
				aria-invalid={invalid || undefined}
			/>
		);

	/** Puts `text` from box `from` on, spilling into the next boxes. */
	const fill = (from: number, text: string) => {
		const before = parts.slice(0, from).join("");
		const split = splitSetupCode(before + text);
		if (!split) {
			setFree(before + text);
			return;
		}
		setParts(split);
		const next = split.findIndex((part) => part.length < 4);
		boxes[next === -1 ? 2 : next]?.current?.focus();
	};

	return (
		<div className="flex items-center gap-1.5">
			<input type="hidden" name="setupCode" value={parts.join("-")} />
			{parts.map((part, i) => (
				<span
					key={BOX_KEYS[i]}
					className="flex min-w-0 flex-1 items-center gap-1.5"
				>
					{i > 0 && (
						<span aria-hidden="true" className="text-muted-foreground">
							–
						</span>
					)}
					<Input
						ref={boxes[i]}
						id={i === 0 ? "setupCode" : undefined}
						value={part}
						aria-label={m.auth.login.setupCodePart(i + 1)}
						aria-describedby={describedBy}
						aria-invalid={invalid || undefined}
						required
						autoComplete="off"
						spellCheck={false}
						autoCapitalize="characters"
						placeholder="····"
						className="min-w-0 flex-1 text-center font-mono tracking-widest uppercase max-md:h-11"
						onPaste={(e) => {
							e.preventDefault();
							fill(i, e.clipboardData.getData("text"));
						}}
						onChange={(e) => {
							const value = e.target.value
								.toUpperCase()
								.replace(/[^A-Z0-9]/g, "");
							if (value.length <= 4) {
								const next: [string, string, string] = [...parts];
								next[i] = value;
								setParts(next);
								if (value.length === 4 && i < 2) boxes[i + 1]?.current?.focus();
								return;
							}
							// Typed past the last box: a code of another shape.
							if (i === 2) setFree(`${parts.slice(0, 2).join("-")}-${value}`);
							else fill(i, value);
						}}
						onKeyDown={(e) => {
							if (e.key === "Backspace" && part === "" && i > 0)
								boxes[i - 1]?.current?.focus();
						}}
					/>
				</span>
			))}
		</div>
	);
}
