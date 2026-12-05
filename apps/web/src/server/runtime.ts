import { Cause, Effect, Exit, Layer, ManagedRuntime } from "effect";
import { DEFAULT_LOCALE, type Locale } from "#/i18n/locales";
import { HttpError } from "#/shared/http-error";
import { Access } from "./Access";
import { AiSettings } from "./AiSettings";
import { causeKinds } from "./background";
import { Conversations } from "./Conversations";
import { Database } from "./Database";
import { DataLifecycle } from "./DataLifecycle";
import { Duplicates } from "./Duplicates";
import {
	type AppError,
	errorText,
	httpStatus,
	type LimitKind,
	type LimitReached,
	publicMessage,
	translated,
} from "./errors";
import { GitHub } from "./GitHub";
import { Ingest } from "./Ingest";
import { Issues } from "./Issues";
import { Limits } from "./Limits";
import { Notifications } from "./Notifications";
import { Overview } from "./Overview";
import { Portal } from "./Portal";
import { ServerAdmin } from "./ServerAdmin";
import { Storage } from "./Storage";
import { Webhooks } from "./Webhooks";

const Infra = Layer.mergeAll(Database.layer, Storage.layer);
const NotificationsLive = Notifications.layer.pipe(Layer.provide(Infra));
const LimitsLive = Limits.layer.pipe(Layer.provide(Infra));
const WebhooksLive = Webhooks.layer.pipe(
	Layer.provide(Layer.mergeAll(Infra, NotificationsLive)),
);
const IssuesLive = Issues.layer.pipe(
	Layer.provide(
		Layer.mergeAll(Infra, WebhooksLive, NotificationsLive, LimitsLive),
	),
);
const AccessLive = Access.layer.pipe(Layer.provide(Infra));
const AiSettingsLive = AiSettings.layer.pipe(
	Layer.provide(Layer.mergeAll(Infra, AccessLive, NotificationsLive)),
);
const DuplicatesLive = Duplicates.layer.pipe(
	Layer.provide(Layer.mergeAll(Infra, AiSettingsLive)),
);
const DataLifecycleLive = DataLifecycle.layer.pipe(Layer.provide(Infra));

export const AppLayer = Layer.mergeAll(
	Infra,
	NotificationsLive,
	LimitsLive,
	WebhooksLive,
	IssuesLive,
	AccessLive,
	AiSettingsLive,
	DuplicatesLive,
	DataLifecycleLive,
	ServerAdmin.layer.pipe(
		Layer.provide(Layer.mergeAll(Infra, DataLifecycleLive)),
	),
	Overview.layer.pipe(Layer.provide(Layer.mergeAll(Infra, AccessLive))),
	Portal.layer.pipe(Layer.provide(Layer.mergeAll(Infra, IssuesLive))),
	GitHub.layer.pipe(Layer.provide(Layer.mergeAll(Infra, IssuesLive))),
	Ingest.layer.pipe(
		Layer.provide(
			Layer.mergeAll(
				Infra,
				WebhooksLive,
				IssuesLive,
				DuplicatesLive,
				LimitsLive,
			),
		),
	),
	Conversations.layer.pipe(Layer.provide(Layer.mergeAll(Infra, WebhooksLive))),
);

type Services = Layer.Success<typeof AppLayer>;

// One runtime per server process. In development, a module reload builds a new
// runtime with the new service code and disposes the old one.
export const runtime: ManagedRuntime.ManagedRuntime<Services, never> =
	ManagedRuntime.make(AppLayer);
if (import.meta.hot) {
	import.meta.hot.dispose(() => runtime.dispose());
}

export { HttpError };

/**
 * A limit of the workspace was reached (see Limits.ts). Still an HttpError
 * for the dashboard; API routes answer it with `code: "limit_reached"`.
 */
export class LimitError extends HttpError {
	constructor(
		status: number,
		message: string,
		readonly limit: LimitKind,
		readonly retryAfter: number | undefined,
		readonly i18n: LimitReached["i18n"],
	) {
		super(status, message);
	}
}

const isAppError = (error: unknown): error is AppError =>
	typeof error === "object" &&
	error !== null &&
	"_tag" in error &&
	[
		"DbError",
		"StorageError",
		"Unauthorized",
		"Forbidden",
		"NotFound",
		"InvalidInput",
		"LimitReached",
	].includes((error as { _tag: string })._tag);

/**
 * Runs a program; typed failures become `HttpError`, defects are logged and
 * hidden. `locale` gives the reader's language for the error's message (the
 * dashboard and public pages); without it, errors are in English (the API).
 */
export const run = async <A>(
	program: Effect.Effect<A, AppError, Services>,
	options?: { locale?: () => Locale | Promise<Locale> },
): Promise<A> => {
	const locale = async () =>
		(await Promise.resolve()
			.then(() => options?.locale?.())
			.catch(() => undefined)) ?? DEFAULT_LOCALE;
	const exit = await runtime.runPromiseExit(program);
	if (Exit.isSuccess(exit)) return exit.value;
	const failure = Cause.findErrorOption(exit.cause);
	if (failure._tag === "Some" && isAppError(failure.value)) {
		if (
			failure.value._tag === "DbError" ||
			failure.value._tag === "StorageError"
		) {
			// The kind and code only: a database error carries the SQL parameters,
			// which can hold what a reporter wrote or someone's email.
			await runtime.runPromise(
				Effect.logError(`Request failed: ${causeKinds(exit.cause)}`),
			);
		}
		const status = httpStatus(failure.value);
		const message = publicMessage(failure.value, await locale());
		if (failure.value._tag === "LimitReached") {
			throw new LimitError(
				status,
				message,
				failure.value.limit,
				failure.value.retryAfter,
				failure.value.i18n,
			);
		}
		throw new HttpError(status, message);
	}
	await runtime.runPromise(Effect.logError(Cause.pretty(exit.cause)));
	throw new HttpError(500, errorText(await locale(), "internal"));
};

/**
 * Same as `run`, but returns a JSON Response for API routes, in English. A
 * reached limit answers `{ error, code: "limit_reached", limit }`, with
 * Retry-After when it lifts by itself; its `error` is in `limitLocale` when
 * given (the ingest API: the widget shows it to the person reporting).
 */
export const runJson = async <A>(
	program: Effect.Effect<A, AppError, Services>,
	init?: { status?: number; headers?: HeadersInit; limitLocale?: Locale },
): Promise<Response> => {
	try {
		const value = await run(program);
		return Response.json(value, {
			status: init?.status ?? 200,
			headers: init?.headers,
		});
	} catch (error) {
		const status = error instanceof HttpError ? error.status : 500;
		const message =
			error instanceof HttpError ? error.message : "Internal server error";
		if (error instanceof LimitError) {
			const headers = new Headers(init?.headers);
			if (error.retryAfter !== undefined)
				headers.set("retry-after", String(error.retryAfter));
			const localized =
				(init?.limitLocale && translated(error.i18n, init.limitLocale)) ||
				message;
			return Response.json(
				{ error: localized, code: "limit_reached", limit: error.limit },
				{ status, headers },
			);
		}
		return Response.json(
			{ error: message },
			{ status, headers: init?.headers },
		);
	}
};
