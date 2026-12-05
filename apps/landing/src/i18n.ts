import type { Metadata } from "next";

/**
 * The landing's two languages. English lives at `/`, French at `/fr/`; each
 * has its own address, canonical and hreflang. A French browser that lands
 * on `/` is sent to `/fr/` (vercel.json, and the script below when the host
 * cannot), unless the visitor chose English with the switch. Robots are
 * never redirected, and a link to `/fr/` is never redirected.
 */
export const LANGS = ["en", "fr"] as const;
export type Lang = (typeof LANGS)[number];

export const SITE = "https://tattle.bylily.me";

/** The home page of each language. */
export const HOME: Record<Lang, string> = { en: "/", fr: "/fr/" };

/** The cookie that keeps the visitor's language. Not a tracker: one word. */
export const LANG_COOKIE = "tattle-lang";

/** Texts in both languages, checked by the compiler. */
export type Copy<T> = Record<Lang, T>;

/** User agents that are never redirected (search engines, previews, audits). */
export const BOT_PATTERN =
	"[Bb]ot|[Cc]rawl|[Ss]pider|[Ss]lurp|[Pp]review|Lighthouse|facebookexternalhit|[Ee]mbedly|WhatsApp|Telegram";

/**
 * Runs in the <head> of the English page, before anything is painted:
 * - an old French address (`/#deployer`) goes to the French page;
 * - a French browser goes to `/fr/`, unless the visitor chose English;
 * - a visitor who chose French goes back to `/fr/`.
 * Robots stay. Written in plain ES5 and kept short: it is inlined.
 */
export const LANG_REDIRECT_SCRIPT = `(function(){try{var h=location.hash,u=navigator.userAgent;if(new RegExp(${JSON.stringify(BOT_PATTERN)}).test(u))return;if(h==="#deployer"){location.replace("/fr/#deployer");return}var m=document.cookie.match(/(?:^|; )${LANG_COOKIE}=(en|fr)/),c=m&&m[1];if(c==="en")return;var l=((navigator.languages&&navigator.languages[0])||navigator.language||"").toLowerCase();if(c==="fr"||(!c&&l.slice(0,2)==="fr"))location.replace("/fr/"+location.search+h)}catch(e){}})();`;

/** Runs on the French page: keeps French, unless the visitor chose a language. */
export const LANG_REMEMBER_SCRIPT = `(function(){try{if(!/(?:^|; )${LANG_COOKIE}=/.test(document.cookie))document.cookie="${LANG_COOKIE}=fr; path=/; max-age=31536000; samesite=lax"}catch(e){}})();`;

/** Sets the language the visitor chose with the switch, for a year. */
export function rememberLang(lang: Lang) {
	try {
		// biome-ignore lint/suspicious/noDocumentCookie: one first-party preference, read by vercel.json before the page loads
		document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=31536000; samesite=lax`;
	} catch {
		// Cookies blocked: the switch still works, it is a plain link.
	}
}

/** The alternates of a page that exists in both languages. */
export function alternates(lang: Lang): Metadata["alternates"] {
	return {
		canonical: HOME[lang],
		languages: { en: HOME.en, fr: HOME.fr, "x-default": HOME.en },
	};
}
