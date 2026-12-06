import { describe, expect, it } from "vitest";
import { isR2Endpoint, s3Region, s3Settings } from "#/server/storage-config";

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
