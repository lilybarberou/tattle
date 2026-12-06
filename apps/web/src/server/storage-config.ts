// The S3 side of screenshot storage, without Effect: read by the app's
// Storage service.
import { S3Client } from "@aws-sdk/client-s3";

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

export const contentTypeFor = (key: string) =>
	key.endsWith(".png")
		? "image/png"
		: key.endsWith(".webp")
			? "image/webp"
			: key.endsWith(".jpg")
				? "image/jpeg"
				: "application/octet-stream";
