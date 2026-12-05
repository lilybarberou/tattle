const REPOSITORY = "https://github.com/lilybarberou/tattle";

const required = (name: string): string => {
	const value = process.env[name];
	if (!value) throw new Error(`${name} is not set`);
	return value;
};

export type Limits = {
	organizationsPerUser: number | null;
	projectsPerOrganization: number | null;
	membersPerOrganization: number | null;
	reportsPerMonth: number | null;
	storageMb: number | null;
};

const warned = new Set<string>();

/**
 * A limit from the environment: a whole number, 0 included (nothing
 * allowed). Unset or empty: no limit. Anything else is ignored, with a
 * warning in the logs, rather than stopping the server.
 */
const limitOf = (name: string): number | null => {
	const value = process.env[name]?.trim();
	if (!value) return null;
	if (/^\d+$/.test(value)) return Number(value);
	if (!warned.has(name)) {
		warned.add(name);
		console.warn(
			`[limits] ${name}="${value}" is not a whole number: no limit applies.`,
		);
	}
	return null;
};

export const env = {
	get baseUrl() {
		return required("BETTER_AUTH_URL").replace(/\/$/, "");
	},
	get secret() {
		return required("BETTER_AUTH_SECRET");
	},
	get storageDir() {
		return process.env.STORAGE_DIR ?? "./storage";
	},
	/**
	 * Lets the URLs workspace admins type (an OpenAI-compatible AI base URL,
	 * webhook endpoints) point at this machine or a private network: Ollama,
	 * a model or a receiver on the LAN. Off by default. AI_ALLOW_PRIVATE_URLS,
	 * its first name, still works.
	 */
	get allowPrivateUrls() {
		return (
			process.env.ALLOW_PRIVATE_URLS === "true" ||
			process.env.AI_ALLOW_PRIVATE_URLS === "true"
		);
	},
	/**
	 * Limits per workspace (organization), for a server open to sign-ups.
	 * Each is a whole number; unset or empty means no limit. See
	 * docs/SELF-HOSTING.md ("Running a public instance").
	 */
	get limits(): Limits {
		return {
			organizationsPerUser: limitOf("LIMIT_ORGANIZATIONS_PER_USER"),
			projectsPerOrganization: limitOf("LIMIT_PROJECTS_PER_ORGANIZATION"),
			membersPerOrganization: limitOf("LIMIT_MEMBERS_PER_ORGANIZATION"),
			reportsPerMonth: limitOf("LIMIT_REPORTS_PER_MONTH"),
			storageMb: limitOf("LIMIT_STORAGE_MB"),
		};
	},
	/**
	 * Workspaces the limits never apply to, by id or slug, separated by
	 * commas: the server owner's own, on an instance shared with sign-ups.
	 */
	get limitExemptOrganizations(): ReadonlySet<string> {
		return new Set(
			(process.env.LIMIT_EXEMPT_ORGANIZATIONS ?? "")
				.split(",")
				.map((value) => value.trim())
				.filter(Boolean),
		);
	},
	/**
	 * The running version, set when the Docker image is built: "0.2.0" for a
	 * release, "main (382e31e)" for the main branch image, "dev" from source.
	 * `url` opens its release notes, or its commit.
	 */
	get build(): { version: string; url?: string } {
		const version = process.env.TATTLE_BUILD_VERSION || "dev";
		const commit = process.env.TATTLE_BUILD_COMMIT || undefined;
		if (/^\d+\.\d+\.\d+/.test(version))
			return { version, url: `${REPOSITORY}/releases/tag/v${version}` };
		if (!commit) return { version };
		return {
			version: `${version} (${commit.slice(0, 7)})`,
			url: `${REPOSITORY}/commit/${commit}`,
		};
	},
};
