"use client";

import { useEffect } from "react";
import { widgetScheme } from "@/lib/theme";

/**
 * Tattle's own widget, bottom right: its reports go to the "Tattle" project
 * of the team's instance, which only accepts them from
 * https://tattle.bylily.me (so copies of this page, previews and `next dev`
 * are refused). The key is public by design: it ships in every page that
 * embeds the widget.
 *
 * Nothing leaves this page before the visitor opens the widget: the script
 * is served by the landing itself (copied from packages/widget at build),
 * its look is fixed here (ink, "Round and words", bottom right), and
 * `data-defer-requests` keeps it from reading the project's settings or
 * "My reports" until it is opened.
 */
const TATTLE_URL = "https://tattle-app.bylily.me";
const PROJECT_KEY = "pk_ad6fa764b55509770c0f3cefaf42ca82";

export function FeedbackWidget() {
	useEffect(() => {
		if (document.querySelector("script[data-tattle-own]")) return;
		const load = () => {
			const script = document.createElement("script");
			script.src = "/widget.js";
			script.async = true;
			script.dataset.tattleOwn = "";
			script.dataset.projectKey = PROJECT_KEY;
			script.dataset.apiUrl = TATTLE_URL;
			// The page not found picks its language in the browser: read it there.
			script.dataset.locale =
				document.documentElement.lang === "fr" ? "fr" : "en";
			script.dataset.colorScheme = widgetScheme();
			script.dataset.launcher = "label";
			script.dataset.position = "right";
			script.dataset.icon = "bubble";
			script.dataset.foldOnScroll = "true";
			script.dataset.release = "landing";
			script.dataset.deferRequests = "true";
			document.body.append(script);
		};
		// After the page has loaded, when the browser is idle: never in the
		// way of the first paint.
		const idle = () => {
			if (typeof window.requestIdleCallback === "function")
				window.requestIdleCallback(load, { timeout: 3000 });
			else window.setTimeout(load, 1500);
		};
		if (document.readyState === "complete") idle();
		else window.addEventListener("load", idle, { once: true });
	}, []);
	return null;
}
