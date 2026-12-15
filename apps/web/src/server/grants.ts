import { type SQL, sql } from "drizzle-orm";
import { apiToken } from "#/db/schema";
import {
	type AccessGrant,
	LEGACY_WRITE_PERMISSIONS,
	parsePermissions,
	parseProjectIds,
} from "#/shared/permissions";

/**
 * How a token's permissions are stored, so that the version before them
 * (which knows `can_write` and `token_hash` only) never gives a token more
 * than was chosen, if the server goes back to it:
 *
 * - `can_write` is true only for a token that may do all that version lets a
 *   writing token do, everywhere. Any other token is read-only there.
 * - That version reads every project with any token. A token limited to some
 *   projects therefore has a marked hash, which that version never matches:
 *   it answers "Invalid API token", and the token works again after the
 *   upgrade.
 */
const LIMITED = "projects:";

export const tokenHashes = (hash: string) => [hash, `${LIMITED}${hash}`];

const limitedHash = (
	hash: SQL | string,
	{ projectIds }: AccessGrant,
): SQL<string> =>
	projectIds === null
		? sql<string>`${hash}::text`
		: sql<string>`${LIMITED}::text || ${hash}::text`;

/** The columns of a token with this grant. `hash`: a new token's; none to edit one. */
export const tokenGrantColumns = (grant: AccessGrant, hash?: string) => ({
	permissions: [...grant.permissions],
	projectIds: grant.projectIds && [...grant.projectIds],
	canWrite:
		grant.projectIds === null &&
		LEGACY_WRITE_PERMISSIONS.every((p) => grant.permissions.includes(p)),
	tokenHash: limitedHash(
		hash ?? sql`regexp_replace(${apiToken.tokenHash}, ${`^${LIMITED}`}, '')`,
		grant,
	),
});

/**
 * What a token may do. One created before permissions existed (or by that
 * version since) has none stored: `can_write` says, and never gives delete.
 */
export const tokenGrant = (
	row: Pick<
		typeof apiToken.$inferSelect,
		"canWrite" | "permissions" | "projectIds"
	>,
): AccessGrant => ({
	permissions:
		row.permissions === null
			? row.canWrite
				? LEGACY_WRITE_PERMISSIONS
				: ["read"]
			: parsePermissions(row.permissions),
	projectIds: parseProjectIds(row.projectIds),
});

/** What a connected app may do. No saved choice: nothing. */
export const oauthAppGrant = (
	row: { permissions: string[]; projectIds: string[] | null } | null,
): AccessGrant =>
	row
		? {
				permissions: parsePermissions(row.permissions),
				projectIds: parseProjectIds(row.projectIds),
			}
		: { permissions: [], projectIds: [] };
