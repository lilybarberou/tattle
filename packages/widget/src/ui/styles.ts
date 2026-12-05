export const styles = /* css */ `
:host { all: initial; }
/* Colors, font, radius and shadow come from --fb-* variables set by theme.ts. */
.fb-root {
	--fb-ring: color-mix(in srgb, var(--fb-accent) 30%, transparent);
	--fb-safe-b: env(safe-area-inset-bottom, 0px);
	--fb-safe-l: env(safe-area-inset-left, 0px);
	--fb-safe-r: env(safe-area-inset-right, 0px);
	font-family: var(--fb-font);
	font-size: 14px;
	line-height: 1.45;
	color: var(--fb-fg);
	-webkit-font-smoothing: antialiased;
	-moz-osx-font-smoothing: grayscale;
	text-align: left;
	direction: ltr;
}
*, *::before, *::after { box-sizing: border-box; }
[hidden] { display: none !important; }
svg { display: block; flex-shrink: 0; }
button, input, textarea { font: inherit; color: inherit; margin: 0; }
button { cursor: pointer; background: none; border: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
button:disabled { cursor: not-allowed; opacity: .45; }
:focus { outline: none; }
:focus-visible { outline: 2px solid var(--fb-accent); outline-offset: 2px; }
.fb-panel:focus, .fb-editor:focus { outline: none; } /* programmatic focus targets */

/* Launcher: a pill with words ("Feedback?"), round while open, while the
   page scrolls on a phone, or with launcher "round". Also "small" (44 px)
   and "tab" (on the screen's edge). */
.fb-launcher {
	position: fixed;
	bottom: calc(20px + var(--fb-safe-b));
	right: calc(20px + var(--fb-safe-r));
	min-width: 52px;
	height: 52px;
	padding: 0 18px 0 15px;
	border-radius: 26px;
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 8px;
	background: var(--fb-accent);
	color: var(--fb-accent-fg);
	font-size: 15px;
	font-weight: 600;
	white-space: nowrap;
	box-shadow: 0 8px 24px -6px color-mix(in srgb, var(--fb-accent) 60%, rgba(0, 0, 0, .5)), 0 2px 6px rgba(0, 0, 0, .15);
	transition: transform .18s ease, box-shadow .18s ease, padding .2s ease;
}
.fb-launcher svg { width: 22px; height: 22px; }
.fb-launcher:hover { transform: scale(1.04); }
.fb-launcher:active { transform: scale(.97); }
.fb-left .fb-launcher { right: auto; left: calc(20px + var(--fb-safe-l)); }
.fb-launcher-text { line-height: 1; }
.fb-launcher.fb-round, .fb-launcher.fb-compact, .fb-launcher[aria-expanded="true"] { width: 52px; padding: 0; }
.fb-launcher.fb-round .fb-launcher-text, .fb-launcher.fb-compact .fb-launcher-text, .fb-launcher[aria-expanded="true"] .fb-launcher-text { display: none; }
.fb-launcher[aria-expanded="true"] svg { width: 24px; height: 24px; }
/* Hidden for a moment on a first visit, while the project's settings come. */
.fb-launcher.fb-pending { visibility: hidden; }
.fb-launcher.fb-small, .fb-launcher.fb-small[aria-expanded="true"] { width: 44px; min-width: 44px; height: 44px; padding: 0; border-radius: 22px; }
.fb-launcher.fb-small svg, .fb-launcher.fb-small[aria-expanded="true"] svg { width: 20px; height: 20px; }
.fb-launcher.fb-small .fb-launcher-text { display: none; }
.fb-launcher.fb-tab, .fb-launcher.fb-tab[aria-expanded="true"] {
	bottom: calc(180px + var(--fb-safe-b));
	right: var(--fb-safe-r);
	width: 40px;
	min-width: 40px;
	height: auto;
	min-height: 120px;
	padding: 14px 0;
	flex-direction: column;
	gap: 8px;
	border-radius: 10px 0 0 10px;
	font-size: 13.5px;
}
.fb-left .fb-launcher.fb-tab { right: auto; left: var(--fb-safe-l); border-radius: 0 10px 10px 0; }
.fb-launcher.fb-tab:hover, .fb-launcher.fb-tab:active { transform: none; }
.fb-launcher.fb-tab svg, .fb-launcher.fb-tab[aria-expanded="true"] svg { width: 18px; height: 18px; }
.fb-launcher.fb-tab .fb-launcher-text, .fb-launcher.fb-tab[aria-expanded="true"] .fb-launcher-text { display: block; writing-mode: vertical-rl; transform: rotate(180deg); }
.fb-launcher.fb-tab .fb-count-badge { top: -8px; right: auto; left: -8px; }
.fb-left .fb-launcher.fb-tab .fb-count-badge { left: auto; right: -8px; }

/* Panel */
.fb-panel {
	position: fixed;
	bottom: calc(84px + var(--fb-safe-b));
	right: calc(20px + var(--fb-safe-r));
	width: 380px;
	max-width: calc(100vw - 32px);
	max-height: min(680px, calc(100vh - 110px));
	display: flex;
	flex-direction: column;
	background: var(--fb-bg);
	border: 1px solid var(--fb-border);
	border-radius: calc(var(--fb-radius) + 6px);
	box-shadow: var(--fb-shadow);
	overflow: hidden;
	transform-origin: bottom right; /* entrance and exit: motion.ts */
}
.fb-left .fb-panel { right: auto; left: calc(20px + var(--fb-safe-l)); transform-origin: bottom left; }
.fb-no-button .fb-panel { bottom: calc(20px + var(--fb-safe-b)); }
/* Beside the tab, which stays on the edge. */
.fb-tab-launcher .fb-panel { bottom: calc(20px + var(--fb-safe-b)); right: calc(56px + var(--fb-safe-r)); }
.fb-left.fb-tab-launcher .fb-panel { right: auto; left: calc(56px + var(--fb-safe-l)); }
.fb-backdrop { display: none; }

.fb-header {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	padding: 14px 14px 10px 18px;
}
.fb-title { font-size: 15px; font-weight: 650; margin: 0; letter-spacing: -.01em; }
.fb-icon-btn {
	width: 32px;
	height: 32px;
	border-radius: max(0px, calc(var(--fb-btn-radius) - 1px));
	display: grid;
	place-items: center;
	color: var(--fb-muted);
}
.fb-icon-btn:hover { background: var(--fb-subtle); color: var(--fb-fg); }
.fb-body { padding: 4px 18px 18px; overflow-y: auto; overscroll-behavior: contain; display: flex; flex-direction: column; gap: 14px; }

/* Type switch */
.fb-seg { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 4px; background: var(--fb-subtle); border-radius: calc(var(--fb-btn-radius) + 2px); }
.fb-seg button {
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 7px;
	min-height: 38px;
	padding: 6px 8px;
	border-radius: max(0px, calc(var(--fb-btn-radius) - 1px));
	font-size: 13px;
	font-weight: 550;
	color: var(--fb-muted);
	transition: background .15s, color .15s;
}
.fb-seg button svg { width: 17px; height: 17px; }
.fb-seg button:hover { color: var(--fb-fg); }
.fb-seg button[aria-pressed="true"] { background: var(--fb-bg); color: var(--fb-fg); box-shadow: 0 1px 3px rgba(0, 0, 0, .12), 0 0 0 1px var(--fb-border); }
.fb-seg button[aria-pressed="true"] svg { color: var(--fb-accent); }

/* Fields */
.fb-field { display: flex; flex-direction: column; gap: 6px; }
.fb-label { font-size: 13px; font-weight: 600; }
.fb-hint { font-size: 12px; color: var(--fb-muted); margin: 0; }
.fb-input, .fb-textarea {
	width: 100%;
	padding: 10px 12px;
	background: var(--fb-bg);
	border: 1px solid var(--fb-border);
	border-radius: var(--fb-radius);
	transition: border-color .15s, box-shadow .15s;
}
.fb-textarea { min-height: 96px; resize: vertical; display: block; }
.fb-input::placeholder, .fb-textarea::placeholder { color: var(--fb-muted); opacity: .85; }
.fb-input:focus-visible, .fb-textarea:focus-visible, .fb-input:focus, .fb-textarea:focus {
	outline: none;
	border-color: var(--fb-accent);
	box-shadow: 0 0 0 3px var(--fb-ring);
}
.fb-input[aria-invalid="true"], .fb-textarea[aria-invalid="true"] { border-color: var(--fb-danger); }
.fb-count { font-size: 11px; color: var(--fb-muted); text-align: right; font-variant-numeric: tabular-nums; }
.fb-label-hint { font-weight: 400; color: var(--fb-muted); }
.fb-attached { display: flex; align-items: flex-start; gap: 6px; margin-top: -4px; }
.fb-attached svg { width: 15px; height: 15px; margin-top: 1px; }
.fb-link { color: var(--fb-fg); font-weight: 600; text-decoration: underline; text-underline-offset: 2px; border-radius: 3px; }
.fb-link:hover { color: var(--fb-accent); }
.fb-attached-list { margin: -6px 0 0; padding: 8px 12px; list-style: none; border-radius: var(--fb-radius); background: var(--fb-subtle); font-size: 12px; color: var(--fb-muted); display: flex; flex-direction: column; gap: 3px; overflow-wrap: anywhere; }
.fb-attached-list b { color: var(--fb-fg); font-weight: 600; }

/* Screenshot */
.fb-capture {
	width: 100%;
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 8px;
	min-height: 44px;
	padding: 10px 12px;
	border: 1.5px dashed var(--fb-border);
	border-radius: var(--fb-radius);
	font-weight: 550;
	color: var(--fb-fg);
	transition: border-color .15s, background .15s;
}
.fb-capture:hover { border-color: var(--fb-accent); background: color-mix(in srgb, var(--fb-accent) 6%, transparent); }
.fb-capture svg { color: var(--fb-accent); }
.fb-shot { display: flex; align-items: center; gap: 12px; padding: 8px; border: 1px solid var(--fb-border); border-radius: calc(var(--fb-radius) + 2px); }
.fb-shot img { width: 104px; height: 64px; object-fit: cover; object-position: top; border-radius: max(0px, calc(var(--fb-radius) - 3px)); border: 1px solid var(--fb-border); background: var(--fb-subtle); flex-shrink: 0; }
.fb-shot-side { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; min-width: 0; }
.fb-shot-label { font-size: 12.5px; color: var(--fb-muted); }
.fb-shot-actions { display: flex; flex-wrap: wrap; gap: 6px; }

/* Buttons */
.fb-btn {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	gap: 6px;
	min-height: 36px;
	padding: 7px 14px;
	border-radius: var(--fb-btn-radius);
	font-weight: 600;
	font-size: 13.5px;
	white-space: nowrap;
	transition: background .15s, filter .15s, transform .1s;
}
.fb-btn svg { width: 17px; height: 17px; }
.fb-btn:active:not(:disabled) { transform: scale(.98); }
.fb-btn-primary { background: var(--fb-accent); color: var(--fb-accent-fg); }
.fb-btn-primary:hover:not(:disabled) { filter: brightness(1.08); }
.fb-btn-ghost { background: var(--fb-subtle); color: var(--fb-fg); }
.fb-btn-ghost:hover:not(:disabled) { filter: brightness(.96); }
.fb-btn-sm { min-height: 30px; padding: 4px 10px; font-size: 12.5px; }
.fb-btn-sm svg { width: 15px; height: 15px; }
.fb-btn-danger { color: var(--fb-danger); }
.fb-submit { width: 100%; min-height: 42px; font-size: 14px; }
.fb-submit svg { width: 16px; height: 16px; }
.fb-spinner { width: 15px; height: 15px; border-radius: 50%; border: 2px solid currentColor; border-right-color: transparent; animation: fb-spin .7s linear infinite; }
@keyframes fb-spin { to { transform: rotate(360deg); } }

.fb-error {
	margin: 0;
	padding: 9px 12px;
	border-radius: max(0px, calc(var(--fb-radius) - 1px));
	font-size: 13px;
	color: var(--fb-danger);
	background: var(--fb-danger-bg);
}
.fb-error-rich { display: flex; align-items: flex-start; gap: 10px; padding: 12px; }
.fb-error-rich svg { width: 18px; height: 18px; margin-top: 1px; }
.fb-error-rich b { display: block; }
.fb-error-rich span span { color: var(--fb-fg); }

/* Success */
.fb-success { position: relative; padding: 28px 18px 18px; display: flex; flex-direction: column; align-items: center; gap: 14px; text-align: center; }
.fb-success-icon { width: 60px; height: 60px; border-radius: 50%; display: grid; place-items: center; background: color-mix(in srgb, var(--fb-accent) 14%, transparent); color: var(--fb-accent); }
.fb-success-icon svg { width: 30px; height: 30px; }
.fb-success-text { display: flex; flex-direction: column; gap: 6px; }
.fb-success p { margin: 0; font-size: 16px; font-weight: 600; }
.fb-success p.fb-success-next { font-size: 14px; font-weight: 400; color: var(--fb-muted); overflow-wrap: anywhere; }
.fb-success-actions { display: flex; gap: 8px; width: 100%; margin-top: 8px; }
.fb-success-actions .fb-btn { flex: 1; min-height: 42px; font-size: 14px; }
.fb-confetti { position: absolute; pointer-events: none; z-index: 2; will-change: transform, opacity; }

/* My reports */
.fb-launcher-icon { display: grid; place-items: center; }
.fb-count-badge {
	min-width: 20px;
	height: 20px;
	padding: 0 6px;
	border-radius: 10px;
	display: inline-grid;
	place-items: center;
	background: var(--fb-accent);
	color: var(--fb-accent-fg);
	font-size: 12px;
	font-weight: 650;
	line-height: 1;
	font-variant-numeric: tabular-nums;
}
.fb-launcher .fb-count-badge { position: absolute; top: -3px; right: -3px; background: var(--fb-accent-fg); color: var(--fb-accent); box-shadow: 0 0 0 2px var(--fb-accent); }
.fb-header-start { display: flex; align-items: center; gap: 4px; min-width: 0; }
.fb-back { margin-left: -8px; }
.fb-inbox-entry {
	display: flex;
	align-items: center;
	gap: 8px;
	min-height: 40px;
	padding: 8px 12px;
	border: 1px solid var(--fb-border);
	border-radius: var(--fb-radius);
	font-weight: 550;
	transition: background .15s;
}
.fb-inbox-entry svg { width: 17px; height: 17px; color: var(--fb-accent); }
.fb-inbox-entry:hover { background: var(--fb-subtle); }
.fb-inbox-label { flex: 1; text-align: left; }
.fb-list, .fb-msgs { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.fb-item {
	position: relative;
	width: 100%;
	display: grid;
	grid-template-columns: minmax(0, 1fr) auto;
	gap: 3px 10px;
	padding: 10px 12px;
	text-align: left;
	border: 1px solid var(--fb-border);
	border-radius: var(--fb-radius);
	transition: background .15s;
}
.fb-item:hover { background: var(--fb-subtle); }
.fb-item-title { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fb-item-meta { grid-column: 1 / -1; font-size: 12px; color: var(--fb-muted); }
.fb-item-unread { border-color: color-mix(in srgb, var(--fb-accent) 45%, var(--fb-border)); }
.fb-item-unread .fb-item-meta { color: var(--fb-accent); font-weight: 600; }
/* Each step has its color, on a dot: the words stay in the text color. */
.fb-status { --fb-step: var(--fb-muted); align-self: start; display: inline-flex; align-items: center; gap: 5px; padding: 2px 8px; border-radius: 999px; background: color-mix(in srgb, var(--fb-step) 12%, transparent); color: var(--fb-fg); font-size: 11.5px; font-weight: 600; white-space: nowrap; }
.fb-status::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: var(--fb-step); }
.fb-status[data-status="planned"] { --fb-step: #2f70bb; }
.fb-status[data-status="in_progress"] { --fb-step: #a86f0c; }
.fb-status[data-status="fixed"] { --fb-step: #1e7b4f; }
.fb-steps { list-style: none; margin: 0; padding: 0; display: flex; gap: 4px; font-size: 11.5px; color: var(--fb-muted); }
.fb-steps li { flex: 1; display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.fb-steps li::before { content: ""; height: 4px; border-radius: 2px; background: var(--fb-border); }
.fb-steps li[data-done]::before { background: var(--fb-accent); }
.fb-steps li[aria-current="step"] { color: var(--fb-fg); font-weight: 600; }
.fb-thread-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.fb-thread-title { margin: 0; font-weight: 650; overflow-wrap: anywhere; }
.fb-msg-row { display: flex; align-items: flex-end; gap: 8px; max-width: 100%; }
.fb-avatar { width: 26px; height: 26px; border-radius: 50%; flex: none; display: grid; place-items: center; background: var(--fb-fg); color: var(--fb-bg); font-size: 11px; font-weight: 600; letter-spacing: .02em; }
.fb-msg { align-self: flex-start; max-width: 82%; padding: 8px 11px; border-radius: var(--fb-radius) var(--fb-radius) var(--fb-radius) 4px; background: var(--fb-subtle); white-space: pre-wrap; overflow-wrap: anywhere; }
.fb-msg-mine { margin-left: auto; align-self: flex-end; max-width: 88%; border-radius: var(--fb-radius) var(--fb-radius) 4px var(--fb-radius); background: color-mix(in srgb, var(--fb-accent) 12%, var(--fb-bg)); }
.fb-msg-meta { display: block; margin-bottom: 2px; font-size: 11.5px; color: var(--fb-muted); white-space: normal; }
/* On the tinted bubble, muted text alone fell under 4.5:1 (4.35 with the default accent). */
.fb-msg-mine .fb-msg-meta { color: color-mix(in srgb, var(--fb-muted) 80%, var(--fb-fg)); }
.fb-reply-row { display: flex; align-items: flex-end; gap: 8px; padding: 5px 5px 5px 0; border: 1px solid var(--fb-border); border-radius: var(--fb-radius); background: var(--fb-bg); transition: border-color .15s, box-shadow .15s; }
.fb-reply-row:focus-within { border-color: var(--fb-accent); box-shadow: 0 0 0 3px var(--fb-ring); }
.fb-reply-row .fb-reply { flex: 1; min-height: 38px; max-height: 140px; padding: 8px 12px; border: 0; box-shadow: none; resize: none; background: transparent; }
.fb-reply-row .fb-reply:focus { box-shadow: none; }
.fb-reply-send { width: 40px; min-height: 36px; padding: 0; flex: none; }
.fb-reply-send svg { width: 17px; height: 17px; }
.fb-empty { padding: 16px 0; text-align: center; }

/* Narrow screens: bottom sheet */
@media (max-width: 639.98px) {
	.fb-backdrop { display: block; position: fixed; inset: 0; background: var(--fb-backdrop); }
	/* 44 px: the smallest touch target. */
	.fb-launcher.fb-tab, .fb-launcher.fb-tab[aria-expanded="true"] { width: 44px; min-width: 44px; }
	.fb-panel, .fb-left .fb-panel, .fb-no-button .fb-panel, .fb-tab-launcher .fb-panel, .fb-left.fb-tab-launcher .fb-panel {
		left: 0;
		right: 0;
		bottom: 0;
		width: 100%;
		max-width: none;
		max-height: 92vh;
		max-height: 92dvh;
		border-radius: calc(var(--fb-radius) + 8px) calc(var(--fb-radius) + 8px) 0 0;
		border-bottom: 0;
		padding-bottom: var(--fb-safe-b);
		transform-origin: bottom center;
	}
	.fb-header::before {
		content: "";
		position: absolute;
		top: 6px;
		left: 50%;
		width: 36px;
		height: 4px;
		margin-left: -18px;
		border-radius: 2px;
		background: var(--fb-border);
	}
	.fb-header { position: relative; padding-top: 18px; }
	.fb-input, .fb-textarea { font-size: 16px; } /* avoid iOS zoom on focus */
}
@keyframes fb-fade { from { opacity: 0; } }

/* Annotation editor: the instruction and its two buttons on top, the page
   still visible around the screenshot, named tools and colors below. */
.fb-editor { position: fixed; inset: 0; background: rgba(9, 9, 11, .82); outline: none; touch-action: none; animation: fb-fade .15s ease; }
.fb-editor-bar { position: absolute; top: 0; left: 0; right: 0; height: 56px; background: #0b0b0e; display: flex; align-items: center; gap: 12px; padding: 0 max(12px, var(--fb-safe-r)) 0 max(12px, var(--fb-safe-l)); color: #f4f4f5; }
.fb-editor-hint { flex: 1; margin: 0; text-align: center; font-weight: 600; font-size: 14.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fb-editor-bar .fb-btn { min-height: 38px; }
.fb-editor-cancel { color: #d4d4d8; background: transparent; }
.fb-editor-cancel:hover:not(:disabled) { background: rgba(255, 255, 255, .09); filter: none; }
/* The default ink would vanish on the editor's dark: its button turns light. */
.fb-ink .fb-editor .fb-btn-primary { background: #f4f4f5; color: #18181b; }
.fb-editor-canvas {
	position: absolute;
	cursor: crosshair;
	touch-action: none;
	box-shadow: 0 0 0 2px var(--fb-accent), 0 10px 40px rgba(0, 0, 0, .5);
}
.fb-toolbar {
	position: absolute;
	left: 50%;
	bottom: calc(16px + var(--fb-safe-b));
	transform: translateX(-50%);
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: center;
	gap: 6px;
	width: max-content;
	max-width: calc(100vw - 16px);
	padding: 6px;
	border-radius: calc(var(--fb-btn-radius) + 5px);
	background: #18181b;
	color: #f4f4f5;
	box-shadow: 0 12px 32px rgba(0, 0, 0, .45), 0 0 0 1px rgba(255, 255, 255, .08);
	--fb-subtle: #2c2c33;
	--fb-fg: #f4f4f5;
}
.fb-toolbar :focus-visible { outline-color: #ffffff; }
.fb-toolgroup { display: flex; gap: 2px; align-items: center; }
.fb-sep { width: 1px; height: 24px; background: rgba(255, 255, 255, .14); }
.fb-tool { min-width: 38px; height: 38px; padding: 0 10px; border-radius: var(--fb-btn-radius); display: flex; align-items: center; justify-content: center; gap: 6px; color: #d4d4d8; font-size: 13px; font-weight: 550; }
.fb-tool-icon { width: 38px; padding: 0; }
.fb-tool:hover:not(:disabled) { background: rgba(255, 255, 255, .09); color: #fff; }
.fb-tool[aria-pressed="true"], .fb-tool[aria-pressed="true"]:hover { background: #f4f4f5; color: #18181b; }
.fb-swatch { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; }
.fb-swatch span { width: 22px; height: 22px; border-radius: 50%; box-shadow: 0 0 0 2px #18181b, 0 0 0 3px rgba(255, 255, 255, .25); }
.fb-swatch[aria-pressed="true"] span { box-shadow: 0 0 0 2px #18181b, 0 0 0 4px #ffffff; }
@media (max-width: 639.98px) {
	.fb-editor-bar { height: 56px; gap: 8px; }
	.fb-editor-bar .fb-btn { padding: 7px 10px; }
	.fb-editor-hint { white-space: normal; font-size: 13px; line-height: 1.25; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
	.fb-toolbar { flex-direction: column; gap: 4px; }
	.fb-sep { display: none; }
	.fb-tool { height: 44px; flex-direction: column; gap: 2px; font-size: 11px; font-weight: 600; min-width: 60px; padding: 0 6px; }
	.fb-tool-icon { min-width: 44px; width: 44px; }
	.fb-swatch { width: 44px; height: 36px; }
}

@media (prefers-reduced-motion: reduce) {
	*, *::before, *::after { animation: none !important; transition: none !important; }
}
`;
