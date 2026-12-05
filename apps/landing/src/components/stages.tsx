"use client";

import { type ReactNode, useEffect, useRef } from "react";
import type { Copy, Lang } from "@/i18n";
import { readingTime } from "@/lib/auto-advance";
import { celebrate } from "@/lib/moments";
import { useAutoAdvance } from "@/lib/use-auto-advance";
import { AutoTime, AutoToggle } from "./auto-controls";
import { Face, type IssueState, Pill, Priority, State } from "./dashboard";
import {
	GitHubIcon,
	NetworkIcon,
	PackageIcon,
	PullRequestIcon,
	RouteIcon,
	TerminalIcon,
} from "./icons";

/**
 * From the report to the fix, as one issue moves through the dashboard.
 * Four named steps drive the clause on the left and the issue on the
 * right. Once on screen, they advance on their own (5 s at least, longer
 * when the words need it) and start again after the last; the mouse or the
 * keyboard focus inside holds them, a step chosen by hand stops them, the
 * play button starts them again. Done plays its big moment each time the
 * visitor reaches it by hand, and only once a visit when the steps advance
 * on their own.
 */
type Stage = {
	name: string;
	clause: [string, string];
	note: string;
	state: IssueState;
	urgent: boolean;
	who: { name: string; agent?: boolean } | null;
	pr: string | null;
	act: {
		who: string;
		what: string;
		at: string;
		agent?: boolean;
		quote?: string;
	}[];
};

const T = {
	en: {
		section: "From report to fix",
		kick: "From report to fix",
		steps: "Steps of the issue",
		pause: "Pause the steps",
		play: "Play the steps",
		title: "Payment fails when I click “Pay”.",
		error: "1 error",
		failed: "1 failed request",
		seen: "seen in 1.4.2",
		priority: "Priority",
		assignee: "Assignee",
		pr: "Pull request",
		none: "None",
		nobody: "Nobody",
		urgent: "Urgent",
		noPriority: "No priority",
		agent: "agent",
		stages: [
			{
				name: "Reported",
				clause: ["First, the report", "lands in Triage"],
				note: "With the screenshot, the four steps before the error, the POST /api/checkout request that failed with a 500, Chrome 131 on macOS and version 1.4.2.",
				state: "triage",
				urgent: false,
				who: null,
				pr: null,
				act: [
					{
						who: "Marie Dupont",
						what: "reported it from lune.example/cart",
						at: "14:02",
					},
				],
			},
			{
				name: "Triaged",
				clause: ["Then one key", "accepts it"],
				note: "A accepts, M merges with a duplicate, X declines. Priority and assignee are set before, from the keyboard.",
				state: "todo",
				urgent: true,
				who: { name: "Camille Laurent" },
				pr: null,
				act: [
					{
						who: "Marie Dupont",
						what: "reported it from lune.example/cart",
						at: "14:02",
					},
					{
						who: "Camille Laurent",
						what: "accepted it into Todo as Urgent",
						at: "14:09",
					},
				],
			},
			{
				name: "Assigned",
				clause: ["Next, the agent", "opens the pull request"],
				note: "Through MCP, the agent reads the report with get_report, finds the cause and links its pull request to the issue.",
				state: "in_review",
				urgent: true,
				who: { name: "Triage bot", agent: true },
				pr: "#318 Fix the cart total · open",
				act: [
					{
						who: "Camille Laurent",
						what: "assigned the triage bot",
						at: "14:10",
					},
					{
						who: "Triage bot",
						what: "commented",
						at: "14:16",
						agent: true,
						quote:
							"TypeError in checkout.ts:88: total is undefined once a promo code is removed. Fix in #318.",
					},
				],
			},
			{
				name: "Fixed",
				clause: ["Then the merge", "closes it"],
				note: "“Fixes Tattle #42” in the pull request: when it is merged, the issue is Done and Marie sees “Fixed” in her widget.",
				state: "done",
				urgent: true,
				who: { name: "Triage bot", agent: true },
				pr: "#318 Fix the cart total · merged",
				act: [
					{
						who: "Camille Laurent",
						what: "assigned the triage bot",
						at: "14:10",
					},
					{
						who: "Triage bot",
						what: "linked pull request #318",
						at: "14:31",
						agent: true,
					},
					{
						who: "GitHub",
						what: "moved it to Done when #318 was merged",
						at: "17:40",
					},
				],
			},
		] as Stage[],
	},
	fr: {
		section: "Du signalement au correctif",
		kick: "Du signalement au correctif",
		steps: "Les étapes du ticket",
		pause: "Mettre les étapes en pause",
		play: "Faire défiler les étapes",
		title: "Le paiement échoue quand je clique sur « Payer ».",
		error: "1 erreur",
		failed: "1 requête échouée",
		seen: "vu en 1.4.2",
		priority: "Priorité",
		assignee: "Assigné à",
		pr: "Pull request",
		none: "Aucune",
		nobody: "Personne",
		urgent: "Urgente",
		noPriority: "Sans priorité",
		agent: "agent",
		stages: [
			{
				name: "Signalé",
				clause: ["D’abord, le signalement", "arrive en Triage"],
				note: "Avec la capture, les quatre étapes avant l’erreur, la requête POST /api/checkout en 500, Chrome 131 sur macOS et la version 1.4.2.",
				state: "triage",
				urgent: false,
				who: null,
				pr: null,
				act: [
					{
						who: "Marie Dupont",
						what: "l’a signalé depuis lune.example/panier",
						at: "14:02",
					},
				],
			},
			{
				name: "Trié",
				clause: ["Puis une touche", "l’accepte"],
				note: "A accepte, M fusionne avec un doublon, X refuse. La priorité et l’assignation se règlent avant, au clavier.",
				state: "todo",
				urgent: true,
				who: { name: "Camille Laurent" },
				pr: null,
				act: [
					{
						who: "Marie Dupont",
						what: "l’a signalé depuis lune.example/panier",
						at: "14:02",
					},
					{
						who: "Camille Laurent",
						what: "l’a accepté dans À faire, en Urgente",
						at: "14:09",
					},
				],
			},
			{
				name: "Confié",
				clause: ["Ensuite, l’agent", "ouvre la pull request"],
				note: "Par MCP, l’agent lit le signalement avec get_report, trouve la cause et lie sa pull request au ticket.",
				state: "in_review",
				urgent: true,
				who: { name: "Agent de tri", agent: true },
				pr: "#318 Corriger le total du panier · ouverte",
				act: [
					{
						who: "Camille Laurent",
						what: "a confié le ticket à l’agent de tri",
						at: "14:10",
					},
					{
						who: "Agent de tri",
						what: "a commenté",
						at: "14:16",
						agent: true,
						quote:
							"TypeError dans checkout.ts:88 : total est undefined une fois le code promo retiré. Correctif dans #318.",
					},
				],
			},
			{
				name: "Corrigé",
				clause: ["Enfin, la fusion", "le termine"],
				note: "« Fixes Tattle #42 » dans la pull request : à la fusion, le ticket passe à Terminé et Marie voit « Corrigé » dans son widget.",
				state: "done",
				urgent: true,
				who: { name: "Agent de tri", agent: true },
				pr: "#318 Corriger le total du panier · fusionnée",
				act: [
					{
						who: "Camille Laurent",
						what: "a confié le ticket à l’agent de tri",
						at: "14:10",
					},
					{
						who: "Agent de tri",
						what: "a lié la pull request #318",
						at: "14:31",
						agent: true,
					},
					{
						who: "GitHub",
						what: "l’a terminé à la fusion de #318",
						at: "17:40",
					},
				],
			},
		] as Stage[],
	},
} satisfies Copy<unknown>;

function Who({ name, agent }: { name: string; agent?: boolean }): ReactNode {
	if (name === "GitHub") return <GitHubIcon size={18} aria-hidden />;
	return <Face name={name} size={18} agent={agent} />;
}

export function Stages({ lang }: { lang: Lang }) {
	const t = T[lang];
	const steps = useAutoAdvance<HTMLDivElement>({
		count: t.stages.length,
		duration: (n) =>
			readingTime(`${t.stages[n].clause.join(" ")} ${t.stages[n].note}`, 5000),
	});
	const i = steps.index;
	const s = t.stages[i];
	const state = useRef<HTMLSpanElement>(null);
	const last = t.stages.length - 1;
	const was = useRef(i);
	const celebrated = useRef(false);

	// Done before the visitor's eyes: the big moment on each arrival by
	// hand, once a visit when the steps go round on their own.
	useEffect(() => {
		const arrived = i === last && was.current !== last;
		was.current = i;
		if (!arrived) return;
		if (steps.cause === "auto" && celebrated.current) return;
		celebrated.current = celebrate("done", state.current);
	}, [i, last, steps.cause]);

	return (
		<div ref={steps.ref}>
			<span className="kick">
				<RouteIcon size={18} aria-hidden />
				{t.kick}
			</span>
			<div className="stages">
				<div>
					{/* Announced when the visitor moves, not every few seconds. */}
					<h2 className="clause" aria-live={steps.auto ? "off" : "polite"}>
						{s.clause[0]}
						<br />
						<span className="mut">{s.clause[1]}</span>
					</h2>
					<p className="lead">{s.note}</p>
				</div>
				<div className="card iss">
					<div className="iss-h">
						<span className="num">#42</span>
						<span ref={state} className="iss-state">
							<State state={s.state} lang={lang} />
						</span>
					</div>
					<p className="iss-t">{t.title}</p>
					<div className="iss-sig">
						<Pill tone="neg" icon={<TerminalIcon size={12} aria-hidden />}>
							{t.error}
						</Pill>
						<Pill tone="neg" icon={<NetworkIcon size={12} aria-hidden />}>
							{t.failed}
						</Pill>
						<Pill tone="neu" icon={<PackageIcon size={12} aria-hidden />}>
							{t.seen}
						</Pill>
					</div>
					<dl className="iss-props">
						<dt>{t.priority}</dt>
						<dd>
							<Priority urgent={s.urgent} />
							{s.urgent ? (
								t.urgent
							) : (
								<span className="mut">{t.noPriority}</span>
							)}
						</dd>
						<dt>{t.assignee}</dt>
						<dd>
							{s.who ? (
								<>
									<Face name={s.who.name} agent={s.who.agent} />
									{s.who.name}
									{s.who.agent && <span className="pill acc">{t.agent}</span>}
								</>
							) : (
								<span className="mut">{t.nobody}</span>
							)}
						</dd>
						<dt>{t.pr}</dt>
						<dd>
							{s.pr ? (
								<>
									<PullRequestIcon
										size={16}
										aria-hidden
										style={{ color: "var(--state-review)" }}
									/>
									{s.pr}
								</>
							) : (
								<span className="mut">{t.none}</span>
							)}
						</dd>
					</dl>
					<ol className="iss-act">
						{s.act.map((a) => (
							<li key={`${a.who}-${a.at}-${a.what}`}>
								<Who name={a.who} agent={a.agent} />
								<span>
									<b>{a.who}</b> {a.what}
								</span>
								<time className="num">{a.at}</time>
								{a.quote && <q>{a.quote}</q>}
							</li>
						))}
					</ol>
				</div>
			</div>
			<div className="rail-row">
				<ol className="rail" aria-label={t.steps}>
					{t.stages.map((stage, n) => (
						<li key={stage.name}>
							<button
								type="button"
								className={n < i ? "done" : undefined}
								aria-current={n === i ? "step" : undefined}
								onClick={() => steps.go(n)}
							>
								{stage.name}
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
				<AutoToggle
					auto={steps.auto}
					onToggle={steps.toggle}
					pause={t.pause}
					play={t.play}
				/>
			</div>
		</div>
	);
}
