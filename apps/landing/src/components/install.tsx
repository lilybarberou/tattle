"use client";

import { type KeyboardEvent, useState } from "react";
import type { Copy, Lang } from "@/i18n";
import { DOCS } from "./brand";
import { CopyButton } from "./copy-button";
import {
	ArrowRightIcon,
	BrowserIcon,
	CodeIcon,
	PhoneIcon,
	PlugsIcon,
} from "./icons";

/** Where Tattle plugs in: one tab per kind of app, each line a real snippet. */
type Line = { code: string; title: string; note: string };
type Platform = { id: string; tab: string; doc: string; lines: Line[] };

const T: Copy<{
	section: string;
	kick: string;
	title: string;
	docs: string;
	platform: string;
	platforms: Platform[];
}> = {
	en: {
		section: "Plug it in",
		kick: "Plug it in",
		title: "A minute to plug in, wherever your app runs",
		docs: "Read the docs",
		platform: "Platform",
		platforms: [
			{
				id: "web",
				tab: "Web",
				doc: DOCS.widget,
				lines: [
					{
						code: '<script src="https://bugs.lune.example/widget.js" data-project-key="pk_…" defer></script>',
						title: "Add the tag",
						note: "The button shows up bottom right, in the colours you pick.",
					},
					{
						code: "Tattle.identify({ id: user.id, email: user.email, name: user.name })",
						title: "Say who is signed in",
						note: "The account and its traits, like the plan, arrive with each report.",
					},
					{
						code: 'data-release="1.4.2"',
						title: "Give the version",
						note: "Issues filter by version, and a bug that comes back is flagged.",
					},
				],
			},
			{
				id: "rn",
				tab: "React Native",
				doc: DOCS.reactNative,
				lines: [
					{
						code: '<TattleProvider projectKey="pk_…" apiUrl="https://bugs.lune.example">',
						title: "Wrap the app",
						note: "Same button, same form, an annotated capture of the current screen. Expo too.",
					},
					{
						code: "Tattle.trackNavigation(navigationRef)",
						title: "Follow the screens",
						note: "The screens visited before the report become its steps.",
					},
					{
						code: "Tattle.identify({ id: user.id, email: user.email })",
						title: "Say who is signed in",
						note: "The app’s version and build are sent without setup.",
					},
				],
			},
			{
				id: "api",
				tab: "Others",
				doc: DOCS.ingest,
				lines: [
					{
						code: "POST /api/v1/ingest",
						title: "One JSON request",
						note: "Swift, Kotlin, Flutter or anything else: message, screenshot, steps, logs, device, every field is documented.",
					},
					{
						code: "GET /api/v1/my-reports",
						title: "Follow-up in your own interface",
						note: "Your users read the statuses and the team’s replies wherever you like.",
					},
				],
			},
		],
	},
	fr: {
		section: "Brancher",
		kick: "Brancher",
		title: "Une minute à brancher, là où tourne votre app",
		docs: "Lire la doc",
		platform: "Plateforme",
		platforms: [
			{
				id: "web",
				tab: "Web",
				doc: DOCS.widget,
				lines: [
					{
						code: '<script src="https://bugs.lune.example/widget.js" data-project-key="pk_…" defer></script>',
						title: "Ajoutez la balise",
						note: "Le bouton apparaît en bas à droite, aux couleurs que vous choisissez.",
					},
					{
						code: "Tattle.identify({ id: user.id, email: user.email, name: user.name })",
						title: "Dites qui est connecté",
						note: "Le compte et ses traits, comme l’offre, arrivent avec chaque signalement.",
					},
					{
						code: 'data-release="1.4.2"',
						title: "Donnez la version",
						note: "Les tickets se filtrent par version, et un bug qui revient est signalé.",
					},
				],
			},
			{
				id: "rn",
				tab: "React Native",
				doc: DOCS.reactNative,
				lines: [
					{
						code: '<TattleProvider projectKey="pk_…" apiUrl="https://bugs.lune.example">',
						title: "Enveloppez l’app",
						note: "Même bouton, même formulaire, capture annotée de l’écran en cours. Expo aussi.",
					},
					{
						code: "Tattle.trackNavigation(navigationRef)",
						title: "Suivez les écrans",
						note: "Les écrans visités avant le signalement deviennent ses étapes.",
					},
					{
						code: "Tattle.identify({ id: user.id, email: user.email })",
						title: "Dites qui est connecté",
						note: "La version et le build de l’app partent sans réglage.",
					},
				],
			},
			{
				id: "api",
				tab: "Autres",
				doc: DOCS.ingest,
				lines: [
					{
						code: "POST /api/v1/ingest",
						title: "Une requête JSON",
						note: "Swift, Kotlin, Flutter ou le reste : message, capture, étapes, logs, appareil, chaque champ est documenté.",
					},
					{
						code: "GET /api/v1/my-reports",
						title: "Le suivi dans votre interface",
						note: "Vos utilisateurs lisent les statuts et les réponses de l’équipe là où vous voulez.",
					},
				],
			},
		],
	},
};

const TAB_ICONS = { web: BrowserIcon, rn: PhoneIcon, api: CodeIcon } as const;

export function Install({ lang }: { lang: Lang }) {
	const t = T[lang];
	const [active, setActive] = useState(0);
	const p = t.platforms[active];
	const n = t.platforms.length;
	const onKey = (e: KeyboardEvent) => {
		let next = active;
		if (e.key === "ArrowRight") next = (active + 1) % n;
		else if (e.key === "ArrowLeft") next = (active - 1 + n) % n;
		else return;
		e.preventDefault();
		setActive(next);
		document.getElementById(`in-tab-${t.platforms[next].id}`)?.focus();
	};
	return (
		<>
			<span className="kick">
				<PlugsIcon size={18} aria-hidden />
				{t.kick}
			</span>
			<h2 className="h2">{t.title}</h2>
			<div className="tabs">
				<div role="tablist" aria-label={t.platform} className="tabs-list">
					{t.platforms.map((pl, i) => {
						const Icon = TAB_ICONS[pl.id as keyof typeof TAB_ICONS];
						return (
							<button
								key={pl.id}
								type="button"
								role="tab"
								id={`in-tab-${pl.id}`}
								aria-selected={i === active}
								aria-controls="in-panel"
								tabIndex={i === active ? 0 : -1}
								onClick={() => setActive(i)}
								onKeyDown={onKey}
							>
								<Icon
									size={18}
									weight={i === active ? "fill" : "regular"}
									aria-hidden
								/>
								{pl.tab}
							</button>
						);
					})}
				</div>
				<a className="link tabs-doc" href={p.doc}>
					{t.docs}
					<ArrowRightIcon size={16} aria-hidden />
				</a>
			</div>
			<div role="tabpanel" id="in-panel" aria-labelledby={`in-tab-${p.id}`}>
				<ul className="lines">
					{p.lines.map((l) => (
						<li key={l.code}>
							<div className="code">
								<code>{l.code}</code>
								<CopyButton
									text={l.code}
									lang={lang}
									label={l.title}
									iconOnly
								/>
							</div>
							<div>
								<b>{l.title}</b>
								<span className="w">{l.note}</span>
							</div>
						</li>
					))}
				</ul>
			</div>
			<a className="link tabs-doc-m" href={p.doc}>
				{t.docs}
				<ArrowRightIcon size={16} aria-hidden />
			</a>
		</>
	);
}
