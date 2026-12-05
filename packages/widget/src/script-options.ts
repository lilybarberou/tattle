import { isLauncherIcon, isLauncherShape, sideOf } from "./appearance";
import { parseCollect } from "./collection";
import { isColorScheme } from "./theme";
import type { InitOptions } from "./types";

/** What the script tag needs: its attributes and its address. */
export interface ScriptTag {
	getAttribute(name: string): string | null;
	src?: string;
}

/**
 * The options of a `<script data-project-key="pk_…">` tag. An attribute
 * missing or not understood leaves its option to the project's settings.
 */
export function readScriptOptions(
	script: ScriptTag,
	pageUrl?: string,
): InitOptions | null {
	const projectKey = script.getAttribute("data-project-key");
	if (!projectKey) return null;
	const options: InitOptions = { projectKey };
	let apiUrl = script.getAttribute("data-api-url");
	if (!apiUrl && script.src) {
		try {
			apiUrl = new URL(script.src, pageUrl).origin;
		} catch {
			// ignore
		}
	}
	if (apiUrl) options.apiUrl = apiUrl;
	const position = script.getAttribute("data-position");
	if (position === "bottom-left" || position === "bottom-right")
		options.position = position;
	else if (sideOf(position)) options.position = sideOf(position);
	const locale = script.getAttribute("data-locale");
	if (locale === "fr" || locale === "en") options.locale = locale;
	const accent = script.getAttribute("data-accent-color");
	if (accent) options.accentColor = accent;
	const scheme = script.getAttribute("data-color-scheme");
	if (isColorScheme(scheme)) options.colorScheme = scheme;
	const showButton = script.getAttribute("data-show-button");
	if (showButton === "false") options.showButton = false;
	else if (showButton === "true") options.showButton = true;
	const buttonStyle = script.getAttribute("data-button-style");
	if (buttonStyle === "label" || buttonStyle === "round")
		options.buttonStyle = buttonStyle;
	const launcher = script.getAttribute("data-launcher");
	if (isLauncherShape(launcher)) options.launcher = launcher;
	const icon = script.getAttribute("data-icon");
	if (isLauncherIcon(icon)) options.icon = icon;
	const fold = script.getAttribute("data-fold-on-scroll");
	if (fold === "false") options.foldOnScroll = false;
	else if (fold === "true") options.foldOnScroll = true;
	const defer = script.getAttribute("data-defer-requests");
	if (defer === "true") options.deferRequests = true;
	else if (defer === "false") options.deferRequests = false;
	const release = script.getAttribute("data-release");
	if (release) options.release = release;
	const collect = parseCollect(script.getAttribute("data-collect"));
	if (collect) options.collect = collect;
	return options;
}
