/**
 * Whether what was typed confirms deleting something called `name`: its
 * exact name, spaces around it aside (as the server checks it).
 */
export const confirmsName = (typed: string, name: string): boolean =>
	typed.trim() === name;
