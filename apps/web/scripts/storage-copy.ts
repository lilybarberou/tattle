// node storage-copy.mjs --from local --to s3 [--dry-run]: copies the
// screenshots between the disk and a bucket (see docs/SELF-HOSTING.md).
import { runStorageCopy } from "../src/server/storage-copy";

process.exitCode = await runStorageCopy(process.argv.slice(2), process.env);
