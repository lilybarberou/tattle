import { useEffect, useMemo, useRef } from "react";
import {
	Animated,
	Easing,
	Pressable,
	StyleSheet,
	Text,
	View,
} from "react-native";
import type { Strings } from "../i18n";
import { Icon } from "./icons";
import type { Theme } from "./theme";

const COLORS = ["#1b6c80", "#4fb3c8", "#eb6834", "#2f70bb", "#1e7b4f"];
const PIECES = 16;

/** Where each bubble flies: up and out, then falls a little (fixed, not random). */
function pieces() {
	return Array.from({ length: PIECES }, (_, i) => {
		const spread = (i / (PIECES - 1) - 0.5) * Math.PI * 1.5;
		const angle = -Math.PI / 2 + spread;
		const distance = 50 + ((i * 37) % 60);
		return {
			dx: Math.cos(angle) * distance,
			dy: Math.sin(angle) * distance,
			size: 6 + ((i * 5) % 5),
			color: COLORS[i % COLORS.length] as string,
			round: i % 3 !== 1,
			turn: `${((i * 73) % 300) - 150}deg`,
		};
	});
}

/**
 * "Thanks, it's sent": the check arrives on a spring, bubbles fly from it and
 * the words rise in. Without `animate` (Reduce Motion), all of it is simply
 * there. The buttons work from the first frame.
 */
export function SuccessMoment({
	t,
	theme,
	next,
	animate,
	onClose,
	onReports,
}: {
	t: Strings;
	theme: Theme;
	/** Where the reply will come. */
	next: string;
	animate: boolean;
	onClose: () => void;
	onReports: () => void;
}) {
	const pop = useRef(new Animated.Value(animate ? 0 : 1)).current;
	const fly = useRef(new Animated.Value(animate ? 0 : 1)).current;
	const rise = useRef(new Animated.Value(animate ? 0 : 1)).current;
	const bits = useMemo(pieces, []);

	useEffect(() => {
		if (!animate) return;
		const run = Animated.parallel([
			Animated.spring(pop, {
				toValue: 1,
				friction: 5,
				tension: 140,
				useNativeDriver: true,
			}),
			Animated.timing(fly, {
				toValue: 1,
				duration: 1000,
				easing: Easing.out(Easing.cubic),
				useNativeDriver: true,
			}),
			Animated.timing(rise, {
				toValue: 1,
				duration: 320,
				delay: 180,
				easing: Easing.out(Easing.cubic),
				useNativeDriver: true,
			}),
		]);
		run.start();
		return () => run.stop();
	}, [animate, pop, fly, rise]);

	const risen = {
		opacity: rise,
		transform: [
			{
				translateY: rise.interpolate({
					inputRange: [0, 1],
					outputRange: [8, 0],
				}),
			},
		],
	};

	return (
		<View style={styles.success}>
			<View style={styles.iconBox}>
				{animate &&
					bits.map((b, i) => (
						<Animated.View
							// biome-ignore lint/suspicious/noArrayIndexKey: a fixed set
							key={i}
							pointerEvents="none"
							style={[
								styles.piece,
								{
									width: b.size,
									height: b.size,
									marginLeft: -b.size / 2,
									marginTop: -b.size / 2,
									borderRadius: b.round ? b.size / 2 : 2,
									backgroundColor: b.color,
									opacity: fly.interpolate({
										inputRange: [0, 0.6, 1],
										outputRange: [1, 1, 0],
									}),
									transform: [
										{
											translateX: fly.interpolate({
												inputRange: [0, 1],
												outputRange: [0, b.dx * 1.1],
											}),
										},
										{
											translateY: fly.interpolate({
												inputRange: [0, 0.55, 1],
												outputRange: [0, b.dy, b.dy + 30],
											}),
										},
										{
											rotate: fly.interpolate({
												inputRange: [0, 1],
												outputRange: ["0deg", b.turn],
											}),
										},
									],
								},
							]}
						/>
					))}
				<Animated.View
					style={[
						styles.icon,
						{
							opacity: pop.interpolate({
								inputRange: [0, 0.5, 1],
								outputRange: [0, 1, 1],
							}),
							transform: [
								{
									scale: pop.interpolate({
										inputRange: [0, 1],
										outputRange: [0.3, 1],
									}),
								},
							],
						},
					]}
				>
					<View
						style={[
							StyleSheet.absoluteFill,
							styles.tint,
							{ backgroundColor: theme.accent },
						]}
					/>
					<Icon name="check" color={theme.accent} size={34} />
				</Animated.View>
			</View>
			<Animated.View style={[styles.words, risen]}>
				<Text
					style={[styles.title, theme.font("600"), { color: theme.fg }]}
					accessibilityLiveRegion="polite"
					accessibilityRole="header"
				>
					{t.success}
				</Text>
				<Text style={[styles.next, theme.font("400"), { color: theme.muted }]}>
					{next}
				</Text>
			</Animated.View>
			<Animated.View style={[styles.actions, risen]}>
				<Pressable
					onPress={onClose}
					accessibilityRole="button"
					style={({ pressed }) => [
						styles.button,
						{
							backgroundColor: theme.subtle,
							borderRadius: theme.buttonRadius,
						},
						pressed && styles.pressed,
					]}
				>
					<Text
						style={[styles.buttonText, theme.font("600"), { color: theme.fg }]}
					>
						{t.close}
					</Text>
				</Pressable>
				<Pressable
					onPress={onReports}
					accessibilityRole="button"
					style={({ pressed }) => [
						styles.button,
						{
							backgroundColor: theme.accent,
							borderRadius: theme.buttonRadius,
						},
						pressed && styles.pressed,
					]}
				>
					<Text
						numberOfLines={1}
						style={[
							styles.buttonText,
							theme.font("600"),
							{ color: theme.accentFg },
						]}
					>
						{t.myReports}
					</Text>
				</Pressable>
			</Animated.View>
		</View>
	);
}

const styles = StyleSheet.create({
	success: {
		alignItems: "center",
		gap: 12,
		paddingTop: 12,
		paddingBottom: 8,
		paddingHorizontal: 20,
	},
	iconBox: { width: 68, height: 68 },
	piece: { position: "absolute", left: "50%", top: "50%" },
	icon: {
		width: 68,
		height: 68,
		borderRadius: 34,
		alignItems: "center",
		justifyContent: "center",
	},
	tint: { borderRadius: 34, opacity: 0.14 },
	words: { alignItems: "center", gap: 4 },
	title: { fontSize: 18, textAlign: "center" },
	next: { fontSize: 15, textAlign: "center" },
	actions: {
		flexDirection: "row",
		gap: 8,
		alignSelf: "stretch",
		marginTop: 10,
	},
	button: {
		flex: 1,
		minHeight: 48,
		alignItems: "center",
		justifyContent: "center",
		paddingHorizontal: 12,
	},
	buttonText: { fontSize: 16 },
	pressed: { opacity: 0.75 },
});
