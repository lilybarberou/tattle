import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { eq, like, sql } from "drizzle-orm";
import {
	afterAll,
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vitest";

// EMAIL_VERIFICATION is read once, when Better Auth is set up: on for this
// file's own modules. SMTP_HOST is never contacted, mail goes to the outbox.
const previous = vi.hoisted(() => {
	const saved = {
		EMAIL_VERIFICATION: process.env.EMAIL_VERIFICATION,
		SMTP_HOST: process.env.SMTP_HOST,
	};
	process.env.EMAIL_VERIFICATION = "true";
	process.env.SMTP_HOST = "smtp.example.invalid";
	return saved;
});

import { db } from "#/db";
import { invitation, user, verification } from "#/db/schema";
import { auth } from "#/lib/auth";
import { setupCode } from "#/lib/setup-code";
import { signInvitation } from "#/lib/signup";
import { captureMail, type Mail, stopCapturingMail } from "#/server/mailer";
import { createOrganization, createUser } from "./helpers/factories";
import { setupTestDatabase } from "./helpers/runtime";
import { authRequest, cookieOf } from "./helpers/session";

setupTestDatabase();

let outbox: Mail[];
beforeAll(() => {
	outbox = captureMail();
});
beforeEach(() => {
	outbox.length = 0;
});
afterEach(() => {
	vi.unstubAllEnvs();
});
afterAll(() => {
	stopCapturingMail();
	for (const [name, value] of Object.entries(previous)) {
		if (value === undefined) delete process.env[name];
		else process.env[name] = value;
	}
});

const PASSWORD = "a-long-enough-password";

/** Better Auth sends the code once the sign-up's transaction is done. */
const codesFor = async (email: string) => {
	for (let i = 0; i < 50; i++) {
		const codes = outbox
			.filter((mail) => mail.to === email && /\d{6}/.test(mail.subject))
			.map((mail) => mail.subject.match(/\d{6}/)?.[0] as string);
		if (codes.length > 0) return codes;
		await new Promise((resolve) => setTimeout(resolve, 20));
	}
	return [];
};
const lastCode = async (email: string) => (await codesFor(email)).at(-1);

const signUp = (email: string, extra: Record<string, unknown> = {}) =>
	authRequest("/sign-up/email", {
		name: "Grace",
		email,
		password: PASSWORD,
		...extra,
	});
const signIn = (email: string, password = PASSWORD) =>
	authRequest("/sign-in/email", { email, password });
const verify = (email: string, otp: string) =>
	authRequest("/email-otp/verify-email", { email, otp });
const resend = (email: string, type = "email-verification") =>
	authRequest("/email-otp/send-verification-otp", { email, type });
const errorCode = async (response: Response) =>
	((await response.json()) as { code?: string }).code;

/** Open sign-up on a server that already has its admin. */
const openServer = async () => {
	await createUser({ email: "admin@example.com" });
	vi.stubEnv("ALLOW_SIGNUP", "true");
};

describe("signing up with EMAIL_VERIFICATION=true", () => {
	it("opens no session and emails a 6-digit code, in the reader's language", async () => {
		await openServer();
		const response = await signUp("new@example.com");
		expect(response.status).toBe(200);
		const body = (await response.json()) as {
			token: string | null;
			user: { emailVerified: boolean };
		};
		expect(body.token).toBeNull();
		expect(body.user.emailVerified).toBe(false);
		expect(cookieOf(response)).not.toContain("session_token");

		const [code] = await codesFor("new@example.com");
		expect(code).toMatch(/^\d{6}$/);
		const mail = outbox.find((m) => m.to === "new@example.com") as Mail;
		expect(mail.locale).toBe("en");
		expect(mail.subject).toBe(`${code} is your Tattle code`);
		expect(mail.text).toContain(code);
		expect(mail.text).toContain("10 minutes");

		// Stored hashed: reading the database gives nobody the code.
		const [row] = await db
			.select({ value: verification.value })
			.from(verification)
			.where(like(verification.identifier, "%new@example.com"));
		expect(row?.value).not.toContain(code);
	});

	it("writes the code in French to a French browser", async () => {
		await openServer();
		const response = await auth.handler(
			new Request("http://localhost:3000/api/auth/sign-up/email", {
				method: "POST",
				headers: {
					"content-type": "application/json",
					origin: "http://localhost:3000",
					"accept-language": "fr-FR,fr;q=0.9",
				},
				body: JSON.stringify({
					name: "Camille",
					email: "camille@example.com",
					password: PASSWORD,
				}),
			}),
		);
		expect(response.status).toBe(200);
		const [code] = await codesFor("camille@example.com");
		const mail = outbox.find((m) => m.to === "camille@example.com") as Mail;
		expect(mail.locale).toBe("fr");
		expect(mail.subject).toBe(`${code} est votre code Tattle`);
	});

	it("refuses to sign in until the code is entered, then lets them in", async () => {
		await openServer();
		await signUp("new@example.com");
		await codesFor("new@example.com");

		const refused = await signIn("new@example.com");
		expect(refused.status).toBe(403);
		expect(await errorCode(refused)).toBe("EMAIL_NOT_VERIFIED");
		expect(cookieOf(refused)).not.toContain("session_token");
		// Signing in sent a new code, and the first one no longer works.
		const codes = await codesFor("new@example.com");
		expect(codes).toHaveLength(2);

		const wrong = await verify(
			"new@example.com",
			codes[1] === "000000" ? "111111" : "000000",
		);
		expect(wrong.status).toBe(400);
		expect(await errorCode(wrong)).toBe("INVALID_OTP");

		const verified = await verify("new@example.com", codes[1] as string);
		expect(verified.status).toBe(200);
		// The code alone opens no session: the page signs in with the password.
		expect(cookieOf(verified)).not.toContain("session_token");

		const signedIn = await signIn("new@example.com");
		expect(signedIn.status).toBe(200);
		expect(cookieOf(signedIn)).toContain("session_token");
	});

	it("stops accepting a code after 5 wrong tries", async () => {
		await openServer();
		await signUp("new@example.com");
		const code = (await lastCode("new@example.com")) as string;
		const wrongCode = code === "000000" ? "111111" : "000000";
		for (let i = 0; i < 5; i++) {
			expect((await verify("new@example.com", wrongCode)).status).toBe(400);
		}
		const tooMany = await verify("new@example.com", code);
		expect(tooMany.status).toBe(403);
		expect(await errorCode(tooMany)).toBe("TOO_MANY_ATTEMPTS");

		// A new code works.
		expect((await resend("new@example.com")).status).toBe(200);
		const fresh = (await lastCode("new@example.com")) as string;
		expect((await verify("new@example.com", fresh)).status).toBe(200);
	});

	it("refuses an expired code", async () => {
		await openServer();
		await signUp("new@example.com");
		const code = (await lastCode("new@example.com")) as string;
		await db
			.update(verification)
			.set({ expiresAt: new Date(Date.now() - 1000) })
			.where(like(verification.identifier, "%new@example.com"));
		const expired = await verify("new@example.com", code);
		expect(expired.status).toBe(400);
		expect(await errorCode(expired)).toBe("OTP_EXPIRED");
		expect((await signIn("new@example.com")).status).toBe(403);
	});

	it("sends a new code on request, only to accounts still waiting for one", async () => {
		await openServer();
		await signUp("new@example.com");
		await codesFor("new@example.com");
		expect((await resend("new@example.com")).status).toBe(200);
		expect(await codesFor("new@example.com")).toHaveLength(2);

		// Unknown or verified: the same answer, and no email.
		await createUser({ email: "known@example.com" });
		await db
			.update(user)
			.set({ emailVerified: true })
			.where(eq(user.email, "known@example.com"));
		outbox.length = 0;
		expect((await resend("nobody@example.com")).status).toBe(200);
		expect((await resend("known@example.com")).status).toBe(200);
		expect(outbox).toEqual([]);

		// Codes only verify an email: no sign-in or password reset by code.
		expect((await resend("new@example.com", "sign-in")).status).toBe(400);
		expect((await resend("new@example.com", "forget-password")).status).toBe(
			400,
		);
		expect(
			(
				await authRequest("/sign-in/email-otp", {
					email: "new@example.com",
					otp: "123456",
				})
			).status,
		).toBe(404);
	});

	it("answers a taken email like a new one, and tells its owner", async () => {
		await openServer();
		await signUp("taken@example.com");
		const [first] = await codesFor("taken@example.com");
		outbox.length = 0;

		const again = await signUp("taken@example.com", { name: "Mallory" });
		expect(again.status).toBe(200);
		expect(cookieOf(again)).not.toContain("session_token");
		await vi.waitFor(() => expect(outbox).toHaveLength(1));
		expect(outbox[0]).toMatchObject({
			to: "taken@example.com",
			subject: "You already have a Tattle account",
		});
		// The first code still works: the second sign-up changed nothing.
		expect((await verify("taken@example.com", first as string)).status).toBe(
			200,
		);
	});

	it("verifies the email of someone who reset their password by email", async () => {
		await openServer();
		await signUp("new@example.com");
		await codesFor("new@example.com");
		await authRequest("/request-password-reset", {
			email: "new@example.com",
			redirectTo: "/reset-password",
		});
		const reset = await vi.waitFor(() => {
			const mail = outbox.find((m) => m.action?.url.includes("reset-password"));
			if (!mail?.action) throw new Error("no reset email yet");
			return mail.action.url;
		});
		const token = new URL(reset).pathname.split("/").at(-1) as string;
		const changed = await authRequest("/reset-password", {
			token,
			newPassword: "another-long-enough-password",
		});
		expect(changed.status).toBe(200);
		expect(
			(await signIn("new@example.com", "another-long-enough-password")).status,
		).toBe(200);
	});

	it("refuses with a clear error when sign-up is closed", async () => {
		await createUser({ email: "admin@example.com" });
		const refused = await signUp("stranger@example.com");
		expect(refused.status).toBe(403);
		expect(((await refused.json()) as { message: string }).message).toMatch(
			/Sign-up is closed/,
		);
		expect(outbox).toEqual([]);
	});
});

describe("accounts that need no code", () => {
	it("the first account: the setup code proves they run the server", async () => {
		const created = await signUp("admin@example.com", {
			setupCode: setupCode(),
		});
		expect(created.status).toBe(200);
		const [admin] = await db
			.select()
			.from(user)
			.where(eq(user.email, "admin@example.com"));
		expect(admin?.emailVerified).toBe(true);
		const signedIn = await signIn("admin@example.com");
		expect(signedIn.status).toBe(200);
		expect(cookieOf(signedIn)).toContain("session_token");
		expect(await codesFor("admin@example.com")).toEqual([]);
	});

	it("an invited person: the signed link reached their inbox", async () => {
		const inviter = await createUser({ email: "admin@example.com" });
		const org = await createOrganization();
		const id = randomUUID();
		await db.insert(invitation).values({
			id,
			organizationId: org.id,
			email: "guest@example.com",
			role: "member",
			status: "pending",
			expiresAt: new Date(Date.now() + 86_400_000),
			inviterId: inviter.id,
		});
		const created = await signUp("guest@example.com", {
			invite: signInvitation(id),
		});
		expect(created.status).toBe(200);
		const signedIn = await signIn("guest@example.com");
		expect(signedIn.status).toBe(200);
		expect(await codesFor("guest@example.com")).toEqual([]);
	});

	it("accounts created before verification existed (migration 0012)", async () => {
		await openServer();
		await signUp("old@example.com");
		await codesFor("old@example.com");
		expect((await signIn("old@example.com")).status).toBe(403);

		const migration = readFileSync(
			new URL("../drizzle/0012_email_verification.sql", import.meta.url),
			"utf8",
		);
		const update = migration
			.split("--> statement-breakpoint")
			.find((statement) => /UPDATE "user"/.test(statement)) as string;
		await db.execute(sql.raw(update));

		expect((await signIn("old@example.com")).status).toBe(200);
	});
});

describe("the terms of a public server", () => {
	it("records when a new account accepted them, only when they are set", async () => {
		await openServer();
		await signUp("before@example.com");
		vi.stubEnv("TERMS_URL", "https://example.org/terms");
		await signUp("after@example.com");
		const rows = await db
			.select({ email: user.email, at: user.termsAcceptedAt })
			.from(user);
		const at = Object.fromEntries(rows.map((r) => [r.email, r.at]));
		expect(at["before@example.com"]).toBeNull();
		expect(at["after@example.com"]).toBeInstanceOf(Date);
		expect(at["admin@example.com"]).toBeNull();
	});
});
