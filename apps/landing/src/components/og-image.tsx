import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { ImageResponse } from "next/og";
import type { Copy, Lang } from "@/i18n";

/**
 * The social preview of each language, 1200 × 630, drawn at build time with
 * the title written in it: link previews show what the page says.
 */
export const OG_SIZE = { width: 1200, height: 630 };

const T: Copy<{ status: string; title: string; sub: string; alt: string }> = {
	en: {
		status: "In development · open source",
		title: "Bug reports that arrive with their proof.",
		sub: "A widget and a tracker you host yourself: screenshot, steps, console, network and device, ready for your team or an AI agent.",
		alt: "Tattle: bug reports that arrive with their proof.",
	},
	fr: {
		status: "En développement · open source",
		title: "Des signalements qui arrivent avec leur preuve.",
		sub: "Un widget et un tracker que vous hébergez : capture, étapes, console, réseau et appareil, prêts pour votre équipe ou un agent IA.",
		alt: "Tattle : des signalements qui arrivent avec leur preuve.",
	},
};

export const ogAlt = (lang: Lang) => T[lang].alt;

const MARK =
	"M4 2.5h12A2.5 2.5 0 0 1 18.5 5v7.5A2.5 2.5 0 0 1 16 15h-6.2L6 18.2V15H4a2.5 2.5 0 0 1-2.5-2.5V5A2.5 2.5 0 0 1 4 2.5Z";

async function font(weight: 400 | 600) {
	const require = createRequire(join(process.cwd(), "package.json"));
	const dir = dirname(
		require.resolve("@fontsource/ibm-plex-sans/package.json"),
	);
	return readFile(
		join(dir, "files", `ibm-plex-sans-latin-${weight}-normal.woff`),
	);
}

export async function ogImage(lang: Lang) {
	const t = T[lang];
	return new ImageResponse(
		<div
			style={{
				width: "100%",
				height: "100%",
				display: "flex",
				background: "#f4f6f8",
				padding: 24,
				fontFamily: "IBM Plex Sans",
			}}
		>
			<div
				style={{
					flex: 1,
					display: "flex",
					flexDirection: "column",
					background: "#ffffff",
					border: "1px solid #e8eaec",
					borderRadius: 24,
					padding: "56px 64px",
					color: "#131416",
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 14 }}>
					<svg viewBox="0 0 20 20" width="44" height="44" aria-hidden="true">
						<path d={MARK} fill="#1b6c80" />
						<circle cx="10" cy="8.75" r="2.4" fill="#ffffff" />
					</svg>
					<span style={{ fontSize: 36, fontWeight: 600, letterSpacing: -0.5 }}>
						Tattle
					</span>
					<span
						style={{
							marginLeft: "auto",
							display: "flex",
							alignItems: "center",
							gap: 10,
							height: 44,
							padding: "0 18px",
							border: "1px solid #e8eaec",
							borderRadius: 999,
							fontSize: 22,
							color: "#5d5f60",
						}}
					>
						<span
							style={{
								width: 10,
								height: 10,
								borderRadius: 999,
								background: "#2f70bb",
							}}
						/>
						{t.status}
					</span>
				</div>
				<div
					style={{
						marginTop: "auto",
						fontSize: 72,
						fontWeight: 600,
						lineHeight: 1.06,
						letterSpacing: -2.5,
					}}
				>
					{t.title}
				</div>
				<div
					style={{
						marginTop: 24,
						fontSize: 28,
						lineHeight: 1.4,
						color: "#5d5f60",
						maxWidth: 960,
					}}
				>
					{t.sub}
				</div>
			</div>
		</div>,
		{
			...OG_SIZE,
			fonts: [
				{ name: "IBM Plex Sans", data: await font(400), weight: 400 },
				{ name: "IBM Plex Sans", data: await font(600), weight: 600 },
			],
		},
	);
}
