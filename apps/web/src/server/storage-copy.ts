// Copies screenshots from one storage to the other (the disk and a bucket),
// so an instance can switch STORAGE_DRIVER either way. Run by
// scripts/storage-copy.ts, bundled as storage-copy.mjs in the Docker image.
import { randomUUID } from "node:crypto";
import { type Dirent, existsSync } from "node:fs";
import {
	mkdir,
	readdir,
	readFile,
	rename,
	rm,
	stat,
	writeFile,
} from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import {
	GetObjectCommand,
	ListObjectsV2Command,
	PutObjectCommand,
	type S3Client,
} from "@aws-sdk/client-s3";
import pg from "pg";
import {
	contentTypeFor,
	describeS3Error,
	makeS3Client,
	PROBE_NAME,
	type S3Settings,
	s3Settings,
	s3SettingsProblems,
} from "./storage-config";

type Env = Record<string, string | undefined>;

export type StoredFile = { readonly key: string; readonly size: number };

/** One side of the copy. Keys are the app's keys, e.g. <project>/reports/<id>.png */
export type FileStore = {
	readonly label: string;
	/** A sentence about a failed `action` ("list", "read from", "write to"). */
	readonly describe: (error: unknown, action: string) => string;
	readonly list: () => Promise<StoredFile[]>;
	readonly read: (
		key: string,
	) => Promise<{ bytes: Uint8Array; contentType: string }>;
	readonly write: (
		key: string,
		bytes: Uint8Array,
		contentType: string,
	) => Promise<void>;
};

/** Files under STORAGE_DIR, as the local driver writes them. */
export const localStore = (dir: string): FileStore => {
	const root = resolve(dir);
	const pathFor = (key: string) => {
		const path = resolve(root, key);
		if (!path.startsWith(root + sep)) throw new Error(`Invalid key: ${key}`);
		return path;
	};
	return {
		label: `the disk (${root})`,
		describe: (error, action) =>
			`Could not ${action} the disk (${root}): ${error instanceof Error ? error.message : String(error)}`,
		list: async () => {
			let entries: Dirent[];
			try {
				entries = await readdir(root, { recursive: true, withFileTypes: true });
			} catch (error) {
				if ((error as { code?: string }).code === "ENOENT") return [];
				throw error;
			}
			const files: StoredFile[] = [];
			for (const entry of entries) {
				if (!entry.isFile()) continue;
				const path = join(entry.parentPath, entry.name);
				// Half-written files of an interrupted copy.
				if (entry.name.startsWith(".tattle-copy-")) continue;
				const key = relative(root, path).split(sep).join("/");
				files.push({ key, size: (await stat(path)).size });
			}
			return files;
		},
		read: async (key) => ({
			bytes: await readFile(pathFor(key)),
			contentType: contentTypeFor(key),
		}),
		write: async (key, bytes) => {
			const path = pathFor(key);
			await mkdir(dirname(path), { recursive: true });
			// Written aside then renamed: an interrupted copy never leaves a
			// truncated file under the real name.
			const temporary = join(dirname(path), `.tattle-copy-${randomUUID()}`);
			try {
				await writeFile(temporary, bytes);
				await rename(temporary, path);
			} catch (error) {
				await rm(temporary, { force: true });
				throw error;
			}
		},
	};
};

/** Objects under S3_PREFIX in S3_BUCKET, as the s3 driver writes them. */
export const bucketStore = (
	settings: S3Settings,
	client: S3Client = makeS3Client(settings),
): FileStore => {
	const Bucket = settings.bucket;
	const prefix = settings.prefix;
	return {
		label: `bucket "${Bucket}"${prefix ? ` under "${prefix}"` : ""} at ${settings.endpoint ?? "AWS S3"}`,
		describe: (error, action) => describeS3Error(error, settings, action),
		list: async () => {
			const files: StoredFile[] = [];
			let token: string | undefined;
			do {
				const page = await client.send(
					new ListObjectsV2Command({
						Bucket,
						Prefix: prefix || undefined,
						ContinuationToken: token,
					}),
				);
				for (const object of page.Contents ?? []) {
					if (!object.Key?.startsWith(prefix) || object.Key.endsWith("/"))
						continue;
					const key = object.Key.slice(prefix.length);
					if (key === PROBE_NAME) continue;
					files.push({ key, size: object.Size ?? 0 });
				}
				token = page.IsTruncated ? page.NextContinuationToken : undefined;
			} while (token);
			return files;
		},
		read: async (key) => {
			const result = await client.send(
				new GetObjectCommand({ Bucket, Key: `${prefix}${key}` }),
			);
			if (!result.Body) throw new Error("Empty object");
			return {
				bytes: await result.Body.transformToByteArray(),
				contentType: result.ContentType || contentTypeFor(key),
			};
		},
		write: async (key, bytes, contentType) => {
			await client.send(
				new PutObjectCommand({
					Bucket,
					Key: `${prefix}${key}`,
					Body: bytes,
					ContentType: contentType,
				}),
			);
		},
	};
};

/** The copy could not start: a side could not be listed. */
export class CopyError extends Error {}

export type CopySummary = {
	readonly total: number;
	readonly copied: number;
	readonly skipped: number;
	readonly failed: number;
	readonly bytes: number;
	readonly sourceKeys: ReadonlySet<string>;
};

const formatSize = (bytes: number) =>
	bytes < 1024
		? `${bytes} B`
		: bytes < 1024 ** 2
			? `${(bytes / 1024).toFixed(1)} KB`
			: `${(bytes / 1024 ** 2).toFixed(1)} MB`;

/**
 * Copies every file of `source` missing from `target`, or there with another
 * size. Never deletes anything. With `dryRun`, only says what it would copy.
 */
export const copyFiles = async (options: {
	source: FileStore;
	target: FileStore;
	dryRun?: boolean;
	concurrency?: number;
	log: (line: string) => void;
}): Promise<CopySummary> => {
	const { source, target, log, dryRun = false } = options;
	const list = async (store: FileStore) => {
		try {
			return await store.list();
		} catch (error) {
			throw new CopyError(store.describe(error, "list"));
		}
	};
	const files = (await list(source)).sort((a, b) => a.key.localeCompare(b.key));
	const existing = new Map(
		(await list(target)).map((file) => [file.key, file.size]),
	);
	const todo = files.filter((file) => existing.get(file.key) !== file.size);
	const skipped = files.length - todo.length;
	const totalBytes = todo.reduce((sum, file) => sum + file.size, 0);
	log(
		`${files.length} files in the source, ${skipped} already in the target, ${todo.length} to copy (${formatSize(totalBytes)}).`,
	);

	let copied = 0;
	let failed = 0;
	let bytes = 0;
	let done = 0;
	const width = String(todo.length).length;
	const step = () => `[${String(++done).padStart(width)}/${todo.length}]`;

	if (dryRun) {
		for (const file of todo)
			log(`${step()} would copy ${file.key} (${formatSize(file.size)})`);
	} else {
		const queue = [...todo];
		const worker = async () => {
			for (let file = queue.shift(); file; file = queue.shift()) {
				let side = source;
				let action = "read from";
				try {
					const { bytes: content, contentType } = await source.read(file.key);
					[side, action] = [target, "write to"];
					await target.write(file.key, content, contentType);
					copied++;
					bytes += content.byteLength;
					log(
						`${step()} copied ${file.key} (${formatSize(content.byteLength)})`,
					);
				} catch (error) {
					failed++;
					log(`${step()} FAILED ${file.key}: ${side.describe(error, action)}`);
				}
			}
		};
		await Promise.all(
			Array.from({ length: Math.max(1, options.concurrency ?? 8) }, worker),
		);
	}
	return {
		total: files.length,
		copied,
		skipped,
		failed,
		bytes,
		sourceKeys: new Set(files.map((file) => file.key)),
	};
};

/** Screenshots the database points to that `keys` does not hold. */
export const missingScreenshots = async (
	databaseUrl: string,
	keys: ReadonlySet<string>,
) => {
	const client = new pg.Client({ connectionString: databaseUrl });
	await client.connect();
	try {
		const { rows } = await client.query<{ key: string }>(
			"select screenshot_key as key from report where screenshot_key is not null order by created_at",
		);
		return {
			referenced: rows.length,
			missing: rows.map((r) => r.key).filter((k) => !keys.has(k)),
		};
	} finally {
		await client.end();
	}
};

export const USAGE = `Copies Tattle's screenshots between the disk and an S3-compatible bucket.

Usage: node storage-copy.mjs --from <local|s3> --to <local|s3> [--dry-run]

  --from      Where the files are now: local (STORAGE_DIR) or s3 (S3_BUCKET).
  --to        Where to copy them.
  --dry-run   List what would be copied, write nothing.
  --help      Show this help.

It reads the same settings as the app: STORAGE_DIR for the disk, S3_BUCKET,
S3_ENDPOINT, S3_REGION, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY,
S3_FORCE_PATH_STYLE and S3_PREFIX for the bucket, whatever STORAGE_DRIVER
says. Files already in the target with the same size are skipped, so it can
run again safely. Nothing is ever deleted from the source. With DATABASE_URL,
it also lists the screenshots the database expects that the source lacks.`;

type Output = { log: (line: string) => void; error: (line: string) => void };

/** The command line. Resolves to the exit code: 0 ok, 1 failures, 2 usage. */
export const runStorageCopy = async (
	args: readonly string[],
	env: Env,
	out: Output = { log: console.log, error: console.error },
): Promise<number> => {
	let values: {
		from?: string;
		to?: string;
		"dry-run"?: boolean;
		help?: boolean;
	};
	try {
		({ values } = parseArgs({
			args: [...args],
			options: {
				from: { type: "string" },
				to: { type: "string" },
				"dry-run": { type: "boolean" },
				help: { type: "boolean", short: "h" },
			},
		}));
	} catch (error) {
		out.error(`${(error as Error).message}\n\n${USAGE}`);
		return 2;
	}
	if (values.help) {
		out.log(USAGE);
		return 0;
	}
	const drivers = ["local", "s3"];
	const { from, to } = values;
	if (!from || !to || !drivers.includes(from) || !drivers.includes(to)) {
		out.error(`--from and --to must each be "local" or "s3".\n\n${USAGE}`);
		return 2;
	}
	if (from === to) {
		out.error(`--from and --to are both "${from}": nothing to copy.`);
		return 2;
	}
	const problems = s3SettingsProblems(env);
	if (problems.length > 0) {
		out.error(`The bucket is not set up:\n- ${problems.join("\n- ")}`);
		return 2;
	}
	const settings = s3Settings(env);
	const dir = env.STORAGE_DIR || "./storage";
	if (from === "local" && !existsSync(dir)) {
		out.error(
			`STORAGE_DIR is "${dir}", which does not exist here. Run this where the app stores its files (in Docker: /data/storage).`,
		);
		return 2;
	}
	const store = (driver: string) =>
		driver === "s3" ? bucketStore(settings) : localStore(dir);
	const source = store(from);
	const target = store(to);
	const dryRun = values["dry-run"] === true;

	out.log(
		`${dryRun ? "Dry run: nothing is written. " : ""}From ${source.label} to ${target.label}.`,
	);
	let summary: CopySummary;
	try {
		summary = await copyFiles({ source, target, dryRun, log: out.log });
	} catch (error) {
		if (!(error instanceof CopyError)) throw error;
		out.error(`Stopped before copying anything. ${error.message}`);
		return 1;
	}

	if (env.DATABASE_URL) {
		try {
			const { referenced, missing } = await missingScreenshots(
				env.DATABASE_URL,
				summary.sourceKeys,
			);
			if (missing.length === 0) {
				out.log(
					`All ${referenced} screenshots referenced in the database are in the source.`,
				);
			} else {
				out.log(
					`${missing.length} of ${referenced} screenshots referenced in the database are not in the source (lost before this copy, they cannot be copied):`,
				);
				for (const key of missing.slice(0, 20)) out.log(`  ${key}`);
				if (missing.length > 20) out.log(`  … and ${missing.length - 20} more`);
			}
		} catch (error) {
			out.log(
				`Could not compare with the database (${(error as Error).message}): the copy itself is not affected.`,
			);
		}
	}

	out.log(
		dryRun
			? `Dry run done: ${summary.total - summary.skipped} would be copied, ${summary.skipped} skipped (already there). Nothing was written.`
			: `Done: ${summary.copied} copied (${formatSize(summary.bytes)}), ${summary.skipped} skipped (already there), ${summary.failed} failed.`,
	);
	if (summary.failed > 0) {
		out.error(
			`${summary.failed} files could not be copied (see FAILED above). Run the same command again to retry them.`,
		);
		return 1;
	}
	return 0;
};
