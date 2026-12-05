"use client";

import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import type { Copy, Lang } from "@/i18n";
import { Pill, State } from "./dashboard";
import {
	BotIcon,
	BrowserIcon,
	ClickIcon,
	HouseIcon,
	NetworkIcon,
	PenIcon,
	PhoneIcon,
	ReachedIcon,
	StepsIcon,
	TerminalIcon,
	WarningIcon,
} from "./icons";

/**
 * The hero's live fragment: the report Tattle's widget would file from this
 * very visit. It records what the real widget records (pages, clicks, sections
 * reached, field changes, console errors, failed requests, the device), with
 * the same tabs as the dashboard, and shows the same report as an agent gets
 * it from `get_report`. Nothing leaves the browser.
 */

type Kind = "navigate" | "click" | "scroll" | "input" | "error" | "failed";
type Step = { at: number; kind: Kind; target: string };
type ConsoleEntry = { at: number; level: "error" | "warn"; message: string };
type NetworkEntry = { at: number; method: string; url: string; status: number };
type Device = {
	browser: string;
	system: string;
	language: string;
	scheme: string;
	ratio: string;
	page: string;
};

const TABS = ["steps", "console", "network", "device"] as const;
type Tab = (typeof TABS)[number];

const T = {
	en: {
		locale: "en-GB",
		title: "What Tattle would see of your visit",
		tabs: {
			steps: "Steps",
			console: "Console",
			network: "Network",
			device: "Device",
		},
		browser: "Browser",
		unknownSystem: "Unknown system",
		dark: "Dark",
		light: "Light",
		step: ["step", "steps"],
		error: ["error", "errors"],
		failed: ["failed request", "failed requests"],
		opened: (page: string) => `Opened ${page}`,
		reached: (name: string) => `Reached “${name}”`,
		clicked: (name: string) => `Clicked “${name}”`,
		changed: (name: string) => `Changed “${name}”`,
		networkFail: "(network)",
		head: "Report of this visit",
		message: "Report message",
		views: "View",
		dashboard: "Dashboard",
		agent: "What the agent reads",
		content: "Report content",
		noLog: "Nothing was logged before the report.",
		noFailed: "No failed request.",
		device: ["Browser", "System", "Window", "Density", "Language", "Theme"],
		cause: "Cause an error",
		nothing: "Nothing is sent.",
	},
	fr: {
		locale: "fr-FR",
		title: "Ce que Tattle verrait de votre visite",
		tabs: {
			steps: "Étapes",
			console: "Console",
			network: "Réseau",
			device: "Appareil",
		},
		browser: "Navigateur",
		unknownSystem: "Système inconnu",
		dark: "Sombre",
		light: "Clair",
		step: ["étape", "étapes"],
		error: ["erreur", "erreurs"],
		failed: ["requête échouée", "requêtes échouées"],
		opened: (page: string) => `A ouvert ${page}`,
		reached: (name: string) => `A atteint « ${name} »`,
		clicked: (name: string) => `A cliqué « ${name} »`,
		changed: (name: string) => `A modifié « ${name} »`,
		networkFail: "(réseau)",
		head: "Rapport de cette visite",
		message: "Message du rapport",
		views: "Vue",
		dashboard: "Tableau de bord",
		agent: "Ce que lit l’agent",
		content: "Contenu du rapport",
		noLog: "Rien n’a été journalisé avant le rapport.",
		noFailed: "Aucune requête échouée.",
		device: ["Navigateur", "Système", "Fenêtre", "Densité", "Langue", "Thème"],
		cause: "Provoquer une erreur",
		nothing: "Rien n’est envoyé.",
	},
} satisfies Copy<unknown>;
type Words = (typeof T)[Lang];

function clock(at: number, locale: string) {
	return new Date(at).toLocaleTimeString(locale, { hour12: false });
}

function plural(n: number, [one, many]: string[]) {
	return `${n} ${n === 1 ? one : many}`;
}

function readDevice(t: Words): Device {
	const ua = navigator.userAgent;
	const pick = (re: RegExp) => ua.match(re)?.[1];
	let browser = t.browser;
	if (pick(/Edg\/(\d+)/)) browser = `Edge ${pick(/Edg\/(\d+)/)}`;
	else if (pick(/OPR\/(\d+)/)) browser = `Opera ${pick(/OPR\/(\d+)/)}`;
	else if (pick(/Firefox\/(\d+)/))
		browser = `Firefox ${pick(/Firefox\/(\d+)/)}`;
	else if (pick(/Chrome\/(\d+)/)) browser = `Chrome ${pick(/Chrome\/(\d+)/)}`;
	else if (pick(/Version\/(\d+(?:\.\d+)?).*Safari/))
		browser = `Safari ${pick(/Version\/(\d+(?:\.\d+)?)/)}`;
	let system = t.unknownSystem;
	if (/iPhone|iPad/.test(ua))
		system = `iOS ${(pick(/OS (\d+)_/) ?? "").trim()}`.trim();
	else if (/Android/.test(ua))
		system = `Android ${pick(/Android (\d+)/) ?? ""}`.trim();
	else if (/Mac OS X/.test(ua)) system = "macOS";
	else if (/Windows/.test(ua)) system = "Windows";
	else if (/Linux/.test(ua)) system = "Linux";
	return {
		browser,
		system,
		language: navigator.language,
		scheme:
			document.documentElement.getAttribute("data-theme") === "dark"
				? t.dark
				: t.light,
		ratio: `${window.devicePixelRatio}×`,
		page: location.pathname,
	};
}

/** A short label for what was clicked, the way the widget names it. */
function labelOf(el: Element): string {
	const aria = el.getAttribute("aria-label");
	const text = aria ?? el.textContent ?? "";
	const clean = text.replace(/\s+/g, " ").trim();
	if (!clean) return el.tagName.toLowerCase();
	return clean.length > 38 ? `${clean.slice(0, 37)}…` : clean;
}

const KIND_ICON: Record<Kind, ReactNode> = {
	navigate: <HouseIcon size={14} aria-hidden />,
	scroll: <ReachedIcon size={14} aria-hidden />,
	click: <ClickIcon size={14} aria-hidden />,
	input: <PenIcon size={14} aria-hidden />,
	error: <WarningIcon size={14} aria-hidden />,
	failed: <NetworkIcon size={14} aria-hidden />,
};

function sentence(step: Step, t: Words) {
	switch (step.kind) {
		case "navigate":
			return t.opened(step.target);
		case "scroll":
			return t.reached(step.target);
		case "click":
			return t.clicked(step.target);
		case "input":
			return t.changed(step.target);
		default:
			return step.target;
	}
}

export function LiveReport({ lang }: { lang: Lang }) {
	const t = T[lang];
	const root = useRef<HTMLDivElement>(null);
	const [title, setTitle] = useState(t.title);
	const [steps, setSteps] = useState<Step[]>([]);
	const [consoleLog, setConsoleLog] = useState<ConsoleEntry[]>([]);
	const [network, setNetwork] = useState<NetworkEntry[]>([]);
	const [device, setDevice] = useState<Device | null>(null);
	const [size, setSize] = useState<string>("—");
	const [tab, setTab] = useState<Tab>("steps");
	const [view, setView] = useState<"dashboard" | "agent">("dashboard");
	const listRef = useRef<HTMLOListElement>(null);

	// biome-ignore lint/correctness/useExhaustiveDependencies: installed once; the language never changes on a page
	useEffect(() => {
		const push = (kind: Kind, target: string) =>
			setSteps((s) => {
				const last = s[s.length - 1];
				if (last && last.kind === kind && last.target === target) return s;
				return [...s, { at: Date.now(), kind, target }].slice(-40);
			});

		setDevice(readDevice(t));
		push("navigate", location.pathname);
		const onResize = () =>
			setSize(`${window.innerWidth} × ${window.innerHeight}`);
		onResize();
		window.addEventListener("resize", onResize);

		const onClick = (e: MouseEvent) => {
			const el = (e.target as Element | null)?.closest(
				"a, button, summary, label, input, [role='tab'], video",
			);
			if (!el) return;
			// The fragment's own tabs are the dashboard, not the visit.
			if (root.current?.contains(el) && !el.hasAttribute("data-step")) return;
			push("click", labelOf(el));
		};
		document.addEventListener("click", onClick, true);

		const onChange = (e: Event) => {
			const el = e.target as HTMLInputElement;
			if (root.current?.contains(el)) return;
			const name = el.labels?.[0]?.textContent?.trim() || el.name || el.type;
			push("input", name);
		};
		document.addEventListener("change", onChange, true);

		const sections = document.querySelectorAll<HTMLElement>(
			"[data-step-section]",
		);
		const io = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					if (entry.isIntersecting)
						push(
							"scroll",
							(entry.target as HTMLElement).dataset.stepSection ?? "",
						);
				}
			},
			{ threshold: 0.45 },
		);
		for (const s of sections) io.observe(s);

		// The same hooks the widget installs: console errors and warnings,
		// uncaught errors, and requests that fail.
		// Called bare, not as `original.fetch(…)`: fetch needs `window` as `this`.
		const nativeFetch = window.fetch.bind(window);
		const original = {
			error: console.error,
			warn: console.warn,
			fetch: window.fetch,
		};
		const record = (level: "error" | "warn", args: unknown[]) => {
			const message = args
				.map((a) =>
					a instanceof Error ? `${a.name}: ${a.message}` : String(a),
				)
				.join(" ")
				.slice(0, 160);
			const at = Date.now();
			// Deferred: console.error can fire while React renders.
			queueMicrotask(() => {
				setConsoleLog((c) => [...c, { at, level, message }].slice(-20));
				if (level === "error") push("error", message);
			});
		};
		console.error = (...args: unknown[]) => {
			record("error", args);
			original.error.apply(console, args);
		};
		console.warn = (...args: unknown[]) => {
			record("warn", args);
			original.warn.apply(console, args);
		};
		const onError = (e: ErrorEvent) => record("error", [e.error ?? e.message]);
		window.addEventListener("error", onError);
		window.fetch = async (input, init) => {
			const url =
				typeof input === "string"
					? input
					: input instanceof URL
						? input.href
						: input.url;
			const method = (
				init?.method ?? (input instanceof Request ? input.method : "GET")
			).toUpperCase();
			const path = url.startsWith(location.origin)
				? url.slice(location.origin.length)
				: url;
			// The Next.js dev overlay's own requests are not the visitor's.
			if (path.startsWith("/__nextjs")) return nativeFetch(input, init);
			try {
				const res = await nativeFetch(input, init);
				if (!res.ok) {
					setNetwork((n) => [
						...n,
						{ at: Date.now(), method, url: path, status: res.status },
					]);
					push("failed", `${method} ${path} ${res.status}`);
				}
				return res;
			} catch (err) {
				setNetwork((n) => [
					...n,
					{ at: Date.now(), method, url: path, status: 0 },
				]);
				push("failed", `${method} ${path} ${t.networkFail}`);
				throw err;
			}
		};

		return () => {
			window.removeEventListener("resize", onResize);
			document.removeEventListener("click", onClick, true);
			document.removeEventListener("change", onChange, true);
			window.removeEventListener("error", onError);
			io.disconnect();
			console.error = original.error;
			console.warn = original.warn;
			window.fetch = original.fetch;
		};
	}, []);

	// Keep the newest step in view, like the dashboard's timeline.
	// biome-ignore lint/correctness/useExhaustiveDependencies: scroll on each new step
	useEffect(() => {
		const list = listRef.current;
		if (list) list.scrollTop = list.scrollHeight;
	}, [steps.length, tab]);

	const errors = consoleLog.filter((c) => c.level === "error").length;
	const failed = network.length;

	const breakSomething = () => {
		console.error(
			new TypeError("Cannot read properties of undefined (reading 'total')"),
		);
		void fetch("/api/checkout", { method: "POST" }).catch(() => {});
	};

	const agentJson = useMemo(
		() =>
			JSON.stringify(
				{
					message: title,
					untrustedUserContent: true,
					page: device?.page ?? "/",
					device: device && {
						browser: device.browser,
						os: device.system,
						window: size,
						pixelRatio: device.ratio,
						language: device.language,
					},
					timeline: steps.slice(-6).map((s) => ({
						at: clock(s.at, t.locale),
						kind: s.kind,
						target: s.target,
					})),
					console: consoleLog
						.slice(-3)
						.map((c) => ({ level: c.level, message: c.message })),
					network: network
						.slice(-3)
						.map((n) => ({ method: n.method, url: n.url, status: n.status })),
				},
				null,
				2,
			),
		[title, device, size, steps, consoleLog, network, t.locale],
	);

	const tabIcon: Record<Tab, ReactNode> = {
		steps: <StepsIcon size={16} aria-hidden />,
		console: <TerminalIcon size={16} aria-hidden />,
		network: <NetworkIcon size={16} aria-hidden />,
		device: <PhoneIcon size={16} aria-hidden />,
	};
	const count: Record<Tab, number | null> = {
		steps: steps.length,
		console: consoleLog.length,
		network: failed,
		device: null,
	};

	return (
		<div className="lr" ref={root}>
			<div className="lr-head">
				<span className="num">#43</span>
				<span>{t.head}</span>
				<span className="lr-state">
					<State state="triage" lang={lang} />
				</span>
			</div>

			<label className="lr-title">
				<span className="sr-only">{t.message}</span>
				<input
					name="message"
					value={title}
					onChange={(e) => setTitle(e.target.value)}
					maxLength={80}
				/>
			</label>
			<div className="lr-sig">
				<Pill tone="neu" icon={<StepsIcon size={12} aria-hidden />}>
					{plural(steps.length, t.step)}
				</Pill>
				<Pill
					tone={errors ? "neg" : "neu"}
					icon={<TerminalIcon size={12} aria-hidden />}
				>
					{plural(errors, t.error)}
				</Pill>
				<Pill
					tone={failed ? "neg" : "neu"}
					icon={<NetworkIcon size={12} aria-hidden />}
				>
					{plural(failed, t.failed)}
				</Pill>
			</div>

			<div className="lr-bar">
				{/* biome-ignore lint/a11y/useSemanticElements: a group of two toggle buttons */}
				<div className="seg lr-views" role="group" aria-label={t.views}>
					<button
						type="button"
						aria-pressed={view === "dashboard"}
						onClick={() => setView("dashboard")}
					>
						<BrowserIcon size={16} aria-hidden />
						{t.dashboard}
					</button>
					<button
						type="button"
						aria-pressed={view === "agent"}
						onClick={() => setView("agent")}
					>
						<BotIcon size={16} aria-hidden />
						{t.agent}
					</button>
				</div>
			</div>

			{view === "dashboard" ? (
				<>
					<div className="lr-tabs" role="tablist" aria-label={t.content}>
						{TABS.map((name) => (
							<button
								key={name}
								type="button"
								role="tab"
								id={`lr-tab-${name}`}
								aria-selected={tab === name}
								aria-controls="lr-panel"
								onClick={() => setTab(name)}
							>
								{tabIcon[name]}
								{t.tabs[name]}
								{count[name] !== null && (
									<span className="n num">{count[name]}</span>
								)}
							</button>
						))}
					</div>
					<div
						className="lr-body"
						role="tabpanel"
						id="lr-panel"
						aria-labelledby={`lr-tab-${tab}`}
					>
						{tab === "steps" && (
							<ol className="lr-list" ref={listRef}>
								{steps.map((s) => (
									<li
										key={`${s.at}-${s.kind}-${s.target}`}
										className={
											s.kind === "error" || s.kind === "failed"
												? "bad"
												: undefined
										}
									>
										<time className="num">{clock(s.at, t.locale)}</time>
										<span className="k">{KIND_ICON[s.kind]}</span>
										<span className="t">{sentence(s, t)}</span>
									</li>
								))}
							</ol>
						)}
						{tab === "console" &&
							(consoleLog.length ? (
								<ol className="lr-list" ref={listRef}>
									{consoleLog.map((c) => (
										<li
											key={`${c.at}-${c.message}`}
											className={c.level === "error" ? "bad" : undefined}
										>
											<time className="num">{clock(c.at, t.locale)}</time>
											<span className="k">
												<TerminalIcon size={14} aria-hidden />
											</span>
											<span className="t">{c.message}</span>
										</li>
									))}
								</ol>
							) : (
								<p className="lr-empty">{t.noLog}</p>
							))}
						{tab === "network" &&
							(network.length ? (
								<ol className="lr-list" ref={listRef}>
									{network.map((n) => (
										<li key={`${n.at}-${n.url}`} className="bad">
											<time className="num">{clock(n.at, t.locale)}</time>
											<span className="k">
												<NetworkIcon size={14} aria-hidden />
											</span>
											<span className="t">
												{n.method} {n.url} {n.status || "—"}
											</span>
										</li>
									))}
								</ol>
							) : (
								<p className="lr-empty">{t.noFailed}</p>
							))}
						{tab === "device" && (
							<dl className="lr-device">
								<dt>{t.device[0]}</dt>
								<dd>{device?.browser ?? "—"}</dd>
								<dt>{t.device[1]}</dt>
								<dd>{device?.system ?? "—"}</dd>
								<dt>{t.device[2]}</dt>
								<dd className="num">{size}</dd>
								<dt>{t.device[3]}</dt>
								<dd className="num">{device?.ratio ?? "—"}</dd>
								<dt>{t.device[4]}</dt>
								<dd>{device?.language ?? "—"}</dd>
								<dt>{t.device[5]}</dt>
								<dd>{device?.scheme ?? "—"}</dd>
							</dl>
						)}
					</div>
				</>
			) : (
				<pre className="lr-json">
					<code>{agentJson}</code>
				</pre>
			)}

			<div className="lr-foot">
				<button
					type="button"
					className="btn out sm"
					data-step
					onClick={breakSomething}
				>
					<WarningIcon size={16} aria-hidden />
					{t.cause}
				</button>
				<span>{t.nothing}</span>
			</div>
		</div>
	);
}
