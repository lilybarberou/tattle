"use client";

import {
	type ReactNode,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import type { Copy, Lang } from "@/i18n";

/**
 * The widget, as the people who report see it: a row of true-size panels in
 * the widget's light theme. The centred one is lit and live; the text beside
 * it changes with it. Swipe, drag, scroll sideways or use the arrows.
 */

const Close = () => (
	<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
		<path
			d="M4 4l8 8M12 4l-8 8"
			stroke="currentColor"
			strokeWidth="1.6"
			strokeLinecap="round"
		/>
	</svg>
);

function WidgetHead({ title, back }: { title: string; back?: boolean }) {
	return (
		<div className="w-head">
			{back && (
				<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
					<path
						d="M10 3L5 8l5 5"
						fill="none"
						stroke="currentColor"
						strokeWidth="1.6"
						strokeLinecap="round"
					/>
				</svg>
			)}
			<strong>{title}</strong>
			<Close />
		</div>
	);
}

const W = {
	en: {
		tools: ["Rectangle", "Circle", "Arrow", "Pen", "Blur"],
		send: "Send feedback",
		button: "Send",
		bug: "Report a bug",
		idea: "Suggest an idea",
		what: "What went wrong?",
		message: "Payment fails when I click “Pay”. The button spins forever.",
		shotAlt: "Annotated screenshot of the shop's cart",
		edit: "Edit",
		remove: "Remove",
		email: "Your email (optional)",
		canvasAlt: "The Lune shop's cart, the payment error circled in red",
		undo: "Undo",
		finish: "Done",
		pageAlt:
			"The Lune shop after the failed payment, with the widget's button bottom right",
		thanks: "Thanks! Got it.",
		evidence: "4 steps · 1 error · 1 failed request",
		mine: "My reports",
		items: [
			["Payment fails when I click “Pay”", "Bug · 2 days ago", "Fixed"],
			["CSV export is empty on Safari", "Bug · 5 days ago", "In progress"],
			["Duplicate an order", "Idea · 3 weeks ago", "Planned"],
			["Filter lamps by bulb type", "Idea · yesterday", "Received"],
		],
		thread: "Payment fails…",
		msgs: [
			[
				"You · Monday 14:02",
				"Payment fails when I click “Pay”. The button spins forever.",
			],
			[
				"The team · Tuesday 10:41",
				"Fixed in 1.4.3, thanks for the screenshot! Your cart is waiting for you.",
			],
			["You · Tuesday 11:15", "Order placed, thanks."],
		],
		reply: "Write to the team…",
		ideas: "Lune · ideas",
		suggest: "Suggest an idea",
		votes: [
			["Duplicate an order", 48, "Planned", true],
			["Pay in three instalments", 31, "", false],
			["Filter lamps by bulb type", 22, "", false],
			["Back-in-stock alert", 17, "In progress", false],
		],
		panels: [
			[
				"Two clicks, without leaving the app",
				"The button fits in a <script> tag of about 27 KB, isolated in a Shadow DOM: it does not touch your styles.",
			],
			[
				"Circle, point, blur",
				"The user shows the problem on their own page and blurs what is private before sending.",
			],
			[
				"Nothing else to fill in",
				"The steps, the console, the network, the device, the app's version and the signed-in account leave with the message.",
			],
			[
				"Follow-up, in their words",
				"Received, Planned, In progress, Fixed: each person follows what they sent from the widget, without creating an account.",
			],
			[
				"Someone answers",
				"Your replies arrive in the widget and by email. Internal comments stay between you.",
			],
			[
				"Ideas, voted in public",
				"A public page to vote and suggest. People who voted with their email hear when it ships.",
			],
		],
		section: "The widget",
		sr: "The widget, for the people who report: ",
		prev: "Previous panel",
		next: "Next panel",
		of: (i: number, n: number) => `${i} of ${n}`,
	},
	fr: {
		tools: ["Rectangle", "Cercle", "Flèche", "Crayon", "Flouter"],
		send: "Envoyer un retour",
		button: "Envoyer",
		bug: "Signaler un bug",
		idea: "Suggérer une idée",
		what: "Que s'est-il passé ?",
		message:
			"Le paiement échoue quand je clique sur « Payer ». Le bouton tourne sans fin.",
		shotAlt: "Capture annotée du panier de la boutique",
		edit: "Modifier",
		remove: "Supprimer",
		email: "Votre e-mail (facultatif)",
		canvasAlt:
			"Le panier de la boutique Lune, l'erreur de paiement entourée en rouge",
		undo: "Annuler",
		finish: "Terminer",
		pageAlt:
			"La boutique Lune après l'échec du paiement, avec le bouton du widget en bas à droite",
		thanks: "Merci ! C'est bien reçu.",
		evidence: "4 étapes · 1 erreur · 1 requête en échec",
		mine: "Mes signalements",
		items: [
			[
				"Le paiement échoue quand je clique sur « Payer »",
				"Bug · il y a 2 jours",
				"Corrigé",
			],
			["L'export CSV est vide sur Safari", "Bug · il y a 5 jours", "En cours"],
			["Pouvoir dupliquer une commande", "Idée · il y a 3 semaines", "Prévu"],
			["Filtrer les lampes par culot", "Idée · hier", "Reçu"],
		],
		thread: "Le paiement échoue…",
		msgs: [
			[
				"Vous · lundi 14:02",
				"Le paiement échoue quand je clique sur « Payer ». Le bouton tourne sans fin.",
			],
			[
				"L'équipe · mardi 10:41",
				"Corrigé dans la 1.4.3, merci pour la capture ! Votre panier vous attend.",
			],
			["Vous · mardi 11:15", "Commande passée, merci."],
		],
		reply: "Écrire à l'équipe…",
		ideas: "Lune · idées",
		suggest: "Proposer une idée",
		votes: [
			["Pouvoir dupliquer une commande", 48, "Prévu", true],
			["Payer en trois fois", 31, "", false],
			["Filtrer les lampes par culot", 22, "", false],
			["Recevoir une alerte de retour en stock", 17, "En cours", false],
		],
		panels: [
			[
				"Deux clics, sans quitter l'app",
				"Le bouton tient dans une balise <script> d'environ 27 Ko, isolé dans un Shadow DOM : il ne touche pas à vos styles.",
			],
			[
				"Entourer, flécher, flouter",
				"L'utilisateur montre le problème sur sa propre page et floute ce qui est privé avant l'envoi.",
			],
			[
				"Rien d'autre à remplir",
				"Les étapes, la console, le réseau, l'appareil, la version de l'app et le compte connecté partent avec le message.",
			],
			[
				"Le suivi, dans ses mots",
				"Reçu, Prévu, En cours, Corrigé : chacun suit ce qu'il a envoyé depuis le widget, sans créer de compte.",
			],
			[
				"On lui répond",
				"Vos réponses arrivent dans le widget et par e-mail. Les commentaires internes restent entre vous.",
			],
			[
				"Les idées, votées en public",
				"Une page publique où l'on vote et propose. Ceux qui ont voté avec leur e-mail sont prévenus quand c'est livré.",
			],
		],
		section: "Le widget",
		sr: "Le widget, côté utilisateur : ",
		prev: "Panneau précédent",
		next: "Panneau suivant",
		of: (i: number, n: number) => `${i} sur ${n}`,
	},
} satisfies Copy<unknown>;
type Words = (typeof W)[Lang];
const COUNT = W.en.panels.length;

const TOOLS = [
	{ name: "Rectangle", d: "M3 4h10v8H3z" },
	{ name: "Cercle", d: "M8 3.5a5 4.5 0 1 0 0.01 0z" },
	{ name: "Flèche", d: "M3 13L13 3M7 3h6v6" },
	{ name: "Crayon", d: "M3 13l1-3 7-7 2 2-7 7z" },
	{ name: "Flouter", d: "M3 3h4v4H3zM9 9h4v4H9zM9 3h4v4H9zM3 9h4v4H3z" },
];

type Panel = { id: string; name: string; text: string; ui: ReactNode };

const panels = (w: Words): Panel[] => [
	{
		id: "form",
		name: w.panels[0][0],
		text: w.panels[0][1],
		ui: (
			<div className="w">
				<WidgetHead title={w.send} />
				<div className="w-seg">
					<span aria-current="true">{w.bug}</span>
					<span>{w.idea}</span>
				</div>
				<p className="w-label">{w.what}</p>
				<p className="w-area">{w.message}</p>
				<div className="w-shot">
					{/* biome-ignore lint/performance/noImgElement: static export, no image optimiser */}
					<img
						src="/media/shot-annotated.jpg"
						alt={w.shotAlt}
						width="784"
						height="478"
						loading="lazy"
					/>
					<span>{w.edit}</span>
					<span>{w.remove}</span>
				</div>
				<p className="w-label">{w.email}</p>
				<p className="w-input">marie@lune.example</p>
				<span className="w-send">{w.button}</span>
			</div>
		),
	},
	{
		id: "annotate",
		name: w.panels[1][0],
		text: w.panels[1][1],
		ui: (
			<div className="w w-wide">
				<div className="w-canvas">
					{/* biome-ignore lint/performance/noImgElement: static export, no image optimiser */}
					<img
						src="/media/shot-annotated.jpg"
						alt={w.canvasAlt}
						width="784"
						height="478"
						loading="lazy"
					/>
				</div>
				<div className="w-tools">
					{TOOLS.map((t, i) => {
						const name = w.tools[i];
						return (
							<span
								key={t.d}
								className={i === 0 ? "is-on" : undefined}
								title={name}
							>
								<svg
									viewBox="0 0 16 16"
									width="16"
									height="16"
									aria-label={name}
								>
									<path
										d={t.d}
										fill="none"
										stroke="currentColor"
										strokeWidth="1.5"
										strokeLinejoin="round"
									/>
								</svg>
							</span>
						);
					})}
					<span className="w-tool-text">{w.undo}</span>
					<span className="w-tool-text w-tool-done">{w.finish}</span>
				</div>
			</div>
		),
	},
	{
		id: "sent",
		name: w.panels[2][0],
		text: w.panels[2][1],
		ui: (
			<div className="w w-wide w-page">
				{/* biome-ignore lint/performance/noImgElement: static export, no image optimiser */}
				<img
					src="/media/shop-error.jpg"
					alt={w.pageAlt}
					width="1088"
					height="660"
					loading="lazy"
				/>
				<div className="w-toast">
					<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
						<circle cx="10" cy="10" r="9" fill="var(--w-accent-soft)" />
						<path
							d="M6 10.5l2.5 2.5L14 7.5"
							fill="none"
							stroke="var(--w-accent)"
							strokeWidth="1.8"
							strokeLinecap="round"
						/>
					</svg>
					<div>
						<strong>{w.thanks}</strong>
						<span>{w.evidence}</span>
					</div>
				</div>
			</div>
		),
	},
	{
		id: "mine",
		name: w.panels[3][0],
		text: w.panels[3][1],
		ui: (
			<div className="w">
				<WidgetHead title={w.mine} back />
				<ul className="w-list">
					{w.items.map(([title, meta, status], i) => (
						<li key={title}>
							<span>
								<strong>{title}</strong>
								<small>{meta}</small>
							</span>
							<em data-tone={["done", "progress", "planned", undefined][i]}>
								{status}
							</em>
						</li>
					))}
				</ul>
			</div>
		),
	},
	{
		id: "thread",
		name: w.panels[4][0],
		text: w.panels[4][1],
		ui: (
			<div className="w">
				<WidgetHead title={w.thread} back />
				<div className="w-thread">
					{w.msgs.map(([meta, text], i) => (
						<p key={meta} className={i === 1 ? "w-msg" : "w-msg w-msg-me"}>
							<small>{meta}</small>
							{text}
						</p>
					))}
				</div>
				<p className="w-input w-reply">{w.reply}</p>
			</div>
		),
	},
	{
		id: "portal",
		name: w.panels[5][0],
		text: w.panels[5][1],
		ui: (
			<div className="w">
				<div className="w-head">
					<strong>{w.ideas}</strong>
					<span className="w-small">{w.suggest}</span>
				</div>
				<ul className="w-votes">
					{w.votes.map(([t, n, s, voted]) => (
						<li key={String(t)}>
							<span className={voted ? "w-vote is-on" : "w-vote"}>
								<svg
									viewBox="0 0 12 12"
									width="12"
									height="12"
									aria-hidden="true"
								>
									<path d="M6 2.5L10 8H2z" fill="currentColor" />
								</svg>
								{n}
							</span>
							<span>
								<strong>{t}</strong>
								{s && <small>{s}</small>}
							</span>
						</li>
					))}
				</ul>
			</div>
		),
	},
];

export function Showcase({ lang }: { lang: Lang }) {
	const w = W[lang];
	const PANELS = panels(w);
	const row = useRef<HTMLDivElement>(null);
	const [active, setActive] = useState(0);

	const step = useCallback(() => {
		const el = row.current;
		const first = el?.children[0] as HTMLElement | undefined;
		const second = el?.children[1] as HTMLElement | undefined;
		if (!first || !second) return 1;
		return second.offsetLeft - first.offsetLeft;
	}, []);

	useEffect(() => {
		const el = row.current;
		if (!el) return;
		let frame = 0;
		const onScroll = () => {
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(() => {
				setActive(
					Math.max(0, Math.min(COUNT - 1, Math.round(el.scrollLeft / step()))),
				);
			});
		};
		el.addEventListener("scroll", onScroll, { passive: true });

		// Drag with a mouse; touch and trackpads scroll natively.
		let startX = 0;
		let startLeft = 0;
		let dragging = false;
		const down = (e: PointerEvent) => {
			if (e.pointerType !== "mouse") return;
			dragging = true;
			startX = e.clientX;
			startLeft = el.scrollLeft;
			el.classList.add("is-dragging");
		};
		const move = (e: PointerEvent) => {
			if (!dragging) return;
			el.scrollLeft = startLeft - (e.clientX - startX);
		};
		const up = () => {
			if (!dragging) return;
			dragging = false;
			el.classList.remove("is-dragging");
			const i = Math.round(el.scrollLeft / step());
			el.scrollTo({ left: i * step(), behavior: "smooth" });
		};
		el.addEventListener("pointerdown", down);
		window.addEventListener("pointermove", move);
		window.addEventListener("pointerup", up);
		return () => {
			el.removeEventListener("scroll", onScroll);
			el.removeEventListener("pointerdown", down);
			window.removeEventListener("pointermove", move);
			window.removeEventListener("pointerup", up);
		};
	}, [step]);

	const go = (i: number) => {
		const clamped = Math.max(0, Math.min(COUNT - 1, i));
		row.current?.scrollTo({ left: clamped * step(), behavior: "smooth" });
	};

	const panel = PANELS[active];

	return (
		<section
			className="sc"
			aria-labelledby="sc-title"
			data-step-section={w.section}
		>
			<div className="sc-row" ref={row}>
				{PANELS.map((p, i) => (
					<div
						key={p.id}
						className={i === active ? "sc-slot is-active" : "sc-slot"}
						inert={i !== active}
						aria-hidden={i !== active}
					>
						{p.ui}
					</div>
				))}
			</div>
			<div className="sc-text" aria-live="polite">
				<h2 id="sc-title" key={panel.id}>
					<span className="sr-only">{w.sr}</span>
					{panel.name}
				</h2>
				<p className="sc-desc">{panel.text}</p>
				<div className="sc-nav">
					<button
						type="button"
						onClick={() => go(active - 1)}
						disabled={active === 0}
						aria-label={w.prev}
					>
						<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
							<path
								d="M15 5l-7 7 7 7"
								fill="none"
								stroke="currentColor"
								strokeWidth="2.4"
							/>
						</svg>
					</button>
					<span>{w.of(active + 1, COUNT)}</span>
					<button
						type="button"
						onClick={() => go(active + 1)}
						disabled={active === COUNT - 1}
						aria-label={w.next}
					>
						<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
							<path
								d="M9 5l7 7-7 7"
								fill="none"
								stroke="currentColor"
								strokeWidth="2.4"
							/>
						</svg>
					</button>
				</div>
			</div>
		</section>
	);
}
