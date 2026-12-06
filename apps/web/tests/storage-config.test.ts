import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { ListObjectsV2Command } from "@aws-sdk/client-s3";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
	checkBucket,
	describeS3Error,
	isR2Endpoint,
	makeS3Client,
	s3Region,
	s3Settings,
	storageProblems,
} from "#/server/storage-config";
import { testDatabaseUrl } from "./database-url";
import { createTestBucket, dropTestBucket, s3Reachable } from "./helpers/s3";

const R2 = "https://0123456789abcdef.r2.cloudflarestorage.com";
const R2_EU = "https://0123456789abcdef.eu.r2.cloudflarestorage.com";

describe("the bucket's region", () => {
	it("is auto for Cloudflare R2, in every jurisdiction", () => {
		expect(s3Region({ S3_ENDPOINT: R2 })).toBe("auto");
		expect(s3Region({ S3_ENDPOINT: R2_EU })).toBe("auto");
		expect(s3Region({ S3_ENDPOINT: R2_EU, S3_REGION: "" })).toBe("auto");
		expect(s3Region({ S3_ENDPOINT: R2_EU, S3_REGION: "  " })).toBe("auto");
	});

	it("is us-east-1 for other providers", () => {
		expect(s3Region({})).toBe("us-east-1");
		expect(s3Region({ S3_ENDPOINT: "https://s3.fr-par.scw.cloud" })).toBe(
			"us-east-1",
		);
		// Only Cloudflare's own hosts count.
		expect(
			s3Region({ S3_ENDPOINT: "https://r2.cloudflarestorage.com.example.org" }),
		).toBe("us-east-1");
		expect(s3Region({ S3_ENDPOINT: "not a url" })).toBe("us-east-1");
	});

	it("is S3_REGION when set", () => {
		expect(s3Region({ S3_ENDPOINT: R2_EU, S3_REGION: "us-east-1" })).toBe(
			"us-east-1",
		);
		expect(s3Region({ S3_REGION: "eu-west-3" })).toBe("eu-west-3");
	});

	it("goes into the settings", () => {
		expect(
			s3Settings({
				S3_BUCKET: "shots",
				S3_ENDPOINT: R2_EU,
				S3_ACCESS_KEY_ID: "id",
				S3_SECRET_ACCESS_KEY: "secret",
			}),
		).toEqual({
			bucket: "shots",
			prefix: "",
			region: "auto",
			endpoint: R2_EU,
			forcePathStyle: false,
			credentials: { accessKeyId: "id", secretAccessKey: "secret" },
		});
		expect(isR2Endpoint(undefined)).toBe(false);
	});
});

describe("the storage settings checked at startup", () => {
	it("accept the local disk without anything else", () => {
		expect(storageProblems({})).toEqual([]);
		expect(storageProblems({ STORAGE_DRIVER: "local" })).toEqual([]);
	});

	it("refuse an unknown driver", () => {
		expect(storageProblems({ STORAGE_DRIVER: "r2" })).toEqual([
			'STORAGE_DRIVER must be "local" or "s3", not "r2".',
		]);
	});

	it("name each missing S3 setting", () => {
		expect(storageProblems({ STORAGE_DRIVER: "s3" })).toEqual([
			"STORAGE_DRIVER=s3: S3_BUCKET is missing.",
			"STORAGE_DRIVER=s3: S3_ACCESS_KEY_ID is missing.",
			"STORAGE_DRIVER=s3: S3_SECRET_ACCESS_KEY is missing.",
		]);
	});

	it("refuse an endpoint that is not a URL, or that holds the bucket", () => {
		const base = {
			STORAGE_DRIVER: "s3",
			S3_BUCKET: "shots",
			S3_ACCESS_KEY_ID: "id",
			S3_SECRET_ACCESS_KEY: "secret",
		};
		expect(storageProblems({ ...base, S3_ENDPOINT: R2_EU })).toEqual([]);
		expect(storageProblems({ ...base, S3_ENDPOINT: `${R2_EU}/` })).toEqual([]);
		expect(
			storageProblems({
				...base,
				S3_ENDPOINT: "0123.r2.cloudflarestorage.com",
			}),
		).toEqual([
			expect.stringContaining(
				'S3_ENDPOINT is not a URL: "0123.r2.cloudflarestorage.com"',
			),
		]);
		expect(storageProblems({ ...base, S3_ENDPOINT: `${R2_EU}/shots` })).toEqual(
			[
				`STORAGE_DRIVER=s3: S3_ENDPOINT must not contain a path ("/shots"): use ${R2_EU} and put the bucket's name in S3_BUCKET.`,
			],
		);
	});
});

describe("a failed bucket request", () => {
	const settings = s3Settings({ S3_BUCKET: "shots", S3_ENDPOINT: R2_EU });
	const sdkError = (name: string, status: number) =>
		Object.assign(new Error(`${name} message`), {
			name,
			$metadata: { httpStatusCode: status },
		});
	const describe_ = (error: unknown) =>
		describeS3Error(error, settings, "write to");

	it("names the bucket, the endpoint and the setting to fix", () => {
		expect(describe_(sdkError("InvalidAccessKeyId", 403))).toBe(
			`Could not write to bucket "shots" at ${R2_EU}: the provider does not know this S3_ACCESS_KEY_ID. Check S3_ACCESS_KEY_ID, and S3_ENDPOINT (the key belongs to another account or provider?).`,
		);
		expect(describe_(sdkError("SignatureDoesNotMatch", 403))).toContain(
			"S3_SECRET_ACCESS_KEY does not match S3_ACCESS_KEY_ID",
		);
		expect(describe_(sdkError("NoSuchBucket", 404))).toContain(
			"this bucket does not exist there. Check S3_BUCKET and S3_ENDPOINT",
		);
		expect(describe_(sdkError("AccessDenied", 403))).toContain(
			'access denied. The key needs to read, write, list and delete objects in this bucket (for R2: an API token with "Object Read & Write" on this bucket)',
		);
		expect(describe_(sdkError("AuthorizationHeaderMalformed", 400))).toContain(
			"wrong region",
		);
		expect(describe_(sdkError("PermanentRedirect", 301))).toContain(
			"Check S3_REGION",
		);
	});

	it("says when the server cannot be reached", () => {
		const offline = Object.assign(new Error("getaddrinfo ENOTFOUND"), {
			code: "ENOTFOUND",
		});
		expect(describe_(offline)).toBe(
			`Could not write to bucket "shots" at ${R2_EU}: the server cannot be reached (ENOTFOUND). Check S3_ENDPOINT.`,
		);
		expect(
			describe_(Object.assign(new Error(), { name: "AbortError" })),
		).toContain("cannot be reached (AbortError)");
	});

	it("keeps the provider's words for anything else", () => {
		expect(describe_(sdkError("SlowDown", 503))).toBe(
			`Could not write to bucket "shots" at ${R2_EU}: SlowDown: SlowDown message`,
		);
	});
});

describe.skipIf(!s3Reachable)("the startup check of a real bucket", () => {
	let bucket = "";
	let env: Record<string, string> = {};
	beforeAll(async () => {
		({ bucket, env } = await createTestBucket());
	});
	afterAll(() => dropTestBucket(bucket));

	const check = (overrides: Record<string, string> = {}) =>
		checkBucket(s3Settings({ ...env, S3_PREFIX: "tattle/", ...overrides }));

	it("passes when the app can write, read, list and delete, and leaves nothing", async () => {
		expect(await check()).toBeNull();
		const listed = await makeS3Client(s3Settings(env)).send(
			new ListObjectsV2Command({ Bucket: bucket }),
		);
		expect(listed.Contents ?? []).toEqual([]);
	});

	it("names a wrong secret, an unknown key, a missing bucket and an unreachable server", async () => {
		expect(await check({ S3_SECRET_ACCESS_KEY: "wrong" })).toBe(
			`Could not write to bucket "${bucket}" at ${env.S3_ENDPOINT}: S3_SECRET_ACCESS_KEY does not match S3_ACCESS_KEY_ID.`,
		);
		expect(await check({ S3_ACCESS_KEY_ID: "nobody" })).toContain(
			"the provider does not know this S3_ACCESS_KEY_ID",
		);
		expect(await check({ S3_BUCKET: `${bucket}-missing` })).toContain(
			`bucket "${bucket}-missing" at ${env.S3_ENDPOINT}: this bucket does not exist there`,
		);
		expect(await check({ S3_ENDPOINT: "http://127.0.0.1:9" })).toContain(
			"the server cannot be reached (ECONNREFUSED). Check S3_ENDPOINT.",
		);
	});
});

describe("the migrator's start", () => {
	const run = (env: Record<string, string>) =>
		promisify(execFile)(
			process.execPath,
			["--import", "tsx", "scripts/migrate.ts"],
			{
				cwd: fileURLToPath(new URL("..", import.meta.url)),
				env: {
					PATH: process.env.PATH ?? "",
					DATABASE_URL: testDatabaseUrl,
					BETTER_AUTH_URL: "http://localhost:3000",
					BETTER_AUTH_SECRET: "test-secret-that-is-at-least-32-characters-long",
					...env,
				},
			},
		).then(
			({ stdout, stderr }) => ({ code: 0, stdout, stderr }),
			(error: { code: number; stdout: string; stderr: string }) => error,
		);

	it("stops when STORAGE_DRIVER=s3 lacks its settings", async () => {
		const result = await run({ STORAGE_DRIVER: "s3", S3_BUCKET: "shots" });
		expect(result.code).toBe(1);
		expect(result.stderr).toContain(
			"Cannot start:\n- STORAGE_DRIVER=s3: S3_ACCESS_KEY_ID is missing.\n- STORAGE_DRIVER=s3: S3_SECRET_ACCESS_KEY is missing.",
		);
	});

	describe.skipIf(!s3Reachable)("with a real bucket", () => {
		let bucket = "";
		let env: Record<string, string> = {};
		beforeAll(async () => {
			({ bucket, env } = await createTestBucket());
		});
		afterAll(() => dropTestBucket(bucket));

		it("stops when the bucket refuses the key", async () => {
			const result = await run({
				...env,
				STORAGE_DRIVER: "s3",
				S3_SECRET_ACCESS_KEY: "wrong",
			});
			expect(result.code).toBe(1);
			expect(result.stderr).toContain(
				`Cannot start:\n- Could not write to bucket "${bucket}" at ${env.S3_ENDPOINT}: S3_SECRET_ACCESS_KEY does not match S3_ACCESS_KEY_ID.`,
			);
		});

		it("goes on to the database when the bucket works", async () => {
			const result = await run({ ...env, STORAGE_DRIVER: "s3" });
			expect(result.code).toBe(0);
			expect(result.stdout).toContain(
				`Screenshots are stored in bucket "${bucket}".`,
			);
			expect(result.stdout).toContain("Database is up to date.");
		});
	});
});
