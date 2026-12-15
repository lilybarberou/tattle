import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import {
	clamp,
	ease,
	progress,
	SPRING,
	springAt,
	typed,
	useVertical,
} from "../anim";
import { Cursor } from "../components/Cursor";
import { Eyebrow, KineticText, Subline } from "../components/Kinetic";
import { Scene, Split, Tilt } from "../components/Scene";
import { Browser, ShopPage } from "../components/Shop";
import { WIcon } from "../components/WidgetIcons";
import { useCopy } from "../i18n";
import { light } from "../theme";

const W = 1180;
const H = 760;
const CHROME = 44;
const ACCENT = light.accent;

// Timeline (frames, local to the scene)
const T = {
	cursorIn: 22,
	openClick: 50,
	fieldClick: 82,
	typeStart: 88,
	captureClick: 168,
	editorIn: 178,
	dragStart: 206,
	dragEnd: 228,
	doneClick: 246,
	editorOut: 250,
	sendClick: 284,
	success: 300,
};

// Panel geometry (stage coordinates), from packages/widget/src/ui/styles.ts.
const PANEL = { x: W - 20 - 380, w: 380, h: 500, bottom: H - 84 };
const PANEL_TOP = PANEL.bottom - PANEL.h;
const BODY_X = PANEL.x + 18;
const BODY_W = PANEL.w - 36;
const Y = {
	seg: PANEL_TOP + 60,
	label: PANEL_TOP + 120,
	textarea: PANEL_TOP + 145,
	capture: PANEL_TOP + 279,
	emailLabel: PANEL_TOP + 360,
	email: PANEL_TOP + 385,
	submit: PANEL_TOP + 440,
};

// The annotation editor shows the page at this scale, centered.
const SHOT_S = 0.72;
const SHOT_W = W * SHOT_S;
const SHOT_H = (H - CHROME) * SHOT_S;
const SHOT_X = (W - SHOT_W) / 2;
const SHOT_Y = CHROME + 24;
// The app's error toast, in page coordinates: right 30, top 22, 350×~70.
const toastRect = { x: W - 30 - 350 - 10, y: 22 - 10, w: 370, h: 90 };
const RECT = {
	x: SHOT_X + toastRect.x * SHOT_S,
	y: SHOT_Y + toastRect.y * SHOT_S,
	w: toastRect.w * SHOT_S,
	h: toastRect.h * SHOT_S,
};
const TOOLBAR = { w: 530, h: 50 };
const TOOLBAR_X = (W - TOOLBAR.w) / 2;
const TOOLBAR_Y = H - 16 - TOOLBAR.h;

const Field: React.FC<{
	label: React.ReactNode;
	children: React.ReactNode;
	top: number;
}> = ({ label, children, top }) => (
	<div
		style={{
			position: "absolute",
			left: 18,
			width: BODY_W,
			top: top - PANEL_TOP,
		}}
	>
		<div style={{ fontSize: 13, fontWeight: 600, height: 19 }}>{label}</div>
		<div style={{ marginTop: 6 }}>{children}</div>
	</div>
);

const Panel: React.FC<{ frame: number; fps: number }> = ({ frame, fps }) => {
	const copy = useCopy();
	const w = copy.widget;
	const open = springAt(frame, fps, T.openClick + 2, SPRING.snappy);
	const focused = frame >= T.fieldClick;
	const text = typed(copy.report, frame, T.typeStart, 0.95);
	const caret =
		focused && frame < T.captureClick && Math.floor(frame / 8) % 2 === 0;
	const hasShot = frame >= T.editorOut + 4;
	const shotIn = springAt(frame, fps, T.editorOut + 4, SPRING.snappy);
	const sending = frame >= T.sendClick + 2 && frame < T.success;
	const success = springAt(frame, fps, T.success, SPRING.snappy);
	const check = springAt(frame, fps, T.success + 6, SPRING.bouncy);
	const formOut = interpolate(
		frame,
		[T.success - 2, T.success + 8],
		[0, 1],
		clamp,
	);
	const height = interpolate(success, [0, 1], [PANEL.h, 226]);
	return (
		<div
			style={{
				position: "absolute",
				left: PANEL.x,
				top: PANEL.bottom - height,
				width: PANEL.w,
				height,
				background: light.bg,
				border: `1px solid ${light.border}`,
				borderRadius: 16,
				boxShadow:
					"0 16px 48px -12px rgba(15,15,25,.28), 0 4px 12px -4px rgba(15,15,25,.12)",
				overflow: "hidden",
				transformOrigin: "bottom right",
				transform: `scale(${0.6 + 0.4 * open}) translateY(${(1 - open) * 30}px)`,
				opacity: Math.min(1, open * 1.5),
				color: light.text,
				fontSize: 14,
			}}
		>
			{/* header */}
			<div
				style={{
					position: "absolute",
					left: 18,
					right: 14,
					top: 14,
					height: 32,
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
				}}
			>
				<span
					style={{ fontSize: 15, fontWeight: 650, letterSpacing: "-.01em" }}
				>
					{w.panelTitle}
				</span>
				<span
					style={{
						width: 32,
						height: 32,
						display: "grid",
						placeItems: "center",
						color: light.muted,
					}}
				>
					<WIcon name="close" size={20} />
				</span>
			</div>
			<div style={{ opacity: 1 - formOut, filter: `blur(${formOut * 6}px)` }}>
				{/* type switch */}
				<div
					style={{
						position: "absolute",
						left: 18,
						width: BODY_W,
						top: Y.seg - PANEL_TOP,
						height: 46,
						padding: 4,
						background: light.subtle,
						borderRadius: 11,
						display: "grid",
						gridTemplateColumns: "1fr 1fr",
						gap: 4,
					}}
				>
					{[
						{ icon: "bug" as const, label: w.bug, on: true },
						{ icon: "idea" as const, label: w.idea, on: false },
					].map((b) => (
						<div
							key={b.label}
							style={{
								display: "flex",
								alignItems: "center",
								justifyContent: "center",
								gap: 7,
								borderRadius: 8,
								fontSize: 13,
								fontWeight: 550,
								color: b.on ? light.text : light.muted,
								background: b.on ? light.bg : "transparent",
								boxShadow: b.on
									? `0 1px 3px rgba(0,0,0,.12), 0 0 0 1px ${light.border}`
									: undefined,
							}}
						>
							<WIcon
								name={b.icon}
								size={17}
								color={b.on ? ACCENT : light.muted}
							/>
							{b.label}
						</div>
					))}
				</div>
				<Field label={w.messageLabel} top={Y.label}>
					<div
						style={{
							height: 120,
							padding: "10px 12px",
							border: `1px solid ${focused ? ACCENT : light.border}`,
							boxShadow: focused ? `0 0 0 3px ${ACCENT}4d` : undefined,
							borderRadius: 10,
							lineHeight: 1.45,
							color: text ? light.text : light.muted,
						}}
					>
						{text || w.placeholder}
						{caret && (
							<span
								style={{
									display: "inline-block",
									width: 1.5,
									height: 17,
									background: light.text,
									verticalAlign: "-3px",
									marginLeft: 1,
								}}
							/>
						)}
					</div>
				</Field>
				{/* screenshot */}
				<div
					style={{
						position: "absolute",
						left: 18,
						width: BODY_W,
						top: Y.capture - PANEL_TOP,
					}}
				>
					{hasShot ? (
						<div
							style={{
								height: 67,
								display: "flex",
								alignItems: "center",
								gap: 12,
								padding: 7,
								border: `1px solid ${light.border}`,
								borderRadius: 12,
								opacity: shotIn,
								transform: `scale(${0.94 + shotIn * 0.06})`,
							}}
						>
							<div
								style={{
									width: 84,
									height: 51,
									borderRadius: 7,
									border: `1px solid ${light.border}`,
									overflow: "hidden",
									position: "relative",
									flex: "none",
								}}
							>
								<div
									style={{
										position: "absolute",
										left: 0,
										top: 0,
										width: W,
										height: H - CHROME,
										transform: `scale(${84 / W})`,
										transformOrigin: "top left",
									}}
								>
									<ShopPage />
									<div
										style={{
											position: "absolute",
											left: toastRect.x,
											top: toastRect.y,
											width: toastRect.w,
											height: toastRect.h,
											border: `14px solid ${light.danger}`,
											borderRadius: 18,
										}}
									/>
								</div>
							</div>
							<div style={{ display: "flex", gap: 6 }}>
								{[
									{ icon: "edit" as const, label: w.edit, color: light.text },
									{
										icon: "trash" as const,
										label: w.remove,
										color: light.danger,
									},
								].map((b) => (
									<span
										key={b.label}
										style={{
											display: "inline-flex",
											alignItems: "center",
											gap: 6,
											height: 30,
											padding: "0 10px",
											borderRadius: 9,
											background: light.subtle,
											color: b.color,
											fontSize: 12.5,
											fontWeight: 600,
										}}
									>
										<WIcon name={b.icon} size={15} />
										{b.label}
									</span>
								))}
							</div>
						</div>
					) : (
						<>
							<div
								style={{
									height: 44,
									display: "flex",
									alignItems: "center",
									justifyContent: "center",
									gap: 8,
									border: `1.5px dashed ${frame > T.captureClick - 14 ? ACCENT : light.border}`,
									background:
										frame > T.captureClick - 14 ? `${ACCENT}10` : "transparent",
									borderRadius: 10,
									fontWeight: 550,
								}}
							>
								<WIcon name="camera" size={20} color={ACCENT} />
								{w.capture}
							</div>
							<div style={{ fontSize: 12, color: light.muted, marginTop: 6 }}>
								{w.captureHint}
							</div>
						</>
					)}
				</div>
				<Field label={w.emailLabel} top={Y.emailLabel}>
					<div
						style={{
							height: 41,
							padding: "10px 12px",
							border: `1px solid ${light.border}`,
							borderRadius: 10,
							color: light.text,
						}}
					>
						{copy.email}
					</div>
				</Field>
				<div
					style={{
						position: "absolute",
						left: 18,
						width: BODY_W,
						top: Y.submit - PANEL_TOP,
						height: 42,
						borderRadius: 9,
						background: ACCENT,
						color: "#fff",
						fontWeight: 600,
						display: "flex",
						alignItems: "center",
						justifyContent: "center",
						gap: 8,
						transform: `scale(${frame >= T.sendClick - 2 && frame < T.sendClick + 5 ? 0.98 : 1})`,
					}}
				>
					{sending && (
						<span
							style={{
								width: 15,
								height: 15,
								borderRadius: "50%",
								border: "2px solid #fff",
								borderRightColor: "transparent",
								transform: `rotate(${frame * 20}deg)`,
							}}
						/>
					)}
					{sending ? w.sending : w.send}
				</div>
			</div>
			{/* success */}
			{frame >= T.success - 2 && (
				<div
					style={{
						position: "absolute",
						left: 0,
						right: 0,
						top: 74,
						display: "flex",
						flexDirection: "column",
						alignItems: "center",
						gap: 14,
						opacity: success,
						transform: `translateY(${(1 - success) * 16}px)`,
					}}
				>
					<div
						style={{
							width: 52,
							height: 52,
							borderRadius: "50%",
							display: "grid",
							placeItems: "center",
							background: `${ACCENT}24`,
							transform: `scale(${check})`,
						}}
					>
						<WIcon name="check" size={26} color={ACCENT} />
					</div>
					<div style={{ fontSize: 15, fontWeight: 600 }}>{w.success}</div>
				</div>
			)}
		</div>
	);
};

const Editor: React.FC<{ frame: number }> = ({ frame }) => {
	const w = useCopy().widget;
	const inT = progress(frame, T.editorIn, 12);
	const outT = progress(frame, T.editorOut, 12);
	const vis = inT * (1 - outT);
	if (vis <= 0) return null;
	const draw = progress(frame, T.dragStart, T.dragEnd - T.dragStart, ease);
	const tools = ["rect", "ellipse", "arrow", "pen", "blur"] as const;
	return (
		<div style={{ position: "absolute", inset: 0, opacity: vis }}>
			<div
				style={{
					position: "absolute",
					inset: 0,
					background: "rgba(9,9,11,.82)",
				}}
			/>
			<div
				style={{
					position: "absolute",
					left: SHOT_X,
					top: SHOT_Y,
					width: SHOT_W,
					height: SHOT_H,
					overflow: "hidden",
					boxShadow: `0 0 0 2px ${ACCENT}, 0 10px 40px rgba(0,0,0,.5)`,
					transform: `scale(${0.96 + inT * 0.04 - outT * 0.04})`,
				}}
			>
				<div
					style={{
						position: "absolute",
						left: 0,
						top: 0,
						width: W,
						height: H - CHROME,
						transform: `scale(${SHOT_S})`,
						transformOrigin: "top left",
					}}
				>
					<ShopPage />
				</div>
			</div>
			{draw > 0 && (
				<div
					style={{
						position: "absolute",
						left: RECT.x,
						top: RECT.y,
						width: RECT.w * draw,
						height: RECT.h * Math.min(1, draw * 1.15),
						border: `3px solid ${light.danger}`,
						borderRadius: 8,
					}}
				/>
			)}
			<div
				style={{
					position: "absolute",
					left: TOOLBAR_X,
					top: TOOLBAR_Y,
					width: TOOLBAR.w,
					height: TOOLBAR.h,
					borderRadius: 14,
					background: "#18181b",
					color: "#d4d4d8",
					boxShadow:
						"0 12px 32px rgba(0,0,0,.45), 0 0 0 1px rgba(255,255,255,.08)",
					display: "flex",
					alignItems: "center",
					padding: 6,
					gap: 6,
					transform: `translateY(${(1 - inT) * 20}px)`,
				}}
			>
				<div style={{ display: "flex", gap: 2 }}>
					{tools.map((t) => (
						<span
							key={t}
							style={{
								width: 38,
								height: 38,
								borderRadius: 9,
								display: "grid",
								placeItems: "center",
								background: t === "rect" ? ACCENT : "transparent",
								color: t === "rect" ? "#fff" : "#d4d4d8",
							}}
						>
							<WIcon name={t} size={20} />
						</span>
					))}
				</div>
				<span
					style={{ width: 1, height: 24, background: "rgba(255,255,255,.14)" }}
				/>
				<div style={{ display: "flex", gap: 2 }}>
					{(["undo", "clear"] as const).map((t) => (
						<span
							key={t}
							style={{
								width: 38,
								height: 38,
								display: "grid",
								placeItems: "center",
							}}
						>
							<WIcon name={t} size={20} />
						</span>
					))}
				</div>
				<span
					style={{ width: 1, height: 24, background: "rgba(255,255,255,.14)" }}
				/>
				<span
					style={{
						height: 38,
						padding: "0 14px",
						borderRadius: 9,
						background: "#2c2c33",
						color: "#f4f4f5",
						display: "flex",
						alignItems: "center",
						fontWeight: 600,
						fontSize: 13.5,
					}}
				>
					{w.cancel}
				</span>
				<span
					style={{
						height: 38,
						padding: "0 14px",
						borderRadius: 9,
						background: ACCENT,
						color: "#fff",
						display: "flex",
						alignItems: "center",
						gap: 6,
						fontWeight: 600,
						fontSize: 13.5,
					}}
				>
					<WIcon name="check" size={17} />
					{w.done}
				</span>
			</div>
		</div>
	);
};

/** Zoom inside the browser window, anchored on the widget panel. */
const CAM = { x: PANEL.x + PANEL.w, y: 678 };
function cameraZoom(frame: number) {
	const zIn = progress(frame, 58, 34, ease);
	const zOut = progress(frame, 166, 14, ease);
	const zIn2 = progress(frame, 254, 26, ease);
	return 1 + 0.25 * (zIn * (1 - zOut) + zIn2);
}

const Stage: React.FC = () => {
	const copy = useCopy();
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const zoom = cameraZoom(frame);
	const open = frame >= T.openClick;
	const launcherPop = springAt(frame, fps, 10, SPRING.bouncy);
	const flash = interpolate(
		frame,
		[T.captureClick + 4, T.captureClick + 7, T.captureClick + 18],
		[0, 0.9, 0],
		clamp,
	);
	const panelVisible = frame < T.editorIn + 6 || frame > T.editorOut;
	const launcherCx = W - 20 - 26;
	const launcherCy = H - 20 - 26;
	const doneX = TOOLBAR_X + TOOLBAR.w - 6 - 52;
	const points = [
		{ f: 0, x: 420, y: 640 },
		{ f: T.cursorIn, x: 420, y: 640 },
		{ f: T.openClick - 2, x: launcherCx + 4, y: launcherCy + 6 },
		{ f: T.openClick + 10, x: launcherCx + 4, y: launcherCy + 6 },
		{ f: T.fieldClick - 2, x: BODY_X + 150, y: Y.textarea + 60 },
		{ f: T.typeStart + 8, x: BODY_X + 150, y: Y.textarea + 60 },
		{ f: T.typeStart + 30, x: BODY_X + 230, y: Y.textarea + 150 },
		{ f: T.captureClick - 2, x: BODY_X + BODY_W / 2 + 40, y: Y.capture + 24 },
		{ f: T.dragStart - 4, x: RECT.x, y: RECT.y },
		{ f: T.dragStart, x: RECT.x, y: RECT.y },
		{ f: T.dragEnd, x: RECT.x + RECT.w, y: RECT.y + RECT.h },
		{ f: T.doneClick - 2, x: doneX, y: TOOLBAR_Y + 26 },
		{ f: T.doneClick + 8, x: doneX, y: TOOLBAR_Y + 26 },
		{ f: T.sendClick - 2, x: BODY_X + BODY_W / 2 + 30, y: Y.submit + 24 },
		{ f: T.success + 30, x: BODY_X + BODY_W / 2 + 90, y: Y.submit + 90 },
	];
	return (
		<div style={{ position: "relative", width: W, height: H }}>
			<Browser width={W} height={H} url={copy.url.cart}>
				<div
					style={{
						position: "absolute",
						inset: 0,
						transform: `scale(${zoom})`,
						transformOrigin: `${CAM.x}px ${CAM.y - CHROME}px`,
					}}
				>
					<ShopPage spinnerAngle={frame * 9} />
				</div>
			</Browser>
			<div
				style={{
					position: "absolute",
					left: 0,
					right: 0,
					top: CHROME,
					bottom: 0,
					borderRadius: "0 0 16px 16px",
					overflow: "hidden",
				}}
			>
				<div
					style={{
						position: "absolute",
						left: 0,
						top: -CHROME,
						width: W,
						height: H,
						transform: `scale(${zoom})`,
						transformOrigin: `${CAM.x}px ${CAM.y}px`,
					}}
				>
					{open && panelVisible && <Panel frame={frame} fps={fps} />}
					{/* launcher */}
					{panelVisible && (
						<div
							style={{
								position: "absolute",
								left: launcherCx - 26,
								top: launcherCy - 26,
								width: 52,
								height: 52,
								borderRadius: "50%",
								background: ACCENT,
								color: "#fff",
								display: "grid",
								placeItems: "center",
								transform: `scale(${launcherPop * (frame >= T.openClick - 2 && frame < T.openClick + 4 ? 0.94 : 1)})`,
								boxShadow: `0 8px 24px -6px ${ACCENT}aa, 0 2px 6px rgba(0,0,0,.15)`,
							}}
						>
							<WIcon name={open ? "close" : "chat"} size={24} />
						</div>
					)}
					<Editor frame={frame} />
					<div
						style={{
							position: "absolute",
							inset: 0,
							background: "#fff",
							opacity: flash,
						}}
					/>
					<Cursor
						points={points}
						clicks={[
							T.openClick,
							T.fieldClick,
							T.captureClick,
							T.doneClick,
							T.sendClick,
						]}
						show={[T.cursorIn, 360]}
					/>
				</div>
			</div>
		</div>
	);
};

export const Widget: React.FC = () => {
	const w = useCopy().widget;
	const vertical = useVertical();
	return (
		<Scene>
			<Split
				stageW={W}
				stageH={H}
				captionW={560}
				pan={{
					scale: 1.35,
					keys: [
						[0, 590],
						[40, 590],
						[62, 960],
						[168, 960],
						[182, 680],
						[250, 680],
						[264, 960],
					],
				}}
				caption={
					<div
						style={{
							display: "flex",
							flexDirection: "column",
							gap: vertical ? 28 : 26,
						}}
					>
						<Eyebrow
							index="01"
							label={w.eyebrow}
							delay={4}
							size={vertical ? 26 : 20}
						/>
						<KineticText
							text={w.title}
							delay={8}
							size={vertical ? 84 : 70}
							maxWidth={vertical ? 940 : 560}
						/>
						<Subline
							text={w.sub}
							delay={24}
							size={vertical ? 34 : 26}
							maxWidth={vertical ? 900 : 520}
						/>
					</div>
				}
				stage={
					<Tilt delay={2} from={{ rx: 10, ry: vertical ? 0 : -16, z: -260 }}>
						<Stage />
					</Tilt>
				}
			/>
		</Scene>
	);
};
