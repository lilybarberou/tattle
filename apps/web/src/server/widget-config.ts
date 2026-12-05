import { eq } from "drizzle-orm";
import { Effect } from "effect";
import { project } from "#/db/schema";
import { readAppearance } from "#/shared/widget-appearance";
import { Database } from "./Database";
import { localized, NotFound } from "./errors";

/** The shape of a project's public key (see generatePublicKey). */
export const PUBLIC_KEY = /^pk_[0-9a-f]{32}$/;

/**
 * What the widgets read on start: the project's look from Settings → Widget.
 * Public, like the key it is asked with: it holds no secret, and `appearance`
 * is empty while the project keeps the defaults.
 */
export const widgetConfig = (publicKey: string) =>
	Effect.gen(function* () {
		const database = yield* Database;
		const [row] = yield* database.query((db) =>
			db
				.select({ appearance: project.widgetAppearance })
				.from(project)
				.where(eq(project.publicKey, publicKey))
				.limit(1),
		);
		if (!row) return yield* new NotFound(localized("projectNotFound"));
		return { appearance: readAppearance(row.appearance) };
	});
