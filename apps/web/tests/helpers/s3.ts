import { randomUUID } from "node:crypto";
import {
	CreateBucketCommand,
	DeleteBucketCommand,
	DeleteObjectsCommand,
	ListObjectsV2Command,
	S3Client,
} from "@aws-sdk/client-s3";

/**
 * A real S3-compatible server for the tests that need one: RustFS from
 * docker-compose.dev.yml by default, or TEST_S3_ENDPOINT. When it does not
 * answer (in CI), those tests are skipped.
 */
export const testS3 = {
	endpoint: process.env.TEST_S3_ENDPOINT ?? "http://localhost:9030",
	accessKeyId: process.env.TEST_S3_ACCESS_KEY_ID ?? "tattle",
	secretAccessKey: process.env.TEST_S3_SECRET_ACCESS_KEY ?? "tattle-secret",
};

export const s3Reachable = await fetch(testS3.endpoint, {
	signal: AbortSignal.timeout(1000),
}).then(
	() => true,
	() => false,
);

const client = () =>
	new S3Client({
		region: "us-east-1",
		endpoint: testS3.endpoint,
		forcePathStyle: true,
		credentials: {
			accessKeyId: testS3.accessKeyId,
			secretAccessKey: testS3.secretAccessKey,
		},
	});

/** A throwaway bucket, and the S3_… settings pointing to it. */
export const createTestBucket = async () => {
	const bucket = `tattle-test-${randomUUID().slice(0, 8)}`;
	await client().send(new CreateBucketCommand({ Bucket: bucket }));
	return {
		bucket,
		env: {
			S3_BUCKET: bucket,
			S3_ENDPOINT: testS3.endpoint,
			S3_FORCE_PATH_STYLE: "true",
			S3_ACCESS_KEY_ID: testS3.accessKeyId,
			S3_SECRET_ACCESS_KEY: testS3.secretAccessKey,
			S3_REGION: "",
			S3_PREFIX: "",
		},
	};
};

/** Empties then deletes a bucket made by createTestBucket. */
export const dropTestBucket = async (bucket: string) => {
	const s3 = client();
	for (;;) {
		const page = await s3.send(new ListObjectsV2Command({ Bucket: bucket }));
		const keys = (page.Contents ?? []).flatMap((o) => (o.Key ? [o.Key] : []));
		if (keys.length === 0) break;
		await s3.send(
			new DeleteObjectsCommand({
				Bucket: bucket,
				Delete: { Objects: keys.map((Key) => ({ Key })) },
			}),
		);
	}
	await s3.send(new DeleteBucketCommand({ Bucket: bucket }));
};
