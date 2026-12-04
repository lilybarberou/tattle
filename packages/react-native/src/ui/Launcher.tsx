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
import { Bubble } from "./icons";
import { useInsets } from "./insets";
import { useReduceMotion } from "./motion";
import type { Theme } from "./theme";

/** Height of the button, and width when round. */
const SIZE = 52;
const MARGIN = 12;
const TAP_SLOP = 6;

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
}

/** Left position of the button resting on one edge. */
const edgeX = (b: Bounds, toLeft: boolean) =>
	toLeft
		? MARGIN + b.insets.left
		: b.width - b.button - MARGIN - b.insets.right;

/** Keeps the button between the safe area's top and bottom. */
const clampY = (b: Bounds, y: number) => {
	const top = b.insets.top + MARGIN;
	const bottom = b.height - b.insets.bottom - SIZE - MARGIN;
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
	theme,
	unread = 0,
	onPress,
}: {
	side: "left" | "right";
	label: string;
	/** The words next to the icon ("Feedback?"); null for a round button. */
	text?: string | null;
	theme: Theme;
	/** Team replies not read yet, shown as a badge. */
	unread?: number;
	onPress: () => void;
}) {
	const { width, height } = useWindowDimensions();
	const insets = useInsets();
	const reduceMotion = useReduceMotion();
	const [buttonWidth, setButtonWidth] = useState(SIZE);
	const bounds = useRef<Bounds>({ width, height, insets, button: buttonWidth });
	bounds.current = { width, height, insets, button: buttonWidth };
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
		};
		position.setValue({
			x: edgeX(b, resting.current.left),
			y: clampY(b, resting.current.y),
		});
	}, [position, width, height, top, bottom, left, right, buttonWidth]);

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
			onLayout={(e) => setButtonWidth(e.nativeEvent.layout.width)}
			style={[
				styles.button,
				text ? styles.pill : styles.round,
				{
					backgroundColor: theme.accent,
					shadowColor: theme.accent,
					transform: position.getTranslateTransform(),
				},
			]}
		>
			<Animated.View
				style={[styles.content, { transform: [{ translateY: hop }] }]}
			>
				<Bubble color={theme.accentFg} cutout={theme.accent} size={22} />
				{text ? (
					<Text
						numberOfLines={1}
						style={[styles.text, theme.font("600"), { color: theme.accentFg }]}
					>
						{text}
					</Text>
				) : null}
			</Animated.View>
			{unread > 0 && (
				<View
					style={[styles.badge, { borderColor: theme.accent }]}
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
	pill: { paddingLeft: 15, paddingRight: 18, maxWidth: 220 },
	content: { flexDirection: "row", alignItems: "center", gap: 8 },
	text: { fontSize: 15, flexShrink: 1 },
	badge: {
		position: "absolute",
		top: -4,
		right: -4,
		borderWidth: 2,
		borderRadius: 12,
	},
});
