import { cimd } from "@better-auth/cimd";
import { fetchClientMetadataResource } from "@better-auth/cimd/node";
import { mcp } from "@better-auth/mcp";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import {
	admin,
	emailOTP,
	haveIBeenPwned,
	jwt,
	organization,
} from "better-auth/plugins";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { eq } from "drizzle-orm";
import { db } from "#/db";
import * as schema from "#/db/schema";
import {
	DEFAULT_LOCALE,
	messages,
	preferredLocale,
	resolveVisitorLocale,
} from "#/i18n";
import { errorText } from "#/server/errors";
import {
	checkMemberLimit,
	checkOrganizationLimit,
	memberCount,
} from "#/server/Limits";
import { sendMail } from "#/server/mailer";
import { CLIENT_IP_HEADER } from "#/server/rate-limit";
import {
	emailVerificationProblem,
	emailVerificationRequired,
	VERIFICATION_CODE,
} from "./email-verification";
import { hasLegalLinks } from "./legal";
import { passwordPolicy } from "./password-policy";
import { checkSetupCode } from "./setup-code";
import { invitationProvesEmail, signupPolicy } from "./signup";

const passwords = passwordPolicy();

/** The server-wide role (user.role) of the people who run this server. */
export const SERVER_ADMIN_ROLE = "admin";

// Every endpoint of Better Auth's admin plugin.
const ADMIN_PLUGIN_PATHS = [
	"/admin/set-role",
	"/admin/get-user",
	"/admin/create-user",
	"/admin/update-user",
	"/admin/list-users",
	"/admin/list-user-sessions",
	"/admin/unban-user",
	"/admin/ban-user",
	"/admin/impersonate-user",
	"/admin/stop-impersonating",
	"/admin/revoke-user-session",
	"/admin/revoke-user-sessions",
	"/admin/remove-user",
	"/admin/set-user-password",
	"/admin/has-permission",
];
// Sign-up errors, in the visitor's language: their choice in the page's
// selector (cookie), else their browser's.
const requestLocale = (request?: Request) =>
	resolveVisitorLocale({
		cookie: request?.headers.get("cookie"),
		acceptLanguage: request?.headers.get("accept-language"),
	}).locale;
const baseUrl = (
	process.env.BETTER_AUTH_URL ?? "http://localhost:3000"
).replace(/\/$/, "");

// EMAIL_VERIFICATION=true without SMTP would lock every new account out:
// refuse to start (scripts/migrate.ts says so first in the Docker image).
const verificationProblem = emailVerificationProblem();
if (verificationProblem) throw new Error(verificationProblem);
const verifyEmails = emailVerificationRequired();

/** The person behind an email, for the language of the emails we send them. */
const findPerson = async (email: string) => {
	const [person] = await db
		.select({
			name: schema.user.name,
			emailVerified: schema.user.emailVerified,
			locale: schema.user.locale,
			detectedLocale: schema.user.detectedLocale,
		})
		.from(schema.user)
		.where(eq(schema.user.email, email.toLowerCase()))
		.limit(1);
	return person ?? null;
};

/** The MCP endpoint, as the audience of OAuth access tokens. */
export const MCP_RESOURCE = `${baseUrl}/api/mcp`;

/** Refuses one more member past LIMIT_MEMBERS_PER_ORGANIZATION. */
const refuseMember = async (
	organizationId: string,
	step: "invite" | "join",
) => {
	const refusal = await checkMemberLimit(db, organizationId, step);
	if (refusal)
		throw new APIError("FORBIDDEN", {
			code: "MEMBER_LIMIT_REACHED",
			message: errorText(DEFAULT_LOCALE, "limitMembers", { max: refusal.max }),
		});
};

export const auth = betterAuth({
	database: drizzleAdapter(db, { provider: "pg", schema }),
	// The dashboard's language, set from the user menu (never at sign-up).
	user: {
		additionalFields: {
			locale: { type: "string", required: false, input: false },
			detectedLocale: { type: "string", required: false, input: false },
			// Set at sign-up when the server has terms (TERMS_URL, PRIVACY_URL).
			termsAcceptedAt: { type: "date", required: false, input: false },
		},
	},
	disabledPaths: [
		// OAuth clients get tokens from /oauth2/token only, not from the JWT plugin.
		"/token",
		// Invitations are accepted through their signed link only (see
		// lib/signup.ts). The plugin's own endpoints take the invitation id
		// alone, which every member of the organization sees.
		"/organization/accept-invitation",
		"/organization/reject-invitation",
		// The dashboard never deletes an organization, and this endpoint would
		// leave its projects' screenshots in storage (rows cascade, files do
		// not). Projects are deleted one by one, files included.
		"/organization/delete",
		// The admin plugin only gives accounts a server role and blocks banned
		// ones from signing in. Its endpoints stay closed: /admin goes through
		// server functions that delete workspaces with their files, and nobody
		// can impersonate anyone.
		...ADMIN_PLUGIN_PATHS,
		// Email codes only verify a new account's address (EMAIL_VERIFICATION).
		// Signing in, resetting a password or changing an email by code are
		// other ways in that the rest of the app does not expect.
		"/sign-in/email-otp",
		"/email-otp/check-verification-otp",
		"/email-otp/request-password-reset",
		"/forget-password/email-otp",
		"/email-otp/reset-password",
		"/email-otp/request-email-change",
		"/email-otp/change-email",
		...(verifyEmails
			? []
			: ["/email-otp/send-verification-otp", "/email-otp/verify-email"]),
	],
	emailAndPassword: {
		enabled: true,
		minPasswordLength: passwords.minLength,
		resetPasswordTokenExpiresIn: 60 * 60,
		revokeSessionsOnPasswordReset: true,
		// EMAIL_VERIFICATION=true: no session until the email is verified. Sign-up
		// answers without one, and signing in sends a new code instead.
		requireEmailVerification: verifyEmails,
		// The reset link reached the inbox: that proves the email too.
		onPasswordReset: async ({ user }) => {
			if (user.emailVerified) return;
			await db
				.update(schema.user)
				.set({ emailVerified: true })
				.where(eq(schema.user.id, user.id));
		},
		// With verification on, signing up with a taken email answers like a
		// new account (nobody learns who has one); its owner is told by email.
		onExistingUserSignUp: async ({ user }, request) => {
			const locale = preferredLocale(
				user as { locale?: string | null; detectedLocale?: string | null },
				requestLocale(request),
			);
			const { emails } = messages(locale);
			await sendMail({
				to: user.email,
				locale,
				subject: emails.existingAccount.subject,
				text: emails.existingAccount.text(user.name),
				action: {
					label: emails.existingAccount.action,
					url: `${baseUrl}/login`,
				},
			});
		},
		// Needs SMTP_* in the environment; the login page hides the link otherwise.
		// In the person's language; else the language of the browser asking.
		sendResetPassword: async ({ user, url }, request) => {
			const locale = preferredLocale(
				user as { locale?: string | null; detectedLocale?: string | null },
				requestLocale(request),
			);
			const { emails } = messages(locale);
			await sendMail({
				to: user.email,
				locale,
				subject: emails.passwordReset.subject,
				text: emails.passwordReset.text(user.name),
				action: { label: emails.passwordReset.action, url },
			});
		},
	},
	// The code itself is sent by the emailOTP plugin below.
	emailVerification: {
		sendOnSignUp: verifyEmails,
		sendOnSignIn: verifyEmails,
		// The login page signs in with the password once the code is accepted:
		// the code alone never opens a session.
		autoSignInAfterVerification: false,
	},
	// Sign-in and sign-up attempts are limited per IP (Better Auth's defaults,
	// on in production). The IP is set by /api/auth from the connection, or
	// from X-Forwarded-For when TRUST_PROXY=true (see withClientIp).
	rateLimit: { enabled: process.env.NODE_ENV === "production" },
	advanced: {
		ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] },
	},
	hooks: {
		before: createAuthMiddleware(async (ctx) => {
			// Codes are only sent to verify an email (see disabledPaths).
			if (
				ctx.path === "/email-otp/send-verification-otp" &&
				ctx.body?.type !== "email-verification"
			) {
				throw new APIError("BAD_REQUEST", { message: "Invalid OTP type" });
			}
			if (ctx.path !== "/sign-up/email") return;
			const email: unknown = ctx.body?.email;
			const invite: unknown = ctx.body?.invite;
			const policy = await signupPolicy(
				typeof email === "string" ? email : undefined,
				typeof invite === "string" ? invite : undefined,
			);
			// The first account owns the server, so creating it takes the setup
			// code printed in the server logs (see setup-code.ts).
			if (policy.firstUser && !checkSetupCode(ctx.body?.setupCode)) {
				throw new APIError("FORBIDDEN", {
					message: errorText(requestLocale(ctx.request), "wrongSetupCode"),
				});
			}
			// Said here, before Better Auth looks the email up: with verification
			// on, a refusal while creating the user would read as a success.
			if (!policy.allowed) {
				throw new APIError("FORBIDDEN", {
					message: errorText(requestLocale(ctx.request), "signupClosed"),
				});
			}
		}),
	},
	databaseHooks: {
		user: {
			create: {
				before: async (newUser, ctx) => {
					// The invitation link's token, sent with the sign-up form.
					const body: unknown = ctx?.body?.invite;
					const invite = typeof body === "string" ? body : undefined;
					const policy = await signupPolicy(newUser.email, invite);
					if (!policy.allowed) {
						throw new APIError("FORBIDDEN", {
							message: errorText(requestLocale(ctx?.request), "signupClosed"),
						});
					}
					// No code for the admin (the setup code proves they run the
					// server) nor for an invited person (the link reached the inbox).
					const verified =
						policy.firstUser ||
						(await invitationProvesEmail(newUser.email, invite));
					return {
						data: {
							...newUser,
							...(verified ? { emailVerified: true } : {}),
							// The first account, created with the setup code, runs the server.
							...(policy.firstUser ? { role: SERVER_ADMIN_ROLE } : {}),
							// The sign-up form says creating the account accepts them.
							...(!policy.firstUser && hasLegalLinks()
								? { termsAcceptedAt: new Date() }
								: {}),
						},
					};
				},
			},
		},
	},
	plugins: [
		organization({
			// The server's limits (LIMIT_*), on the plugin's own endpoints too:
			// they can be called directly, not only from the dashboard. The
			// dashboard reads the code and says it in the person's language.
			organizationHooks: {
				beforeCreateOrganization: async ({ user }) => {
					const refusal = await checkOrganizationLimit(user.id);
					if (refusal)
						throw new APIError("FORBIDDEN", {
							code: "ORGANIZATION_LIMIT_REACHED",
							message: errorText(DEFAULT_LOCALE, "limitOrganizations", {
								max: refusal.max,
							}),
						});
				},
				beforeCreateInvitation: async ({ invitation }) => {
					await refuseMember(invitation.organizationId, "invite");
				},
				beforeAddMember: async ({ member }) => {
					// The creator of a new organization always joins it.
					if ((await memberCount(db, member.organizationId)) === 0) return;
					await refuseMember(member.organizationId, "join");
				},
			},
		}),
		admin({
			adminRoles: [SERVER_ADMIN_ROLE],
			// The login page shows its own text for the BANNED_USER code.
			bannedUserMessage: (user) =>
				errorText(
					preferredLocale(
						user as { locale?: string | null; detectedLocale?: string | null },
					),
					"accountBanned",
				),
		}),
		haveIBeenPwned({
			enabled: passwords.breachCheck,
			customPasswordCompromisedMessage:
				"This password appears in a known data breach. Choose another one.",
		}),
		// MCP over OAuth: an MCP client (Claude Code, Cursor…) registers itself,
		// sends the user to /login then /consent, and gets a token bound to
		// /api/mcp. Agents without a browser keep using API tokens instead.
		jwt({ disableSettingJwtHeader: true }),
		mcp({
			loginPage: "/login",
			consentPage: "/consent",
			resource: MCP_RESOURCE,
			allowDynamicClientRegistration: true,
			allowUnauthenticatedClientRegistration: true,
		}),
		cimd({ fetchClientMetadataResource, metadataProfile: "mcp-2026-07-28" }),
		// EMAIL_VERIFICATION=true: a 6-digit code proves a new account's email.
		// Stored hashed; a few wrong tries and it stops working.
		emailOTP({
			otpLength: VERIFICATION_CODE.length,
			expiresIn: VERIFICATION_CODE.expiresInSeconds,
			allowedAttempts: VERIFICATION_CODE.allowedAttempts,
			storeOTP: "hashed",
			disableSignUp: true,
			overrideDefaultEmailVerification: verifyEmails,
			rateLimit: { window: 60, max: 5 },
			// In the person's language; else the language of the browser asking.
			// Accounts already verified get nothing: asking for a code tells
			// nobody whether an email has an account.
			sendVerificationOTP: async ({ email, otp, type }, ctx) => {
				if (type !== "email-verification") return;
				const person = await findPerson(email);
				if (!person || person.emailVerified) return;
				const locale = preferredLocale(person, requestLocale(ctx?.request));
				const { emails } = messages(locale);
				await sendMail({
					to: email,
					locale,
					subject: emails.verificationCode.subject(otp),
					text: emails.verificationCode.text({
						name: person.name,
						code: otp,
						minutes: VERIFICATION_CODE.expiresInSeconds / 60,
					}),
				});
			},
		}),
		// Must stay last: forwards Set-Cookie headers from server functions.
		tanstackStartCookies(),
	],
});

export type Session = typeof auth.$Infer.Session;
