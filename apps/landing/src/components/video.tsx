"use client";

import { useEffect, useRef, useState } from "react";
import type { Copy, Lang } from "@/i18n";
import { prefersReducedMotion } from "@/lib/motion";
import { PauseIcon, PlayIcon } from "./icons";

const T: Copy<{
	play: string;
	meta: string;
	label: string;
	pause: string;
	resume: string;
}> = {
	en: {
		play: "Play the film · 44 s",
		meta: "No sound · loads on click",
		label:
			"Film: Marie reports a blocked payment on the Lune shop, the report arrives with its context, the team triages it, a pull request fixes it.",
		pause: "Pause the film",
		resume: "Play the film",
	},
	fr: {
		play: "Lire le film · 44 s",
		meta: "Sans son · chargé au clic",
		label:
			"Film : Marie signale un paiement bloqué sur la boutique Lune, le signalement arrive avec son contexte, l’équipe le trie, une pull request le corrige.",
		pause: "Mettre le film en pause",
		resume: "Lire le film",
	},
};

/** The film of each language, and its poster: the same frame, at 31 s. */
const MEDIA: Copy<{ src: string; poster: string; poster800: string }> = {
	en: {
		src: "/media/promo-en.mp4",
		poster: "/media/promo-poster-en.webp",
		poster800: "/media/promo-poster-en-800.webp",
	},
	fr: {
		src: "/media/promo.mp4",
		poster: "/media/promo-poster.webp",
		poster800: "/media/promo-poster-800.webp",
	},
};

/**
 * How the film starts:
 * - "wait": on the server and before the first effect; the poster only, so
 *   the page shows it without script.
 * - "auto": it plays by itself, muted and in a loop, while it is on screen,
 *   the tab shown and the page loaded; a button pauses it.
 * - "click": under reduced motion or Save-Data, the poster and a play button,
 *   then the video with its controls.
 */
type Mode = "wait" | "auto" | "click";

/** Data saver asked for, where the browser says so. */
function savesData() {
	const connection = (
		navigator as Navigator & { connection?: { saveData?: boolean } }
	).connection;
	return connection?.saveData === true;
}

/**
 * The 44-second film, in the hero, in the page's language. The poster comes
 * with the page; the 2.1 MB of video are asked for only when it starts
 * playing.
 */
export function Video({ lang }: { lang: Lang }) {
	const t = T[lang];
	const media = MEDIA[lang];
	const [mode, setMode] = useState<Mode>("wait");
	const [loaded, setLoaded] = useState(false);
	const [showing, setShowing] = useState(false);
	/** The visitor lets it play (the pause button turns it off). */
	const [want, setWant] = useState(true);
	const wantRef = useRef(true);
	const root = useRef<HTMLElement>(null);
	const video = useRef<HTMLVideoElement>(null);
	const sync = useRef<() => void>(() => {});

	useEffect(() => {
		setMode(prefersReducedMotion() || savesData() ? "click" : "auto");
	}, []);

	useEffect(() => {
		const el = root.current;
		if (mode !== "auto" || !el) return;
		let onScreen = false;
		let pageLoaded = document.readyState === "complete";

		sync.current = () => {
			const v = video.current;
			const play =
				wantRef.current && onScreen && pageLoaded && !document.hidden;
			if (!play) {
				if (v && !v.paused) v.pause();
				return;
			}
			// The first time, the <video> is rendered; its effect calls back.
			if (!v) {
				setLoaded(true);
				return;
			}
			if (!v.paused) return;
			v.muted = true;
			v.play().catch(() => {
				// Autoplay refused (a battery saver, a browser setting): the
				// poster stays, with the play button.
				wantRef.current = false;
				setWant(false);
			});
		};

		const io = new IntersectionObserver(
			([entry]) => {
				onScreen = entry.isIntersecting && entry.intersectionRatio >= 0.25;
				sync.current();
			},
			{ threshold: [0, 0.25, 0.5] },
		);
		io.observe(el);
		const onLoad = () => {
			pageLoaded = true;
			sync.current();
		};
		const onVisibility = () => sync.current();
		window.addEventListener("load", onLoad);
		document.addEventListener("visibilitychange", onVisibility);
		return () => {
			io.disconnect();
			window.removeEventListener("load", onLoad);
			document.removeEventListener("visibilitychange", onVisibility);
			sync.current = () => {};
			video.current?.pause();
		};
	}, [mode]);

	// The video was just rendered: start it if it still should.
	useEffect(() => {
		if (loaded && mode === "auto") sync.current();
	}, [loaded, mode]);

	const toggle = () => {
		const next = !wantRef.current;
		wantRef.current = next;
		setWant(next);
		sync.current();
	};

	return (
		<figure className="film" ref={root}>
			{/* biome-ignore lint/performance/noImgElement: static export, no image optimiser */}
			<img
				className="film-still"
				src={media.poster}
				srcSet={`${media.poster800} 800w, ${media.poster} 1600w`}
				sizes="(max-width: 760px) 100vw, 880px"
				alt=""
				width={1600}
				height={900}
				loading="eager"
				fetchPriority="high"
				decoding="async"
			/>
			{loaded && (
				<video
					ref={video}
					className={showing ? "on" : undefined}
					src={media.src}
					poster={media.poster}
					width={1600}
					height={900}
					muted
					playsInline
					loop={mode === "auto"}
					controls={mode === "click"}
					autoPlay={mode === "click"}
					preload="none"
					aria-label={t.label}
					onPlaying={() => setShowing(true)}
				/>
			)}
			{mode === "click" && !loaded && (
				<button
					type="button"
					className="film-poster"
					onClick={() => setLoaded(true)}
					aria-label={`${t.play}. ${t.label}`}
				>
					<span className="film-play">
						<PlayIcon size={20} weight="fill" aria-hidden />
						{t.play}
					</span>
					<span className="film-meta">{t.meta}</span>
				</button>
			)}
			{mode === "auto" && (
				<button
					type="button"
					className="film-toggle"
					onClick={toggle}
					aria-label={want ? t.pause : t.resume}
					title={want ? t.pause : t.resume}
				>
					{want ? (
						<PauseIcon size={18} weight="fill" aria-hidden />
					) : (
						<PlayIcon size={18} weight="fill" aria-hidden />
					)}
				</button>
			)}
		</figure>
	);
}
