import {
	AbsoluteFill,
	Audio,
	interpolate,
	Sequence,
	staticFile,
	useCurrentFrame,
} from "remotion";
import { clamp } from "./anim";
import { Background } from "./components/Background";
import { type Lang, LangContext } from "./i18n";
import { Context } from "./scenes/Context";
import { Fix } from "./scenes/Fix";
import { Hook } from "./scenes/Hook";
import { Logo } from "./scenes/Logo";
import { Outro } from "./scenes/Outro";
import { Triage } from "./scenes/Triage";
import { Widget } from "./scenes/Widget";
import { fonts } from "./theme";

/** Scenes in order; each overlaps the previous one by OVERLAP frames for the cross-dissolve. */
const OVERLAP = 10;
const SCENES: Array<{ id: string; duration: number; Component: React.FC }> = [
	{ id: "hook", duration: 120, Component: Hook },
	{ id: "logo", duration: 100, Component: Logo },
	{ id: "widget", duration: 360, Component: Widget },
	{ id: "context", duration: 230, Component: Context },
	{ id: "triage", duration: 280, Component: Triage },
	{ id: "fix", duration: 190, Component: Fix },
	{ id: "outro", duration: 120, Component: Outro },
];

const starts = SCENES.reduce<number[]>((acc, _s, i) => {
	acc.push(i === 0 ? 0 : acc[i - 1] + SCENES[i - 1].duration - OVERLAP);
	return acc;
}, []);

export const TOTAL =
	starts[starts.length - 1] + SCENES[SCENES.length - 1].duration;

export type PromoProps = {
	/** Language of every word on screen. French is the original film. */
	lang: Lang;
	/** Optional soundtrack under public/, e.g. "audio/soundtrack.mp3". */
	soundtrack: string | null;
	soundtrackVolume: number;
};

export const promoSchemaDefaults: PromoProps = {
	lang: "fr",
	soundtrack: null,
	soundtrackVolume: 0.8,
};

export const Promo: React.FC<PromoProps> = ({
	lang = "fr",
	soundtrack,
	soundtrackVolume,
}) => {
	const frame = useCurrentFrame();
	const fadeOut = interpolate(frame, [TOTAL - 20, TOTAL], [0, 1], clamp);
	return (
		<LangContext.Provider value={lang}>
			<AbsoluteFill
				style={{ fontFamily: fonts.sans, WebkitFontSmoothing: "antialiased" }}
			>
				<Background />
				{SCENES.map(({ id, duration, Component }, i) => (
					<Sequence
						key={id}
						name={id}
						from={starts[i]}
						durationInFrames={duration}
					>
						<Component />
					</Sequence>
				))}
				<AbsoluteFill
					style={{
						background: "#000",
						opacity: fadeOut,
						pointerEvents: "none",
					}}
				/>
				{soundtrack && (
					<Audio
						src={staticFile(soundtrack)}
						volume={(f) =>
							soundtrackVolume *
							interpolate(f, [0, 15, TOTAL - 45, TOTAL], [0, 1, 1, 0], clamp)
						}
					/>
				)}
			</AbsoluteFill>
		</LangContext.Provider>
	);
};
