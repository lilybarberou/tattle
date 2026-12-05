/** Sign-in, sign-up, password reset, onboarding and OAuth consent. */
export const auth = {
	/** Better Auth's error codes, shown instead of its English message. */
	errorCodes: {
		INVALID_EMAIL_OR_PASSWORD: "Invalid email or password",
		INVALID_EMAIL: "Invalid email",
		INVALID_PASSWORD: "Invalid password",
		USER_ALREADY_EXISTS: "An account already uses this email.",
		USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
			"An account already uses this email. Use another one.",
		PASSWORD_TOO_SHORT: "Password too short",
		PASSWORD_TOO_LONG: "Password too long",
		INVALID_TOKEN: "This link is invalid or has expired",
		ORGANIZATION_ALREADY_EXISTS: "This organization already exists",
		PASSWORD_COMPROMISED:
			"This password appears in a known data breach. Choose another one.",
		ORGANIZATION_LIMIT_REACHED:
			"You own as many workspaces as this server allows.",
		MEMBER_LIMIT_REACHED:
			"This workspace has as many members as this server allows, pending invitations included.",
		BANNED_USER:
			"This account is banned from this server. Contact its administrator if you think this is a mistake.",
		EMAIL_NOT_VERIFIED: "Confirm your email first: enter the code we sent you.",
		INVALID_OTP: "Wrong code. Check it and try again.",
		OTP_EXPIRED: "This code has expired. Send a new one.",
		TOO_MANY_ATTEMPTS: "Too many wrong tries for this code. Send a new one.",
	},
	tooManyAttempts: "Too many attempts. Try again in a few minutes.",
	login: {
		signIn: "Sign in",
		createAdmin: "Create the admin account",
		createYours: "Create your account",
		firstAccountIntro:
			"This is the first account on this server. It owns the workspace; sign-up closes after it, and you invite the others.",
		invitedAs: (email: string) => `You were invited as ${email}.`,
		workspaceFullTitle: "This workspace is full",
		workspaceFullHelp:
			"It has reached the number of members this server allows. Your invitation is kept: ask the workspace's admins to free a seat, then open the link again.",
		wrongAccountTitle: "This invitation is not for this account",
		signedInAs: "You are signed in as",
		sentToOther: (email: string) =>
			` The invitation was sent to ${email}, or it was already used, canceled or has expired.`,
		sentToAnother:
			" The invitation was sent to another address, or it was already used, canceled or has expired.",
		wrongAccountHelp: (email: string) =>
			`Sign out, then open the link again to join with the invited address. Or ask for a new invitation to ${email}.`,
		signOut: "Sign out",
		goToDashboard: "Go to the dashboard",
		setupCode: "Setup code",
		setupCodeHelpBefore: "In the server logs, on the line that starts with",
		setupCodeHelpAfter: ". It proves you run this server.",
		name: "Name",
		email: "Email",
		password: "Password",
		minLength: (count: number) => `At least ${count} characters.`,
		forgot: "Forgot your password?",
		createAccount: "Create account",
		haveAccount: "Already have an account?",
		noAccount: "No account yet?",
		createOne: "Create one",
		showPassword: "Show",
		hidePassword: "Hide",
		setupCodePart: (part: number) => `Setup code, part ${part} of 3`,
		setupCodeHowTo: "How to find it",
		strength: {
			label: "Strength",
			short: (count: number) => `Too short: at least ${count} characters.`,
			weak: "Weak: longer, or mix letters, digits and symbols.",
			fair: "Fair",
			good: "Good",
			strong: "Strong",
		},
		invitationOnly:
			"Accounts are created by invitation. Ask a member of your team.",
		legal: {
			acceptBefore: "By creating an account, you accept",
			terms: "the Terms of service",
			and: "and",
			privacy: "the Privacy policy",
			acceptAfter: ".",
			footer: "Legal",
			termsShort: "Terms of service",
			privacyShort: "Privacy policy",
		},
	},
	/** The step after sign-up when the server checks emails (EMAIL_VERIFICATION). */
	verify: {
		title: "Check your email",
		intro: (p: { email: string; minutes: number }) =>
			`Enter the 6-digit code we sent to ${p.email}. It works for ${p.minutes} minutes.`,
		code: "Verification code",
		submit: "Verify and sign in",
		resend: "Send a new code",
		resendIn: (seconds: number) => `New code in ${seconds} s`,
		resent: "New code sent.",
		notReceived:
			"Nothing yet? Look in your spam folder. If this address already has an account, we emailed it to say so: sign in instead.",
		useAnother: "Use another email",
	},
	forgot: {
		checkInbox: "Check your inbox",
		sent: (email: string) =>
			`If an account uses ${email}, we sent it a link to choose a new password. The link works for one hour.`,
		backToSignIn: "Back to sign in",
		title: "Reset your password",
		intro:
			"Enter the email of your account. We'll send you a link to choose a new password.",
		notSent: "The email could not be sent",
		send: "Send the link",
	},
	reset: {
		expiredTitle: "This link no longer works",
		expiredIntro: "Reset links work once, for one hour. Ask for a new one.",
		sendNew: "Send a new link",
		title: "Choose a new password",
		different: "The two passwords are different.",
		notChanged: "The password was not changed",
		changed: "Password changed. Sign in with the new one.",
		newPassword: "New password",
		signedOutElsewhere: "You'll be signed out everywhere else.",
		repeat: "Repeat it",
		change: "Change password",
	},
	onboarding: {
		orgNotCreated: "Could not create the organization",
		title: "Create a project",
		intro:
			"A project receives the reports of one app. You get its widget snippet right after.",
		organization: "Organization",
		organizationPlaceholder: "Atelier Nord",
		projectName: "Project name",
		projectPlaceholder: "My app",
		create: "Create project",
		newTitle: "New project",
		inOrganization: (organization: string) =>
			`In ${organization}. A project receives the reports of one app; its installation comes right after.`,
		cancel: "Cancel",
	},
	consent: {
		scopes: {
			openid: "Know who you are",
			profile: "See your name",
			email: "See your email address",
			offline_access: "Stay connected until you revoke it",
		} as Record<string, string>,
		anMcpClient: "An MCP client",
		title: (name: string) => `Allow ${name}?`,
		actsAs: "It will act as",
		actsAsAfter:
			"through MCP: read issues and reports, triage, comment and update them in your projects.",
		allowing: "Allowing…",
		allow: "Allow",
		deny: "Deny",
		disconnect: "You can disconnect it at any time from Agents & API.",
	},
};
