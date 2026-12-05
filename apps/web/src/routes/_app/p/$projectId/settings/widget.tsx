import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { useState } from "react";
import {
	BubbleIcon,
	BugIcon,
	CameraIcon,
	type IconWeight,
	LightbulbIcon,
	SendIcon,
	XIcon,
} from "#/components/icons";
import {
	OwnersAndAdminsOnly,
	SettingsHeading,
	SettingsSubheading,
	useSaveProject,
} from "#/components/project-settings";
import { Button } from "#/components/ui/button";
import { Checkbox } from "#/components/ui/checkbox";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { useI18n } from "#/i18n/react";
import { useTheme } from "#/lib/theme";
import { cn } from "#/lib/utils";
import {
	accentText,
	DEFAULT_LAUNCHER_TEXT,
	isHexColor,
	LAUNCHER_ICONS,
	LAUNCHER_SHAPES,
	LAUNCHER_SIDES,
	type LauncherShape,
	MAX_LAUNCHER_TEXT,
	WHITE,
	WIDGET_PALETTE,
	WIDGET_SCHEMES,
	type WidgetAppearance,
} from "#/shared/widget-appearance";

const projectRoute = getRouteApi("/_app/p/$projectId");

export const Route = createFileRoute("/_app/p/$projectId/settings/widget")({
	component: WidgetSettings,
});

type Side = (typeof LAUNCHER_SIDES)[number];
type Icon = (typeof LAUNCHER_ICONS)[number];
type Scheme = (typeof WIDGET_SCHEMES)[number];

/** The form: every setting spelled out, defaults included. */
interface Form {
	launcher: LauncherShape;
	side: Side;
	textEn: string;
	textFr: string;
	accentMode: "ink" | "custom";
	accent: string;
	colorScheme: Scheme;
	icon: Icon;
	foldOnScroll: boolean;
}

const SUGGESTED_ACCENT = "#1f7a4d";

const toForm = (a: WidgetAppearance): Form => ({
	launcher: a.launcher ?? "label",
	side: a.side ?? "right",
	textEn: a.text?.en ?? "",
	textFr: a.text?.fr ?? "",
	accentMode: a.accent ? "custom" : "ink",
	accent: a.accent ?? SUGGESTED_ACCENT,
	colorScheme: a.colorScheme ?? "system",
	icon: a.icon ?? "bubble",
	foldOnScroll: a.foldOnScroll ?? true,
});

const toAppearance = (f: Form): WidgetAppearance => ({
	launcher: f.launcher,
	side: f.side,
	text: { en: f.textEn.trim() || undefined, fr: f.textFr.trim() || undefined },
	accent:
		f.accentMode === "custom" && isHexColor(f.accent)
			? f.accent.toLowerCase()
			: undefined,
	colorScheme: f.colorScheme,
	icon: f.icon,
	foldOnScroll: f.foldOnScroll,
});

const sameForm = (a: Form, b: Form) =>
	JSON.stringify(toAppearance(a)) === JSON.stringify(toAppearance(b));

function WidgetSettings() {
	const project = projectRoute.useLoaderData();
	const save = useSaveProject();
	const { m } = useI18n();
	const t = m.settings.widget;
	const saved = toForm(project.widgetAppearance);
	const [form, setForm] = useState<Form>(saved);
	const set = <K extends keyof Form>(key: K, value: Form[K]) =>
		setForm((current) => ({ ...current, [key]: value }));
	const readOnly = !project.canManage;
	const accentValid = form.accentMode === "ink" || isHexColor(form.accent);
	const dirty = !sameForm(form, saved);
	const defaults = toForm({});

	return (
		<>
			<SettingsHeading title={t.title} description={t.description} />
			<WidgetPreview form={form} />
			<form
				className="mt-2"
				onSubmit={(e) => {
					e.preventDefault();
					if (!accentValid) return;
					void save({ widgetAppearance: toAppearance(form) }, t.saved);
				}}
			>
				<fieldset disabled={readOnly}>
					<legend className="sr-only">{t.title}</legend>
					<fieldset className="mt-8">
						<legend className="mb-3 text-base font-semibold">{t.button}</legend>
						<div className="grid gap-2 sm:grid-cols-2">
							{LAUNCHER_SHAPES.map((shape) => (
								<label
									key={shape}
									className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors hover:bg-active/50 has-checked:border-brand has-checked:bg-active has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50 has-disabled:cursor-default"
								>
									<input
										type="radio"
										name="launcher"
										value={shape}
										checked={form.launcher === shape}
										onChange={() => set("launcher", shape)}
										className="sr-only"
									/>
									<ShapeGlyph shape={shape} />
									<span className="min-w-0">
										<span className="block font-medium">
											{t.shapes[shape].name}
										</span>
										<span className="block text-pretty text-muted-foreground">
											{t.shapes[shape].description}
										</span>
									</span>
								</label>
							))}
						</div>
					</fieldset>

					<div className="mt-6 grid gap-4 sm:grid-cols-2">
						<div className="space-y-2">
							<Label htmlFor="widget-side">{t.position}</Label>
							<Select
								value={form.side}
								onValueChange={(value) => set("side", value as Side)}
								disabled={readOnly || form.launcher === "none"}
							>
								<SelectTrigger id="widget-side" className="w-full">
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									{LAUNCHER_SIDES.map((side) => (
										<SelectItem key={side} value={side}>
											{form.launcher === "tab" ? t.edges[side] : t.sides[side]}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
						<div className="space-y-2">
							<Label htmlFor="widget-icon">{t.icon}</Label>
							<Select
								value={form.icon}
								onValueChange={(value) => set("icon", value as Icon)}
								disabled={readOnly || form.launcher === "none"}
							>
								<SelectTrigger id="widget-icon" className="w-full">
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									{LAUNCHER_ICONS.map((icon) => (
										<SelectItem key={icon} value={icon}>
											{t.icons[icon]}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
					</div>

					<SettingsSubheading description={t.wordsHint}>
						{t.words}
					</SettingsSubheading>
					<div className="grid gap-4 sm:grid-cols-2">
						<div className="space-y-2">
							<Label htmlFor="widget-text-en">{t.wordsEnglish}</Label>
							<Input
								id="widget-text-en"
								lang="en"
								value={form.textEn}
								placeholder={DEFAULT_LAUNCHER_TEXT.en}
								maxLength={MAX_LAUNCHER_TEXT}
								onChange={(e) => set("textEn", e.target.value)}
							/>
						</div>
						<div className="space-y-2">
							<Label htmlFor="widget-text-fr">{t.wordsFrench}</Label>
							<Input
								id="widget-text-fr"
								lang="fr"
								value={form.textFr}
								placeholder={DEFAULT_LAUNCHER_TEXT.fr}
								maxLength={MAX_LAUNCHER_TEXT}
								onChange={(e) => set("textFr", e.target.value)}
							/>
						</div>
					</div>

					<fieldset className="mt-8">
						<legend className="mb-3 text-base font-semibold">{t.accent}</legend>
						<AccentField form={form} set={set} />
					</fieldset>

					<div className="mt-6 grid gap-4 sm:grid-cols-2">
						<div className="space-y-2">
							<Label htmlFor="widget-scheme">{t.scheme}</Label>
							<Select
								value={form.colorScheme}
								onValueChange={(value) => set("colorScheme", value as Scheme)}
								disabled={readOnly}
							>
								<SelectTrigger id="widget-scheme" className="w-full">
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									{WIDGET_SCHEMES.map((scheme) => (
										<SelectItem key={scheme} value={scheme}>
											{t.schemes[scheme]}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
					</div>
					<label
						htmlFor="widget-fold"
						className="mt-5 flex min-h-11 items-start gap-2.5 md:min-h-8"
					>
						<Checkbox
							id="widget-fold"
							className="mt-0.5"
							checked={form.foldOnScroll}
							onCheckedChange={(v) => set("foldOnScroll", v === true)}
							disabled={readOnly}
						/>
						<span>
							{t.fold}
							<span className="block text-muted-foreground">{t.foldHint}</span>
						</span>
					</label>
				</fieldset>

				<div className="mt-6 flex flex-wrap items-center gap-3">
					{project.canManage ? (
						<>
							<Button type="submit" disabled={!dirty || !accentValid}>
								{m.common.actions.save}
							</Button>
							<Button
								type="button"
								variant="ghost"
								disabled={sameForm(form, defaults)}
								onClick={() => setForm(defaults)}
							>
								{t.reset}
							</Button>
						</>
					) : (
						<OwnersAndAdminsOnly />
					)}
				</div>
				<p className="mt-6 text-pretty text-muted-foreground">{t.codeWins}</p>
			</form>
		</>
	);
}

/** Ink, or a color of the project's, with the contrast of its text. */
function AccentField({
	form,
	set,
}: {
	form: Form;
	set: <K extends keyof Form>(key: K, value: Form[K]) => void;
}) {
	const { m, locale } = useI18n();
	const t = m.settings.widget;
	const valid = isHexColor(form.accent);
	const contrast = valid ? accentText(form.accent) : null;
	const ratio = contrast
		? contrast.ratio.toLocaleString(locale, { maximumFractionDigits: 1 })
		: "";
	const textName = contrast?.color === WHITE ? t.textWhite : t.textInk;
	return (
		<div className="space-y-3">
			<label className="flex min-h-11 items-start gap-2.5 md:min-h-8">
				<input
					type="radio"
					name="accent-mode"
					checked={form.accentMode === "ink"}
					onChange={() => set("accentMode", "ink")}
					className="mt-1 size-4 accent-primary"
				/>
				<span>
					{t.accentInk}
					<span className="block text-muted-foreground">{t.accentInkHint}</span>
				</span>
			</label>
			<label className="flex min-h-11 items-center gap-2.5 md:min-h-8">
				<input
					type="radio"
					name="accent-mode"
					checked={form.accentMode === "custom"}
					onChange={() => set("accentMode", "custom")}
					className="size-4 accent-primary"
				/>
				{t.accentCustom}
			</label>
			{form.accentMode === "custom" && (
				<div className="ml-6.5 space-y-2">
					<div className="flex items-center gap-2">
						<input
							type="color"
							aria-label={t.accentPick}
							value={valid ? form.accent : WIDGET_PALETTE.light.accent}
							onChange={(e) => set("accent", e.target.value)}
							className="size-11 shrink-0 cursor-pointer rounded-md border bg-surface p-1 md:size-8"
						/>
						<Input
							aria-label={t.accentValue}
							value={form.accent}
							onChange={(e) => set("accent", e.target.value.trim())}
							className="w-32 font-mono"
							maxLength={7}
							spellCheck={false}
							aria-invalid={!valid}
							aria-describedby="widget-accent-check"
						/>
					</div>
					<p
						id="widget-accent-check"
						aria-live="polite"
						className={cn(
							"text-pretty",
							!contrast || contrast.ratio < 4.5
								? "text-destructive"
								: "text-muted-foreground",
						)}
					>
						{!contrast
							? t.accentInvalid
							: contrast.ratio >= 4.5
								? t.contrastGood(textName, ratio)
								: t.contrastLow(textName, ratio)}
					</p>
				</div>
			)}
		</div>
	);
}

/** A tiny drawing of each button shape, in the dashboard's primary color. */
function ShapeGlyph({ shape }: { shape: LauncherShape }) {
	return (
		<span
			aria-hidden="true"
			className="relative mt-0.5 h-9 w-12 shrink-0 overflow-hidden rounded-md border bg-surface"
		>
			{shape === "label" && (
				<span className="absolute right-1 bottom-1 h-3 w-7 rounded-full bg-primary" />
			)}
			{shape === "round" && (
				<span className="absolute right-1 bottom-1 size-4 rounded-full bg-primary" />
			)}
			{shape === "small" && (
				<span className="absolute right-1 bottom-1 size-3 rounded-full bg-primary" />
			)}
			{shape === "tab" && (
				<span className="absolute right-0 bottom-2 h-5 w-2 rounded-l-sm bg-primary" />
			)}
			{shape === "none" && (
				<span className="absolute right-1 bottom-1 size-4 rounded-full border border-dashed border-control" />
			)}
		</span>
	);
}

/** The button on a page and the open panel, in the widget's colors. */
function WidgetPreview({ form }: { form: Form }) {
	const { m, locale } = useI18n();
	const t = m.settings.widget;
	const { theme } = useTheme();
	const scheme = form.colorScheme === "system" ? theme : form.colorScheme;
	const palette = WIDGET_PALETTE[scheme];
	const custom =
		form.accentMode === "custom" && isHexColor(form.accent)
			? form.accent
			: null;
	const accent = custom ?? palette.accent;
	const onAccent = custom ? accentText(custom).color : palette.accentText;
	const words =
		(locale === "fr" ? form.textFr : form.textEn).trim() ||
		DEFAULT_LAUNCHER_TEXT[locale === "fr" ? "fr" : "en"];
	const left = form.side === "left";
	const Glyph = form.icon === "bug" ? BugIcon : BubbleIcon;
	const glyphWeight: IconWeight = form.icon === "bug" ? "bold" : "fill";

	const button = (() => {
		const style = { background: accent, color: onAccent };
		const shadow = "shadow-lg";
		switch (form.launcher) {
			case "none":
				return (
					<p
						className="absolute inset-x-4 bottom-4 text-center text-xs"
						style={{ color: palette.mutedText }}
					>
						{t.shapes.none.description}
					</p>
				);
			case "tab":
				return (
					<span
						className={cn(
							"absolute bottom-14 flex w-10 flex-col items-center gap-2 py-3.5 text-sm font-semibold",
							shadow,
							left ? "left-0 rounded-r-lg" : "right-0 rounded-l-lg",
						)}
						style={style}
					>
						<Glyph className="size-4.5" weight={glyphWeight} />
						<span className="rotate-180" style={{ writingMode: "vertical-rl" }}>
							{words}
						</span>
					</span>
				);
			default: {
				const size =
					form.launcher === "small"
						? "size-11"
						: form.launcher === "round"
							? "size-13"
							: "h-13 gap-2 pr-4.5 pl-4 text-base font-semibold";
				return (
					<span
						className={cn(
							"absolute bottom-4 flex items-center justify-center rounded-full whitespace-nowrap",
							size,
							shadow,
							left ? "left-4" : "right-4",
						)}
						style={style}
					>
						<Glyph
							className={form.launcher === "small" ? "size-5" : "size-5.5"}
							weight={glyphWeight}
						/>
						{form.launcher === "label" && words}
					</span>
				);
			}
		}
	})();

	return (
		<section
			aria-label={t.previewLabel}
			className="grid gap-3 rounded-lg border bg-raised p-3 sm:grid-cols-2"
		>
			<figure className="min-w-0">
				<figcaption className="mb-1.5 text-xs text-muted-foreground">
					{t.previewClosed}
				</figcaption>
				<div
					aria-hidden="true"
					className="relative h-72 overflow-hidden rounded-md border"
					style={{ background: palette.page, borderColor: palette.border }}
				>
					<div className="h-8" style={{ background: palette.surface }} />
					<div className="space-y-2 p-4">
						{["w-3/4", "w-full", "w-5/6", "w-2/3"].map((width) => (
							<div
								key={width}
								className={cn("h-2.5 rounded-full", width)}
								style={{ background: palette.surface }}
							/>
						))}
					</div>
					{button}
				</div>
			</figure>
			<figure className="min-w-0">
				<figcaption className="mb-1.5 text-xs text-muted-foreground">
					{t.previewOpen}
				</figcaption>
				<div
					aria-hidden="true"
					className="space-y-3 rounded-xl border p-4 text-sm shadow-lg"
					style={{
						background: palette.background,
						color: palette.text,
						borderColor: palette.border,
					}}
				>
					<div className="flex items-center justify-between">
						<span className="font-semibold">{t.sample.title}</span>
						<XIcon className="size-4" style={{ color: palette.mutedText }} />
					</div>
					<div
						className="grid grid-cols-2 gap-1 rounded-lg p-1 text-xs font-medium"
						style={{ background: palette.surface }}
					>
						<span
							className="flex items-center justify-center gap-1.5 rounded-md py-1.5 shadow-sm"
							style={{ background: palette.background }}
						>
							<BugIcon className="size-3.5" style={{ color: accent }} />
							{t.sample.bug}
						</span>
						<span
							className="flex items-center justify-center gap-1.5 py-1.5"
							style={{ color: palette.mutedText }}
						>
							<LightbulbIcon className="size-3.5" />
							{t.sample.feature}
						</span>
					</div>
					<div className="space-y-1.5">
						<span className="block text-xs font-medium">
							{t.sample.message}
						</span>
						<div
							className="h-14 rounded-lg border"
							style={{ borderColor: palette.border }}
						/>
					</div>
					<div
						className="flex items-center justify-center gap-1.5 rounded-lg border border-dashed py-2 text-xs font-medium"
						style={{ borderColor: palette.border }}
					>
						<CameraIcon className="size-3.5" />
						{t.sample.capture}
					</div>
					<div
						className="flex items-center justify-center gap-1.5 rounded-lg py-2 font-medium"
						style={{ background: accent, color: onAccent }}
					>
						<SendIcon className="size-3.5" />
						{t.sample.send}
					</div>
				</div>
			</figure>
		</section>
	);
}
