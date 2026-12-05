import {
	appearanceUrl,
	cacheAppearance,
	codeAppearance,
	fetchAppearance,
	readCachedAppearance,
} from "./appearance";
import { applyCollection } from "./collection";
import {
	addBreadcrumb as pushCustomBreadcrumb,
	uninstallBreadcrumbCollector,
} from "./collectors/breadcrumbs";
import { uninstallConsoleCollector } from "./collectors/console";
import { uninstallNetworkCollector } from "./collectors/network";
import { detectLocale } from "./i18n";
import { internalState } from "./internal";
import { cleanRelease, ingestUrl } from "./payload";
import { myReportsUrl } from "./reporter";
import {
	isColor,
	isColorScheme,
	sanitizeStrings,
	sanitizeTheme,
} from "./theme";
import type {
	BreadcrumbInput,
	ColorScheme,
	InitOptions,
	OpenOptions,
	ProjectAppearance,
	TattleTheme,
	TattleUser,
} from "./types";
import { Widget } from "./ui/widget";

export type {
	AnimationPreset,
	BeforeSend,
	Breadcrumb,
	BreadcrumbInput,
	ButtonStyle,
	CollectOptions,
	ColorScheme,
	ConsoleEntry,
	ConsoleLevel,
	DeviceInfo,
	IngestPayload,
	IngestSuccess,
	InitOptions,
	LauncherIcon,
	LauncherShape,
	Locale,
	NetworkEntry,
	OpenOptions,
	Position,
	ProjectAppearance,
	Reporter,
	Side,
	TattleAnimation,
	TattleStrings,
	TattleTheme,
	TattleType,
	TattleUser,
	ThemeColors,
} from "./types";

const isBrowser =
	typeof window !== "undefined" && typeof document !== "undefined";

let widget: Widget | null = null;
/** The request for the project's settings of the current widget. */
let appearanceRequest: AbortController | null = null;
/** How long a first visit waits for the project's settings before showing the default button. */
const APPEARANCE_WAIT_MS = 2500;
let user: TattleUser | null = null;
let context: Record<string, unknown> | null = null;
let pendingOpen: OpenOptions | null = null;
/** setTheme / setColorScheme calls made before init. */
let pendingTheme: TattleTheme | undefined;
let pendingScheme: ColorScheme | undefined;

// Collectors start as soon as the SDK is evaluated so early logs/requests are
// kept; `init({ collect })` then stops the ones the app turned off, and they
// forget what they had kept.
if (isBrowser) applyCollection(undefined);

function defaultApiUrl(): string {
	return isBrowser ? location.origin : "";
}

/** Initializes the widget. Calling it again replaces the previous instance. */
export function init(options: InitOptions): void {
	if (!isBrowser) return;
	if (
		!options ||
		typeof options.projectKey !== "string" ||
		!options.projectKey
	) {
		console.error("[tattle] init: `projectKey` is required");
		return;
	}
	widget?.destroy();
	appearanceRequest?.abort();
	applyCollection(options.collect);
	const apiUrl = (options.apiUrl || defaultApiUrl()).replace(/\/+$/, "");
	for (const url of [
		ingestUrl(apiUrl),
		myReportsUrl(apiUrl),
		appearanceUrl(apiUrl, options.projectKey),
	]) {
		const endpoint = new URL(url, location.href).href;
		if (!internalState.ignoredUrls.includes(endpoint))
			internalState.ignoredUrls.push(endpoint);
	}

	// Deferred: no request, and no settings kept from an earlier visit either,
	// so the look is the one the code fixes, every time.
	const deferRequests = options.deferRequests === true;
	const cached = deferRequests
		? null
		: readCachedAppearance(apiUrl, options.projectKey);
	const code = codeAppearance(options);
	widget = new Widget(
		{
			projectKey: options.projectKey,
			apiUrl,
			code,
			project: cached,
			// The app fixes the button: nothing to wait for.
			waitForProject:
				!deferRequests &&
				!cached &&
				code.showButton !== false &&
				code.launcher === undefined,
			deferRequests,
			locale:
				options.locale === "fr" || options.locale === "en"
					? options.locale
					: detectLocale(),
			accentColor: isColor(options.accentColor)
				? options.accentColor
				: undefined,
			theme:
				options.theme !== undefined
					? sanitizeTheme(options.theme)
					: (pendingTheme ?? {}),
			colorScheme: isColorScheme(options.colorScheme)
				? options.colorScheme
				: pendingScheme,
			strings: sanitizeStrings(options.strings),
			css: typeof options.css === "string" ? options.css : "",
			maskSelectors: Array.isArray(options.maskSelectors)
				? options.maskSelectors.filter((s) => typeof s === "string")
				: [],
			release: cleanRelease(options.release),
			beforeSend:
				typeof options.beforeSend === "function"
					? options.beforeSend
					: undefined,
		},
		{ getUser: () => user, getContext: () => context },
	);
	pendingTheme = undefined;
	pendingScheme = undefined;
	widget.mount();
	if (!deferRequests)
		loadAppearance(widget, apiUrl, options.projectKey, cached);
	if (pendingOpen) {
		const opts = pendingOpen;
		pendingOpen = null;
		widget.open(opts.type);
	}
}

/**
 * Asks the server for the project's settings (Settings → Widget) and applies
 * them; they are kept for the next visit. Without an answer, the widget
 * keeps the last ones it knew, or the defaults.
 */
function loadAppearance(
	target: Widget,
	apiUrl: string,
	projectKey: string,
	cached: ProjectAppearance | null,
): void {
	const request = new AbortController();
	appearanceRequest = request;
	const fallback = setTimeout(
		() => target.setProjectAppearance(cached),
		APPEARANCE_WAIT_MS,
	);
	fetchAppearance(apiUrl, projectKey, request.signal).then(
		(appearance) => {
			clearTimeout(fallback);
			if (request.signal.aborted) return;
			cacheAppearance(apiUrl, projectKey, appearance);
			target.setProjectAppearance(appearance);
		},
		() => {
			clearTimeout(fallback);
			if (!request.signal.aborted) target.setProjectAppearance(cached);
		},
	);
}

/** Sets (or clears with `null`) the current user. May be called before `init`. */
export function identify(next: TattleUser | null): void {
	user = next && typeof next === "object" ? { ...next } : null;
	widget?.refreshIdentity();
}

/** Merges free-form metadata attached to every report. May be called before `init`. */
export function setContext(next: Record<string, unknown>): void {
	if (!next || typeof next !== "object") return;
	context = { ...(context ?? {}), ...next };
}

/**
 * Adds a step to the trail sent with the next report, next to the navigations,
 * clicks and field changes the widget records. May be called before `init`.
 */
export function addBreadcrumb(breadcrumb: BreadcrumbInput): void {
	pushCustomBreadcrumb(breadcrumb);
}

/** Opens the panel. Before `init`, the request is kept and applied on init. */
export function open(options?: OpenOptions): void {
	const type =
		options?.type === "feature" || options?.type === "bug"
			? options.type
			: undefined;
	if (!widget) {
		pendingOpen = type ? { type } : {};
		return;
	}
	widget.open(type);
}

/**
 * Replaces the theme given to `init`, without losing what the user typed.
 * Before `init`, it is kept and used when `init` sets no theme.
 * For a light/dark switch, `setColorScheme` is enough.
 */
export function setTheme(theme: TattleTheme): void {
	const next = sanitizeTheme(theme);
	if (widget) widget.setTheme(next);
	else pendingTheme = next;
}

/** Forces light or dark, e.g. to follow your app's own theme switch. */
export function setColorScheme(scheme: ColorScheme): void {
	const next = isColorScheme(scheme) ? scheme : undefined;
	if (widget) widget.setColorScheme(next);
	else pendingScheme = next;
}

export function close(): void {
	pendingOpen = null;
	widget?.close();
}

/** Removes the widget, restores patched globals and clears all state. */
export function destroy(): void {
	appearanceRequest?.abort();
	appearanceRequest = null;
	widget?.destroy();
	widget = null;
	user = null;
	context = null;
	pendingOpen = null;
	pendingTheme = undefined;
	pendingScheme = undefined;
	internalState.ignoredUrls.length = 0;
	if (!isBrowser) return;
	uninstallConsoleCollector();
	uninstallNetworkCollector();
	uninstallBreadcrumbCollector();
}

export const Tattle = {
	init,
	identify,
	setContext,
	addBreadcrumb,
	setTheme,
	setColorScheme,
	open,
	close,
	destroy,
};
export default Tattle;
