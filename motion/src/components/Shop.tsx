import { useCopy } from "../i18n";
import { light } from "../theme";

/** A fictional shop's cart page, the app the reporter is using. 1180×716. */
export const ShopPage: React.FC<{
	spinnerAngle?: number;
	showToast?: number;
}> = ({ spinnerAngle = 0, showToast = 1 }) => {
	const t = useCopy().shop;
	const ink = "#18181b";
	const muted = "#71717a";
	const line = "#ececef";
	const tints = ["#f2e6d3", "#f6eedf"];
	const items = t.items.map((it, i) => ({ ...it, tint: tints[i] }));
	return (
		<div
			style={{
				position: "absolute",
				inset: 0,
				background: "#fafafa",
				color: ink,
				fontSize: 15,
			}}
		>
			<div
				style={{
					height: 64,
					display: "flex",
					alignItems: "center",
					padding: "0 40px",
					borderBottom: `1px solid ${line}`,
					background: "#fff",
					gap: 28,
				}}
			>
				<span
					style={{ fontWeight: 700, fontSize: 20, letterSpacing: "-0.02em" }}
				>
					lune<span style={{ color: "#c9a46a" }}>.</span>
				</span>
				{t.nav.map((n) => (
					<span key={n} style={{ color: muted }}>
						{n}
					</span>
				))}
			</div>
			<div style={{ display: "flex", gap: 36, padding: "36px 40px" }}>
				<div style={{ flex: 1 }}>
					<div
						style={{ fontSize: 30, fontWeight: 600, letterSpacing: "-0.02em" }}
					>
						{t.cart}
					</div>
					<div style={{ color: muted, marginTop: 4 }}>{t.count}</div>
					<div
						style={{
							marginTop: 26,
							display: "flex",
							flexDirection: "column",
							gap: 14,
						}}
					>
						{items.map((it) => (
							<div
								key={it.name}
								style={{
									display: "flex",
									alignItems: "center",
									gap: 18,
									padding: 16,
									background: "#fff",
									border: `1px solid ${line}`,
									borderRadius: 14,
								}}
							>
								<div
									style={{
										width: 84,
										height: 84,
										borderRadius: 10,
										background: it.tint,
										display: "grid",
										placeItems: "center",
									}}
								>
									<div
										style={{
											width: 34,
											height: 34,
											borderRadius: "50%",
											background:
												"radial-gradient(circle at 35% 35%, #fff6e0, #d9b67a)",
											boxShadow: "0 0 24px rgba(217,182,122,0.7)",
										}}
									/>
								</div>
								<div style={{ flex: 1 }}>
									<div style={{ fontWeight: 600, fontSize: 17 }}>{it.name}</div>
									<div style={{ color: muted, marginTop: 3 }}>{it.meta}</div>
								</div>
								<div style={{ fontWeight: 600 }}>{it.price}</div>
							</div>
						))}
					</div>
				</div>
				<div
					style={{
						width: 360,
						alignSelf: "flex-start",
						marginTop: 76,
						padding: 24,
						background: "#fff",
						border: `1px solid ${line}`,
						borderRadius: 16,
						display: "flex",
						flexDirection: "column",
						gap: 12,
					}}
				>
					<Row label={t.subtotal} value={t.amount} muted={muted} />
					<Row label={t.shipping} value={t.free} muted={muted} />
					<div style={{ height: 1, background: line, margin: "4px 0" }} />
					<Row label={t.total} value={t.amount} bold muted={muted} />
					<div
						style={{
							marginTop: 8,
							height: 50,
							borderRadius: 12,
							background: "#27272a",
							color: "#fafafa",
							display: "flex",
							alignItems: "center",
							justifyContent: "center",
							gap: 10,
							fontWeight: 600,
							opacity: 0.85,
						}}
					>
						<span
							style={{
								width: 16,
								height: 16,
								borderRadius: "50%",
								border: "2px solid #fafafa",
								borderRightColor: "transparent",
								transform: `rotate(${spinnerAngle}deg)`,
							}}
						/>
						{t.pay}
					</div>
				</div>
			</div>
			{/* the app's own error toast */}
			<div
				style={{
					position: "absolute",
					top: 22,
					right: 30,
					width: 350,
					padding: "12px 16px",
					background: "#fff",
					borderRadius: 12,
					border: "1px solid #fde2e2",
					boxShadow: "0 12px 30px -10px rgba(0,0,0,0.18)",
					display: "flex",
					gap: 12,
					alignItems: "flex-start",
					opacity: showToast,
					transform: `translateY(${(1 - showToast) * -10}px)`,
				}}
			>
				<span
					style={{
						marginTop: 3,
						width: 18,
						height: 18,
						borderRadius: "50%",
						background: light.danger,
						color: "#fff",
						display: "grid",
						placeItems: "center",
						fontSize: 12,
						fontWeight: 700,
						flex: "none",
					}}
				>
					!
				</span>
				<div>
					<div style={{ fontWeight: 600 }}>{t.errorTitle}</div>
					<div style={{ color: muted, fontSize: 13.5 }}>{t.errorBody}</div>
				</div>
			</div>
		</div>
	);
};

const Row: React.FC<{
	label: string;
	value: string;
	bold?: boolean;
	muted: string;
}> = ({ label, value, bold, muted }) => (
	<div
		style={{
			display: "flex",
			justifyContent: "space-between",
			fontWeight: bold ? 650 : 400,
			fontSize: bold ? 18 : 15,
			color: bold ? undefined : muted,
		}}
	>
		<span>{label}</span>
		<span style={{ color: bold ? undefined : "#18181b" }}>{value}</span>
	</div>
);

/** Light browser chrome around a page. */
export const Browser: React.FC<{
	width: number;
	height: number;
	url: string;
	children: React.ReactNode;
}> = ({ width, height, url, children }) => (
	<div
		style={{
			width,
			height,
			borderRadius: 16,
			overflow: "hidden",
			background: "#fff",
			boxShadow:
				"0 50px 120px -30px rgba(0,0,0,0.8), 0 0 0 1px rgba(255,255,255,0.08), 0 0 80px -20px rgba(79,179,200,0.25)",
			position: "relative",
		}}
	>
		<div
			style={{
				height: 44,
				background: "#f1f1f3",
				borderBottom: "1px solid #e4e4e7",
				display: "flex",
				alignItems: "center",
				padding: "0 16px",
				gap: 8,
			}}
		>
			{["#ff5f57", "#febc2e", "#28c840"].map((c) => (
				<span
					key={c}
					style={{ width: 12, height: 12, borderRadius: 6, background: c }}
				/>
			))}
			<div
				style={{
					margin: "0 auto",
					width: 380,
					height: 28,
					borderRadius: 8,
					background: "#fff",
					border: "1px solid #e4e4e7",
					display: "flex",
					alignItems: "center",
					justifyContent: "center",
					fontSize: 13,
					color: "#71717a",
				}}
			>
				{url}
			</div>
		</div>
		<div
			style={{
				position: "absolute",
				top: 44,
				left: 0,
				right: 0,
				bottom: 0,
				overflow: "hidden",
			}}
		>
			{children}
		</div>
	</div>
);
