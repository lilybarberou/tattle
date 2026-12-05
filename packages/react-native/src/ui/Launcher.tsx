import { useEffect, useMemo, useRef, useState } from "react";
import {
	Animated,
	PanResponder,
	StyleSheet,
	Text,
	useWindowDimensions,
	View,
} from "react-native";
import type { Insets } from "../optional";
import { haptic } from "./haptics";
import { Badge } from "./Inbox";
import { Bubble, Icon } from "./icons";
import { useInsets } from "./insets";
import { useReduceMotion } from "./motion";
import type { Theme } from "./theme";

/** Height of the button, and width when round. */
const SIZE = 52;
/** The "small" circle: the smallest touch target. */
const SMALL = 44;
/** The "tab": its width against the edge, and the room for its words. */
const TAB_WIDTH = 44;
const TAB_TEXT = 96;
const MARGIN = 12;
const TAP_SLOP = 6;

export type LauncherShapeOnScreen = "label" | "round" | "small" | "tab";

/**
 * A round button that sits on a screen edge. Users drag it up and down or to
 * the other edge when it covers something; it snaps back to the nearest edge.
 */
interface Bounds {
	width: number;
	height: number;
	insets: Insets;
	/** The button's own width: a pill with words is wider than it is tall. */
	button: number;
	/** The button's own height: a tab is taller than it is wide. */
	buttonHeight: number;
	/** The tab rests against the edge, the others a margin away. */
	margin: number;
}

/** Left position of the button resting on one edge. */
const edgeX = (b: Bounds, toLeft: boolean) =>
	toLeft
		? b.margin + b.insets.left
		: b.width - b.button - b.margin - b.insets.right;

/** Keeps the button between the safe area's top and bottom. */
const clampY = (b: Bounds, y: number) => {
	const top = b.insets.top + MARGIN;
	const bottom = b.height - b.insets.bottom - b.buttonHeight - MARGIN;
	return Math.min(Math.max(y, top), Math.max(top, bottom));
};

/**
 * A round button that sits on a screen edge. Users drag it up and down or to
 * the other edge when it covers something; it snaps back to the nearest edge.
 */
export function Launcher({
	side,
	label,
	text = null,
	shape = text ? "label" : "round",
	icon = "bubble",
	theme,
	unread = 0,
	onPress,
}: {
	side: "left" | "right";
	label: string;
	/** The words next to the icon ("Feedback?"), or along the tab; null for a round button. */
	text?: string | null;
	shape?: LauncherShapeOnScreen;
	icon?: "bubble" | "bug";
	theme: Theme;
	/** Team replies not read yet, shown as a badge. */
	unread?: number;
	onPress: () => void;
}) {
	const { width, height } = useWindowDimensions();
	const insets = useInsets();
	const reduceMotion = useReduceMotion();
	const tab = shape === "tab";
	const margin = tab ? 0 : MARGIN;
	const [size, setSize] = useState({
		width: tab ? TAB_WIDTH : shape === "small" ? SMALL : SIZE,
		height: tab ? TAB_TEXT + 60 : shape === "small" ? SMALL : SIZE,
	});
	const buttonWidth = size.width;
	const buttonHeight = size.height;
	const bounds = useRef<Bounds>({
		width,
		height,
		insets,
		button: buttonWidth,
		buttonHeight,
		margin,
	});
	bounds.current = {
		width,
		height,
		insets,
		button: buttonWidth,
		buttonHeight,
		margin,
	};
	// The tab's rounded corners face away from its edge.
	const [onLeft, setOnLeft] = useState(side === "left");
	const hop = useRef(new Animated.Value(0)).current;
	const onPressRef = useRef(onPress);
	onPressRef.current = onPress;

	const resting = useRef({
		left: side === "left",
		y: Math.round(height * 0.62),
	});
	const position = useRef(
		new Animated.ValueXY({
			x: edgeX(bounds.current, resting.current.left),
			y: clampY(bounds.current, resting.current.y),
		}),
	).current;

	// Keep the button on its edge when the window or its width changes
	// (rotation, split view, the words measured).
	const { top, bottom, left, right } = insets;
	useEffect(() => {
		const b = {
			width,
			height,
			insets: { top, bottom, left, right },
			button: buttonWidth,
			buttonHeight,
			margin,
		};
		position.setValue({
			x: edgeX(b, resting.current.left),
			y: clampY(b, resting.current.y),
		});
	}, [
		position,
		width,
		height,
		top,
		bottom,
		left,
		right,
		buttonWidth,
		buttonHeight,
		margin,
	]);

	// The team replied: a small jump, and one light tap in the hand.
	// The first count after the app starts is not news: it jumps, no tap.
	const lastUnread = useRef(unread);
	const firstCount = useRef(unread === 0);
	useEffect(() => {
		const grew = unread > lastUnread.current;
		lastUnread.current = unread;
		if (!grew) return;
		if (firstCount.current) firstCount.current = false;
		else haptic("light");
		if (reduceMotion) return;
		hop.setValue(0);
		Animated.sequence([
			Animated.timing(hop, {
				toValue: -14,
				duration: 180,
				useNativeDriver: true,
			}),
			Animated.spring(hop, {
				toValue: 0,
				friction: 4,
				tension: 160,
				useNativeDriver: true,
			}),
		]).start();
	}, [unread, reduceMotion, hop]);

	const responder = useMemo(
		() =>
			PanResponder.create({
				onStartShouldSetPanResponder: () => true,
				onPanResponderGrant: () => {
					position.stopAnimation();
					position.setOffset({
						x: edgeX(bounds.current, resting.current.left),
						y: clampY(bounds.current, resting.current.y),
					});
					position.setValue({ x: 0, y: 0 });
				},
				onPanResponderMove: Animated.event(
					[null, { dx: position.x, dy: position.y }],
					{ useNativeDriver: false },
				),
				onPanResponderRelease: (_event, gesture) => {
					position.flattenOffset();
					const b = bounds.current;
					const tapped =
						Math.abs(gesture.dx) < TAP_SLOP && Math.abs(gesture.dy) < TAP_SLOP;
					if (!tapped) {
						const centerX =
							edgeX(b, resting.current.left) + gesture.dx + b.button / 2;
						resting.current = {
							left: centerX < b.width / 2,
							y: clampY(b, clampY(b, resting.current.y) + gesture.dy),
						};
						setOnLeft(resting.current.left);
					}
					Animated.spring(position, {
						toValue: {
							x: edgeX(b, resting.current.left),
							y: clampY(b, resting.current.y),
						},
						useNativeDriver: false,
						friction: 7,
					}).start();
					if (tapped) onPressRef.current();
				},
				onPanResponderTerminate: () => {
					position.flattenOffset();
					position.setValue({
						x: edgeX(bounds.current, resting.current.left),
						y: clampY(bounds.current, resting.current.y),
					});
				},
			}),
		[position],
	);

	return (
		<Animated.View
			{...responder.panHandlers}
			accessible
			accessibilityRole="button"
			accessibilityLabel={label}
			onAccessibilityTap={onPress}
			onLayout={(e) => {
				const { width: w, height: h } = e.nativeEvent.layout;
				setSize((current) =>
					current.width === w && current.height === h
						? current
						: { width: w, height: h },
				);
			}}
			style={[
				styles.button,
				shape === "label"
					? styles.pill
					: shape === "small"
						? styles.small
						: tab
							? [styles.tab, onLeft ? styles.tabLeft : styles.tabRight]
							: styles.round,
				{
					backgroundColor: theme.accent,
					shadowColor: theme.accent,
					transform: position.getTranslateTransform(),
				},
			]}
		>
			<Animated.View
				style={[
					tab ? styles.tabContent : styles.content,
					{ transform: [{ translateY: hop }] },
				]}
			>
				{icon === "bug" ? (
					<Icon
						name="bug"
						color={theme.accentFg}
						size={shape === "small" || tab ? 18 : 22}
					/>
				) : (
					<Bubble
						color={theme.accentFg}
						cutout={theme.accent}
						size={shape === "small" || tab ? 20 : 22}
					/>
				)}
				{text && (shape === "label" || tab) ? (
					<View style={tab ? styles.tabTextBox : undefined}>
						<Text
							numberOfLines={1}
							style={[
								tab ? styles.tabText : styles.text,
								theme.font("600"),
								{ color: theme.accentFg },
							]}
						>
							{text}
						</Text>
					</View>
				) : null}
			</Animated.View>
			{unread > 0 && (
				<View
					style={[
						styles.badge,
						// Away from the edge the tab rests on.
						tab && !onLeft && styles.badgeInside,
						{ borderColor: theme.accent },
					]}
					pointerEvents="none"
				>
					<Badge theme={theme} count={unread} inverted />
				</View>
			)}
		</Animated.View>
	);
}

const styles = StyleSheet.create({
	button: {
		position: "absolute",
		left: 0,
		top: 0,
		height: SIZE,
		borderRadius: SIZE / 2,
		alignItems: "center",
		justifyContent: "center",
		shadowOffset: { width: 0, height: 6 },
		shadowOpacity: 0.35,
		shadowRadius: 12,
		elevation: 6,
	},
	round: { width: SIZE },
	small: { width: SMALL, height: SMALL, borderRadius: SMALL / 2 },
	pill: { paddingLeft: 15, paddingRight: 18, maxWidth: 220 },
	tab: { width: TAB_WIDTH, height: undefined, paddingVertical: 14 },
	tabRight: {
		borderTopRightRadius: 0,
		borderBottomRightRadius: 0,
		borderTopLeftRadius: 10,
		borderBottomLeftRadius: 10,
	},
	tabLeft: {
		borderTopLeftRadius: 0,
		borderBottomLeftRadius: 0,
		borderTopRightRadius: 10,
		borderBottomRightRadius: 10,
	},
	content: { flexDirection: "row", alignItems: "center", gap: 8 },
	tabContent: { alignItems: "center", gap: 8 },
	text: { fontSize: 15, flexShrink: 1 },
	// Turned to read from bottom to top, as on the web.
	tabTextBox: {
		width: TAB_WIDTH,
		height: TAB_TEXT,
		alignItems: "center",
		justifyContent: "center",
	},
	tabText: {
		width: TAB_TEXT,
		fontSize: 13.5,
		textAlign: "center",
		transform: [{ rotate: "-90deg" }],
	},
	badge: {
		position: "absolute",
		top: -4,
		right: -4,
		borderWidth: 2,
		borderRadius: 12,
	},
	badgeInside: { right: undefined, left: -4 },
});
