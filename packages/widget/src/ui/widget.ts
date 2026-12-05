import { openAnnotator, type Shape } from "../annotate";
import {
	type Appearance,
	type CodeAppearance,
	resolveAppearance,
} from "../appearance";
import { type Capture, captureViewport } from "../capture";
import { applyBeforeSend } from "../collection";
import { getBreadcrumbs } from "../collectors/breadcrumbs";
import { getConsoleEntries } from "../collectors/console";
import { getDeviceInfo } from "../collectors/device";
import { getNetworkEntries } from "../collectors/network";
import { fill, resolveStrings, type Strings } from "../i18n";
import { Latest } from "../latest";
import { resolveMotion } from "../motion";
import {
	buildPayload,
	IngestError,
	MAX_MESSAGE_LENGTH,
	sendPayload,
} from "../payload";
import { COUNTER_FROM } from "../progress";
import { redactUrl } from "../redact";
import {
	fetchReports,
	fetchThread,
	markRead,
	ReporterApiError,
	type ReportSummary,
	reporterHeaders,
	reporterKey,
	sendMessage,
	type Thread,
} from "../reporter";
import { resolveScheme, themeVariables, usesDefaultAccent } from "../theme";
import type {
	BeforeSend,
	ColorScheme,
	Locale,
	ProjectAppearance,
	TattleTheme,
	TattleType,
	TattleUser,
} from "../types";
import { h, iconButton, trapTab } from "./dom";
import { burst, jump, popIn, pulse, riseIn } from "./flair";
import { icons } from "./icons";
import { renderList, renderThread } from "./inbox";
import { styles } from "./styles";

export interface WidgetConfig {
	projectKey: string;
	apiUrl: string;
	/** What the app's code says about the look: it wins over `project`. */
	code: CodeAppearance;
	/** The project's settings, from the cache of the last visit, or null. */
	project: ProjectAppearance | null;
	/**
	 * Keep the button hidden until `setProjectAppearance` (or a short wait):
	 * a first visit does not show a shape the project replaces a moment later.
	 */
	waitForProject: boolean;
	/** No request to the server before the panel is first opened. */
	deferRequests?: boolean;
	locale: Locale;
	accentColor: string | undefined;
	theme: TattleTheme;
	colorScheme: ColorScheme | undefined;
	strings: Partial<Strings>;
	css: string;
	maskSelectors: string[];
	release: string | undefined;
	beforeSend: BeforeSend | undefined;
}

export interface WidgetDeps {
	getUser(): TattleUser | null;
	getContext(): Record<string, unknown> | null;
}

interface Shot {
	capture: Capture;
	shapes: Shape[];
	dataUrl: string;
}

const HOST_TAG = "tattle-widget";
const HOST_STYLE =
	"all: initial !important; display: block !important; position: fixed !important; top: 0 !important; left: 0 !important; width: 0 !important; height: 0 !important; overflow: visible !important; z-index: 2147483647 !important; pointer-events: auto !important;";
/** How long the "sent" panel stays, unless the pointer or focus is on it. */
const SUCCESS_CLOSE_MS = 6000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const media = (query: string): MediaQueryList | null =>
	typeof matchMedia === "function" ? matchMedia(query) : null;

const stringOf = (value: unknown): string =>
	typeof value === "string" ? value.trim() : "";

const nextFrame = () =>
	new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

export class Widget {
	readonly host: HTMLElement;
	private readonly shadow: ShadowRoot;
	private readonly t: Strings;
	private readonly root: HTMLDivElement;
	private launcher: HTMLButtonElement | null = null;
	private launcherIcon: HTMLSpanElement | null = null;
	private launcherBadge: HTMLSpanElement | null = null;
	/** The look in use: the app's code, then the project's settings, then the defaults. */
	private appearance: Appearance;
	/** The button waits for the project's settings. */
	private pending: boolean;
	private readonly backBtn: HTMLButtonElement;
	private readonly titleEl: HTMLHeadingElement;
	private readonly inboxEntry: HTMLButtonElement;
	private readonly inboxBadge: HTMLSpanElement;
	private readonly listView: HTMLDivElement;
	private readonly threadView: HTMLDivElement;
	private readonly threadContent: HTMLDivElement;
	private readonly reply: HTMLTextAreaElement;
	private readonly replyError: HTMLParagraphElement;
	private readonly replySubmit: HTMLButtonElement;
	private readonly backdrop: HTMLDivElement;
	private readonly panel: HTMLDivElement;
	private readonly form: HTMLFormElement;
	private readonly success: HTMLDivElement;
	private readonly successIcon: HTMLDivElement;
	private readonly successTitle: HTMLParagraphElement;
	private readonly successNext: HTMLParagraphElement;
	private readonly successActions: HTMLDivElement;
	private readonly attachedToggle: HTMLButtonElement;
	private readonly attachedList: HTMLUListElement;
	private readonly typeButtons: Record<TattleType, HTMLButtonElement>;
	private readonly shotSection: HTMLDivElement;
	private readonly captureBtn: HTMLButtonElement;
	private readonly shotRow: HTMLDivElement;
	private readonly captureHint: HTMLParagraphElement;
	private readonly shotImg: HTMLImageElement;
	private readonly editShotBtn: HTMLButtonElement;
	private readonly messageLabel: HTMLLabelElement;
	private readonly message: HTMLTextAreaElement;
	private readonly count: HTMLSpanElement;
	private readonly emailField: HTMLDivElement;
	private readonly email: HTMLInputElement;
	private readonly error: HTMLParagraphElement;
	private readonly submit: HTMLButtonElement;

	/** A send failed: the button says it will try again. */
	private retrying = false;
	/** Email the team will answer to, shown once the report is sent. */
	private sentTo = "";
	/** The success moment and the launcher's jumps, cancelled when hidden. */
	private flair: Animation[] = [];
	private lastUnread = 0;
	private lastScrollY = 0;
	private successHeld = false;
	private type: TattleType = "bug";
	private shot: Shot | null = null;
	private busy: "capturing" | "sending" | null = null;
	private isOpen = false;
	/** Opened at least once: deferred requests may now be made. */
	private openedOnce = false;
	private editor: { cancel: () => void } | null = null;
	private lastFocus: Element | null = null;
	private successTimer: ReturnType<typeof setTimeout> | undefined;
	private mounted = false;
	private destroyed = false;
	private theme: TattleTheme;
	private colorScheme: ColorScheme | undefined;
	private readonly darkQuery = media("(prefers-color-scheme: dark)");
	/** Same breakpoint as the bottom sheet in styles.ts. */
	private readonly sheetQuery = media("(max-width: 639.98px)");
	private readonly reducedMotionQuery = media(
		"(prefers-reduced-motion: reduce)",
	);
	private motion: Animation[] = [];
	private motionId = 0;
	/** "My reports": the list, one conversation, or the form (default). */
	private view: "form" | "list" | "thread" = "form";
	private reports: ReportSummary[] = [];
	private thread: Thread | null = null;
	/** The conversation being loaded: a slower, earlier one is dropped. */
	private readonly threadRequest = new Latest();
	private refreshId = 0;
	private refreshTimer: ReturnType<typeof setTimeout> | undefined;
	private replying = false;

	constructor(
		private readonly config: WidgetConfig,
		private readonly deps: WidgetDeps,
	) {
		const t = resolveStrings(config.locale, config.strings);
		this.t = t;
		this.theme = config.theme;
		this.colorScheme = config.colorScheme;
		this.pending = config.waitForProject;
		this.appearance = resolveAppearance(
			config.code,
			config.project,
			config.locale,
		);
		this.host = document.createElement(HOST_TAG);
		this.host.setAttribute("style", HOST_STYLE);
		this.host.setAttribute("data-tattle-widget", "");
		this.shadow = this.host.attachShadow({ mode: "closed" });
		this.shadow.append(h("style", {}, styles));
		if (config.css) this.shadow.append(h("style", {}, config.css));

		this.root = h("div", { class: "fb-root" });
		this.applyTheme();

		this.backdrop = h("div", { class: "fb-backdrop", hidden: true });
		this.backdrop.addEventListener("click", () => this.close());

		// Type switch
		this.typeButtons = {
			bug: h(
				"button",
				{ type: "button", "aria-pressed": "true", html: icons.bug },
				t.bug,
			),
			feature: h(
				"button",
				{ type: "button", "aria-pressed": "false", html: icons.idea },
				t.feature,
			),
		};
		this.typeButtons.bug.addEventListener("click", () => this.setType("bug"));
		this.typeButtons.feature.addEventListener("click", () =>
			this.setType("feature"),
		);
		const seg = h(
			"div",
			{ class: "fb-seg", role: "group", "aria-label": t.typeGroup },
			this.typeButtons.bug,
			this.typeButtons.feature,
		);

		// Screenshot
		this.captureBtn = h(
			"button",
			{ type: "button", class: "fb-capture", html: icons.camera },
			t.capture,
		);
		this.captureBtn.setAttribute("aria-describedby", "fb-capture-hint");
		this.captureBtn.addEventListener("click", () => void this.startCapture());
		this.shotImg = h("img", { alt: t.screenshotAlt });
		this.editShotBtn = h(
			"button",
			{
				type: "button",
				class: "fb-btn fb-btn-ghost fb-btn-sm",
				html: icons.edit,
			},
			t.editShot,
		);
		this.editShotBtn.addEventListener("click", () => {
			if (this.shot) void this.annotate(this.shot.capture, this.shot.shapes);
		});
		const removeShotBtn = h(
			"button",
			{
				type: "button",
				class: "fb-btn fb-btn-ghost fb-btn-sm fb-btn-danger",
				html: icons.trash,
			},
			t.removeShot,
		);
		removeShotBtn.addEventListener("click", () => {
			this.shot = null;
			this.renderShot();
			this.captureBtn.focus();
		});
		this.shotRow = h(
			"div",
			{ class: "fb-shot", hidden: true },
			this.shotImg,
			h(
				"div",
				{ class: "fb-shot-side" },
				h("span", { class: "fb-shot-label" }, t.shotLabel),
				h("div", { class: "fb-shot-actions" }, this.editShotBtn, removeShotBtn),
			),
		);
		this.captureHint = h(
			"p",
			{ class: "fb-hint", id: "fb-capture-hint" },
			t.captureHint,
		);
		this.shotSection = h(
			"div",
			{ class: "fb-field" },
			this.captureBtn,
			this.shotRow,
			this.captureHint,
		);

		// Message
		this.messageLabel = h(
			"label",
			{ class: "fb-label", for: "fb-message" },
			t.messageLabelBug,
		);
		this.message = h("textarea", {
			id: "fb-message",
			class: "fb-textarea",
			required: true,
			maxlength: MAX_MESSAGE_LENGTH,
			placeholder: t.placeholderBug,
			rows: 4,
		});
		// Only near the limit: an empty "0 / 5000" says nothing useful.
		this.count = h(
			"span",
			{ class: "fb-count", "aria-hidden": "true", hidden: true },
			`0 / ${MAX_MESSAGE_LENGTH}`,
		);
		this.message.addEventListener("input", () => {
			this.renderCount();
			if (this.message.getAttribute("aria-invalid")) this.clearError();
		});
		const messageField = h(
			"div",
			{ class: "fb-field" },
			this.messageLabel,
			this.message,
			this.count,
		);

		// Email (only when the host did not identify the user with an email)
		this.email = h("input", {
			id: "fb-email",
			class: "fb-input",
			type: "email",
			autocomplete: "email",
			inputmode: "email",
			placeholder: t.emailPlaceholder,
			maxlength: 320,
		});
		this.email.addEventListener("input", () => {
			if (this.email.getAttribute("aria-invalid")) this.clearError();
		});
		this.emailField = h(
			"div",
			{ class: "fb-field" },
			h(
				"label",
				{ class: "fb-label", for: "fb-email" },
				t.emailLabel,
				t.emailHint ? " " : null,
				t.emailHint ? h("span", { class: "fb-label-hint" }, t.emailHint) : null,
			),
			this.email,
		);

		this.error = h("p", {
			class: "fb-error",
			role: "alert",
			id: "fb-error",
			hidden: true,
		});
		this.submit = h("button", {
			type: "submit",
			class: "fb-btn fb-btn-primary fb-submit",
		});
		this.renderSubmit();

		// What goes with the report, said in one line, listed on demand.
		this.attachedList = h("ul", {
			class: "fb-attached-list",
			id: "fb-attached-list",
			hidden: true,
		});
		this.attachedToggle = h(
			"button",
			{
				type: "button",
				class: "fb-link",
				"aria-expanded": "false",
				"aria-controls": "fb-attached-list",
			},
			t.attachedShow,
		);
		this.attachedToggle.addEventListener("click", () => this.toggleAttached());
		const attached = h(
			"p",
			{ class: "fb-hint fb-attached" },
			h("span", { html: icons.shield, "aria-hidden": "true" }),
			h("span", {}, t.attached, " ", this.attachedToggle),
		);

		// "My reports": shown once this person has sent something.
		this.inboxBadge = h("span", { class: "fb-count-badge", hidden: true });
		this.inboxEntry = h(
			"button",
			{
				type: "button",
				class: "fb-inbox-entry",
				hidden: true,
				html: icons.chat,
			},
			h("span", { class: "fb-inbox-label" }, t.myReports),
			this.inboxBadge,
		);
		this.inboxEntry.addEventListener("click", () => this.showList());
		this.listView = h("div", { class: "fb-body", hidden: true });
		this.threadContent = h("div", { class: "fb-field" });
		this.reply = h("textarea", {
			id: "fb-reply",
			class: "fb-textarea fb-reply",
			maxlength: MAX_MESSAGE_LENGTH,
			placeholder: t.replyPlaceholder,
			"aria-label": t.replyLabel,
			rows: 1,
		});
		this.reply.addEventListener("input", () => {
			if (!this.replyError.hidden) this.replyError.hidden = true;
		});
		this.replyError = h("p", {
			class: "fb-error",
			role: "alert",
			hidden: true,
		});
		this.replySubmit = iconButton(
			icons.send,
			t.send,
			"fb-btn fb-btn-primary fb-reply-send",
			{ type: "submit" },
		);
		// Enter sends, Shift+Enter starts a new line.
		this.reply.addEventListener("keydown", (event) => {
			if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
				event.preventDefault();
				replyForm.requestSubmit?.();
			}
		});
		const replyForm = h(
			"form",
			{ class: "fb-field", novalidate: true },
			h("div", { class: "fb-reply-row" }, this.reply, this.replySubmit),
			this.replyError,
		);
		replyForm.addEventListener("submit", (event) => {
			event.preventDefault();
			void this.sendReply();
		});
		this.threadView = h(
			"div",
			{ class: "fb-body", hidden: true },
			this.threadContent,
			replyForm,
		);

		this.form = h(
			"form",
			{ class: "fb-body", novalidate: true },
			this.inboxEntry,
			seg,
			// The message first: the only thing required.
			messageField,
			this.shotSection,
			this.emailField,
			attached,
			this.attachedList,
			this.error,
			this.submit,
		);
		this.form.addEventListener("submit", (event) => {
			event.preventDefault();
			void this.send();
		});

		this.successIcon = h("div", {
			class: "fb-success-icon",
			html: icons.check,
		});
		this.successTitle = h("p", {}, t.success);
		this.successNext = h("p", { class: "fb-success-next" });
		const successClose = h(
			"button",
			{ type: "button", class: "fb-btn fb-btn-ghost" },
			t.close,
		);
		successClose.addEventListener("click", () => this.close());
		const successInbox = h(
			"button",
			{ type: "button", class: "fb-btn fb-btn-primary", html: icons.chat },
			t.myReports,
		);
		successInbox.addEventListener("click", () => {
			this.reset();
			this.showList();
		});
		this.successActions = h(
			"div",
			{ class: "fb-success-actions" },
			successClose,
			successInbox,
		);
		this.success = h(
			"div",
			{ class: "fb-success", hidden: true },
			this.successIcon,
			h(
				"div",
				{ class: "fb-success-text", role: "status" },
				this.successTitle,
				this.successNext,
			),
			this.successActions,
		);
		// The panel waits while it is pointed at or focused.
		const hold = (held: boolean) => () => {
			this.successHeld = held;
			if (this.success.hidden) return;
			if (held) clearTimeout(this.successTimer);
			else this.scheduleSuccessClose();
		};
		this.success.addEventListener("pointerenter", hold(true));
		this.success.addEventListener("pointerleave", hold(false));
		this.success.addEventListener("focusin", hold(true));
		this.success.addEventListener("focusout", (event) => {
			if (!this.success.contains(event.relatedTarget as Node | null))
				hold(false)();
		});

		const closeBtn = iconButton(icons.close, t.close, "fb-icon-btn");
		closeBtn.addEventListener("click", () => this.close());
		this.backBtn = iconButton(icons.back, t.back, "fb-icon-btn fb-back", {
			hidden: true,
		});
		this.backBtn.addEventListener("click", () =>
			this.view === "thread" ? this.showList() : this.setView("form"),
		);
		this.titleEl = h("h2", { class: "fb-title", id: "fb-title" }, t.title);
		this.panel = h(
			"div",
			{
				id: "fb-panel",
				class: "fb-panel",
				role: "dialog",
				"aria-modal": "true",
				"aria-labelledby": "fb-title",
				tabindex: -1,
				hidden: true,
			},
			h(
				"div",
				{ class: "fb-header" },
				h("div", { class: "fb-header-start" }, this.backBtn, this.titleEl),
				closeBtn,
			),
			this.form,
			this.success,
			this.listView,
			this.threadView,
		);
		this.panel.addEventListener("keydown", (event) =>
			trapTab(event, this.panel, this.shadow.activeElement),
		);

		this.root.append(this.backdrop, this.panel);
		this.renderLauncher();
		this.shadow.append(this.root);
		this.refreshIdentity();
	}

	/**
	 * The project's settings arrived (or could not): the button and the
	 * colors follow them, under what the app's code sets.
	 */
	setProjectAppearance(project: ProjectAppearance | null): void {
		if (this.destroyed) return;
		const next = resolveAppearance(
			this.config.code,
			project,
			this.config.locale,
		);
		const same =
			!this.pending && JSON.stringify(next) === JSON.stringify(this.appearance);
		this.pending = false;
		this.appearance = next;
		if (same) return;
		this.renderLauncher();
		this.applyTheme();
	}

	/** The words on the button: the app's, else the project's, else the default. */
	private launcherWords(): string {
		const custom = this.config.strings;
		const fromCode =
			custom.launcherText !== undefined || custom.launcher !== undefined;
		return fromCode
			? this.t.launcherText
			: (this.appearance.text ?? this.t.launcherText);
	}

	/**
	 * The button's accessible name. With the project's own words, those words
	 * (what people see is what they can say to a voice assistant).
	 */
	private launcherName(): string {
		const custom = this.config.strings;
		if (custom.launcher !== undefined || !this.appearance.text)
			return this.t.launcher;
		return this.launcherWords();
	}

	private launcherIconHtml(): string {
		return this.appearance.icon === "bug" ? icons.bug : icons.bubble;
	}

	/** Builds the floating button for the look in use, replacing the previous one. */
	private renderLauncher(): void {
		const { launcher: shape, side } = this.appearance;
		this.root.classList.toggle("fb-left", side === "left");
		this.root.classList.toggle("fb-no-button", shape === "none");
		this.root.classList.toggle("fb-tab-launcher", shape === "tab");
		const previous = this.launcher;
		const hadFocus = !!previous && this.shadow.activeElement === previous;
		previous?.remove();
		this.launcher = null;
		this.launcherIcon = null;
		this.launcherBadge = null;
		if (shape === "none") return;

		const launcher = iconButton(
			"",
			this.launcherName(),
			shape === "label" ? "fb-launcher" : `fb-launcher fb-${shape}`,
			{
				"aria-haspopup": "dialog",
				"aria-expanded": String(this.isOpen),
				"aria-controls": "fb-panel",
			},
		);
		launcher.classList.toggle("fb-pending", this.pending);
		this.launcherIcon = h("span", {
			class: "fb-launcher-icon",
			html: this.isOpen ? icons.close : this.launcherIconHtml(),
		});
		this.launcherBadge = h("span", {
			class: "fb-count-badge",
			"aria-hidden": "true",
			hidden: true,
		});
		launcher.append(
			this.launcherIcon,
			h(
				"span",
				{ class: "fb-launcher-text", "aria-hidden": "true" },
				this.launcherWords(),
			),
			this.launcherBadge,
		);
		launcher.addEventListener("click", () =>
			this.isOpen ? this.close() : this.open(),
		);
		if (this.isOpen) launcher.setAttribute("aria-label", this.t.closeLauncher);
		// First in the root: it comes before the panel in the tab order.
		this.root.prepend(launcher);
		this.launcher = launcher;
		this.renderLauncherBadge(false);
		if (hadFocus) launcher.focus({ preventScroll: true });
	}

	/** Appends the host to the page (waits for <body> if needed). */
	mount(): void {
		if (this.mounted || this.destroyed) return;
		if (!document.body) {
			document.addEventListener("DOMContentLoaded", () => this.mount(), {
				once: true,
			});
			return;
		}
		this.mounted = true;
		document.body.append(this.host);
		document.addEventListener("keydown", this.onDocumentKey, true);
		this.darkQuery?.addEventListener?.("change", this.applyTheme);
		// "inherit" reads the font of <body>, which may not have existed before,
		// and the page's --tattle-accent only reaches the host once it is in it.
		this.applyTheme();
		// The button may come later, with the project's settings.
		this.lastScrollY = window.scrollY;
		window.addEventListener("scroll", this.onScroll, { passive: true });
		this.scheduleRefresh();
	}

	/**
	 * On a phone, the "label" launcher folds into a circle while the page
	 * scrolls down (unless `foldOnScroll` is off).
	 */
	private onScroll = (): void => {
		if (
			!this.launcher ||
			this.appearance.launcher !== "label" ||
			!this.appearance.foldOnScroll
		)
			return;
		const y = window.scrollY;
		const delta = y - this.lastScrollY;
		if (Math.abs(delta) < 6) return;
		this.lastScrollY = y;
		const compact = !!this.sheetQuery?.matches && delta > 0 && y > 40;
		this.launcher.classList.toggle("fb-compact", compact);
	};

	setTheme(theme: TattleTheme): void {
		this.theme = theme;
		this.applyTheme();
	}

	setColorScheme(scheme: ColorScheme | undefined): void {
		this.colorScheme = scheme;
		this.applyTheme();
	}

	private applyTheme = (): void => {
		const scheme = resolveScheme(
			this.colorScheme,
			this.theme,
			this.appearance.colorScheme,
		);
		const dark =
			scheme === "dark" || (scheme === "system" && !!this.darkQuery?.matches);
		const theme = { ...this.theme };
		if (theme.fontFamily === "inherit") {
			const font = document.body
				? getComputedStyle(document.body).fontFamily
				: "";
			if (font) theme.fontFamily = font;
			else delete theme.fontFamily;
		}
		const pageAccent =
			this.host.isConnected &&
			getComputedStyle(this.host).getPropertyValue("--tattle-accent").trim() !==
				"";
		const vars = themeVariables(
			theme,
			dark ? "dark" : "light",
			this.config.accentColor,
			pageAccent,
			this.appearance.accent,
		);
		for (const [name, value] of Object.entries(vars))
			this.root.style.setProperty(name, value);
		this.root.classList.toggle(
			"fb-ink",
			usesDefaultAccent(
				theme,
				this.config.accentColor,
				pageAccent,
				this.appearance.accent,
			),
		);
		this.root.style.colorScheme = dark ? "dark" : "light";
	};

	private onDocumentKey = (event: KeyboardEvent): void => {
		if (event.key !== "Escape") return;
		if (this.editor) {
			event.preventDefault();
			event.stopPropagation();
			this.editor.cancel();
		} else if (this.isOpen && !this.busy) {
			event.preventDefault();
			event.stopPropagation();
			this.close();
		}
	};

	refreshIdentity(): void {
		const user = this.deps.getUser();
		const hasEmail =
			typeof user?.email === "string" && user.email.trim() !== "";
		this.emailField.hidden = hasEmail;
		// A new user (or their hash) may open other reports.
		if (this.mounted) this.scheduleRefresh();
	}

	open(type?: TattleType): void {
		if (this.destroyed) return;
		this.mount();
		if (type) this.setType(type);
		if (this.isOpen || this.editor) return;
		this.isOpen = true;
		this.openedOnce = true;
		const active = document.activeElement;
		this.lastFocus = active === this.host ? null : active;
		// Also fetches "My reports" again.
		this.refreshIdentity();
		// Reopened while closing after a sent report: start from a fresh form.
		if (!this.success.hidden) this.reset();
		// The team replied: show the conversations first.
		const replies = !type && this.unread() > 0;
		if (replies) this.showList();
		// Reopened while closing from "My reports": back to the form.
		else if (this.view !== "form") this.setView("form");
		this.showPanel();
		this.launcher?.setAttribute("aria-expanded", "true");
		this.launcher?.setAttribute("aria-label", this.t.closeLauncher);
		this.launcher?.classList.remove("fb-compact");
		if (this.launcherIcon) this.launcherIcon.innerHTML = icons.close;
		const coarse =
			typeof matchMedia === "function" &&
			matchMedia("(pointer: coarse)").matches;
		requestAnimationFrame(() =>
			(coarse || replies ? this.panel : this.message).focus({
				preventScroll: true,
			}),
		);
	}

	close(): void {
		if (this.editor) this.editor.cancel();
		if (!this.isOpen) return;
		this.isOpen = false;
		if (this.launcher) {
			this.launcher.setAttribute("aria-expanded", "false");
			if (this.launcherIcon)
				this.launcherIcon.innerHTML = this.launcherIconHtml();
			this.renderUnread();
		}
		const target = this.lastFocus;
		this.lastFocus = null;
		if (target instanceof HTMLElement && target.isConnected)
			target.focus({ preventScroll: true });
		else if (this.launcher && this.shadow.activeElement)
			this.launcher.focus({ preventScroll: true });
		if (this.panel.hidden) {
			this.hidePanel();
			return;
		}
		// While it animates out, the panel takes no clicks or focus.
		this.panel.inert = true;
		this.backdrop.inert = true;
		void this.animate("exit").then((done) => {
			if (done) this.hidePanel();
		});
	}

	private showPanel(): void {
		this.panel.inert = false;
		this.backdrop.inert = false;
		this.panel.hidden = false;
		this.backdrop.hidden = false;
		void this.animate("enter");
	}

	private hidePanel(): void {
		this.stopMotion();
		this.stopFlair();
		this.panel.hidden = true;
		this.backdrop.hidden = true;
		this.panel.inert = false;
		this.backdrop.inert = false;
		if (!this.success.hidden) this.reset();
		if (this.view !== "form") this.setView("form");
	}

	// ---------- My reports ----------

	private unread(): number {
		return this.reports.reduce((sum, r) => sum + (r.unread || 0), 0);
	}

	private headers(): Record<string, string> | null {
		return reporterHeaders({
			projectKey: this.config.projectKey,
			reporterKey: reporterKey(this.config.projectKey, false),
			user: this.deps.getUser(),
		});
	}

	/** Fetches the list soon; calls in a row (identify, open…) make one request. */
	private scheduleRefresh(): void {
		// Deferred: "My reports" waits for the first opening.
		if (this.config.deferRequests && !this.openedOnce) return;
		clearTimeout(this.refreshTimer);
		this.refreshTimer = setTimeout(() => void this.refreshReports(), 30);
	}

	private async refreshReports(): Promise<void> {
		if (this.destroyed) return;
		const id = ++this.refreshId;
		const headers = this.headers();
		if (!headers) {
			this.reports = [];
			this.renderUnread();
			return;
		}
		try {
			const result = await fetchReports(this.config.apiUrl, headers);
			if (id !== this.refreshId || this.destroyed) return;
			this.reports = Array.isArray(result?.reports) ? result.reports : [];
			this.renderUnread();
			if (this.view === "list") this.renderListView();
		} catch {
			if (id !== this.refreshId || this.destroyed) return;
			if (this.view === "list" && this.reports.length === 0)
				this.listView.replaceChildren(
					h("p", { class: "fb-error" }, this.t.loadFailed),
				);
		}
	}

	/** The entry in the form and the badge on the launcher. */
	private renderUnread(): void {
		const unread = this.unread();
		this.inboxEntry.hidden = this.reports.length === 0;
		this.inboxBadge.hidden = unread === 0;
		this.inboxBadge.textContent = String(unread);
		this.inboxEntry.setAttribute(
			"aria-label",
			unread > 0
				? `${this.t.myReports} · ${this.t.unreadReplies}: ${unread}`
				: this.t.myReports,
		);
		const grew = unread > this.lastUnread;
		this.lastUnread = unread;
		this.renderLauncherBadge(grew);
	}

	/** The launcher's badge and name; `grew`: the team just replied. */
	private renderLauncherBadge(grew: boolean): void {
		if (!this.launcher || !this.launcherBadge) return;
		const unread = this.unread();
		const showBadge = unread > 0 && !this.isOpen;
		// The team replied: the launcher jumps once (never with reduced motion).
		if (grew && showBadge && !this.launcher.hidden && !this.reducedMotion())
			this.flair.push(...jump(this.launcher), ...popIn(this.launcherBadge, 0));
		this.launcherBadge.hidden = !showBadge;
		this.launcherBadge.textContent = unread > 9 ? "9+" : String(unread);
		if (!this.isOpen)
			this.launcher.setAttribute(
				"aria-label",
				showBadge
					? `${this.launcherName()} · ${this.t.unreadReplies}: ${unread}`
					: this.launcherName(),
			);
	}

	private setView(view: "form" | "list" | "thread"): void {
		this.view = view;
		this.form.hidden = view !== "form";
		this.listView.hidden = view !== "list";
		this.threadView.hidden = view !== "thread";
		this.backBtn.hidden = view === "form";
		this.titleEl.textContent =
			view === "form" ? this.t.title : this.t.myReports;
		if (view === "form" && !this.attachedList.hidden) this.toggleAttached();
		if (view !== "thread") {
			this.thread = null;
			this.threadRequest.cancel();
		}
		if (this.isOpen && !this.panel.hidden)
			(view === "form" ? this.message : this.backBtn).focus({
				preventScroll: true,
			});
	}

	private renderListView(): void {
		const newReport = h(
			"button",
			{
				type: "button",
				class: "fb-btn fb-btn-ghost fb-submit",
				html: icons.plus,
			},
			this.t.newReport,
		);
		newReport.addEventListener("click", () => this.setView("form"));
		this.listView.replaceChildren(
			renderList(
				this.t,
				this.config.locale,
				this.reports,
				(id) => void this.openThread(id),
			),
			newReport,
		);
	}

	private showList(): void {
		this.setView("list");
		this.renderListView();
		this.scheduleRefresh();
	}

	private async openThread(id: string): Promise<void> {
		const headers = this.headers();
		if (!headers) return;
		this.setView("thread");
		// No reply goes to the previous conversation while this one loads.
		this.thread = null;
		const isLatest = this.threadRequest.next();
		const current = () =>
			isLatest() && this.view === "thread" && !this.destroyed;
		this.replyError.hidden = true;
		this.threadContent.replaceChildren(
			h("span", { class: "fb-spinner", "aria-hidden": "true" }),
		);
		let thread: Thread;
		try {
			thread = await fetchThread(this.config.apiUrl, headers, id);
		} catch {
			if (current())
				this.threadContent.replaceChildren(
					h("p", { class: "fb-error" }, this.t.loadFailed),
				);
			return;
		}
		if (!current()) return;
		this.thread = thread;
		// The conversation's own title, as a messaging app shows a contact.
		if (thread.title) this.titleEl.textContent = thread.title;
		this.renderThreadView();
		if (!this.reports.find((r) => r.id === id)?.unread) return;
		try {
			await markRead(this.config.apiUrl, headers, id);
		} catch {
			// Still unread on the server: the badge stays, the thread stays shown.
			return;
		}
		if (this.destroyed) return;
		// The list may have been fetched again meanwhile: update the newest copy.
		const report = this.reports.find((r) => r.id === id);
		if (report) report.unread = 0;
		this.renderUnread();
	}

	private renderThreadView(): void {
		if (!this.thread) return;
		this.threadContent.replaceChildren(
			renderThread(this.t, this.config.locale, this.thread),
		);
		const last = this.threadContent.querySelector(".fb-msgs > li:last-child");
		last?.scrollIntoView?.({ block: "nearest" });
	}

	private async sendReply(): Promise<void> {
		const thread = this.thread;
		const headers = this.headers();
		if (!thread || !headers || this.replying) return;
		const text = this.reply.value.trim();
		const fail = (message: string) => {
			this.replyError.textContent = message;
			this.replyError.hidden = false;
		};
		if (!text) return fail(this.t.emptyMessage);
		if (text.length > MAX_MESSAGE_LENGTH) return fail(this.t.tooLong);
		this.replying = true;
		this.replySubmit.disabled = true;
		try {
			const message = await sendMessage(
				this.config.apiUrl,
				headers,
				thread.id,
				text,
			);
			// The reporter may have opened another conversation meanwhile.
			const shown = this.thread;
			if (this.destroyed || shown?.id !== thread.id) return;
			if (!shown.messages.some((m) => m.id === message.id))
				shown.messages.push(message);
			this.reply.value = "";
			this.renderThreadView();
		} catch (error) {
			if (this.destroyed || this.thread?.id !== thread.id) return;
			fail(
				error instanceof ReporterApiError && error.status === 0
					? this.t.networkError
					: (error instanceof Error && error.message) || this.t.genericError,
			);
		} finally {
			this.replying = false;
			this.replySubmit.disabled = false;
		}
	}

	/**
	 * Plays the panel's entrance or exit (`theme.animation`). Resolves to true
	 * once it has ended, false if something else interrupted it.
	 */
	private animate(phase: "enter" | "exit"): Promise<boolean> {
		this.stopMotion();
		const id = this.motionId;
		const motion = this.reducedMotionQuery?.matches
			? null
			: resolveMotion(this.theme.animation, phase, !!this.sheetQuery?.matches);
		if (!motion || typeof this.panel.animate !== "function")
			return Promise.resolve(true);
		const fill: FillMode = phase === "exit" ? "forwards" : "none";
		const fade = [{ opacity: 0 }, { opacity: 1 }];
		try {
			const panel = this.panel.animate(motion.keyframes, {
				duration: motion.duration,
				easing: motion.easing,
				fill,
			});
			this.motion = [
				panel,
				this.backdrop.animate(phase === "exit" ? fade.reverse() : fade, {
					duration: motion.duration,
					easing: "ease",
					fill,
				}),
			];
			return panel.finished.then(
				() => id === this.motionId,
				() => false,
			);
		} catch (error) {
			console.warn("[tattle] invalid theme.animation:", error);
			this.stopMotion();
			return Promise.resolve(true);
		}
	}

	private reducedMotion(): boolean {
		return !!this.reducedMotionQuery?.matches;
	}

	private stopFlair(): void {
		for (const animation of this.flair) animation.cancel();
		this.flair = [];
	}

	private stopMotion(): void {
		this.motionId++;
		for (const animation of this.motion) animation.cancel();
		this.motion = [];
	}

	destroy(): void {
		if (this.destroyed) return;
		this.editor?.cancel();
		this.stopMotion();
		clearTimeout(this.successTimer);
		clearTimeout(this.refreshTimer);
		document.removeEventListener("keydown", this.onDocumentKey, true);
		window.removeEventListener("scroll", this.onScroll);
		this.darkQuery?.removeEventListener?.("change", this.applyTheme);
		this.stopFlair();
		this.host.remove();
		this.destroyed = true;
		this.isOpen = false;
	}

	private setType(type: TattleType): void {
		this.type = type;
		const t = this.t;
		this.typeButtons.bug.setAttribute("aria-pressed", String(type === "bug"));
		this.typeButtons.feature.setAttribute(
			"aria-pressed",
			String(type === "feature"),
		);
		this.shotSection.hidden = type !== "bug";
		this.messageLabel.textContent =
			type === "bug" ? t.messageLabelBug : t.messageLabelFeature;
		this.message.placeholder =
			type === "bug" ? t.placeholderBug : t.placeholderFeature;
		this.clearError();
	}

	private renderShot(): void {
		const shot = this.shot;
		this.shotRow.hidden = !shot;
		this.captureBtn.hidden = !!shot;
		this.captureHint.hidden = !!shot;
		if (shot) this.shotImg.src = shot.dataUrl;
		else this.shotImg.removeAttribute("src");
	}

	/** Hides everything at once for a screenshot, and shows it back. */
	private setHidden(hidden: boolean): void {
		if (hidden) {
			this.stopMotion();
			this.panel.hidden = true;
			this.backdrop.hidden = true;
		} else this.showPanel();
		if (this.launcher) this.launcher.hidden = hidden;
	}

	private async startCapture(): Promise<void> {
		if (this.busy) return;
		this.busy = "capturing";
		this.clearError();
		this.captureBtn.disabled = true;
		this.setHidden(true);
		let capture: Capture | null = null;
		try {
			await nextFrame();
			await nextFrame();
			capture = await captureViewport(this.host, this.config.maskSelectors);
		} catch (error) {
			console.warn("[tattle] screenshot failed:", error);
		} finally {
			this.busy = null;
			this.captureBtn.disabled = false;
		}
		if (this.destroyed) return;
		if (!this.isOpen) {
			// closed (e.g. via API) while capturing
			if (this.launcher) this.launcher.hidden = false;
			return;
		}
		if (!capture) {
			this.setHidden(false);
			this.showError(this.t.captureFailed);
			this.captureBtn.focus();
			return;
		}
		await this.annotate(capture, []);
	}

	private async annotate(capture: Capture, shapes: Shape[]): Promise<void> {
		this.setHidden(true);
		const editor = openAnnotator(
			this.root,
			capture,
			shapes,
			this.t,
			() => this.shadow.activeElement,
		);
		this.editor = editor;
		const result = await editor.result;
		this.editor = null;
		if (this.destroyed) return;
		if (result) {
			this.shot = { capture, shapes: result.shapes, dataUrl: result.dataUrl };
			this.renderShot();
		}
		if (this.launcher) this.launcher.hidden = false;
		if (!this.isOpen) return;
		this.setHidden(false);
		(this.shot ? this.editShotBtn : this.captureBtn).focus({
			preventScroll: true,
		});
	}

	private showError(message: string, field?: HTMLElement): void {
		this.error.classList.remove("fb-error-rich");
		this.error.textContent = message;
		this.error.hidden = false;
		if (field) {
			field.setAttribute("aria-invalid", "true");
			field.setAttribute("aria-describedby", "fb-error");
			field.focus();
		}
	}

	private clearError(): void {
		this.error.hidden = true;
		this.error.textContent = "";
		for (const field of [this.message, this.email]) {
			field.removeAttribute("aria-invalid");
			field.removeAttribute("aria-describedby");
		}
	}

	private setSending(sending: boolean): void {
		this.busy = sending ? "sending" : null;
		this.submit.disabled = sending;
		this.form.setAttribute("aria-busy", String(sending));
		this.renderSubmit();
	}

	/** "Send", "Sending…" or, after a failure, "Try again". */
	private renderSubmit(): void {
		const t = this.t;
		if (this.busy === "sending")
			this.submit.replaceChildren(
				h("span", { class: "fb-spinner", "aria-hidden": "true" }),
				t.sending,
			);
		else
			this.submit.replaceChildren(
				h("span", {
					html: this.retrying ? icons.refresh : icons.send,
					"aria-hidden": "true",
					style: "display:contents",
				}),
				this.retrying ? t.retry : t.send,
			);
	}

	private renderCount(): void {
		const length = this.message.value.length;
		this.count.hidden = length < MAX_MESSAGE_LENGTH * COUNTER_FROM;
		this.count.textContent = `${length} / ${MAX_MESSAGE_LENGTH}`;
	}

	/** The list of what goes with the report: the page, the browser, the logs. */
	private toggleAttached(): void {
		const open = this.attachedList.hidden;
		this.attachedList.hidden = !open;
		this.attachedToggle.setAttribute("aria-expanded", String(open));
		this.attachedToggle.textContent = open
			? this.t.attachedHide
			: this.t.attachedShow;
		if (!open) return;
		const t = this.t;
		let browser = "";
		try {
			const device = getDeviceInfo();
			browser = [
				`${device.browser.name} ${device.browser.version}`.trim(),
				`${device.os.name} ${device.os.version}`.trim(),
				`${device.viewport.width}×${device.viewport.height}`,
			]
				.filter(Boolean)
				.join(" · ");
		} catch {
			// no device details: the line is left out
		}
		const errors = getConsoleEntries().filter((e) => e.level === "error");
		const row = (label: string, value: string) =>
			h("li", {}, h("b", {}, `${label} `), value);
		this.attachedList.replaceChildren(
			row(t.attachedPage, redactUrl(location.href)),
			...(browser ? [row(t.attachedBrowser, browser)] : []),
			h(
				"li",
				{},
				fill(t.attachedLogs, {
					errors: errors.length,
					requests: getNetworkEntries().length,
					steps: getBreadcrumbs().length,
				}),
			),
		);
	}

	private async send(): Promise<void> {
		if (this.busy) return;
		const t = this.t;
		this.clearError();
		const text = this.message.value.trim();
		if (!text) return this.showError(t.emptyMessage, this.message);
		if (text.length > MAX_MESSAGE_LENGTH)
			return this.showError(t.tooLong, this.message);
		const typedEmail = this.emailField.hidden ? "" : this.email.value.trim();
		if (typedEmail && !EMAIL_RE.test(typedEmail))
			return this.showError(t.invalidEmail, this.email);

		this.setSending(true);
		try {
			const payload = buildPayload({
				projectKey: this.config.projectKey,
				type: this.type,
				message: text,
				screenshot: this.type === "bug" ? this.shot?.dataUrl : undefined,
				email: typedEmail || undefined,
				user: this.deps.getUser(),
				context: this.deps.getContext(),
				release: this.config.release,
				reporterKey: reporterKey(this.config.projectKey, true),
			});
			await sendPayload(
				this.config.apiUrl,
				await applyBeforeSend(payload, this.config.beforeSend),
			);
			// "My reports" appears with this first report.
			this.scheduleRefresh();
		} catch (error) {
			// The button now says what it will do: try again.
			this.retrying = true;
			this.setSending(false);
			if (this.destroyed) return;
			if (error instanceof IngestError && error.status === 0) {
				// Offline: the fear is losing the message, so say it is kept.
				this.error.classList.add("fb-error-rich");
				this.error.replaceChildren(
					h("span", { html: icons.offline, "aria-hidden": "true" }),
					h(
						"span",
						{},
						h("b", {}, t.offlineTitle),
						h("span", {}, t.offlineBody),
					),
				);
				this.error.hidden = false;
			} else
				this.showError(
					error instanceof IngestError
						? error.message || t.genericError
						: t.genericError,
				);
			this.submit.focus();
			return;
		}
		this.setSending(false);
		if (this.destroyed) return;
		this.sentTo = typedEmail || stringOf(this.deps.getUser()?.email);
		this.showSuccess();
	}

	/** "Thanks, it's sent", where the reply will come, and a small moment. */
	private showSuccess(): void {
		const t = this.t;
		this.successNext.textContent = this.sentTo
			? fill(t.successReplyEmail, { email: this.sentTo })
			: t.successReply;
		this.form.hidden = true;
		this.success.hidden = false;
		this.panel.focus({ preventScroll: true });
		this.successHeld = false;
		this.scheduleSuccessClose();
		this.stopFlair();
		if (this.reducedMotion()) return;
		const icon = this.successIcon;
		this.flair.push(
			...popIn(icon),
			...riseIn([this.successTitle, this.successNext, this.successActions]),
			...burst(
				this.success,
				icon.offsetLeft + icon.offsetWidth / 2,
				icon.offsetTop + icon.offsetHeight / 2,
			),
		);
		if (this.launcher && !this.launcher.hidden)
			this.flair.push(...pulse(this.launcher));
	}

	private scheduleSuccessClose(): void {
		clearTimeout(this.successTimer);
		if (this.successHeld) return;
		this.successTimer = setTimeout(() => this.close(), SUCCESS_CLOSE_MS);
	}

	private reset(): void {
		clearTimeout(this.successTimer);
		this.stopFlair();
		this.form.reset();
		this.message.value = "";
		this.email.value = "";
		this.retrying = false;
		this.renderSubmit();
		this.renderCount();
		this.shot = null;
		this.renderShot();
		this.clearError();
		this.setType("bug");
		this.form.hidden = false;
		this.success.hidden = true;
	}
}
