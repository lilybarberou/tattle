import {
	chmodSync,
	existsSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
} from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { HeadObjectCommand } from "@aws-sdk/client-s3";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "#/db";
import { report } from "#/db/schema";
import { Ingest } from "#/server/Ingest";
import { makeS3Client, s3Settings } from "#/server/storage-config";
import {
	bucketStore,
	copyFiles,
	type FileStore,
	localStore,
	runStorageCopy,
} from "#/server/storage-copy";
import { testDatabaseUrl } from "./database-url";
import {
	createWorkspace,
	PNG_DATA_URL,
	reportPayload,
} from "./helpers/factories";
import { run, setupTestDatabase } from "./helpers/runtime";
import { createTestBucket, dropTestBucket, s3Reachable } from "./helpers/s3";

setupTestDatabase();

const folders: string[] = [];
const folder = () => {
	const dir = mkdtempSync(join(tmpdir(), "tattle-copy-"));
	folders.push(dir);
	return dir;
};
afterAll(() => {
	for (const dir of folders) rmSync(dir, { recursive: true, force: true });
});

const put = async (dir: string, key: string, content: string) => {
	await mkdir(dirname(join(dir, key)), { recursive: true });
	await writeFile(join(dir, key), content);
};
const filesIn = (dir: string) =>
	existsSync(dir)
		? readdirSync(dir, { recursive: true, withFileTypes: true })
				.filter((e) => e.isFile())
				.map((e) => join(e.parentPath, e.name).slice(dir.length + 1))
				.sort()
		: [];

/** Runs the command and keeps what it printed. */
const command = async (args: string[], env: Record<string, string>) => {
	const lines: string[] = [];
	const errors: string[] = [];
	const code = await runStorageCopy(args, env, {
		log: (line) => lines.push(line),
		error: (line) => errors.push(line),
	});
	return { code, out: lines.join("\n"), err: errors.join("\n") };
};

describe("copying files", () => {
	let source = "";
	let target = "";
	const log: string[] = [];
	beforeEach(async () => {
		source = folder();
		target = folder();
		log.length = 0;
		await put(source, "p1/reports/a.png", "aaa");
		await put(source, "p1/reports/b.webp", "bbbb");
		await put(source, "p2/reports/c.jpg", "c");
	});
	const copy = (options: { dryRun?: boolean; target?: FileStore } = {}) =>
		copyFiles({
			source: localStore(source),
			target: options.target ?? localStore(target),
			dryRun: options.dryRun,
			log: (line) => log.push(line),
		});

	it("copies every file, then skips them when run again", async () => {
		expect(await copy()).toMatchObject({
			total: 3,
			copied: 3,
			skipped: 0,
			failed: 0,
			bytes: 8,
		});
		expect(filesIn(target)).toEqual([
			"p1/reports/a.png",
			"p1/reports/b.webp",
			"p2/reports/c.jpg",
		]);
		expect(readFileSync(join(target, "p1/reports/b.webp"), "utf8")).toBe(
			"bbbb",
		);
		expect(log.join("\n")).toMatch(
			/\[\d\/3\] copied p1\/reports\/a\.png \(3 B\)/,
		);

		expect(await copy()).toMatchObject({ copied: 0, skipped: 3, failed: 0 });
		// The source is never touched.
		expect(filesIn(source)).toHaveLength(3);
	});

	it("copies again a file whose size differs in the target", async () => {
		await put(target, "p1/reports/a.png", "half");
		await put(target, "p1/reports/b.webp", "same");
		expect(await copy()).toMatchObject({ copied: 2, skipped: 1 });
		expect(readFileSync(join(target, "p1/reports/a.png"), "utf8")).toBe("aaa");
	});

	it("writes nothing on a dry run", async () => {
		await put(target, "p2/reports/c.jpg", "c");
		expect(await copy({ dryRun: true })).toMatchObject({
			total: 3,
			copied: 0,
			skipped: 1,
			failed: 0,
		});
		expect(log).toContain("[1/2] would copy p1/reports/a.png (3 B)");
		expect(filesIn(target)).toEqual(["p2/reports/c.jpg"]);
	});

	it("counts the files it could not write and goes on with the others", async () => {
		const disk = localStore(target);
		const flaky: FileStore = {
			...disk,
			write: async (key, bytes, type) => {
				if (key.endsWith(".webp")) throw new Error("disk full");
				await disk.write(key, bytes, type);
			},
		};
		expect(await copy({ target: flaky })).toMatchObject({
			copied: 2,
			failed: 1,
		});
		expect(log.some((l) => l.includes("FAILED p1/reports/b.webp"))).toBe(true);
		expect(log.join("\n")).toContain("disk full");
		expect(filesIn(target)).toEqual(["p1/reports/a.png", "p2/reports/c.jpg"]);
	});
});

describe("the command line", () => {
	const s3 = {
		S3_BUCKET: "shots",
		S3_ACCESS_KEY_ID: "id",
		S3_SECRET_ACCESS_KEY: "secret",
	};

	it("prints its help", async () => {
		const { code, out } = await command(["--help"], {});
		expect(code).toBe(0);
		expect(out).toContain(
			"Usage: node storage-copy.mjs --from <local|s3> --to <local|s3> [--dry-run]",
		);
	});

	it("refuses missing, unknown or identical sides, and a missing bucket setup", async () => {
		expect((await command([], s3)).code).toBe(2);
		expect((await command(["--from", "disk", "--to", "s3"], s3)).err).toContain(
			'--from and --to must each be "local" or "s3".',
		);
		expect((await command(["--from", "s3", "--to", "s3"], s3)).err).toBe(
			'--from and --to are both "s3": nothing to copy.',
		);
		expect((await command(["--from", "local", "--nope"], s3)).code).toBe(2);
		const unset = await command(["--from", "local", "--to", "s3"], {});
		expect(unset.code).toBe(2);
		expect(unset.err).toContain("- S3_BUCKET is missing.");
	});

	it("refuses a STORAGE_DIR that does not exist", async () => {
		const { code, err } = await command(["--from", "local", "--to", "s3"], {
			...s3,
			STORAGE_DIR: join(folder(), "nowhere"),
		});
		expect(code).toBe(2);
		expect(err).toContain("which does not exist here");
	});

	it("exits with 1 and says why when the bucket cannot be reached", async () => {
		const { code, err } = await command(["--from", "s3", "--to", "local"], {
			...s3,
			S3_ENDPOINT: "http://127.0.0.1:9",
			S3_FORCE_PATH_STYLE: "true",
			STORAGE_DIR: folder(),
		});
		expect(code).toBe(1);
		expect(err).toBe(
			'Stopped before copying anything. Could not list bucket "shots" at http://127.0.0.1:9: the server cannot be reached (ECONNREFUSED). Check S3_ENDPOINT.',
		);
	});
});

describe.skipIf(!s3Reachable)("copying between the disk and a bucket", () => {
	let bucket = "";
	let bucketEnv: Record<string, string> = {};
	beforeAll(async () => {
		({ bucket, env: bucketEnv } = await createTestBucket());
	});
	afterAll(() => dropTestBucket(bucket));

	const submit = (input: unknown) =>
		run(Ingest.use((ingest) => ingest.submit(input, null)));
	const keyOf = async (id: string) =>
		(await db.select().from(report).where(eq(report.id, id)))[0]
			?.screenshotKey ?? "";

	it("moves an instance's screenshots to the bucket and back", async () => {
		// Reports sent while the app runs on the disk (STORAGE_DIR, set in
		// tests/setup.ts), one of whose files was lost since.
		const storageDir = process.env.STORAGE_DIR ?? "";
		const { project } = await createWorkspace();
		const shot = () =>
			submit(reportPayload(project.publicKey, { screenshot: PNG_DATA_URL }));
		const keys = [
			await keyOf((await shot()).id),
			await keyOf((await shot()).id),
			await keyOf((await shot()).id),
		];
		const lost = keys[2] ?? "";
		rmSync(join(storageDir, lost));
		await put(storageDir, "p-other/reports/old.webp", "webp bytes");

		const env = {
			...bucketEnv,
			S3_PREFIX: "tattle/",
			STORAGE_DIR: storageDir,
			DATABASE_URL: testDatabaseUrl,
		};
		const toBucket = ["--from", "local", "--to", "s3"];

		const dry = await command([...toBucket, "--dry-run"], env);
		expect(dry.code).toBe(0);
		expect(dry.out).toContain("Dry run: nothing is written.");
		expect(dry.out).toContain(
			"Dry run done: 3 would be copied, 0 skipped (already there). Nothing was written.",
		);
		const bucketFiles = () => bucketStore(s3Settings(env)).list();
		expect(await bucketFiles()).toEqual([]);

		const first = await command(toBucket, env);
		expect(first.code).toBe(0);
		expect(first.out).toContain(
			`From the disk (${storageDir}) to bucket "${bucket}" under "tattle/" at ${bucketEnv.S3_ENDPOINT}.`,
		);
		expect(first.out).toMatch(
			/Done: 3 copied \(.+\), 0 skipped \(already there\), 0 failed\./,
		);
		// The database points to a screenshot the disk no longer has.
		expect(first.out).toContain(
			"1 of 3 screenshots referenced in the database are not in the source",
		);
		expect(first.out).toContain(`  ${lost}`);
		expect((await bucketFiles()).map((f) => f.key).sort()).toEqual(
			[keys[0], keys[1], "p-other/reports/old.webp"].sort(),
		);

		// Under the prefix, with the type the app would have given them.
		const client = makeS3Client(s3Settings(env));
		const head = (key: string) =>
			client.send(
				new HeadObjectCommand({ Bucket: bucket, Key: `tattle/${key}` }),
			);
		expect((await head(keys[0] ?? "")).ContentType).toBe("image/png");
		expect((await head("p-other/reports/old.webp")).ContentType).toBe(
			"image/webp",
		);

		// Again: nothing left to copy.
		const again = await command(toBucket, env);
		expect(again.code).toBe(0);
		expect(again.out).toContain(
			"Done: 0 copied (0 B), 3 skipped (already there), 0 failed.",
		);

		// And back to an empty disk.
		const back = folder();
		const toDisk = await command(["--from", "s3", "--to", "local"], {
			...env,
			STORAGE_DIR: back,
		});
		expect(toDisk.code).toBe(0);
		expect(toDisk.out).toContain("Done: 3 copied");
		expect(filesIn(back)).toEqual(
			[keys[0], keys[1], "p-other/reports/old.webp"].sort(),
		);
		expect(readFileSync(join(back, keys[0] ?? ""))).toEqual(
			readFileSync(join(storageDir, keys[0] ?? "")),
		);
		// No temporary file left behind.
		expect(filesIn(back).some((f) => f.includes(".tattle-copy-"))).toBe(false);
		const backAgain = await command(["--from", "s3", "--to", "local"], {
			...env,
			STORAGE_DIR: back,
		});
		expect(backAgain.out).toContain("0 copied (0 B), 3 skipped");
	});

	it.skipIf(process.getuid?.() === 0)(
		"exits with 1 when some files could not be copied, after copying the others",
		async () => {
			const dir = folder();
			await put(dir, "p1/reports/ok.png", "ok");
			await put(dir, "p1/reports/locked.png", "locked");
			chmodSync(join(dir, "p1/reports/locked.png"), 0o000);
			const env = { ...bucketEnv, S3_PREFIX: "failing/", STORAGE_DIR: dir };
			const result = await command(["--from", "local", "--to", "s3"], env);
			chmodSync(join(dir, "p1/reports/locked.png"), 0o600);
			expect(result.code).toBe(1);
			expect(result.out).toContain(
				"FAILED p1/reports/locked.png: Could not read from the disk",
			);
			expect(result.out).toContain(
				"Done: 1 copied (2 B), 0 skipped (already there), 1 failed.",
			);
			expect(result.err).toContain("Run the same command again to retry them.");
			expect(
				(await bucketStore(s3Settings(env)).list()).map((f) => f.key),
			).toEqual(["p1/reports/ok.png"]);
		},
	);

	it("exits with 1 when the bucket refuses the key", async () => {
		const { code, err } = await command(["--from", "local", "--to", "s3"], {
			...bucketEnv,
			S3_SECRET_ACCESS_KEY: "wrong",
			STORAGE_DIR: folder(),
		});
		expect(code).toBe(1);
		expect(err).toContain(
			`Could not list bucket "${bucket}" at ${bucketEnv.S3_ENDPOINT}: S3_SECRET_ACCESS_KEY does not match S3_ACCESS_KEY_ID.`,
		);
	});
});
