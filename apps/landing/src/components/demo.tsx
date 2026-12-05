"use client";

import { type ReactNode, useId, useRef, useState } from "react";
import type { Copy, Lang } from "@/i18n";
import { celebrate } from "@/lib/moments";
import { Face, Pill } from "./dashboard";
import {
	ClickIcon,
	DuplicateIcon,
	HistoryIcon,
	IdeaIcon,
	NetworkIcon,
	TerminalIcon,
} from "./icons";
import { WIcon, WLauncher, WPanel, widgetWords } from "./widget-ui";

/**
 * Try it: the widget's form on a pretend shop, and the Triage beside it.
 * Sending adds the report at the top of the Triage. Nothing leaves the
 * browser: no request is made.
 */
const T = {
	en: {
		section: "Demo",
		kick: "Demo",
		title: "Report a bug on this shop. Watch it arrive.",
		lead: "The widget on a pretend shop, and the Triage next to it. Nothing is sent: it all stays in your browser.",
		shop: "A pretend shop, Lune",
		nav: ["Lamps", "Pendants", "Cart (2)"],
		cart: "Your cart",
		items: [
			["Brass table lamp", "€59.00"],
			["E27 bulb, warm", "€25.00"],
		],
		total: "Total",
		toPay: "To pay",
		amount: "€84.00",
		pay: "Pay €84.00",
		failed: "Payment failed. Try again.",
		message: "Payment fails when I click “Pay”. The button spins forever.",
		triage: "Triage",
		now: "now",
		rows: [
			{
				t: "CSV export is empty on Safari",
				who: "Hugo Petit",
				at: "2 h",
				pill: ["acc", "dup", "Duplicate of #12?"],
			},
			{
				t: "Duplicate an order",
				who: "Nadia Benali",
				at: "yesterday",
				pill: ["neu", "idea", "Idea"],
			},
			{
				t: "Lamp filter ignores the bulb type",
				who: "Léo Martin",
				at: "2 d",
				pill: ["neg", "history", "Regressed in 1.4.2"],
			},
		],
		you: "You",
		oneError: "1 error",
		oneFailed: "1 failed request",
		idea: "Idea",
		arrived: "Your report arrived in Triage.",
	},
	fr: {
		section: "La démo",
		kick: "La démo",
		title: "Signalez un bug sur cette boutique. Regardez-le arriver.",
		lead: "Le widget sur une boutique pour de faux, et le Triage à côté. Rien n’est envoyé : tout reste dans votre navigateur.",
		shop: "Une boutique pour de faux, Lune",
		nav: ["Lampes", "Suspensions", "Panier (2)"],
		cart: "Votre panier",
		items: [
			["Lampe de table laiton", "59,00 €"],
			["Ampoule E27, chaude", "25,00 €"],
		],
		total: "Total",
		toPay: "À payer",
		amount: "84,00 €",
		pay: "Payer 84,00 €",
		failed: "Le paiement a échoué. Réessayez.",
		message:
			"Le paiement échoue quand je clique sur « Payer ». Le bouton tourne sans fin.",
		triage: "Triage",
		now: "à l’instant",
		rows: [
			{
				t: "L’export CSV est vide sur Safari",
				who: "Hugo Petit",
				at: "2 h",
				pill: ["acc", "dup", "Doublon de #12 ?"],
			},
			{
				t: "Pouvoir dupliquer une commande",
				who: "Nadia Benali",
				at: "hier",
				pill: ["neu", "idea", "Idée"],
			},
			{
				t: "Le filtre ignore le culot des lampes",
				who: "Léo Martin",
				at: "2 j",
				pill: ["neg", "history", "Régression · 1.4.2"],
			},
		],
		you: "Vous",
		oneError: "1 erreur",
		oneFailed: "1 requête échouée",
		idea: "Idée",
		arrived: "Votre signalement est arrivé dans le Triage.",
	},
} satisfies Copy<unknown>;

const PILL_ICON: Record<string, ReactNode> = {
	dup: <DuplicateIcon size={12} aria-hidden />,
	idea: <IdeaIcon size={12} aria-hidden />,
	history: <HistoryIcon size={12} aria-hidden />,
};

type Sent = {
	id: number;
	message: string;
	type: "bug" | "feature";
	email: string;
};

function Shop({ t }: { t: (typeof T)[Lang] }) {
	return (
		<div className="site" aria-hidden="true" inert>
			<div className="s-head">
				<b>Lune</b>
				<span>{t.nav[0]}</span>
				<span>{t.nav[1]}</span>
				<span className="s-cart">{t.nav[2]}</span>
			</div>
			<div className="s-main">
				<div className="s-card">
					<b className="s-h">{t.cart}</b>
					{t.items.map(([name, price]) => (
						<div className="s-line" key={name}>
							<span className="s-ph s-thumb" />
							<span>{name}</span>
							<b>{price}</b>
						</div>
					))}
					<span className="s-ph s-bar" />
				</div>
				<div className="s-card s-pay">
					<b>{t.total}</b>
					<div className="s-sum">
						<span>{t.toPay}</span>
						<span>{t.amount}</span>
					</div>
					<span className="s-btn">{t.pay}</span>
					<span className="s-err">{t.failed}</span>
				</div>
			</div>
		</div>
	);
}

export function Demo({ lang }: { lang: Lang }) {
	const t = T[lang];
	const w = widgetWords(lang);
	const id = useId();
	const [open, setOpen] = useState(true);
	const [type, setType] = useState<"bug" | "feature">("bug");
	const [message, setMessage] = useState(t.message);
	const [email, setEmail] = useState("");
	const [shot, setShot] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [phase, setPhase] = useState<"form" | "sending" | "sent">("form");
	const [sent, setSent] = useState<Sent[]>([]);
	const okRef = useRef<HTMLSpanElement>(null);

	const send = () => {
		if (!message.trim()) {
			setError(w.emptyMessage);
			return;
		}
		if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
			setError(w.invalidEmail);
			return;
		}
		setError(null);
		setPhase("sending");
		// The time a real report takes to leave; nothing is sent here.
		setTimeout(() => {
			setSent((s) => [
				{ id: Date.now(), message: message.trim(), type, email: email.trim() },
				...s,
			]);
			setPhase("sent");
			requestAnimationFrame(() => celebrate("sent", okRef.current));
		}, 500);
	};

	const reset = () => {
		setPhase("form");
		setMessage("");
		setShot(true);
		setType("bug");
	};

	const last = sent[0];

	return (
		<>
			<span className="kick">
				<ClickIcon size={18} aria-hidden />
				{t.kick}
			</span>
			<h2 className="h2" id={`${id}-title`}>
				{t.title}
			</h2>
			<p className="lead">{t.lead}</p>
			<div className="demo">
				<section className="demo-shop" aria-label={t.shop}>
					<Shop t={t} />
					<div className="wg">
						{open && (
							<WPanel
								title={w.title}
								closeLabel={w.close}
								onClose={() => setOpen(false)}
							>
								{phase === "sent" && last ? (
									<div className="w-success" aria-live="polite">
										<span className="w-okc" ref={okRef}>
											<WIcon name="check" size={28} />
										</span>
										<p className="w-success-h">{w.success}</p>
										<p className="w-muted">
											{last.email
												? w.successReplyEmail.replace("{email}", last.email)
												: w.successReply}
										</p>
										<button
											type="button"
											className="w-btn w-btn-soft"
											onClick={reset}
										>
											{w.newReport}
										</button>
									</div>
								) : (
									<>
										{/* biome-ignore lint/a11y/useSemanticElements: the widget's own segmented switch */}
										<div
											className="w-seg"
											role="group"
											aria-label={w.typeGroup}
										>
											<button
												type="button"
												aria-pressed={type === "bug"}
												onClick={() => setType("bug")}
											>
												<WIcon name="bug" size={17} />
												{w.bug}
											</button>
											<button
												type="button"
												aria-pressed={type === "feature"}
												onClick={() => setType("feature")}
											>
												<WIcon name="idea" size={17} />
												{w.feature}
											</button>
										</div>
										<div>
											<label className="w-label" htmlFor={`${id}-msg`}>
												{type === "bug"
													? w.messageLabelBug
													: w.messageLabelFeature}
											</label>
											<textarea
												id={`${id}-msg`}
												className="w-field"
												rows={3}
												value={message}
												placeholder={
													type === "bug"
														? w.placeholderBug
														: w.placeholderFeature
												}
												onChange={(e) => setMessage(e.target.value)}
											/>
										</div>
										{shot ? (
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
												<button
													type="button"
													className="w-ghost w-danger"
													onClick={() => setShot(false)}
												>
													<WIcon name="trash" size={15} />
													{w.removeShot}
												</button>
											</div>
										) : (
											<button
												type="button"
												className="w-cap"
												onClick={() => setShot(true)}
											>
												<WIcon name="camera" />
												{w.capture}
											</button>
										)}
										<div>
											<label className="w-label" htmlFor={`${id}-email`}>
												{w.emailLabel}{" "}
												<span className="w-muted">{w.emailHint}</span>
											</label>
											<input
												id={`${id}-email`}
												className="w-field"
												type="email"
												autoComplete="off"
												value={email}
												placeholder={w.emailPlaceholder}
												onChange={(e) => setEmail(e.target.value)}
											/>
										</div>
										<p className="w-hint">{w.attached}</p>
										{error && (
											<p className="w-err" role="alert">
												{error}
											</p>
										)}
										<button
											type="button"
											className="w-btn"
											onClick={send}
											disabled={phase === "sending"}
										>
											{phase === "sending" ? (
												<>
													<span className="w-spin" aria-hidden="true" />
													{w.sending}
												</>
											) : (
												w.send
											)}
										</button>
									</>
								)}
							</WPanel>
						)}
						<WLauncher open={open} words={w} onClick={() => setOpen(!open)} />
					</div>
				</section>
				<div className="card tri">
					<h3>
						{t.triage}
						<span className="num mut">{t.rows.length + sent.length}</span>
					</h3>
					<ul aria-live="polite">
						{sent.map((s, i) => (
							<li key={s.id} className={i === 0 ? "new" : undefined}>
								<Face name={t.you} />
								<span className="t">{s.message}</span>
								<span className="at">{t.now}</span>
								<span className="s">
									{s.type === "bug" ? (
										<>
											<Pill
												tone="neg"
												icon={<TerminalIcon size={12} aria-hidden />}
											>
												{t.oneError}
											</Pill>
											<Pill
												tone="neg"
												icon={<NetworkIcon size={12} aria-hidden />}
											>
												{t.oneFailed}
											</Pill>
										</>
									) : (
										<Pill tone="neu" icon={<IdeaIcon size={12} aria-hidden />}>
											{t.idea}
										</Pill>
									)}
								</span>
							</li>
						))}
						{t.rows.map((r) => (
							<li key={r.t}>
								<Face name={r.who} />
								<span className="t">{r.t}</span>
								<span className="at">{r.at}</span>
								<span className="s">
									<Pill
										tone={r.pill[0] as "acc" | "neu" | "neg"}
										icon={PILL_ICON[r.pill[1]]}
									>
										{r.pill[2]}
									</Pill>
								</span>
							</li>
						))}
					</ul>
					{sent.length > 0 && <p className="sr-only">{t.arrived}</p>}
				</div>
			</div>
		</>
	);
}
