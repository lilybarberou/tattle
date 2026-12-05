"use client";

import { useMemo, useState } from "react";
import type { Copy, Lang } from "@/i18n";
import { DOCS } from "./brand";

const T = {
	en: {
		section: "Deploy",
		title: ["Run it", "tonight"],
		text: "Six commands on a server with Docker. The first account created becomes the admin, with the code printed in the logs.",
		guide: "The step-by-step guide",
		dialog: "Install Tattle",
		tagline: "Your server, your data",
		where: "Where it runs",
		domain: "On a domain, HTTPS",
		local: "On this computer",
		address: "Address",
		copied: "Copied to the clipboard",
		copy: "Copy the commands",
	},
	fr: {
		section: "Déployer",
		title: ["Lancez-le", "ce soir"],
		text: "Six commandes sur un serveur avec Docker. Le premier compte créé devient l'admin, avec le code affiché dans les logs.",
		guide: "Le guide pas à pas",
		dialog: "Installer Tattle",
		tagline: "Votre serveur, vos données",
		where: "Où il tourne",
		domain: "Sur un domaine, HTTPS",
		local: "Sur ce poste",
		address: "Adresse",
		copied: "Copié dans le presse-papiers",
		copy: "Copier les commandes",
	},
} satisfies Copy<unknown>;

/**
 * The closing dialog: type your domain, pick where it runs, copy the exact
 * commands from the self-hosting guide with your values and fresh secrets
 * generated on your server.
 */

const RAW = "https://raw.githubusercontent.com/lilybarberou/tattle/main/deploy";

function commands(domain: string, https: boolean) {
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

export function Deploy({ lang }: { lang: Lang }) {
	const t = T[lang];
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
		<section
			className="cta"
			id="deployer"
			aria-labelledby="cta-title"
			data-step-section={t.section}
		>
			<div className="cta-copy" data-reveal>
				<h2 id="cta-title" data-reveal-item>
					<span>{t.title[0]}</span> <span>{t.title[1]}</span>
				</h2>
				<p data-reveal-item>
					{t.text} <a href={DOCS.selfHosting}>{t.guide}</a>
				</p>
			</div>
			<div className="dlg" data-ui>
				<div className="dlg-head">
					<strong id="dlg-title">{t.dialog}</strong>
					<span>{t.tagline}</span>
				</div>
				<fieldset className="dlg-seg">
					<legend className="sr-only">{t.where}</legend>
					<label>
						<input
							type="radio"
							name="where"
							checked={https}
							onChange={() => setHttps(true)}
						/>
						{t.domain}
					</label>
					<label>
						<input
							type="radio"
							name="where"
							checked={!https}
							onChange={() => setHttps(false)}
						/>
						{t.local}
					</label>
				</fieldset>
				<label className="dlg-field">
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
				<pre className="dlg-code">
					<code>{text}</code>
				</pre>
				<button type="button" className="dlg-primary" onClick={copy}>
					{copied ? t.copied : t.copy}
				</button>
			</div>
		</section>
	);
}
