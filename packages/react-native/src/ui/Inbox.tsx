import { useEffect, useRef, useState } from "react";
import {
	ActivityIndicator,
	Pressable,
	StyleSheet,
	Text,
	TextInput,
	View,
} from "react-native";
import type { Strings } from "../i18n";
import { MAX_MESSAGE_LENGTH } from "../payload";
import { initials, STEPS, stepOf } from "../progress";
import {
	fetchThread,
	markRead,
	ReporterApiError,
	type ReporterStatus,
	type ReportSummary,
	sendMessage,
	statusLabel,
	type Thread,
} from "../reporter";
import type { Locale } from "../types";
import { Icon } from "./icons";
import { offset, type Theme } from "./theme";

const formatDate = (iso: string, locale: Locale) => {
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return "";
	try {
		return new Intl.DateTimeFormat(locale, {
			day: "numeric",
			month: "short",
			hour: "numeric",
			minute: "2-digit",
		}).format(date);
	} catch {
		return date.toLocaleString();
	}
};

/** Each step has its color, on a dot: the words stay in the text color. */
const STEP_COLORS: Partial<Record<ReporterStatus, string>> = {
	planned: "#2f70bb",
	in_progress: "#a86f0c",
	fixed: "#1e7b4f",
};

function StatusPill({
	t,
	theme,
	status,
	type,
}: {
	t: Strings;
	theme: Theme;
	status: ReporterStatus;
	type: "bug" | "feature";
}) {
	const color = STEP_COLORS[status] ?? theme.muted;
	return (
		<View style={[styles.pill, { backgroundColor: theme.subtle }]}>
			<View
				style={[
					StyleSheet.absoluteFill,
					styles.pillTint,
					{ backgroundColor: color },
				]}
			/>
			<View style={[styles.pillDot, { backgroundColor: color }]} />
			<Text style={[styles.pillText, theme.font("600"), { color: theme.fg }]}>
				{statusLabel(t, status, type)}
			</Text>
		</View>
	);
}

/** Received, planned, in progress, fixed: where the report is, as a bar. */
function Steps({
	t,
	theme,
	status,
	type,
}: {
	t: Strings;
	theme: Theme;
	status: ReporterStatus;
	type: "bug" | "feature";
}) {
	const current = stepOf(status);
	// Not kept: it left the steps, its pill says so.
	if (current < 0)
		return (
			<View style={styles.threadHead}>
				<StatusPill t={t} theme={theme} status={status} type={type} />
			</View>
		);
	return (
		<View
			style={styles.steps}
			accessible
			accessibilityLabel={`${t.progress}: ${statusLabel(t, status, type)}`}
		>
			{STEPS.map((step, i) => (
				<View key={step} style={styles.step}>
					<View
						style={[
							styles.stepBar,
							{ backgroundColor: i <= current ? theme.accent : theme.border },
						]}
					/>
					<Text
						numberOfLines={1}
						style={[
							styles.stepText,
							theme.font(i === current ? "600" : "400"),
							{ color: i === current ? theme.fg : theme.muted },
						]}
					>
						{statusLabel(t, step, type)}
					</Text>
				</View>
			))}
		</View>
	);
}

/** The entry at the top of the form, once this person has sent something. */
export function ReportsEntry({
	t,
	theme,
	unread,
	onPress,
}: {
	t: Strings;
	theme: Theme;
	unread: number;
	onPress: () => void;
}) {
	return (
		<Pressable
			onPress={onPress}
			accessibilityRole="button"
			accessibilityLabel={
				unread > 0
					? `${t.myReports}, ${t.unreadReplies}: ${unread}`
					: t.myReports
			}
			style={({ pressed }) => [
				styles.entry,
				{ borderColor: theme.border, borderRadius: theme.radius },
				pressed && { backgroundColor: theme.subtle },
			]}
		>
			<Icon name="chat" color={theme.accent} size={18} />
			<Text style={[styles.entryText, theme.font("500"), { color: theme.fg }]}>
				{t.myReports}
			</Text>
			{unread > 0 && <Badge theme={theme} count={unread} />}
		</Pressable>
	);
}

export function Badge({
	theme,
	count,
	inverted,
}: {
	theme: Theme;
	count: number;
	inverted?: boolean;
}) {
	return (
		<View
			style={[
				styles.badge,
				{ backgroundColor: inverted ? theme.accentFg : theme.accent },
			]}
		>
			<Text
				style={[
					styles.badgeText,
					theme.font("700"),
					{ color: inverted ? theme.accent : theme.accentFg },
				]}
			>
				{count > 9 ? "9+" : String(count)}
			</Text>
		</View>
	);
}

export function ReportList({
	t,
	theme,
	locale,
	reports,
	failed,
	onOpen,
	onNew,
}: {
	t: Strings;
	theme: Theme;
	locale: Locale;
	reports: ReportSummary[];
	failed: boolean;
	onOpen: (id: string) => void;
	/** Writes a new report, from the list. */
	onNew?: () => void;
}) {
	const newReport = onNew ? (
		<Pressable
			onPress={onNew}
			accessibilityRole="button"
			style={({ pressed }) => [
				styles.newReport,
				{ backgroundColor: theme.subtle, borderRadius: theme.buttonRadius },
				pressed && styles.pressed,
			]}
		>
			<Icon name="plus" color={theme.fg} size={18} />
			<Text style={[styles.sendText, theme.font("600"), { color: theme.fg }]}>
				{t.newReport}
			</Text>
		</Pressable>
	) : null;
	if (reports.length === 0)
		return (
			<View style={styles.list}>
				<Text
					style={[
						styles.empty,
						theme.font("400"),
						{ color: failed ? theme.danger : theme.muted },
					]}
				>
					{failed ? t.loadFailed : t.noReports}
				</Text>
				{newReport}
			</View>
		);
	return (
		<View style={styles.list}>
			{reports.map((report) => (
				<Pressable
					key={report.id}
					onPress={() => onOpen(report.id)}
					accessibilityRole="button"
					accessibilityHint={report.unread > 0 ? t.unreadReplies : undefined}
					style={({ pressed }) => [
						styles.item,
						{
							borderColor: report.unread > 0 ? theme.accent : theme.border,
							borderRadius: theme.radius,
						},
						pressed && { backgroundColor: theme.subtle },
					]}
				>
					<View style={styles.itemText}>
						<Text
							numberOfLines={1}
							style={[styles.itemTitle, theme.font("600"), { color: theme.fg }]}
						>
							{report.title}
						</Text>
						{/* A reply waiting is said in words, not with a dot. */}
						<Text
							style={[
								styles.itemMeta,
								theme.font(report.unread > 0 ? "600" : "400"),
								{ color: report.unread > 0 ? theme.accent : theme.muted },
							]}
						>
							{report.unread > 0
								? t.unreadReplies
								: report.type === "bug"
									? t.typeBug
									: t.typeFeature}{" "}
							· {formatDate(report.updatedAt, locale)}
						</Text>
					</View>
					<View style={styles.itemSide}>
						<StatusPill
							t={t}
							theme={theme}
							status={report.status}
							type={report.type}
						/>
					</View>
				</Pressable>
			))}
			{newReport}
		</View>
	);
}

/** One conversation: the report, the messages, a reply box. */
export function ThreadScreen({
	t,
	theme,
	locale,
	apiUrl,
	headers,
	reportId,
	unread,
	onRead,
}: {
	t: Strings;
	theme: Theme;
	locale: Locale;
	apiUrl: string;
	headers: () => Promise<Record<string, string> | null>;
	reportId: string;
	unread: boolean;
	onRead: () => void;
}) {
	const [thread, setThread] = useState<Thread | null>(null);
	const [failed, setFailed] = useState(false);
	const [body, setBody] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [sending, setSending] = useState(false);
	// The conversation on screen now: answers for another one are dropped.
	const shownId = useRef<string | null>(reportId);

	// biome-ignore lint/correctness/useExhaustiveDependencies: loads once per conversation
	useEffect(() => {
		let active = true;
		shownId.current = reportId;
		setThread(null);
		setFailed(false);
		void (async () => {
			const h = await headers();
			if (!active) return;
			if (!h) return setFailed(true);
			let loaded: Thread;
			try {
				loaded = await fetchThread(apiUrl, h, reportId);
			} catch {
				if (active) setFailed(true);
				return;
			}
			if (!active) return;
			setThread(loaded);
			if (!unread) return;
			try {
				await markRead(apiUrl, h, reportId);
			} catch {
				// Still unread on the server: the conversation stays shown.
				return;
			}
			if (active) onRead();
		})();
		return () => {
			active = false;
			shownId.current = null;
		};
	}, [reportId]);

	const send = async () => {
		const text = body.trim();
		if (!thread || sending) return;
		if (!text) return setError(t.emptyMessage);
		const id = thread.id;
		const stillShown = () => shownId.current === id;
		setSending(true);
		setError(null);
		try {
			const h = await headers();
			if (!h) throw new ReporterApiError("", 404);
			const message = await sendMessage(apiUrl, h, id, text);
			if (!stillShown()) return;
			setThread((current) =>
				current?.id === id && !current.messages.some((m) => m.id === message.id)
					? { ...current, messages: [...current.messages, message] }
					: current,
			);
			setBody("");
		} catch (err) {
			if (!stillShown()) return;
			setError(
				err instanceof ReporterApiError && err.status === 0
					? t.networkError
					: (err instanceof Error && err.message) || t.genericError,
			);
		} finally {
			setSending(false);
		}
	};

	if (failed)
		return (
			<Text style={[styles.empty, theme.font("400"), { color: theme.danger }]}>
				{t.loadFailed}
			</Text>
		);
	if (!thread)
		return <ActivityIndicator style={styles.loading} color={theme.accent} />;

	const bubbles = [
		{
			id: "report",
			mine: true,
			name: t.you,
			body: thread.message,
			at: thread.createdAt,
		},
		...thread.messages.map((m) => ({
			id: m.id,
			mine: m.from === "reporter",
			name: m.from === "reporter" ? t.you : m.name || t.team,
			body: m.body,
			at: m.createdAt,
		})),
	];

	return (
		<View style={styles.thread}>
			<Steps t={t} theme={theme} status={thread.status} type={thread.type} />
			{/* Mine on the right, tinted; the team's on the left, with a face. */}
			{bubbles.map((b) => {
				const r = theme.radius + 3;
				const bubble = (
					<View
						key="bubble"
						style={[
							styles.bubble,
							{
								backgroundColor: b.mine ? theme.bg : theme.subtle,
								borderTopLeftRadius: r,
								borderTopRightRadius: r,
								borderBottomLeftRadius: b.mine ? r : 4,
								borderBottomRightRadius: b.mine ? 4 : r,
							},
						]}
					>
						{b.mine && (
							<View
								style={[
									StyleSheet.absoluteFill,
									styles.mineTint,
									{ backgroundColor: theme.accent },
								]}
							/>
						)}
						<Text
							style={[
								styles.bubbleMeta,
								theme.font("400"),
								{ color: b.mine ? theme.fg : theme.muted },
								b.mine && styles.mineMeta,
							]}
						>
							{b.name} · {formatDate(b.at, locale)}
						</Text>
						<Text
							style={[
								styles.bubbleText,
								theme.font("400"),
								{ color: theme.fg },
							]}
						>
							{b.body}
						</Text>
					</View>
				);
				return b.mine ? (
					<View key={b.id} style={styles.mine}>
						{bubble}
					</View>
				) : (
					<View key={b.id} style={styles.theirs}>
						<View
							style={[styles.avatar, { backgroundColor: theme.fg }]}
							accessibilityElementsHidden
							importantForAccessibility="no-hide-descendants"
						>
							<Text
								style={[
									styles.avatarText,
									theme.font("600"),
									{ color: theme.bg },
								]}
							>
								{initials(b.name)}
							</Text>
						</View>
						{bubble}
					</View>
				);
			})}
			<View
				style={[
					styles.replyRow,
					{
						borderRadius: theme.radius,
						borderColor: theme.border,
						backgroundColor: theme.bg,
					},
				]}
			>
				<TextInput
					testID="tattle-reply"
					value={body}
					onChangeText={(value) => {
						setBody(value);
						if (error) setError(null);
					}}
					placeholder={t.replyPlaceholder}
					placeholderTextColor={theme.muted}
					accessibilityLabel={t.replyLabel}
					multiline
					maxLength={MAX_MESSAGE_LENGTH}
					textAlignVertical="top"
					style={[styles.input, theme.font("400"), { color: theme.fg }]}
				/>
				<Pressable
					testID="tattle-reply-send"
					onPress={send}
					disabled={sending}
					accessibilityRole="button"
					accessibilityLabel={sending ? t.sending : t.send}
					accessibilityState={{ busy: sending }}
					style={({ pressed }) => [
						styles.send,
						{
							backgroundColor: theme.accent,
							borderRadius: offset(theme.buttonRadius, -2),
						},
						(pressed || sending) && styles.pressed,
					]}
				>
					{sending ? (
						<ActivityIndicator size="small" color={theme.accentFg} />
					) : (
						<Icon name="send" color={theme.accentFg} size={18} />
					)}
				</Pressable>
			</View>
			{error && (
				<Text
					style={[
						styles.error,
						theme.font("400"),
						{
							color: theme.danger,
							backgroundColor: theme.dangerBg,
							borderRadius: offset(theme.radius, -1),
						},
					]}
					accessibilityLiveRegion="assertive"
				>
					{error}
				</Text>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	entry: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		minHeight: 44,
		paddingHorizontal: 14,
		borderWidth: 1,
	},
	entryText: { flex: 1, fontSize: 15 },
	badge: {
		minWidth: 20,
		height: 20,
		paddingHorizontal: 6,
		borderRadius: 10,
		alignItems: "center",
		justifyContent: "center",
	},
	badgeText: { fontSize: 12 },
	list: { gap: 8 },
	item: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		paddingHorizontal: 14,
		paddingVertical: 11,
		borderWidth: 1,
	},
	itemText: { flex: 1, gap: 3 },
	itemTitle: { fontSize: 15 },
	itemMeta: { fontSize: 12.5 },
	itemSide: { alignItems: "flex-end", gap: 6 },
	pill: {
		flexDirection: "row",
		alignItems: "center",
		gap: 5,
		paddingHorizontal: 9,
		paddingVertical: 3,
		borderRadius: 999,
		overflow: "hidden",
	},
	pillTint: { opacity: 0.12 },
	pillDot: { width: 7, height: 7, borderRadius: 4 },
	steps: { flexDirection: "row", gap: 4 },
	step: { flex: 1, gap: 5 },
	stepBar: { height: 4, borderRadius: 2 },
	stepText: { fontSize: 12 },
	newReport: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
		minHeight: 48,
		marginTop: 4,
	},
	pillText: { fontSize: 12 },
	empty: { fontSize: 14, textAlign: "center", paddingVertical: 20 },
	loading: { paddingVertical: 24 },
	thread: { gap: 10 },
	threadHead: {
		flexDirection: "row",
		alignItems: "flex-start",
		justifyContent: "space-between",
		gap: 10,
	},
	threadTitle: { flex: 1, fontSize: 16 },
	mine: { alignSelf: "flex-end", maxWidth: "84%" },
	theirs: {
		flexDirection: "row",
		alignItems: "flex-end",
		gap: 8,
		maxWidth: "92%",
	},
	avatar: {
		width: 28,
		height: 28,
		borderRadius: 14,
		alignItems: "center",
		justifyContent: "center",
	},
	avatarText: { fontSize: 11 },
	bubble: {
		flexShrink: 1,
		paddingHorizontal: 12,
		paddingVertical: 9,
		overflow: "hidden",
	},
	mineTint: { opacity: 0.12 },
	mineMeta: { opacity: 0.75 },
	bubbleMeta: { fontSize: 12, marginBottom: 2 },
	bubbleText: { fontSize: 15 },
	replyRow: {
		flexDirection: "row",
		alignItems: "flex-end",
		gap: 8,
		borderWidth: 1,
		padding: 5,
		paddingLeft: 0,
		marginTop: 4,
	},
	input: {
		flex: 1,
		paddingHorizontal: 12,
		paddingVertical: 10,
		fontSize: 16,
		minHeight: 42,
		maxHeight: 140,
	},
	error: {
		fontSize: 14,
		paddingHorizontal: 12,
		paddingVertical: 10,
		overflow: "hidden",
	},
	send: {
		width: 44,
		height: 42,
		alignItems: "center",
		justifyContent: "center",
	},
	sendText: { fontSize: 16 },
	pressed: { opacity: 0.75 },
});
