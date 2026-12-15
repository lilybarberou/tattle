import { loadFont as loadMono } from "@remotion/google-fonts/IBMPlexMono";
import { loadFont as loadSans } from "@remotion/google-fonts/IBMPlexSans";

// The app's own typefaces (apps/web/src/styles.css).
const sans = loadSans("normal", {
	weights: ["400", "500", "600", "700"],
	subsets: ["latin", "latin-ext"],
});
const mono = loadMono("normal", {
	weights: ["400", "500"],
	subsets: ["latin"],
});

export const fonts = {
	sans: `${sans.fontFamily}, system-ui, sans-serif`,
	mono: `${mono.fontFamily}, ui-monospace, Menlo, monospace`,
};

/** Dark tokens of the dashboard (apps/web/src/styles.css, prefers-color-scheme: dark). */
export const dark = {
	ground: "#0c0c0d",
	surface: "#141415",
	raised: "#1c1c1e",
	active: "#232325",
	border: "#262628",
	rule: "#1d1d1f",
	control: "#3a3a3d",
	text: "#f2f2f3",
	muted: "#a3a3a8",
	accent: "#4fb3c8",
	accentSoft: "#11292f",
	primary: "#f2f2f3",
	primaryInk: "#111112",
	positive: "#3fc07a",
	negative: "#ef6b6b",
	pillPositiveBg: "#172a1d",
	pillNegativeBg: "#2c1a1c",
	pillWarningInk: "#e5b45a",
	stateTriage: "#e5b45a",
	stateOpen: "#a3a3a8",
	stateProgress: "#6ea4e6",
	stateReview: "#4fb3c8",
	stateDone: "#3fc07a",
};

/** Light tokens: the brand accent and the widget's light palette (packages/widget/src/theme.ts). */
export const light = {
	accent: "#1b6c80",
	accentSoft: "#e3f0f3",
	bg: "#ffffff",
	text: "#18181b",
	muted: "#6b6b76",
	border: "#e4e4e7",
	subtle: "#f4f4f5",
	danger: "#c81e1e",
	dangerBg: "#fef2f2",
};

export const FPS = 30;
