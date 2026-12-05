import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import * as z from "zod/mini";
import { AuthShell, authErrorMessage } from "#/components/auth-shell";
import { TriangleAlertIcon } from "#/components/icons";
import { PasswordInput, PasswordStrength } from "#/components/password-field";
import { Button } from "#/components/ui/button";
import { Label } from "#/components/ui/label";
import { useI18n } from "#/i18n/react";
import { authClient } from "#/lib/auth-client";
import { lenient } from "#/lib/search-params";
import { getSignupStateFn } from "#/server/fns";

// Better Auth sends people here as /reset-password?token=… (or ?error=… when
// the link is invalid or expired).
export const Route = createFileRoute("/reset-password")({
	validateSearch: z.object({
		token: lenient(z.string()),
		error: lenient(z.string()),
	}),
	loader: () => getSignupStateFn({ data: {} }),
	component: ResetPassword,
});

function ResetPassword() {
	const { token, error: linkError } = Route.useSearch();
	const { minPasswordLength } = Route.useLoaderData();
	const navigate = useNavigate();
	const { m } = useI18n();
	const t = m.auth.reset;
	const [error, setError] = useState<string | null>(null);
	const [pending, setPending] = useState(false);
	const [password, setPassword] = useState("");

	if (!token || linkError) {
		return (
			<AuthShell title={t.expiredTitle} intro={t.expiredIntro}>
				<Link
					to="/forgot-password"
					className="block text-center font-medium underline underline-offset-4"
				>
					{t.sendNew}
				</Link>
			</AuthShell>
		);
	}

	return (
		<AuthShell title={t.title}>
			<form
				className="space-y-4"
				onSubmit={async (event) => {
					event.preventDefault();
					const form = new FormData(event.currentTarget);
					const password = String(form.get("password"));
					if (password !== String(form.get("confirm"))) {
						setError(t.different);
						return;
					}
					setPending(true);
					setError(null);
					const result = await authClient.resetPassword({
						newPassword: password,
						token,
					});
					setPending(false);
					if (result.error) {
						setError(authErrorMessage(m, result.error, t.notChanged));
						return;
					}
					toast.success(t.changed);
					await navigate({ to: "/login" });
				}}
			>
				<div className="space-y-1.5">
					<Label htmlFor="password">{t.newPassword}</Label>
					<PasswordInput
						id="password"
						name="password"
						required
						value={password}
						onChange={(e) => setPassword(e.target.value)}
						aria-describedby="password-strength"
						className="max-md:h-11"
						minLength={minPasswordLength}
						autoComplete="new-password"
					/>
					<PasswordStrength
						id="password-strength"
						password={password}
						minLength={minPasswordLength}
					/>
					<p className="text-xs text-muted-foreground">
						{t.signedOutElsewhere}
					</p>
				</div>
				<div className="space-y-1.5">
					<Label htmlFor="confirm">{t.repeat}</Label>
					<PasswordInput
						id="confirm"
						name="confirm"
						required
						aria-invalid={error === t.different || undefined}
						aria-describedby={error ? "reset-error" : undefined}
						className="max-md:h-11"
						minLength={minPasswordLength}
						autoComplete="new-password"
					/>
				</div>
				{error && (
					<p
						id="reset-error"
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
					{t.change}
				</Button>
			</form>
		</AuthShell>
	);
}
