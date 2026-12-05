import { expoHaptics } from "../optional";

/**
 * A tap the hand feels: "success" when a report is sent, "light" when the
 * team replies. Only with expo-haptics installed; nothing otherwise.
 */
export function haptic(kind: "success" | "light"): void {
	const h = expoHaptics();
	if (!h) return;
	try {
		const done =
			kind === "success"
				? h.notificationAsync(h.NotificationFeedbackType.Success)
				: h.impactAsync(h.ImpactFeedbackStyle.Light);
		void done?.catch?.(() => {});
	} catch {
		// no vibrator, or the module is too old: nothing to feel
	}
}
