/**
 * Up to two initials for a face: the first letters of the first and last
 * words ("Marie Lefort" → "ML", "Jean-Pierre Dupont" → "JD"), one for a
 * single word. An email address counts by its local part
 * ("marie.lefort@shop.example" → "ML"). "?" when nothing is left.
 */
export function initials(name: string): string {
	const local = name.includes("@") ? (name.split("@")[0] ?? "") : name;
	const words = local
		.split(name.includes("@") ? /[\s._+-]+/ : /\s+/)
		.map((word) => word.replace(/^[^\p{L}\p{N}]+/u, ""))
		.filter(Boolean);
	const first = words[0];
	if (!first) return "?";
	const last = words.length > 1 ? words[words.length - 1] : undefined;
	const letter = (word: string) => (Array.from(word)[0] ?? "").toUpperCase();
	return letter(first) + (last ? letter(last) : "");
}
