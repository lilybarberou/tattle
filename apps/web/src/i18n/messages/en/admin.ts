import { pluralizer } from "../../format";

const p = pluralizer("en");

/** /admin: the server's accounts and workspaces, for its administrators. */
export const admin = {
	title: "Server admin",
	description:
		"Every account and workspace on this server. Only the server's administrators see this page.",
	tabs: {
		label: "What to list",
		accounts: "Accounts",
		workspaces: "Workspaces",
	},
	searchAccounts: "Search by name or email",
	searchWorkspaces: "Search by name, address or a member's email",
	clearSearch: "Clear",
	range: (from: string, to: string, total: string) =>
		`${from}–${to} of ${total}`,
	previous: "Previous",
	next: "Next",
	pagination: "Pages",
	empty: "Nothing here yet.",
	noMatch: "Nothing matches this search.",
	accounts: {
		you: "You",
		serverAdmin: "Server admin",
		banned: "Banned",
		bannedBecause: (reason: string) => `Banned: ${reason}`,
		verified: "email verified",
		notVerified: "email not verified",
		joined: "joined",
		lastSeen: "last seen",
		neverSeen: "no session",
		noWorkspace: "No workspace",
		ban: "Ban",
		banTitle: (email: string) => `Ban ${email}?`,
		banDescription:
			"They are signed out at once and can no longer sign in. The API tokens they created and the MCP apps they connected stop working. Nothing is deleted: you can unban them later.",
		banReason: "Reason (optional, only admins see it)",
		banReasonPlaceholder: "Spam reports",
		banConfirm: "Ban the account",
		banning: "Banning…",
		bannedToast: (email: string) => `${email} is banned`,
		notBanned: "Not banned",
		unban: "Unban",
		unbanTitle: (email: string) => `Unban ${email}?`,
		unbanDescription:
			"They can sign in again, and their API tokens and MCP apps work again.",
		unbanConfirm: "Unban the account",
		unbannedToast: (email: string) => `${email} can sign in again`,
		notUnbanned: "Not unbanned",
		delete: "Delete",
		deleteTitle: (email: string) => `Delete ${email}?`,
		deleteDescription:
			"The account is deleted with its sessions, its password and its memberships, and the API tokens it created are revoked. This cannot be undone.",
		deletesWorkspaces: (names: string) =>
			`Deleted with it, as nobody else is in them, with every project, report and screenshot: ${names}.`,
		blocked: (names: string) =>
			`Cannot be deleted while it alone owns workspaces other people use: ${names}. Delete them in Workspaces first.`,
		deleteConfirm: "Delete the account",
		deleting: "Deleting…",
		deletedToast: (email: string) => `${email} was deleted`,
	},
	workspaces: {
		owner: "owner",
		noOwner: "No owner",
		created: "created",
		members: (count: number) =>
			p(count, { one: "# member", other: "# members" }),
		projects: (count: number) =>
			p(count, { one: "# project", other: "# projects" }),
		screenshots: (count: number) =>
			p(count, { one: "# screenshot", other: "# screenshots" }),
		delete: "Delete",
		deleteTitle: (name: string) => `Delete the workspace ${name}?`,
		deleteDescription: (name: string) =>
			`Every project of ${name} is deleted with its issues, reports, conversations and screenshots, then the workspace with its invitations and API tokens. Its members keep their accounts. This cannot be undone.`,
		deleteConfirm: (name: string) => `Delete ${name}`,
		deleting: "Deleting…",
		deletedToast: (name: string) => `${name} was deleted`,
	},
};
