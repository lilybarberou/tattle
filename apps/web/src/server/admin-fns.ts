import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import * as z from "zod";
import { Access } from "./Access";
import { requestLocale } from "./locale";
import { run as runProgram } from "./runtime";
import { ServerAdmin } from "./ServerAdmin";

// The /admin page: the server's administrators only. Each function checks
// it on its own, from the session cookie and the database, before anything
// else. Helpers are functions so the client bundle drops the server imports.

const run: typeof runProgram = (program, options) =>
	runProgram(program, {
		locale: () =>
			requestLocale(getRequest().headers).then((languages) => languages.locale),
		...options,
	});

/** The signed-in server admin's id; 401 without a session, 403 for anyone else. */
const serverAdmin = () =>
	Effect.gen(function* () {
		const access = yield* Access;
		const principal = yield* access.fromSession(getRequest().headers);
		return yield* (yield* ServerAdmin).requireAdmin(principal);
	});

const listInput = z.object({
	query: z.string().max(200).optional(),
	page: z.number().int().min(1).max(100_000).optional(),
});

export const listAdminAccountsFn = createServerFn({ method: "GET" })
	.validator(listInput)
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const adminId = yield* serverAdmin();
				const page = yield* (yield* ServerAdmin).listAccounts(data);
				return { ...page, me: adminId };
			}),
		),
	);

export const listAdminWorkspacesFn = createServerFn({ method: "GET" })
	.validator(listInput)
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				yield* serverAdmin();
				return yield* (yield* ServerAdmin).listWorkspaces(data);
			}),
		),
	);

/** What deleting this account would delete with it, or what prevents it. */
export const getAccountDeletionPlanFn = createServerFn({ method: "GET" })
	.validator(z.object({ userId: z.string().max(200) }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				yield* serverAdmin();
				return yield* (yield* ServerAdmin).accountDeletionPlan(data.userId);
			}),
		),
	);

export const banAccountFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			userId: z.string().max(200),
			reason: z.string().max(500).optional(),
		}),
	)
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const adminId = yield* serverAdmin();
				yield* (yield* ServerAdmin).banAccount(
					adminId,
					data.userId,
					data.reason ?? null,
				);
				return { ok: true };
			}),
		),
	);

export const unbanAccountFn = createServerFn({ method: "POST" })
	.validator(z.object({ userId: z.string().max(200) }))
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				yield* serverAdmin();
				yield* (yield* ServerAdmin).unbanAccount(data.userId);
				return { ok: true };
			}),
		),
	);

export const deleteAccountFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			userId: z.string().max(200),
			confirmEmail: z.string().max(320),
		}),
	)
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				const adminId = yield* serverAdmin();
				return yield* (yield* ServerAdmin).deleteAccount(
					adminId,
					data.userId,
					data.confirmEmail,
				);
			}),
		),
	);

export const deleteWorkspaceFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			organizationId: z.string().max(200),
			confirmName: z.string().max(200),
		}),
	)
	.handler(({ data }) =>
		run(
			Effect.gen(function* () {
				yield* serverAdmin();
				yield* (yield* ServerAdmin).deleteWorkspace(
					data.organizationId,
					data.confirmName,
				);
				return { ok: true };
			}),
		),
	);
