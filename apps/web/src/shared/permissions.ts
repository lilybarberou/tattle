/**
 * What an API token or a connected app (OAuth) may do over MCP: the one list
 * the server enforces and the dashboard shows. Labels: m.workspace.access.
 */
export const PERMISSIONS = [
	"read",
	"triage",
	"comment",
	"reply",
	"archive",
	"delete",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

/** Each MCP tool and the permission it takes. A tool absent from here cannot exist. */
export const TOOL_PERMISSIONS = {
	list_projects: "read",
	list_issues: "read",
	search_issues: "read",
	get_issue: "read",
	get_report: "read",
	create_issue: "triage",
	update_issue: "triage",
	mark_duplicate: "triage",
	move_report: "triage",
	add_comment: "comment",
	reply_to_reporter: "reply",
	archive_issue: "archive",
	unarchive_issue: "archive",
	delete_issue: "delete",
} as const satisfies Record<string, Permission>;
export type ToolName = keyof typeof TOOL_PERMISSIONS;

/**
 * A token's or a connection's choice. `projectIds` null: every project, those
 * created later included. A list: those projects only, so an empty list, or
 * one whose projects were all deleted, is no project at all.
 */
export type AccessGrant = {
	readonly permissions: ReadonlyArray<Permission>;
	readonly projectIds: ReadonlyArray<string> | null;
};

/** What a new token or connection starts with. */
export const DEFAULT_GRANT: AccessGrant = {
	permissions: ["read", "triage", "comment", "archive"],
	projectIds: null,
};

/**
 * What tokens that could change issues, and connected apps, had before
 * permissions existed. Never delete: nobody chose it for them.
 */
export const LEGACY_WRITE_PERMISSIONS: ReadonlyArray<Permission> = [
	"read",
	"triage",
	"comment",
	"reply",
	"archive",
];

/** The permissions in their own order, each once, reading always included. */
export const normalizePermissions = (
	permissions: ReadonlyArray<Permission>,
): Permission[] =>
	PERMISSIONS.filter((p) => p === "read" || permissions.includes(p));

/**
 * Permissions as stored. Unknown names give nothing, and a list without
 * "read" was not written by Tattle: it gives nothing at all.
 */
export const parsePermissions = (stored: unknown): Permission[] =>
	Array.isArray(stored) && stored.includes("read")
		? PERMISSIONS.filter((p) => stored.includes(p))
		: [];

/** Projects as stored: anything but null or a list of ids is no project. */
export const parseProjectIds = (stored: unknown): string[] | null =>
	stored === null
		? null
		: Array.isArray(stored)
			? stored.filter((id): id is string => typeof id === "string")
			: [];

export const allowsProject = (
	grant: AccessGrant | undefined,
	projectId: string,
) =>
	!grant || grant.projectIds === null || grant.projectIds.includes(projectId);
