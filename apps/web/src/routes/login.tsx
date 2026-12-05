import {
	createFileRoute,
	Link,
	redirect,
	useNavigate,
} from "@tanstack/react-router";
import { useEffect, useState } from "react";
import * as z from "zod/mini";
import { AnimatedLogo } from "#/components/animated-logo";
import { authErrorMessage } from "#/components/auth-shell";
import { TriangleAlertIcon } from "#/components/icons";
import { LanguageSwitcher } from "#/components/language-switcher";
import { PasswordInput, PasswordStrength } from "#/components/password-field";
import { SetupCodeField } from "#/components/setup-code-field";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { VerificationCodeField } from "#/components/verification-code-field";
import { useI18n } from "#/i18n/react";
import { authClient, followRedirect } from "#/lib/auth-client";
import { VERIFICATION_CODE } from "#/lib/email-verification";
import {
	acceptInvitationFn,
	getSessionFn,
	getSignupStateFn,
} from "#/server/fns";

export const Route = createFileRoute("/login")({
	// An invitation link carries the invited email and a signed token:
	// /login?email=…&invite=…
	// Unknown params are kept: an OAuth authorization (an MCP client signing a
	// person in) arrives here with its signed query, which sign-in must carry.
	validateSearch: z.looseObject({
		email: z.optional(z.string()),
		invite: z.optional(z.string()),
	}),
	beforeLoad: async ({ search }) => {
		const oauth = "client_id" in search;
		const session = oauth ? null : await getSessionFn();
		if (!session) return { signedInAs: null, full: false };
		// Already signed in: an invitation link still makes them join.
		if (search.invite) {
			const result = await joins(search.invite);
			// Another account, a link no longer valid or a workspace with no
			// seat left: say so, rather than open the dashboard as if they
			// had joined.
			if (!result.joined)
				return { signedInAs: session.user.email, full: result.full };
		}
		throw redirect({ to: "/" });
	},
	loaderDeps: ({ search }) => ({ email: search.email, invite: search.invite }),
	// Never shown from the cache: whether this is the first account changes
	// once it is created. A cached "no account yet" made the page open on
	// "Create your account" after the admin signed out, in the same tab.
	gcTime: 0,
	loader: ({ deps }) =>
		getSignupStateFn({ data: { email: deps.email, invite: deps.invite } }),
	component: LoginPage,
});

/** Where the self-hosting guide says how to find the setup code. */
const SETUP_CODE_DOCS =
	"https://github.com/lilybarberou/tattle/blob/main/docs/SELF-HOSTING.md#6-first-visit-create-the-admin-account";

/**
 * Whether the signed-in person joined the organization of this invitation,
 * and when not, whether it was for lack of a seat (the server's limit).
 */
const joins = (invite: string) =>
	acceptInvitationFn({ data: { invite } }).then(
		(result) => ({ joined: result.joined, full: "full" in result }),
		() => ({ joined: false, full: false }),
	);

function LoginPage() {
	const signup = Route.useLoaderData();
	const { email: invitedEmail, invite } = Route.useSearch();
	const { signedInAs, full: noSeat } = Route.useRouteContext();
	const [wrongAccount, setWrongAccount] = useState(signedInAs);
	const [full, setFull] = useState(noSeat);
	const navigate = useNavigate();
	const { m } = useI18n();
	const t = m.auth.login;
	const canSignUp = signup.allowed;
	const [mode, setMode] = useState<"sign-in" | "sign-up">(
		signup.firstUser || (invitedEmail && canSignUp) ? "sign-up" : "sign-in",
	);
	const [error, setError] = useState<string | null>(null);
	const [notice, setNotice] = useState<string | null>(null);
	const [pending, setPending] = useState(false);
	const [password, setPassword] = useState("");
	// The email typed last: kept when going back from the code step.
	const [email, setEmail] = useState(invitedEmail);
	// EMAIL_VERIFICATION: the email waiting for its code, then the code step.
	const [verifying, setVerifying] = useState<string | null>(null);
	const [cooldown, setCooldown] = useState(0);
	// Remounted to empty the code boxes when a new code is sent.
	const [codeField, setCodeField] = useState(0);
	// A failed sign-in marks both fields: which one is wrong is not said.
	const invalid = mode === "sign-in" && error !== null ? true : undefined;

	useEffect(() => {
		if (cooldown <= 0) return;
		const timer = setTimeout(() => setCooldown((left) => left - 1), 1000);
		return () => clearTimeout(timer);
	}, [cooldown]);

	/** A code was just emailed: ask for it. */
	const askForCode = (to: string) => {
		setVerifying(to);
		setError(null);
		setNotice(null);
		setCooldown(signup.resendCooldownSeconds);
	};

	/** Signed in: joins the invitation's organization, then goes on. */
	const signedIn = async (as: string, data: unknown) => {
		// Joins the organization of the invitation link, when it was sent to
		// this account's email.
		if (invite) {
			const joined = await joins(invite);
			if (!joined.joined) {
				setFull(joined.full);
				setWrongAccount(as);
				return;
			}
		}
		if (followRedirect(data)) return;
		await navigate({ to: "/" });
	};

	const signIn = async (as: string) => {
		const result = await authClient.signIn.email({ email: as, password });
		setPending(false);
		if (result.error) {
			// EMAIL_VERIFICATION: signing in sent a new code.
			if (result.error.code === "EMAIL_NOT_VERIFIED") askForCode(as);
			else setError(authErrorMessage(m, result.error, m.common.errors.generic));
			return;
		}
		await signedIn(as, result.data);
	};

	const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		const form = new FormData(event.currentTarget);
		const typed = String(form.get("email"));
		setEmail(typed);
		setPending(true);
		setError(null);
		if (mode === "sign-in") return signIn(typed);
		const result = await authClient.signUp.email({
			email: typed,
			password,
			name: String(form.get("name")),
			// Checked by the server: lets an invited person create their account.
			...(invite ? { invite } : {}),
			// Checked by the server for the first account only.
			...(signup.firstUser ? { setupCode: String(form.get("setupCode")) } : {}),
		} as Parameters<typeof authClient.signUp.email>[0]);
		if (result.error) {
			setPending(false);
			setError(authErrorMessage(m, result.error, m.common.errors.generic));
			return;
		}
		// EMAIL_VERIFICATION: no session yet. The admin and invited people are
		// verified already and sign in straight away; others get a code.
		if (!result.data.token) {
			if (result.data.user.emailVerified) return signIn(typed);
			setPending(false);
			askForCode(typed);
			return;
		}
		setPending(false);
		await signedIn(typed, result.data);
	};

	const verify = async (otp: string) => {
		if (!verifying || pending) return;
		setPending(true);
		setError(null);
		setNotice(null);
		const verified = await authClient.emailOtp.verifyEmail({
			email: verifying,
			otp,
		});
		if (verified.error) {
			setPending(false);
			setError(authErrorMessage(m, verified.error, m.common.errors.generic));
			return;
		}
		// The email is proven: sign in with the password they just typed.
		const result = await authClient.signIn.email({
			email: verifying,
			password,
		});
		setPending(false);
		if (result.error) {
			setVerifying(null);
			setMode("sign-in");
			setError(authErrorMessage(m, result.error, m.common.errors.generic));
			return;
		}
		await signedIn(verifying, result.data);
	};

	const onVerify = (event: React.FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		return verify(String(new FormData(event.currentTarget).get("code")));
	};

	const resend = async () => {
		if (!verifying) return;
		setError(null);
		setNotice(null);
		const sent = await authClient.emailOtp.sendVerificationOtp({
			email: verifying,
			type: "email-verification",
		});
		if (sent.error) {
			setError(authErrorMessage(m, sent.error, m.common.errors.generic));
			return;
		}
		setNotice(m.auth.verify.resent);
		setCodeField((key) => key + 1);
		setCooldown(signup.resendCooldownSeconds);
	};

	const legal = signup.legal;
	const legalFooter = (legal.terms || legal.privacy) && (
		<nav
			aria-label={t.legal.footer}
			className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground"
		>
			{legal.terms && (
				<a
					href={legal.terms}
					target="_blank"
					rel="noreferrer"
					className="hover:text-ink hover:underline"
				>
					{t.legal.termsShort}
				</a>
			)}
			{legal.privacy && (
				<a
					href={legal.privacy}
					target="_blank"
					rel="noreferrer"
					className="hover:text-ink hover:underline"
				>
					{t.legal.privacyShort}
				</a>
			)}
		</nav>
	);

	const heading =
		mode === "sign-in"
			? t.signIn
			: signup.firstUser
				? t.createAdmin
				: t.createYours;
	const intro =
		mode === "sign-up" && signup.firstUser
			? t.firstAccountIntro
			: mode === "sign-up" && invitedEmail
				? t.invitedAs(invitedEmail)
				: m.common.tagline;

	if (wrongAccount) {
		return (
			<main className="relative flex min-h-dvh flex-col items-center justify-center gap-6 bg-ground px-4 pt-16 pb-10 sm:py-10">
				<LanguageSwitcher className="absolute top-4 right-4" />
				<AnimatedLogo word gesture="arrive" className="text-base" />
				<div className="w-full max-w-sm space-y-6 rounded-2xl border bg-surface p-7">
					<div className="space-y-2">
						{full ? (
							<>
								<h1 className="text-xl font-semibold">
									{t.workspaceFullTitle}
								</h1>
								<p className="text-muted-foreground">{t.workspaceFullHelp}</p>
							</>
						) : (
							<>
								<h1 className="text-xl font-semibold">{t.wrongAccountTitle}</h1>
								<p className="text-muted-foreground">
									{t.signedInAs}{" "}
									<span className="font-medium text-ink">{wrongAccount}</span>.
									{invitedEmail ? t.sentToOther(invitedEmail) : t.sentToAnother}
								</p>
								<p className="text-muted-foreground">
									{t.wrongAccountHelp(wrongAccount)}
								</p>
							</>
						)}
					</div>
					<div className="flex flex-col gap-2">
						<Button
							onClick={async () => {
								await authClient.signOut();
								setWrongAccount(null);
								setFull(false);
							}}
						>
							{t.signOut}
						</Button>
						<Button variant="outline" asChild>
							<Link to="/">{t.goToDashboard}</Link>
						</Button>
					</div>
				</div>
			</main>
		);
	}

	if (verifying) {
		const v = m.auth.verify;
		return (
			<main className="relative flex min-h-dvh flex-col items-center justify-center gap-6 bg-ground px-4 pt-16 pb-10 sm:py-10">
				<LanguageSwitcher className="absolute top-4 right-4" />
				<AnimatedLogo word gesture="arrive" className="text-base" />
				<div className="w-full max-w-sm space-y-6 rounded-2xl border bg-surface p-7">
					<div className="space-y-1">
						<h1 className="text-xl font-semibold">{v.title}</h1>
						<p className="text-muted-foreground">
							{v.intro({
								email: verifying,
								minutes: VERIFICATION_CODE.expiresInSeconds / 60,
							})}
						</p>
					</div>
					<form onSubmit={onVerify} className="space-y-4">
						<div className="space-y-1.5">
							<Label htmlFor="code">{v.code}</Label>
							<VerificationCodeField
								key={codeField}
								id="code"
								length={VERIFICATION_CODE.length}
								invalid={error !== null}
								describedBy={error ? "code-error" : "code-help"}
								// A pasted code is not in the field yet: verify what was given.
								onComplete={verify}
							/>
						</div>
						{error && (
							<p
								id="code-error"
								role="alert"
								className="flex items-start gap-2 text-destructive"
							>
								<TriangleAlertIcon className="mt-0.5 size-4 shrink-0" />
								<span>{error}</span>
							</p>
						)}
						{notice && (
							<p role="status" className="text-muted-foreground">
								{notice}
							</p>
						)}
						<Button
							type="submit"
							className="h-11 w-full md:h-10"
							disabled={pending}
						>
							{v.submit}
						</Button>
					</form>
					<p id="code-help" className="text-xs text-muted-foreground">
						{v.notReceived}
					</p>
					<div className="flex items-center justify-between gap-3">
						<button
							type="button"
							className="font-medium text-ink underline underline-offset-4"
							onClick={() => {
								setVerifying(null);
								setError(null);
								setNotice(null);
							}}
						>
							{v.useAnother}
						</button>
						<button
							type="button"
							className="font-medium text-ink underline underline-offset-4 disabled:text-muted-foreground disabled:no-underline"
							disabled={cooldown > 0}
							onClick={resend}
						>
							{cooldown > 0 ? v.resendIn(cooldown) : v.resend}
						</button>
					</div>
				</div>
				{legalFooter}
			</main>
		);
	}

	return (
		<main className="relative flex min-h-dvh flex-col items-center justify-center gap-6 bg-ground px-4 pt-16 pb-10 sm:py-10">
			<LanguageSwitcher className="absolute top-4 right-4" />
			<AnimatedLogo word gesture="arrive" className="text-base" />
			<div className="w-full max-w-sm space-y-6 rounded-2xl border bg-surface p-7">
				<div className="space-y-1">
					<h1 className="text-xl font-semibold">{heading}</h1>
					<p className="text-muted-foreground">{intro}</p>
				</div>
				<form onSubmit={onSubmit} className="space-y-4">
					{mode === "sign-up" && signup.firstUser && (
						<div className="space-y-1.5">
							<Label htmlFor="setupCode">{t.setupCode}</Label>
							<SetupCodeField describedBy="setupCode-help" />
							<p id="setupCode-help" className="text-xs text-muted-foreground">
								{t.setupCodeHelpBefore}{" "}
								<code className="font-mono">[setup]</code>
								{t.setupCodeHelpAfter}{" "}
								<a
									href={SETUP_CODE_DOCS}
									target="_blank"
									rel="noreferrer"
									className="font-medium text-brand hover:underline"
								>
									{t.setupCodeHowTo}
								</a>
							</p>
						</div>
					)}
					{mode === "sign-up" && (
						<div className="space-y-1.5">
							<Label htmlFor="name">{t.name}</Label>
							<Input
								id="name"
								name="name"
								required
								autoComplete="name"
								className="max-md:h-11"
							/>
						</div>
					)}
					<div className="space-y-1.5">
						<Label htmlFor="email">{t.email}</Label>
						<Input
							id="email"
							name="email"
							type="email"
							required
							autoComplete="email"
							defaultValue={email}
							aria-invalid={invalid}
							aria-describedby={invalid ? "login-error" : undefined}
							className="max-md:h-11"
						/>
					</div>
					<div className="space-y-1.5">
						<div className="flex items-baseline justify-between gap-3">
							<Label htmlFor="password">{t.password}</Label>
							{mode === "sign-in" && signup.canResetPassword && (
								<Link
									to="/forgot-password"
									search={{ email: invitedEmail }}
									className="text-xs text-muted-foreground hover:text-ink"
								>
									{t.forgot}
								</Link>
							)}
						</div>
						<PasswordInput
							id="password"
							name="password"
							required
							value={password}
							onChange={(e) => setPassword(e.target.value)}
							aria-invalid={invalid}
							aria-describedby={
								invalid
									? "login-error"
									: mode === "sign-up"
										? "password-strength"
										: undefined
							}
							className="max-md:h-11"
							minLength={
								mode === "sign-up" ? signup.minPasswordLength : undefined
							}
							autoComplete={
								mode === "sign-in" ? "current-password" : "new-password"
							}
						/>
						{mode === "sign-up" && (
							<PasswordStrength
								id="password-strength"
								password={password}
								minLength={signup.minPasswordLength}
							/>
						)}
					</div>
					{error && (
						<p
							id="login-error"
							role="alert"
							className="flex items-start gap-2 text-destructive"
						>
							<TriangleAlertIcon className="mt-0.5 size-4 shrink-0" />
							<span>{error}</span>
						</p>
					)}
					{mode === "sign-up" &&
						!signup.firstUser &&
						(legal.terms || legal.privacy) && (
							<p className="text-xs text-muted-foreground">
								{t.legal.acceptBefore}{" "}
								{legal.terms && (
									<a
										href={legal.terms}
										target="_blank"
										rel="noreferrer"
										className="font-medium text-ink underline underline-offset-4"
									>
										{t.legal.terms}
									</a>
								)}
								{legal.terms && legal.privacy && ` ${t.legal.and} `}
								{legal.privacy && (
									<a
										href={legal.privacy}
										target="_blank"
										rel="noreferrer"
										className="font-medium text-ink underline underline-offset-4"
									>
										{t.legal.privacy}
									</a>
								)}
								{t.legal.acceptAfter}
							</p>
						)}
					<Button
						type="submit"
						className="h-11 w-full md:h-10"
						disabled={pending}
					>
						{mode === "sign-in" ? t.signIn : t.createAccount}
					</Button>
				</form>
				{!signup.firstUser && (
					<p className="text-center text-muted-foreground">
						{mode === "sign-up" ? (
							<>
								{t.haveAccount}{" "}
								<button
									type="button"
									className="font-medium text-ink underline underline-offset-4"
									onClick={() => {
										setMode("sign-in");
										setError(null);
									}}
								>
									{t.signIn}
								</button>
							</>
						) : canSignUp ? (
							<>
								{t.noAccount}{" "}
								<button
									type="button"
									className="font-medium text-ink underline underline-offset-4"
									onClick={() => {
										setMode("sign-up");
										setError(null);
									}}
								>
									{t.createOne}
								</button>
							</>
						) : (
							t.invitationOnly
						)}
					</p>
				)}
			</div>
			{legalFooter}
		</main>
	);
}
