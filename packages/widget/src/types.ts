import type { Strings } from "./i18n";

export type TattleStrings = Strings;
export type TattleType = "bug" | "feature";
export type Locale = "fr" | "en";
export type Position = "bottom-right" | "bottom-left";
/** The screen edge of the button and the panel. */
export type Side = "left" | "right";
/**
 * The floating button: "label", a pill with an icon and words ("Feedback?"),
 * or "round", the icon alone in a circle.
 */
export type ButtonStyle = "label" | "round";
/**
 * The floating button's shape: "label" (an icon and words, "Feedback?"),
 * "round" (the icon alone, 52 px), "small" (a 44 px circle), "tab" (a vertical
 * tab on the screen's edge) or "none" (no button: the app calls `open()`).
 */
export type LauncherShape = "label" | "round" | "small" | "tab" | "none";
/** The icon on the button: a speech bubble or a bug. */
export type LauncherIcon = "bubble" | "bug";

/**
 * The widget's look as set for the project in the dashboard (Settings →
 * Widget). Anything the app's code sets wins over it.
 */
export interface ProjectAppearance {
	launcher?: LauncherShape;
	side?: Side;
	/** The words on the button, by language. */
	text?: { en?: string; fr?: string };
	/** #rrggbb. Absent: ink. */
	accent?: string;
	colorScheme?: ColorScheme;
	icon?: LauncherIcon;
	/** On a phone, the "label" button folds into a circle while the page scrolls. */
	foldOnScroll?: boolean;
}
/** "system" follows `prefers-color-scheme`. */
export type ColorScheme = "light" | "dark" | "system";

/**
 * The widget's colors, any CSS color. Each one can also be set from your own
 * stylesheet with a `--tattle-*` variable (see the README).
 */
export interface ThemeColors {
	/** Primary buttons, selected states, focus rings and the launcher. */
	accent?: string;
	/** Text and icons on `accent`. */
	accentText?: string;
	/** Panel and field background. */
	background?: string;
	text?: string;
	/** Hints, placeholders and secondary text. */
	mutedText?: string;
	border?: string;
	/** Secondary surfaces: the type switch and secondary buttons. */
	surface?: string;
	danger?: string;
	dangerBackground?: string;
	/** Overlay behind the bottom sheet on small screens. */
	backdrop?: string;
}

/**
 * How the panel appears and disappears: "pop" (fades in while growing a
 * little), "slide" (rises; the bottom sheet comes up from the screen's edge),
 * "fade", or "none".
 */
export type AnimationPreset = "pop" | "slide" | "fade" | "none";

export interface TattleAnimation {
	/**
	 * The entrance: a preset, or Web Animations keyframes from hidden to shown,
	 * e.g. `[{ opacity: 0, transform: "translateX(24px)" }, {}]`.
	 * Default "pop", and "slide" for the bottom sheet on small screens.
	 */
	enter?: AnimationPreset | Keyframe[];
	/**
	 * The exit: a preset, played back to its hidden state, or keyframes from
	 * shown to hidden. Default: the entrance, played backwards.
	 */
	exit?: AnimationPreset | Keyframe[];
	/** Duration of the entrance, in ms. Default 180, 240 for the bottom sheet. */
	duration?: number;
	/** Duration of the exit, in ms. Default: `duration`. */
	exitDuration?: number;
	/** CSS easing of the entrance. Default "cubic-bezier(.2, .8, .3, 1)". */
	easing?: string;
	/** CSS easing of the exit. Default: `easing`. */
	exitEasing?: string;
}

export interface TattleTheme extends ThemeColors {
	/** Colors used in dark mode instead of the ones above. */
	dark?: ThemeColors;
	/** CSS font-family, or "inherit" to use the font of your page's <body>. */
	fontFamily?: string;
	/** Corner radius of fields and cards: px number or CSS length. Default 10. */
	radius?: number | string;
	/** Corner radius of buttons. Default: `radius` minus 1px. 999 gives pills. */
	buttonRadius?: number | string;
	/**
	 * How the panel appears and disappears. A preset sets both, e.g. "fade".
	 * With `prefers-reduced-motion`, the panel never animates.
	 */
	animation?: AnimationPreset | TattleAnimation;
}

export interface InitOptions {
	projectKey: string;
	/** Base URL of the server, e.g. "https://tattle.example.com". */
	apiUrl?: string;
	/**
	 * "bottom-right" or "bottom-left" ("right" and "left" also work; for the
	 * "tab" button, its edge). Default: the project's setting, else the right.
	 */
	position?: Position | Side;
	/**
	 * false: no floating button, the app opens the widget with `open()`.
	 * true: a button even if the project's settings hide it.
	 * Default: the project's setting, else a button.
	 */
	showButton?: boolean;
	/**
	 * The button: "label" (an icon and "Feedback?") or "round" (the icon
	 * alone). Kept for older code: `launcher` says the same and more.
	 */
	buttonStyle?: ButtonStyle;
	/**
	 * The button's shape: "label", "round", "small", "tab" or "none". Wins over
	 * `buttonStyle`. Default: the project's setting, else "label".
	 */
	launcher?: LauncherShape;
	/** The icon on the button. Default: the project's setting, else "bubble". */
	icon?: LauncherIcon;
	/**
	 * On a phone, the "label" button folds into a circle while the page
	 * scrolls down. Default: the project's setting, else true.
	 */
	foldOnScroll?: boolean;
	/**
	 * true: the widget sends no request before it is first opened. It does
	 * not read the project's settings (the look comes from your code and the
	 * defaults), and "My reports" is checked when the panel opens. For a page
	 * that must stay quiet until the person asks, like a public site that
	 * contacts no other server on load. Default false.
	 */
	deferRequests?: boolean;
	/** Default from navigator.language ("fr" if it starts with "fr", else "en"). */
	locale?: Locale;
	/**
	 * CSS color. Default: the project's accent, else ink: "#18181b", and
	 * "#f4f4f5" in dark mode. Same as `theme.accent`.
	 */
	accentColor?: string;
	/** Colors, font and corner radius, to match your app's design. */
	theme?: TattleTheme;
	/**
	 * Default "system", or the project's setting. When `theme` sets surface
	 * colors (background, text…) without `theme.dark`, it defaults to "light".
	 */
	colorScheme?: ColorScheme;
	/** Replaces any of the widget's texts. */
	strings?: Partial<TattleStrings>;
	/**
	 * Extra CSS added inside the widget's Shadow DOM, after its own styles.
	 * It targets the widget's `fb-*` classes, which can change between versions.
	 */
	css?: string;
	/** Extra selectors to mask in screenshots. */
	maskSelectors?: string[];
	/**
	 * Your app's version, e.g. "1.4.2" or a commit SHA. Issues show the
	 * releases they were reported from, and flag a bug reported again after
	 * it was done as a regression in this release.
	 */
	release?: string;
	/**
	 * What the widget gathers on its own, all on by default. Turning one off
	 * restores what it patched and forgets what it had kept since the script
	 * loaded. Script tag: `data-collect="console, network, steps"` lists the
	 * ones to keep (`"none"` for none).
	 */
	collect?: CollectOptions;
	/**
	 * Called with a copy of each report right before it is sent. Return it,
	 * changed or not, to send it; return null to drop it (the person sees
	 * that it could not be sent). If it throws, the report is dropped.
	 */
	beforeSend?: BeforeSend;
}

export interface CollectOptions {
	/** Console messages, JavaScript errors and unhandled rejections. Default true. */
	console?: boolean;
	/** Requests made with fetch and XMLHttpRequest. Default true. */
	network?: boolean;
	/**
	 * Navigations, clicks, field changes and tab switches. Default true.
	 * Steps added with `addBreadcrumb` are still recorded.
	 */
	steps?: boolean;
}

export type BeforeSend = (
	report: IngestPayload,
) => IngestPayload | null | Promise<IngestPayload | null>;

export interface TattleUser {
	id?: string;
	email?: string;
	name?: string;
	/**
	 * Identity verification: HMAC-SHA256 of `id` with the project's identity
	 * secret, in hex, computed by your server. With it, the user sees their
	 * reports on every device. Never sent as a trait.
	 */
	hash?: string;
	[trait: string]: unknown;
}

export interface OpenOptions {
	type?: TattleType;
}

export type ConsoleLevel = "log" | "info" | "warn" | "error" | "debug";

export interface ConsoleEntry {
	level: ConsoleLevel;
	message: string;
	timestamp: number;
	stack?: string;
}

export interface NetworkEntry {
	method: string;
	url: string;
	status: number;
	durationMs: number;
	timestamp: number;
	error?: string;
}

/** One step of what the user did before the report. */
export interface Breadcrumb {
	/** "navigation", "click", "input", "app", "custom" or your own. */
	category: string;
	message: string;
	timestamp: number;
	data?: Record<string, string | number | boolean | null>;
}

export interface BreadcrumbInput {
	/** What happened, e.g. "Applied coupon SPRING". Up to 300 characters. */
	message: string;
	/** Default "custom". */
	category?: string;
	/** Up to 10 short values: strings, numbers, booleans or null. */
	data?: Record<string, unknown>;
}

export interface DeviceInfo {
	userAgent: string;
	browser: { name: string; version: string };
	os: { name: string; version: string };
	platform: string;
	language: string;
	languages: string[];
	timezone: string;
	screen: { width: number; height: number; pixelRatio: number };
	viewport: { width: number; height: number };
	colorScheme: "light" | "dark";
	online: boolean;
	deviceMemory?: number;
	connection?: { effectiveType: string; downlink: number; rtt: number };
}

export interface Reporter {
	id?: string;
	email?: string;
	name?: string;
	traits?: Record<string, unknown>;
}

export interface IngestPayload {
	projectKey: string;
	type: TattleType;
	message: string;
	screenshot?: string;
	pageUrl: string;
	pageTitle?: string;
	reporter?: Reporter;
	context?: Record<string, unknown>;
	device: DeviceInfo;
	console: ConsoleEntry[];
	network: NetworkEntry[];
	/** The last 50 steps: navigations, clicks, field changes, tab switches. */
	breadcrumbs: Breadcrumb[];
	/** From `init({ release })`. */
	release?: string;
	sdk: { name: "@tattle/widget"; version: "0.1.0" };
	/** This device's key, to follow the report in "My reports". */
	reporterKey?: string;
	/** `TattleUser.hash`, when the app gives one. */
	userHash?: string;
}

export interface IngestSuccess {
	id: string;
	issueNumber?: number;
}
