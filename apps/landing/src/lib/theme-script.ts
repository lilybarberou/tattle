/**
 * Light or dark, as in the dashboard (apps/web/src/lib/theme.ts): the
 * system's by default, or the one chosen with the switch, kept on this
 * device. THEME_SCRIPT applies it in the <head> before the first paint, so a
 * dark page never flashes white. Kept apart from the hook (lib/theme.ts) so
 * the server document can inline it.
 */
export const THEME_PREFERENCES = ["system", "light", "dark"] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];
export type Theme = "light" | "dark";

export const KEY = "tattle-theme";
export const COLORS: Record<Theme, string> = {
	light: "#f4f6f8",
	dark: "#0c0c0d",
};
export const EVENT = "tattle-theme";

export const THEME_SCRIPT = `(function(){try{var d=document.documentElement,p=null;try{p=localStorage.getItem(${JSON.stringify(KEY)})}catch(e){}var m=window.matchMedia("(prefers-color-scheme: dark)").matches,t=p==="light"||p==="dark"?p:m?"dark":"light";d.setAttribute("data-theme",t);d.style.colorScheme=t;if(p===t){document.querySelectorAll('meta[name="theme-color"]').forEach(function(x){x.content=t==="dark"?${JSON.stringify(COLORS.dark)}:${JSON.stringify(COLORS.light)}})}}catch(e){}})();`;
