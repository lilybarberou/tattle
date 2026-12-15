import {
	AbsoluteFill,
	interpolate,
	useCurrentFrame,
	useVideoConfig,
} from "remotion";
import { clamp, ease, easeInOut } from "../anim";

/** Pan target at `frame` from [frame, x] keyframes, eased between each pair. */
export function panAt(keys: Array<[number, number]>, frame: number) {
	if (frame <= keys[0][0]) return keys[0][1];
	for (let i = 0; i < keys.length - 1; i++) {
		const [fa, xa] = keys[i];
		const [fb, xb] = keys[i + 1];
		if (frame <= fb)
			return interpolate(frame, [fa, fb], [xa, xb], {
				...clamp,
				easing: easeInOut,
			});
	}
	return keys[keys.length - 1][1];
}

/**
 * Wraps a scene: it fades and sharpens in over `enter` frames and, over the
 * last `exit` frames, drifts up, scales back and blurs out, so consecutive
 * scenes cross-dissolve where their Sequences overlap.
 */
export const Scene: React.FC<{
	children: React.ReactNode;
	enter?: number;
	exit?: number;
	exitScale?: number;
}> = ({ children, enter = 12, exit = 12, exitScale = 0.96 }) => {
	const frame = useCurrentFrame();
	const { durationInFrames } = useVideoConfig();
	const inT = interpolate(frame, [0, enter], [0, 1], {
		...clamp,
		easing: ease,
	});
	const outT = interpolate(
		frame,
		[durationInFrames - exit, durationInFrames],
		[0, 1],
		{
			...clamp,
			easing: ease,
		},
	);
	return (
		<AbsoluteFill
			style={{
				opacity: inT * (1 - outT),
				filter: `blur(${(1 - inT) * 8 + outT * 14}px)`,
				transform: `scale(${1 - outT * (1 - exitScale)}) translateY(${outT * -20}px)`,
			}}
		>
			{children}
		</AbsoluteFill>
	);
};

/**
 * Lays out a caption and a fixed-size stage. Landscape: caption on the left,
 * stage on the right (or caption above for wide stages). Portrait: caption on
 * top, the stage scaled to fit the width below it.
 */
export const Split: React.FC<{
	caption: React.ReactNode;
	stage: React.ReactNode;
	stageW: number;
	stageH: number;
	mode?: "side" | "top";
	captionW?: number;
	/** Portrait only: show the stage larger and pan across it, following these [frame, x] targets. */
	pan?: { scale: number; keys: Array<[number, number]> };
}> = ({
	caption,
	stage,
	stageW,
	stageH,
	mode = "side",
	captionW = 560,
	pan,
}) => {
	const { width, height } = useVideoConfig();
	const frame = useCurrentFrame();
	const vertical = height > width;
	if (vertical && pan) {
		const scale = pan.scale;
		const fx = panAt(pan.keys, frame);
		const left = Math.min(
			0,
			Math.max(width - stageW * scale, width / 2 - fx * scale),
		);
		return (
			<AbsoluteFill>
				<div style={{ position: "absolute", left: 72, right: 72, top: 190 }}>
					{caption}
				</div>
				<div
					style={{
						position: "absolute",
						left,
						top: 640 + (height - 640 - 80 - stageH * scale) / 2,
						width: stageW,
						height: stageH,
						transform: `scale(${scale})`,
						transformOrigin: "top left",
					}}
				>
					{stage}
				</div>
			</AbsoluteFill>
		);
	}
	if (vertical) {
		const scale = Math.min((width - 64) / stageW, (height - 720) / stageH);
		return (
			<AbsoluteFill>
				<div style={{ position: "absolute", left: 72, right: 72, top: 190 }}>
					{caption}
				</div>
				<div
					style={{
						position: "absolute",
						left: (width - stageW * scale) / 2,
						top: 640 + (height - 640 - 80 - stageH * scale) / 2,
						width: stageW,
						height: stageH,
						transform: `scale(${scale})`,
						transformOrigin: "top left",
					}}
				>
					{stage}
				</div>
			</AbsoluteFill>
		);
	}
	if (mode === "top") {
		const top = 250;
		const scale = Math.min(
			(width - 160) / stageW,
			(height - top - 50) / stageH,
		);
		return (
			<AbsoluteFill>
				<div style={{ position: "absolute", left: 120, right: 120, top: 70 }}>
					{caption}
				</div>
				<div
					style={{
						position: "absolute",
						left: (width - stageW * scale) / 2,
						top,
						width: stageW,
						height: stageH,
						transform: `scale(${scale})`,
						transformOrigin: "top left",
					}}
				>
					{stage}
				</div>
			</AbsoluteFill>
		);
	}
	const left = 120 + captionW + 60;
	const scale = Math.min((width - left - 90) / stageW, (height - 140) / stageH);
	return (
		<AbsoluteFill>
			<div
				style={{
					position: "absolute",
					left: 120,
					width: captionW,
					top: 0,
					bottom: 0,
					display: "flex",
					flexDirection: "column",
					justifyContent: "center",
				}}
			>
				{caption}
			</div>
			<div
				style={{
					position: "absolute",
					left,
					top: (height - stageH * scale) / 2,
					width: stageW,
					height: stageH,
					transform: `scale(${scale})`,
					transformOrigin: "top left",
				}}
			>
				{stage}
			</div>
		</AbsoluteFill>
	);
};

/** A 3D entrance for a stage: tilted back and blurred, settling flat. */
export const Tilt: React.FC<{
	children: React.ReactNode;
	delay?: number;
	from?: { rx?: number; ry?: number; z?: number };
}> = ({ children, delay = 0, from = { rx: 14, ry: -10, z: -220 } }) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const t = interpolate(frame - delay, [0, fps * 1.1], [0, 1], {
		...clamp,
		easing: ease,
	});
	const drift = Math.sin(frame / 50) * 0.6;
	return (
		<div style={{ perspective: 2400, width: "100%", height: "100%" }}>
			<div
				style={{
					width: "100%",
					height: "100%",
					transformStyle: "preserve-3d",
					transform: `translateZ(${(1 - t) * (from.z ?? -220)}px) rotateX(${(1 - t) * (from.rx ?? 14) + drift * 0.3}deg) rotateY(${(1 - t) * (from.ry ?? -10) + drift}deg)`,
					opacity: Math.min(1, t * 1.6),
					filter: `blur(${(1 - t) * 10}px)`,
				}}
			>
				{children}
			</div>
		</div>
	);
};
