"use client";

import { useId, useMemo, useState } from "react";
import type { Copy, Lang } from "@/i18n";
import { DOCS } from "./brand";
import {
	ArrowRightIcon,
	CheckIcon,
	CircleCheckIcon,
	CopyIcon,
	DesktopIcon,
	GlobeIcon,
	PackageIcon,
	ServerIcon,
} from "./icons";

/**
 * Self-hosting, price included: free, without quota, on a server of yours.
 * The dialog writes the commands of the self-hosting guide with your domain
 * and fresh secrets generated on your server.
 */
const RAW = "https://raw.githubusercontent.com/lilybarberou/tattle/main/deploy";

export function commands(domain: string, https: boolean) {
	const url = https ? `https://${domain}` : "http://localhost:3000";
	const edits = [
		`s|^BETTER_AUTH_URL=.*|BETTER_AUTH_URL=${url}|`,
		"s|^BETTER_AUTH_SECRET=.*|BETTER_AUTH_SECRET=$(openssl rand -base64 32)|",
		"s|^POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=$(openssl rand -hex 24)|",
		...(https
			? [
					`s|^DOMAIN=.*|DOMAIN=${domain}|`,
					"s|^TRUST_PROXY=.*|TRUST_PROXY=true|",
				]
			: []),
	];
	return [
		"mkdir tattle && cd tattle",
		`curl -fsSLO ${RAW}/compose.yaml`,
		`curl -fsSL ${RAW}/.env.example -o .env`,
		`sed -i.bak "${edits.join("; ")}" .env`,
		https ? "docker compose --profile https up -d" : "docker compose up -d",
		"docker compose logs app | grep setup",
	].join("\n");
}

const T: Copy<{
	kick: string;
	title: string;
	lead: string;
	points: string[];
	dialog: string;
	six: string;
	where: string;
	domain: string;
	local: string;
	address: string;
	copy: string;
	copied: string;
	guide: string;
}> = {
	en: {
		kick: "Self-host",
		title: "On your server, for free",
		lead: "No seats to pay, no report quota. The first account becomes the admin, with the code printed in the logs.",
		points: [
			"Every feature, no report or member limit",
			"A server with 1 GB of RAM, Intel, AMD or ARM",
			"Updates in one command, migrations included",
			"Your data stays in your Postgres and your storage",
		],
		dialog: "Install Tattle",
		six: "Six commands on a server with Docker.",
		where: "Where it runs",
		domain: "On a domain, HTTPS",
		local: "On this computer",
		address: "Address",
		copy: "Copy the commands",
		copied: "Copied to the clipboard",
		guide: "The step-by-step guide",
	},
	fr: {
		kick: "Auto-hébergement",
		title: "Chez vous, gratuitement",
		lead: "Pas de siège à payer, pas de quota de signalements. Le premier compte devient l’admin, avec le code affiché dans les logs.",
		points: [
			"Toutes les fonctions, sans limite de signalements ni de membres",
			"Un serveur avec 1 Go de RAM, Intel, AMD ou ARM",
			"Mises à jour en une commande, migrations comprises",
			"Vos données restent dans votre Postgres et votre stockage",
		],
		dialog: "Installer Tattle",
		six: "Six commandes sur un serveur avec Docker.",
		where: "Où il tourne",
		domain: "Sur un domaine, HTTPS",
		local: "Sur ce poste",
		address: "Adresse",
		copy: "Copier les commandes",
		copied: "Copié dans le presse-papiers",
		guide: "Le guide pas à pas",
	},
};

export function SelfHost({ lang }: { lang: Lang }) {
	const t = T[lang];
	const id = useId();
	const [domain, setDomain] = useState("bugs.lune.example");
	const [https, setHttps] = useState(true);
	const [copied, setCopied] = useState(false);
	const clean =
		domain
			.trim()
			.replace(/^https?:\/\//, "")
			.replace(/\/+$/, "") || "bugs.lune.example";
	const text = useMemo(() => commands(clean, https), [clean, https]);

	const copy = async () => {
		try {
			await navigator.clipboard.writeText(text);
			setCopied(true);
			setTimeout(() => setCopied(false), 2400);
		} catch {
			setCopied(false);
		}
	};

	return (
		<div className="in split self">
			<div>
				<span className="kick">
					<ServerIcon size={18} aria-hidden />
					{t.kick}
				</span>
				<h2 className="h2">{t.title}</h2>
				<p className="lead">{t.lead}</p>
				<ul className="checks">
					{t.points.map((p) => (
						<li key={p}>
							<CircleCheckIcon size={20} aria-hidden />
							<span>{p}</span>
						</li>
					))}
				</ul>
				<a className="card image" href={DOCS.image}>
					<PackageIcon size={18} aria-hidden />
					<code>ghcr.io/lilybarberou/tattle</code>
					<span className="mut">amd64 · arm64</span>
				</a>
			</div>
			<div className="card dlg">
				<div>
					<h3>{t.dialog}</h3>
					<p className="mut">{t.six}</p>
				</div>
				<fieldset className="seg dlg-seg">
					<legend className="sr-only">{t.where}</legend>
					<label>
						<input
							type="radio"
							name={`${id}-where`}
							checked={https}
							onChange={() => setHttps(true)}
						/>
						<GlobeIcon size={16} aria-hidden />
						{t.domain}
					</label>
					<label>
						<input
							type="radio"
							name={`${id}-where`}
							checked={!https}
							onChange={() => setHttps(false)}
						/>
						<DesktopIcon size={16} aria-hidden />
						{t.local}
					</label>
				</fieldset>
				<label className="field">
					<span>{t.address}</span>
					<input
						name="domain"
						value={https ? domain : "localhost:3000"}
						disabled={!https}
						onChange={(e) => setDomain(e.target.value)}
						spellCheck={false}
						autoComplete="off"
					/>
				</label>
				<div className="term">
					<pre>
						<code>{text}</code>
					</pre>
				</div>
				<button type="button" className="btn dlg-copy" onClick={copy}>
					{copied ? (
						<CheckIcon size={18} aria-hidden />
					) : (
						<CopyIcon size={18} aria-hidden />
					)}
					<span aria-live="polite">{copied ? t.copied : t.copy}</span>
				</button>
				<a className="link" href={DOCS.selfHosting}>
					{t.guide}
					<ArrowRightIcon size={16} aria-hidden />
				</a>
			</div>
		</div>
	);
}
