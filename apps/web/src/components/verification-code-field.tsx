import { useEffect, useRef, useState } from "react";
import { cn } from "#/lib/utils";

/**
 * The digits of a pasted code ("123 456", "Code: 123-456"), or of the field
 * after typing. Past the length, a paste keeps the first ones; the field
 * keeps the last ones, so a code the phone suggests after a few typed
 * digits replaces them.
 */
export const codeDigits = (
	text: string,
	length: number,
	keep: "first" | "last" = "first",
) => {
	const digits = text.replace(/\D/g, "");
	return keep === "first" ? digits.slice(0, length) : digits.slice(-length);
};

const SLOT_KEYS = ["a", "b", "c", "d", "e", "f", "g", "h"];

/**
 * The emailed code, shown as one box per digit. Underneath is one plain
 * field: the phone's keyboard suggests the code from the email
 * (autocomplete="one-time-code"), a pasted code fills every box whatever its
 * spaces or dashes, and screen readers read one field. The form reads it as
 * `name`; `onComplete` fires when the last digit is in.
 */
export function VerificationCodeField({
	id,
	name = "code",
	length = 6,
	describedBy,
	invalid,
	disabled,
	onComplete,
}: {
	id: string;
	name?: string;
	length?: number;
	describedBy?: string;
	invalid?: boolean;
	disabled?: boolean;
	onComplete?: (code: string) => void;
}) {
	const [value, setValue] = useState("");
	const input = useRef<HTMLInputElement>(null);
	// The code step replaces the form whose button was pressed: focus moves
	// to the code rather than being lost.
	useEffect(() => input.current?.focus(), []);
	const [focused, setFocused] = useState(false);
	const current = Math.min(value.length, length - 1);
	const update = (next: string) => {
		setValue(next);
		if (next.length === length && next !== value) onComplete?.(next);
	};
	// Typing always adds at the end, wherever the hidden caret was put.
	const caretToEnd = (input: HTMLInputElement) =>
		input.setSelectionRange(input.value.length, input.value.length);

	return (
		<div className="relative">
			<input
				ref={input}
				id={id}
				name={name}
				value={value}
				onChange={(e) => update(codeDigits(e.target.value, length, "last"))}
				onPaste={(e) => {
					// A pasted code replaces what was there.
					e.preventDefault();
					update(codeDigits(e.clipboardData.getData("text"), length));
				}}
				onFocus={(e) => {
					setFocused(true);
					caretToEnd(e.currentTarget);
				}}
				onBlur={() => setFocused(false)}
				onClick={(e) => caretToEnd(e.currentTarget)}
				type="text"
				inputMode="numeric"
				autoComplete="one-time-code"
				pattern={`[0-9]{${length}}`}
				required
				spellCheck={false}
				disabled={disabled}
				aria-describedby={describedBy}
				aria-invalid={invalid || undefined}
				className="absolute inset-0 z-10 size-full cursor-text opacity-0 disabled:cursor-not-allowed"
			/>
			<div
				aria-hidden="true"
				className="grid gap-1.5"
				style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }}
			>
				{SLOT_KEYS.slice(0, length).map((key, i) => (
					<div
						key={key}
						className={cn(
							"flex h-11 items-center justify-center rounded-md border border-input bg-surface font-mono text-lg tabular-nums transition-[color,box-shadow]",
							focused && i === current && "border-ring ring-[3px] ring-ring/50",
							invalid && "border-destructive",
							disabled && "opacity-50",
						)}
					>
						{value[i] ?? ""}
					</div>
				))}
			</div>
		</div>
	);
}
