import {
	createFileRoute,
	Link,
	redirect,
	useNavigate,
} from "@tanstack/react-router";
import { useState } from "react";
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
import { useI18n } from "#/i18n/react";
import { authClient, followRedirect } from "#/lib/auth-client";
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
	const [pending, setPending] = useState(false);
	const [password, setPassword] = useState("");
	// A failed sign-in marks both fields: which one is wrong is not said.
	const invalid = mode === "sign-in" && error !== null ? true : undefined;

	const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		const form = new FormData(event.currentTarget);
		const email = String(form.get("email"));
		const password = String(form.get("password"));
		setPending(true);
		setError(null);
		const result =
			mode === "sign-in"
				? await authClient.signIn.email({ email, password })
				: await authClient.signUp.email({
						email,
						password,
						name: String(form.get("name")),
						// Checked by the server: lets an invited person create their account.
						...(invite ? { invite } : {}),
						// Checked by the server for the first account only.
						...(signup.firstUser
							? { setupCode: String(form.get("setupCode")) }
							: {}),
					} as Parameters<typeof authClient.signUp.email>[0]);
		setPending(false);
		if (result.error) {
			setError(authErrorMessage(m, result.error, m.common.errors.generic));
			return;
		}
		// Joins the organization of the invitation link, when it was sent to
		// this account's email.
		if (invite) {
			const joined = await joins(invite);
			if (!joined.joined) {
				setFull(joined.full);
				setWrongAccount(email);
				return;
			}
		}
		if (followRedirect(result.data)) return;
		await navigate({ to: "/" });
	};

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
							defaultValue={invitedEmail}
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
		</main>
	);
}
