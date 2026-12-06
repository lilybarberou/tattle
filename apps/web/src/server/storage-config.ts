// The S3 side of screenshot storage, without Effect: read by the app's
// Storage service, by the startup check in scripts/migrate.ts and by the
// storage copy command (scripts/storage-copy.ts).
import {
	DeleteObjectsCommand,
	GetObjectCommand,
	ListObjectsV2Command,
	PutObjectCommand,
	S3Client,
} from "@aws-sdk/client-s3";

type Env = Record<string, string | undefined>;

export type S3Settings = {
	readonly bucket: string;
	readonly prefix: string;
	readonly region: string;
	readonly endpoint: string | undefined;
	readonly forcePathStyle: boolean;
	readonly credentials:
		| { readonly accessKeyId: string; readonly secretAccessKey: string }
		| undefined;
};

const set = (value: string | undefined) => value?.trim() || undefined;

/** Cloudflare R2, any jurisdiction: <account>(.eu).r2.cloudflarestorage.com */
export const isR2Endpoint = (endpoint: string | undefined) => {
	if (!endpoint) return false;
	try {
		const host = new URL(endpoint).hostname.toLowerCase();
		return host.endsWith(".r2.cloudflarestorage.com");
	} catch {
		return false;
	}
};

/** S3_REGION, else "auto" for Cloudflare R2 and "us-east-1" for the rest. */
export const s3Region = (env: Env = process.env) =>
	set(env.S3_REGION) ??
	(isR2Endpoint(set(env.S3_ENDPOINT)) ? "auto" : "us-east-1");

export const s3Settings = (env: Env = process.env): S3Settings => {
	const bucket = set(env.S3_BUCKET);
	if (!bucket) throw new Error("S3_BUCKET is not set");
	const accessKeyId = set(env.S3_ACCESS_KEY_ID);
	const secretAccessKey = set(env.S3_SECRET_ACCESS_KEY);
	return {
		bucket,
		prefix: env.S3_PREFIX ?? "",
		region: s3Region(env),
		endpoint: set(env.S3_ENDPOINT),
		forcePathStyle: env.S3_FORCE_PATH_STYLE === "true",
		credentials:
			accessKeyId && secretAccessKey
				? { accessKeyId, secretAccessKey }
				: undefined,
	};
};

export const makeS3Client = (settings: S3Settings) =>
	new S3Client({
		region: settings.region,
		endpoint: settings.endpoint,
		forcePathStyle: settings.forcePathStyle,
		credentials: settings.credentials,
	});

/** What is wrong with the S3_… settings, before trying them. */
export const s3SettingsProblems = (env: Env = process.env): string[] => {
	const problems: string[] = [];
	for (const name of [
		"S3_BUCKET",
		"S3_ACCESS_KEY_ID",
		"S3_SECRET_ACCESS_KEY",
	]) {
		if (!set(env[name])) problems.push(`${name} is missing.`);
	}
	const endpoint = set(env.S3_ENDPOINT);
	if (endpoint) {
		let url: URL | undefined;
		try {
			url = new URL(endpoint);
		} catch {}
		if (!url || (url.protocol !== "https:" && url.protocol !== "http:")) {
			problems.push(
				`S3_ENDPOINT is not a URL: "${endpoint}". Use the provider's S3 address, e.g. https://<ACCOUNT_ID>.r2.cloudflarestorage.com.`,
			);
		} else if (url.pathname !== "/" && url.pathname !== "") {
			// Cloudflare shows the bucket's S3 address with the bucket at the end.
			problems.push(
				`S3_ENDPOINT must not contain a path ("${url.pathname}"): use ${url.origin} and put the bucket's name in S3_BUCKET.`,
			);
		}
	}
	return problems;
};

/** The storage settings checked before the app starts. */
export const storageProblems = (env: Env = process.env): string[] => {
	const driver = env.STORAGE_DRIVER;
	if (driver === "s3")
		return s3SettingsProblems(env).map((p) => `STORAGE_DRIVER=s3: ${p}`);
	if (driver && driver !== "local")
		return [`STORAGE_DRIVER must be "local" or "s3", not "${driver}".`];
	return [];
};

const where = (settings: S3Settings) =>
	`bucket "${settings.bucket}" at ${settings.endpoint ?? "AWS S3"}`;

/** A clear sentence about a failed S3 request, naming the setting to fix. */
export const describeS3Error = (
	error: unknown,
	settings: S3Settings,
	action: string,
): string => {
	const e = (error ?? {}) as {
		name?: string;
		code?: string;
		message?: string;
		cause?: { code?: string };
		$metadata?: { httpStatusCode?: number };
	};
	const name = e.name ?? "";
	const code = e.code ?? e.cause?.code ?? "";
	const status = e.$metadata?.httpStatusCode;
	const detail = [name, e.message].filter(Boolean).join(": ");
	const failed = `Could not ${action} ${where(settings)}`;

	if (
		[
			"ENOTFOUND",
			"EAI_AGAIN",
			"ECONNREFUSED",
			"ECONNRESET",
			"ETIMEDOUT",
			"EHOSTUNREACH",
		].includes(code) ||
		name === "TimeoutError" ||
		name === "AbortError"
	) {
		return `${failed}: the server cannot be reached (${code || name}). Check S3_ENDPOINT.`;
	}
	if (/CERT|SSL|TLS/i.test(code)) {
		return `${failed}: its certificate was refused (${code}). Check S3_ENDPOINT.`;
	}
	if (name === "InvalidAccessKeyId") {
		return `${failed}: the provider does not know this S3_ACCESS_KEY_ID. Check S3_ACCESS_KEY_ID, and S3_ENDPOINT (the key belongs to another account or provider?).`;
	}
	if (name === "SignatureDoesNotMatch") {
		return `${failed}: S3_SECRET_ACCESS_KEY does not match S3_ACCESS_KEY_ID.`;
	}
	if (
		name === "NoSuchBucket" ||
		(status === 404 && !name.startsWith("NoSuchKey"))
	) {
		return `${failed}: this bucket does not exist there. Check S3_BUCKET and S3_ENDPOINT (for an R2 bucket in the EU jurisdiction, the endpoint is https://<ACCOUNT_ID>.eu.r2.cloudflarestorage.com).`;
	}
	if (
		name === "PermanentRedirect" ||
		name === "AuthorizationHeaderMalformed" ||
		name === "IllegalLocationConstraintException" ||
		name === "InvalidRegionName" ||
		status === 301
	) {
		return `${failed}: wrong region (${detail}). Check S3_REGION (leave it empty for Cloudflare R2).`;
	}
	if (name === "AccessDenied" || name === "Forbidden" || status === 403) {
		return `${failed}: access denied. The key needs to read, write, list and delete objects in this bucket (for R2: an API token with "Object Read & Write" on this bucket).`;
	}
	return `${failed}: ${detail || String(error)}`;
};

/** The object written and deleted by the startup check. */
export const PROBE_NAME = ".tattle-storage-check";

/**
 * Tries what the app does with the bucket: write, read, list and delete a
 * small object under S3_PREFIX. Returns what went wrong, or null.
 */
export const checkBucket = async (
	settings: S3Settings,
	client = makeS3Client(settings),
	timeoutMs = 30_000,
): Promise<string | null> => {
	const Bucket = settings.bucket;
	const Key = `${settings.prefix}${PROBE_NAME}`;
	// A server that never answers must not hold the start forever.
	const options = () => ({ abortSignal: AbortSignal.timeout(timeoutMs) });
	const body = `Written by Tattle at ${new Date().toISOString()} to check its access. Safe to delete.`;
	const steps: [string, () => Promise<unknown>][] = [
		[
			"write to",
			() =>
				client.send(
					new PutObjectCommand({
						Bucket,
						Key,
						Body: body,
						ContentType: "text/plain",
					}),
					options(),
				),
		],
		[
			"read from",
			async () => {
				const result = await client.send(
					new GetObjectCommand({ Bucket, Key }),
					options(),
				);
				if ((await result.Body?.transformToString()) !== body)
					throw new Error("The object read back differs from the one written");
			},
		],
		[
			"list",
			() =>
				client.send(
					new ListObjectsV2Command({ Bucket, Prefix: Key, MaxKeys: 1 }),
					options(),
				),
		],
		[
			"delete from",
			async () => {
				const result = await client.send(
					new DeleteObjectsCommand({
						Bucket,
						Delete: { Objects: [{ Key }], Quiet: true },
					}),
					options(),
				);
				const failure = result.Errors?.[0];
				if (failure)
					throw Object.assign(new Error(failure.Message ?? ""), {
						name: failure.Code ?? "Error",
					});
			},
		],
	];
	for (const [action, step] of steps) {
		try {
			await step();
		} catch (error) {
			return describeS3Error(error, settings, action);
		}
	}
	return null;
};

export const contentTypeFor = (key: string) =>
	key.endsWith(".png")
		? "image/png"
		: key.endsWith(".webp")
			? "image/webp"
			: key.endsWith(".jpg")
				? "image/jpeg"
				: "application/octet-stream";
