"use client";

import { useState } from "react";
import type { Copy, Lang } from "@/i18n";
import { CheckIcon, CopyIcon } from "./icons";

const T: Copy<{ copy: string; copied: string }> = {
	en: { copy: "Copy", copied: "Copied" },
	fr: { copy: "Copier", copied: "Copié" },
};

/** Copies `text`; "Copied" confirms for two seconds. */
export function CopyButton({
	text,
	lang,
	label,
	className = "copy",
	iconOnly = false,
}: {
	text: string;
	lang: Lang;
	/** What is copied, for screen readers when the button shows only an icon. */
	label?: string;
	className?: string;
	iconOnly?: boolean;
}) {
	const t = T[lang];
	const [done, setDone] = useState(false);
	const copy = async () => {
		try {
			await navigator.clipboard.writeText(text);
			setDone(true);
			setTimeout(() => setDone(false), 2000);
		} catch {
			setDone(false);
		}
	};
	const word = done ? t.copied : t.copy;
	return (
		<button
			type="button"
			className={className}
			data-done={done ? "" : undefined}
			onClick={copy}
			aria-label={iconOnly ? `${word}${label ? ` · ${label}` : ""}` : undefined}
		>
			{done ? (
				<CheckIcon size={14} aria-hidden />
			) : (
				<CopyIcon size={14} aria-hidden />
			)}
			{iconOnly ? null : word}
			<span className="sr-only" aria-live="polite">
				{done ? t.copied : ""}
			</span>
		</button>
	);
}
