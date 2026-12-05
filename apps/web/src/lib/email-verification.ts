/**
 * EMAIL_VERIFICATION=true: a new account proves its email with a 6-digit code
 * before it can sign in. Off by default. The first account (setup code) and
 * accounts created from an invitation link count as verified already, and so
 * do accounts created before the setting existed (migration 0012).
 */
export const emailVerificationRequired = () =>
	process.env.EMAIL_VERIFICATION?.trim() === "true";

/** How long a code works, and how many wrong tries it takes. */
export const VERIFICATION_CODE = {
	length: 6,
	expiresInSeconds: 10 * 60,
	allowedAttempts: 5,
	/** The login page waits this long before offering another code. */
	resendCooldownSeconds: 30,
} as const;

/**
 * Why the server must not start with this setting, or null. Without SMTP no
 * code could be sent, and nobody new could ever sign in.
 */
export function emailVerificationProblem(): string | null {
	const value = process.env.EMAIL_VERIFICATION?.trim();
	if (value && value !== "true" && value !== "false")
		return `EMAIL_VERIFICATION must be "true" or "false", not "${value}".`;
	if (value === "true" && !process.env.SMTP_HOST)
		return "EMAIL_VERIFICATION=true needs SMTP (SMTP_HOST and the other SMTP_* settings): without it no code can be sent and nobody new could sign in.";
	return null;
}
