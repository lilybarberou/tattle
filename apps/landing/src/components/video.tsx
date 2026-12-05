"use client";

import { useState } from "react";
import type { Copy, Lang } from "@/i18n";
import { PlayIcon } from "./icons";

const T: Copy<{ play: string; meta: string; label: string }> = {
	en: {
		play: "Play the film · 44 s",
		meta: "No sound · in French · loads on click",
		label:
			"Film: Marie reports a blocked payment on the Lune shop, the report arrives with its context, the team triages it, a pull request fixes it.",
	},
	fr: {
		play: "Lire le film · 44 s",
		meta: "Sans son · chargé au clic",
		label:
			"Film : Marie signale un paiement bloqué sur la boutique Lune, le signalement arrive avec son contexte, l’équipe le trie, une pull request le corrige.",
	},
};

/**
 * The 44-second film: a poster until the visitor asks, then the video with
 * its controls. Its 2.1 MB never load for someone who does not click.
 */
export function Video({ lang }: { lang: Lang }) {
	const t = T[lang];
	const [playing, setPlaying] = useState(false);
	return (
		<figure className="film">
			{playing ? (
				<video
					src="/media/promo.mp4"
					poster="/media/promo-poster.webp"
					width={1600}
					height={900}
					muted
					playsInline
					controls
					autoPlay
					preload="none"
					aria-label={t.label}
				/>
			) : (
				<button
					type="button"
					className="film-poster"
					onClick={() => setPlaying(true)}
					aria-label={`${t.play}. ${t.label}`}
				>
					{/* biome-ignore lint/performance/noImgElement: static export, no image optimiser */}
					<img
						src="/media/promo-poster.webp"
						srcSet="/media/promo-poster-800.webp 800w, /media/promo-poster.webp 1600w"
						sizes="(max-width: 760px) 100vw, 880px"
						alt=""
						width={1600}
						height={900}
						loading="lazy"
						decoding="async"
					/>
					<span className="film-play">
						<PlayIcon size={20} weight="fill" aria-hidden />
						{t.play}
					</span>
					<span className="film-meta">{t.meta}</span>
				</button>
			)}
		</figure>
	);
}
