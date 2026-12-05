import { getStrings, type Strings } from "@widget/i18n";
import { icons } from "@widget/ui/icons";
import type { ReactNode } from "react";
import type { Lang } from "@/i18n";

/**
 * Tattle's web widget, drawn in HTML for the demo and the tour of the
 * widget: same texts (packages/widget/src/i18n.ts, imported), same icons
 * (packages/widget/src/ui/icons.ts, imported), same ink colours and shapes
 * (styles/widget.css). The real one sits bottom right of the page.
 */
export const widgetWords = (lang: Lang): Strings => getStrings(lang);

export type WidgetIcon = keyof typeof icons;

/** One of the widget's own icons (constant SVG strings from its package). */
export function WIcon({
	name,
	size = 20,
}: {
	name: WidgetIcon;
	size?: number;
}) {
	return (
		<span
			className="w-ico"
			style={{ width: size, height: size }}
			aria-hidden="true"
			// biome-ignore lint/security/noDangerouslySetInnerHtml: the widget's own constant icons
			dangerouslySetInnerHTML={{ __html: icons[name] }}
		/>
	);
}

export function WPanel({
	title,
	back,
	closeLabel,
	backLabel,
	onClose,
	children,
	className,
}: {
	title: string;
	back?: boolean;
	closeLabel: string;
	backLabel?: string;
	/** Without it, the close button is drawn but does nothing. */
	onClose?: () => void;
	children: ReactNode;
	className?: string;
}) {
	return (
		<div className={className ? `w-panel ${className}` : "w-panel"}>
			<div className="w-head">
				<span className="w-head-l">
					{back && (
						<span className="w-ibtn w-back" title={backLabel}>
							<WIcon name="back" />
						</span>
					)}
					<p className="w-title">{title}</p>
				</span>
				{onClose ? (
					<button
						type="button"
						className="w-ibtn"
						aria-label={closeLabel}
						onClick={onClose}
					>
						<WIcon name="close" />
					</button>
				) : (
					<span className="w-ibtn" title={closeLabel}>
						<WIcon name="close" />
					</span>
				)}
			</div>
			<div className="w-body">{children}</div>
		</div>
	);
}

/** The floating button: "Round and words", or the cross while open. */
export function WLauncher({
	open,
	words,
	onClick,
}: {
	open: boolean;
	words: Strings;
	onClick?: () => void;
}) {
	const inner = open ? (
		<WIcon name="close" size={22} />
	) : (
		<>
			<WIcon name="bubble" size={20} />
			{words.launcherText}
		</>
	);
	if (!onClick)
		return (
			<span className={open ? "w-launch" : "w-launch lbl"} aria-hidden="true">
				{inner}
			</span>
		);
	return (
		<button
			type="button"
			className={open ? "w-launch" : "w-launch lbl"}
			aria-label={open ? words.closeLauncher : words.launcher}
			aria-expanded={open}
			onClick={onClick}
		>
			{inner}
		</button>
	);
}

/** A report in "My reports". */
export type MineItem = {
	title: string;
	status: string;
	meta: string;
	/** The team replied: highlighted, like in the widget. */
	reply?: boolean;
	tone?: "acc";
};

export function WMine({ items }: { items: MineItem[] }) {
	return (
		<ul className="w-mine">
			{items.map((item) => (
				<li
					key={item.title}
					className={item.reply ? "w-item w-item-unread" : "w-item"}
				>
					<b>{item.title}</b>
					<span className={item.tone ? "w-status acc" : "w-status"}>
						{item.status}
					</span>
					<span className="w-item-meta">{item.meta}</span>
				</li>
			))}
		</ul>
	);
}
