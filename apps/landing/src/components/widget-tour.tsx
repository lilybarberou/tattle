"use client";

import type { ReactNode } from "react";
import type { Copy, Lang } from "@/i18n";
import { readingTime } from "@/lib/auto-advance";
import { useAutoAdvance } from "@/lib/use-auto-advance";
import { AutoTime, AutoToggle } from "./auto-controls";
import { ArrowRightIcon, BackIcon, BubbleIcon, VoteIcon } from "./icons";
import { type MineItem, WIcon, WMine, WPanel, widgetWords } from "./widget-ui";

/**
 * The widget, as the people who report see it: six steps in a list, the
 * panel of the current one beside it, true size. Once on screen, the steps
 * advance on their own, each long enough to read it (6 s at least), and
 * start again after the last; a mouse moving over them or the keyboard
 * focus inside holds them. A step or an arrow chosen by hand stops them; the
 * play button starts them again. Under reduced motion they wait for that
 * button.
 */
const T = {
	en: {
		section: "The widget",
		kick: "For the people who report",
		steps: [
			"The form",
			"Annotate",
			"Sent",
			"My reports",
			"The conversation",
			"Public ideas",
		],
		text: [
			[
				"Two clicks, without leaving the app",
				"One script tag. The widget lives in a Shadow DOM, takes your colours and never touches your styles.",
			],
			[
				"Circle, point, hide",
				"The person shows the problem on their own page, and hides what is private before it leaves.",
			],
			[
				"Nothing else to fill in",
				"The steps, the console, the network, the device, the app’s version and the signed-in account leave with the message.",
			],
			[
				"Each person follows their reports",
				"Received, Planned, In progress, Fixed: in the widget, in their words, without an account. A reply from the team shows up here and by email.",
			],
			[
				"Someone answers",
				"The team’s replies arrive in the widget and by email. Internal comments stay between you.",
			],
			[
				"Ideas, voted in public",
				"A public page to vote and suggest. People who voted with their email hear when it ships.",
			],
		],
		steplist: "Steps of the widget",
		prev: "Previous step",
		next: "Next step",
		of: (i: number, n: number) => `${i} of ${n}`,
		pause: "Pause the tour",
		play: "Play the tour",
		message: "Payment fails when I click “Pay”. The button spins forever.",
		email: "marie@lune.example",
		mine: [
			{
				title: "Payment fails when I click “Pay”",
				status: "Fixed",
				tone: "acc",
				reply: true,
				meta: "New reply from the team · 5 min ago",
			},
			{
				title: "CSV export is empty on Safari",
				status: "In progress",
				meta: "Bug · 5 days ago",
			},
			{
				title: "Duplicate an order",
				status: "Planned",
				meta: "Idea · 3 weeks ago",
			},
			{
				title: "Filter lamps by bulb type",
				status: "Received",
				meta: "Idea · yesterday",
			},
		] as MineItem[],
		thread: "Payment fails when I click “Pay”",
		msgs: [
			[
				"You · Monday 14:02",
				"Payment fails when I click “Pay”. The button spins forever.",
			],
			[
				"Team · Tuesday 10:41",
				"Fixed in 1.4.3, thanks for the screenshot. Your cart is still there.",
			],
			["You · Tuesday 11:15", "Order placed, thank you."],
		],
		ideas: "Lune · ideas",
		suggest: "Suggest an idea",
		votes: [
			["Duplicate an order", 48, "Planned", true],
			["Pay in three instalments", 31, "", false],
			["Back-in-stock alert", 17, "In progress", false],
			["Filter lamps by bulb type", 12, "", false],
		] as [string, number, string, boolean][],
		voted: "Voted",
	},
	fr: {
		section: "Le widget",
		kick: "Côté utilisateur",
		steps: [
			"Le formulaire",
			"Annoter",
			"Envoyé",
			"Mes signalements",
			"La conversation",
			"Les idées publiques",
		],
		text: [
			[
				"Deux clics, sans quitter l’app",
				"Une balise script. Le widget vit dans un Shadow DOM, prend vos couleurs et ne touche jamais à vos styles.",
			],
			[
				"Entourer, flécher, masquer",
				"La personne montre le problème sur sa propre page, et masque ce qui est privé avant l’envoi.",
			],
			[
				"Rien d’autre à remplir",
				"Les étapes, la console, le réseau, l’appareil, la version de l’app et le compte connecté partent avec le message.",
			],
			[
				"Chacun suit ce qu’il a envoyé",
				"Reçu, Prévu, En cours, Corrigé : dans le widget, dans ses mots, sans compte. Une réponse de l’équipe arrive ici et par e-mail.",
			],
			[
				"On lui répond",
				"Les réponses de l’équipe arrivent dans le widget et par e-mail. Les commentaires internes restent entre vous.",
			],
			[
				"Les idées, votées en public",
				"Une page publique pour voter et proposer. Qui a voté avec son e-mail est prévenu à la livraison.",
			],
		],
		steplist: "Les étapes du widget",
		prev: "Étape précédente",
		next: "Étape suivante",
		of: (i: number, n: number) => `${i} sur ${n}`,
		pause: "Mettre la visite en pause",
		play: "Faire défiler la visite",
		message:
			"Le paiement échoue quand je clique sur « Payer ». Le bouton tourne sans fin.",
		email: "marie@lune.example",
		mine: [
			{
				title: "Le paiement échoue quand je clique sur « Payer »",
				status: "Corrigé",
				tone: "acc",
				reply: true,
				meta: "Nouvelle réponse de l’équipe · il y a 5 min",
			},
			{
				title: "L’export CSV est vide sur Safari",
				status: "En cours",
				meta: "Bug · il y a 5 jours",
			},
			{
				title: "Pouvoir dupliquer une commande",
				status: "Prévu",
				meta: "Idée · il y a 3 semaines",
			},
			{
				title: "Filtrer les lampes par culot",
				status: "Reçu",
				meta: "Idée · hier",
			},
		] as MineItem[],
		thread: "Le paiement échoue quand je clique sur « Payer »",
		msgs: [
			[
				"Vous · lundi 14:02",
				"Le paiement échoue quand je clique sur « Payer ». Le bouton tourne sans fin.",
			],
			[
				"L’équipe · mardi 10:41",
				"Corrigé dans la 1.4.3, merci pour la capture. Votre panier vous attend.",
			],
			["Vous · mardi 11:15", "Commande passée, merci."],
		],
		ideas: "Lune · idées",
		suggest: "Proposer une idée",
		votes: [
			["Pouvoir dupliquer une commande", 48, "Prévu", true],
			["Payer en trois fois", 31, "", false],
			["Alerte de retour en stock", 17, "En cours", false],
			["Filtrer les lampes par culot", 12, "", false],
		] as [string, number, string, boolean][],
		voted: "Voté",
	},
} satisfies Copy<unknown>;

const TOOLS = [
	["rect", "toolRect"],
	["ellipse", "toolEllipse"],
	["arrow", "toolArrow"],
	["pen", "toolPen"],
	["blur", "toolBlur"],
] as const;

function panel(i: number, lang: Lang): ReactNode {
	const t = T[lang];
	const w = widgetWords(lang);
	switch (i) {
		case 0:
			return (
				<WPanel title={w.title} closeLabel={w.close}>
					<div className="w-seg">
						<span className="on">
							<WIcon name="bug" size={17} />
							{w.bug}
						</span>
						<span>
							<WIcon name="idea" size={17} />
							{w.feature}
						</span>
					</div>
					<div>
						<p className="w-label">{w.messageLabelBug}</p>
						<p className="w-field w-area">{t.message}</p>
					</div>
					<div className="w-shot">
						<div className="w-thumb">
							{/* biome-ignore lint/performance/noImgElement: static export, no image optimiser */}
							<img
								src="/media/shot-annotated-416.webp"
								alt={w.screenshotAlt}
								width={784}
								height={478}
								loading="lazy"
								decoding="async"
							/>
						</div>
						<span className="w-shot-actions">
							<span className="w-ghost">
								<WIcon name="edit" size={15} />
								{w.editShot}
							</span>
							<span className="w-ghost w-danger">
								<WIcon name="trash" size={15} />
								{w.removeShot}
							</span>
						</span>
					</div>
					<div>
						<p className="w-label">
							{w.emailLabel} <span className="w-muted">{w.emailHint}</span>
						</p>
						<p className="w-field">{t.email}</p>
					</div>
					<p className="w-hint">{w.attached}</p>
					<span className="w-btn">{w.send}</span>
				</WPanel>
			);
		case 1:
			return (
				<div className="w-editor">
					{/* biome-ignore lint/performance/noImgElement: static export, no image optimiser */}
					<img
						src="/media/shot-annotated.webp"
						alt={w.editorLabel}
						width={784}
						height={478}
						loading="lazy"
						decoding="async"
					/>
					<p className="w-editor-hint">{w.annotateHint}</p>
					<div className="w-toolbar">
						{TOOLS.map(([icon, label], n) => (
							<span
								key={icon}
								className={n === 1 ? "w-tool on" : "w-tool"}
								title={w[label]}
							>
								<WIcon name={icon} />
							</span>
						))}
						<span className="w-sep" />
						<span className="w-tool" title={w.undo}>
							<WIcon name="undo" />
						</span>
						<span className="w-tbtn">{w.cancel}</span>
						<span className="w-tbtn w-tbtn-main">{w.done}</span>
					</div>
				</div>
			);
		case 2:
			return (
				<WPanel title={w.title} closeLabel={w.close}>
					<div className="w-success">
						<span className="w-okc">
							<WIcon name="check" size={28} />
						</span>
						<p className="w-success-h">{w.success}</p>
						<p className="w-muted">
							{w.successReplyEmail.replace("{email}", t.email)}
						</p>
						<div className="w-row">
							<span className="w-btn w-btn-soft">{w.close}</span>
							<span className="w-btn">
								<WIcon name="chat" size={16} />
								{w.myReports}
							</span>
						</div>
					</div>
				</WPanel>
			);
		case 3:
			return (
				<WPanel
					title={w.myReports}
					back
					closeLabel={w.close}
					backLabel={w.back}
				>
					<WMine items={t.mine} />
					<span className="w-btn w-btn-soft">
						<WIcon name="plus" size={16} />
						{w.newReport}
					</span>
				</WPanel>
			);
		case 4:
			return (
				<WPanel title={t.thread} back closeLabel={w.close} backLabel={w.back}>
					<div className="w-thread">
						{t.msgs.map(([meta, text], n) => (
							<div key={meta} className={n === 1 ? "w-msg" : "w-msg mine"}>
								<p className="w-meta">{meta}</p>
								<p>{text}</p>
							</div>
						))}
					</div>
					<div>
						<p className="w-label">{w.replyLabel}</p>
						<p className="w-field w-reply">
							<span className="w-muted">{w.replyPlaceholder}</span>
							<WIcon name="send" size={18} />
						</p>
					</div>
				</WPanel>
			);
		default:
			return (
				<div className="portal">
					<div className="portal-head">
						<p className="portal-title">{t.ideas}</p>
						<span className="btn sm">{t.suggest}</span>
					</div>
					<ul>
						{t.votes.map(([title, n, status, voted]) => (
							<li key={title}>
								<span
									className={voted ? "vote on" : "vote"}
									title={voted ? t.voted : undefined}
								>
									<VoteIcon size={12} aria-hidden />
									<span className="num">{n}</span>
								</span>
								<span className="portal-t">{title}</span>
								{status && <span className="mut">{status}</span>}
							</li>
						))}
					</ul>
				</div>
			);
	}
}

export function WidgetTour({ lang }: { lang: Lang }) {
	const t = T[lang];
	const count = t.steps.length;
	const steps = useAutoAdvance<HTMLDivElement>({
		count,
		duration: (n) => readingTime(t.text[n].join(" "), 6000),
	});
	const i = steps.index;
	const [title, text] = t.text[i];
	return (
		<div className="tour" ref={steps.ref}>
			<div>
				<span className="kick">
					<BubbleIcon size={18} aria-hidden />
					{t.kick}
				</span>
				{/* Announced when the visitor moves, not every few seconds. */}
				<h2 className="h2" aria-live={steps.auto ? "off" : "polite"}>
					{title}
				</h2>
				<p className="tour-text">{text}</p>
				<ol className="tour-steps" aria-label={t.steplist}>
					{t.steps.map((s, n) => (
						<li key={s}>
							<button
								type="button"
								aria-current={n === i ? "step" : undefined}
								onClick={() => steps.go(n)}
							>
								<span className="n num" aria-hidden="true">
									{n + 1}
								</span>
								{s}
								{n === i && steps.auto && (
									<AutoTime
										key={steps.epoch}
										duration={steps.duration}
										running={steps.running}
									/>
								)}
							</button>
						</li>
					))}
				</ol>
			</div>
			<div>
				<div className={i === 1 ? "tour-stage wide" : "tour-stage"}>
					<div className="wg">{panel(i, lang)}</div>
				</div>
				<div className="tour-arrows">
					<button
						type="button"
						className="ib bordered"
						aria-label={t.prev}
						disabled={i === 0}
						onClick={() => steps.go(i - 1)}
					>
						<BackIcon size={16} aria-hidden />
					</button>
					<button
						type="button"
						className="ib bordered"
						aria-label={t.next}
						disabled={i === count - 1}
						onClick={() => steps.go(i + 1)}
					>
						<ArrowRightIcon size={16} aria-hidden />
					</button>
					<span className="num">{t.of(i + 1, count)}</span>
					<AutoToggle
						auto={steps.auto}
						onToggle={steps.toggle}
						pause={t.pause}
						play={t.play}
					/>
				</div>
			</div>
		</div>
	);
}
