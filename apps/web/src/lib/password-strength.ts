/**
 * A rough strength for the bar under a new password: a hint while typing,
 * not a rule (the server keeps its own: the minimum length and, when it is
 * on, the known-breach check). 0 is too short, then 1 to 4 bars.
 */
export type Strength = 0 | 1 | 2 | 3 | 4;

export function passwordStrength(
	password: string,
	minLength: number,
): Strength {
	if (password.length < minLength) return 0;
	const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) =>
		re.test(password),
	).length;
	// The same character over and over is weak whatever its length.
	if (new Set(password).size <= 2) return 1;
	let score = 1;
	if (password.length >= minLength + 4) score += 1;
	if (password.length >= Math.max(16, minLength + 8)) score += 1;
	if (kinds >= 3) score += 1;
	if (kinds <= 1 && password.length < 20) score -= 1;
	return Math.min(4, Math.max(1, score)) as Strength;
}

/**
 * The setup code split into its three groups of four, as the boxes show it.
 * Null when the text is not a code of that shape (a SETUP_CODE of another
 * form): the page then falls back to one plain field.
 */
export function splitSetupCode(text: string): [string, string, string] | null {
	const clean = text.toUpperCase().replace(/[^A-Z0-9]/g, "");
	if (clean.length > 12) return null;
	return [clean.slice(0, 4), clean.slice(4, 8), clean.slice(8, 12)];
}
