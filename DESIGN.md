---
version: alpha
name: Tattle
description: The design system of Tattle, a self-hosted bug and idea tracker. A calm "framed sheet" dashboard in IBM Plex on cool greys, with one deep teal accent that marks data and selection rather than decoration, and an embeddable widget (web and React Native) that takes the host app's colours. Light and dark follow the operating system.
colors:
  primary: "#1d1f20"
  on-primary: "#ffffff"
  accent: "#1b6c80"
  accent-soft: "#e3f0f3"
  ground: "#f4f6f8"
  surface: "#ffffff"
  raised: "#f4f6f8"
  active: "#e9ecef"
  border: "#e8eaec"
  rule: "#f0f1f2"
  control: "#cdced1"
  text: "#131416"
  muted: "#5d5f60"
  positive: "#1e7b4f"
  negative: "#c4242a"
  pill-positive-bg: "#dcfae5"
  pill-positive-ink: "#04250e"
  pill-negative-bg: "#ffedea"
  pill-negative-ink: "#831c1e"
  pill-warning-bg: "#fffbeb"
  pill-warning-ink: "#92400e"
  pill-neutral-bg: "#ebedee"
  pill-neutral-ink: "#353736"
  state-triage: "#a86f0c"
  state-open: "#5d5f60"
  state-progress: "#2f70bb"
  state-review: "#1b6c80"
  state-done: "#1e7b4f"
  state-closed: "#8a8c8e"
  series-bug: "#0083a0"
  series-feature: "#eb6834"
  dark:
    primary: "#f2f2f3"
    on-primary: "#111112"
    accent: "#4fb3c8"
    accent-soft: "#11292f"
    ground: "#0c0c0d"
    surface: "#141415"
    raised: "#1c1c1e"
    active: "#232325"
    border: "#262628"
    rule: "#1d1d1f"
    control: "#3a3a3d"
    text: "#f2f2f3"
    muted: "#a3a3a8"
    positive: "#3fc07a"
    negative: "#ef6b6b"
    pill-positive-bg: "#172a1d"
    pill-positive-ink: "#3fc07a"
    pill-negative-bg: "#2c1a1c"
    pill-negative-ink: "#ef6b6b"
    pill-warning-bg: "#2a2214"
    pill-warning-ink: "#e5b45a"
    pill-neutral-bg: "#232325"
    pill-neutral-ink: "#d0d0d4"
    state-triage: "#e5b45a"
    state-open: "#a3a3a8"
    state-progress: "#6ea4e6"
    state-review: "#4fb3c8"
    state-done: "#3fc07a"
    state-closed: "#75757a"
    series-bug: "#1f9bb8"
    series-feature: "#d95926"
  widget:
    light:
      accent: "#2f55c9"
      accent-text: "#ffffff"
      background: "#ffffff"
      text: "#18181b"
      muted-text: "#6b6b76"
      border: "#e4e4e7"
      surface: "#f4f4f5"
      danger: "#c81e1e"
      danger-background: "#fef2f2"
    dark:
      accent: "#2f55c9"
      accent-text: "#ffffff"
      background: "#1c1c21"
      text: "#f4f4f5"
      muted-text: "#a1a1aa"
      border: "#33333b"
      surface: "#27272e"
      danger: "#fca5a5"
typography:
  page-title:
    fontFamily: IBM Plex Sans
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.01em
  portal-title:
    fontFamily: IBM Plex Sans
    fontSize: 28px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: IBM Plex Sans
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
  body-lg:
    fontFamily: IBM Plex Sans
    fontSize: 15px
    fontWeight: 400
    lineHeight: 24px
  body-md:
    fontFamily: IBM Plex Sans
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
  label-md:
    fontFamily: IBM Plex Sans
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
  label-sm:
    fontFamily: IBM Plex Sans
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
  caption:
    fontFamily: IBM Plex Sans
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
  kbd:
    fontFamily: IBM Plex Sans
    fontSize: 11px
    fontWeight: 500
    lineHeight: 20px
  code:
    fontFamily: IBM Plex Mono
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.6
  widget-title:
    fontFamily: system-ui
    fontSize: 15px
    fontWeight: 650
    lineHeight: 1.45
    letterSpacing: -0.01em
  widget-body:
    fontFamily: system-ui
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.45
  widget-label:
    fontFamily: system-ui
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.45
rounded:
  xs: 2px
  sm: 4px
  md: 6px
  lg: 8px
  xl: 12px
  sheet: 16px
  full: 9999px
  widget: 10px
  widget-panel: 16px
  native: 11px
spacing:
  unit: 4px
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  sheet-inset: 8px
  topbar-height: 48px
  sidebar-width: 228px
  control-height: 32px
  page-padding-x: 24px
  page-padding-top: 20px
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.4, 0, 0.2, 1)
  widget-panel-enter:
    duration: 180ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.3, 1)
  widget-sheet-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.3, 1)
  landing-reveal:
    duration: 350ms
    delay: 0ms
    timingFunction: cubic-bezier(0.16, 1, 0.3, 1)
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-md}"
    rounded: "{rounded.md}"
    height: 32px
    padding: 0 12px
  button-outline:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    typography: "{typography.label-md}"
    rounded: "{rounded.md}"
    height: 32px
    padding: 0 12px
  button-ghost:
    textColor: "{colors.text}"
    typography: "{typography.label-md}"
    rounded: "{rounded.md}"
    height: 32px
  button-ghost-hover:
    backgroundColor: "{colors.active}"
  button-destructive:
    backgroundColor: "{colors.negative}"
    textColor: "#ffffff"
    typography: "{typography.label-md}"
    rounded: "{rounded.md}"
    height: 32px
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    height: 32px
    padding: 4px 12px
  tooltip:
    backgroundColor: "{colors.text}"
    textColor: "{colors.surface}"
    typography: "{typography.caption}"
    rounded: "{rounded.md}"
    padding: 6px 12px
  menu:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    padding: 4px
  sheet:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.sheet}"
  frame:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.text}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.lg}"
  pill-positive:
    backgroundColor: "{colors.pill-positive-bg}"
    textColor: "{colors.pill-positive-ink}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
  pill-negative:
    backgroundColor: "{colors.pill-negative-bg}"
    textColor: "{colors.pill-negative-ink}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
  pill-warning:
    backgroundColor: "{colors.pill-warning-bg}"
    textColor: "{colors.pill-warning-ink}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
  pill-neutral:
    backgroundColor: "{colors.pill-neutral-bg}"
    textColor: "{colors.pill-neutral-ink}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
  label-chip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.muted}"
    typography: "{typography.caption}"
    rounded: "{rounded.full}"
    height: 20px
    padding: 0 8px
  widget-launcher:
    backgroundColor: "{colors.widget.light.accent}"
    textColor: "{colors.widget.light.accent-text}"
    rounded: "{rounded.full}"
    size: 52px
  widget-panel:
    backgroundColor: "{colors.widget.light.background}"
    textColor: "{colors.widget.light.text}"
    typography: "{typography.widget-body}"
    rounded: "{rounded.widget-panel}"
  widget-input:
    backgroundColor: "{colors.widget.light.background}"
    textColor: "{colors.widget.light.text}"
    typography: "{typography.widget-body}"
    rounded: "{rounded.widget}"
    padding: 10px 12px
  widget-submit:
    backgroundColor: "{colors.widget.light.accent}"
    textColor: "{colors.widget.light.accent-text}"
    typography: "{typography.widget-body}"
    rounded: "{rounded.widget}"
    height: 42px
---

# Tattle design system

Sources of truth: `apps/web/src/styles.css` (dashboard tokens and the shadcn mapping), `apps/web/src/components/ui/` (shadcn components, style "new-york", base colour zinc), `packages/widget/src/theme.ts` and `packages/widget/src/ui/styles.ts` (web widget), `packages/react-native/src/ui/theme.ts` (mobile widget), `apps/landing/src/app/globals.css` (landing). When this file and the code disagree, the code wins and this file gets fixed.

## Overview

Tattle is a tool people open between other work: triage a report, answer a reporter, check what agents did. The dashboard is quiet, dense and legible, close to a well-kept issue tracker rather than a marketing product.

The layout is a **framed sheet**. The sidebar and the 48px top bar share one tinted frame (`{colors.ground}`) with no rule between them; the work sits on a white sheet (`{colors.surface}`) inset 8px from the window's right and bottom edges, with 16px corners, a 1px edge and no shadow.

**Colour lives on data.** The teal accent marks the selected row, the active tab and the most-requested feature, and should cover under 3% of the screen. Primary actions are near-black (light) or near-white (dark), not teal.

Three surfaces share this language:
- **Dashboard and public pages** (`apps/web`): the reference system described here.
- **Widget** (`packages/widget`, Shadow DOM) and **React Native SDK** (`packages/react-native`): they live inside other people's apps, so they ship a neutral default palette and take the host's colours, font and radius through `--tattle-*` variables (web) or the `theme` prop (mobile).
- **Landing** (`apps/landing`): same palette, fonts and accent as the dashboard, at editorial sizes.

## Colors

Every colour is a CSS variable in `apps/web/src/styles.css`, exposed to Tailwind through `@theme inline` (`bg-surface`, `text-ink`, `text-brand`, `bg-pill-positive`, `text-state-done`…). The top-level tokens are the light theme (`:root`); the `dark` group replaces them under `prefers-color-scheme: dark`; the `widget` group is the widget's default palette.

### Frame and surfaces
- **Ground** (`{colors.ground}` #f4f6f8 / dark #0c0c0d): the frame around the sheet, sidebar and top bar; also the page background of public pages.
- **Surface** (`{colors.surface}` #ffffff / dark #141415): the sheet, cards, popovers, inputs.
- **Raised** (`{colors.raised}` #f4f6f8 / dark #1c1c1e): code blocks, table headers, secondary buttons, hover rows.
- **Active** (`{colors.active}` #e9ecef / dark #232325): pressed or current item, ghost button hover, menu focus.
- **Border** (#e8eaec / dark #262628) for card and sheet edges, **Rule** (#f0f1f2 / dark #1d1d1f) for lighter row separators, **Control** (#cdced1 / dark #3a3a3d) for input and outline-button borders.

### Text
- **Text** (`{colors.text}` #131416 / dark #f2f2f3): all body text. 18.4:1 on surface (light), 16.5:1 (dark).
- **Muted** (`{colors.muted}` #5d5f60 / dark #a3a3a8): descriptions, metadata, placeholders. 6.4:1 on surface, 5.9:1 on ground (light); 7.3:1 (dark).

### Brand and actions
- **Primary** (`{colors.primary}` #1d1f20 / dark #f2f2f3) with **On primary** (#ffffff / #111112): the filled default button. 16.6:1.
- **Accent** (`{colors.accent}` #1b6c80 deep teal / dark #4fb3c8): selection, focus ring, links in Markdown, the brand mark. 6.0:1 on white, 7.6:1 on dark surface. **Accent soft** (#e3f0f3 / #11292f) behind accent content (agent avatars, selected rows).
- **Positive** (#1e7b4f / #3fc07a) and **Negative** (#c4242a / #ef6b6b): success and destructive. Negative is 5.8:1 on white, so it works as text and as a button fill with white text.

### Status pills
Four pairs for badges: positive (#dcfae5 / #04250e), negative (#ffedea / #831c1e), warning (#fffbeb / #92400e, 6.8:1), neutral (#ebedee / #353736). Dark values are in the front matter.

### Workflow states
One hue per state family, used **on the state glyph only**, never as text: triage #a86f0c, open #5d5f60, in progress #2f70bb, in review #1b6c80, done #1e7b4f, closed #8a8c8e. Triage (4.3:1) and closed (3.4:1) pass the 3:1 non-text threshold but not 4.5:1 for text.

### Chart series
Bugs #0083a0 and feature requests #eb6834 (dark #1f9bb8 / #d95926), chosen to stay apart for colour-blind readers.

### Widget defaults
The widget and the React Native SDK share one neutral palette (zinc greys, accent #2f55c9 indigo blue, danger #c81e1e). It is a default for host apps, not Tattle's brand: hosts override any key, and the landing maps it onto Tattle's teal.

## Typography

**IBM Plex Sans** (400, 500, 600) and **IBM Plex Mono** (400, 500), self-hosted through `@fontsource`: no request to a third party. Fallbacks: Inter, system-ui, -apple-system, "Segoe UI", sans-serif; ui-monospace, Menlo for mono.

| Token | Size / line | Weight | Use |
|---|---|---|---|
| `{typography.portal-title}` | 28 / 36px, -0.01em | 600 | Public portal title |
| `{typography.page-title}` | 22 / 28px, -0.01em | 600 | Every dashboard screen's title (`PageHeader`) |
| `{typography.headline-md}` | 20 / 28px | 600 | Sign-in, status and thread page titles (`text-xl`) |
| `{typography.body-lg}` | 15 / 24px | 400 | Issue description |
| `{typography.body-md}` | 14 / 20px | 400 | Default body (`body` is `text-sm`, line-height 20px) |
| `{typography.label-md}` | 14 / 20px | 500 | Buttons, menu items, nav |
| `{typography.label-sm}` | 12 / 16px | 500 | Pills, small labels |
| `{typography.caption}` | 12 / 16px | 400 | Metadata, tooltips, timestamps (`text-xs`, the most used size) |
| `{typography.kbd}` | 11px | 500 | Keyboard hints |
| `{typography.code}` | 0.8125–0.875em | 400 | Code in Markdown, code blocks |

Rules seen in the code:
- Three weights only: 400, 500 (`font-medium`, the most common), 600 (`font-semibold`). No bold.
- Numbers that line up (counts, durations) use the `.num` class (`font-variant-numeric: tabular-nums`).
- Markdown sizes are in `em`, so the same rules fit the 15px description and 14px comments.

The widget uses the host page's font (`--tattle-font-family`, default system UI stack) at 14px / 1.45, title 15px weight 650, labels 13px weight 600, hints 12px. The React Native title is 17px.

The landing uses the same families at editorial sizes: UI 13px, body 17px, lead `clamp(24px, 2.6vw, 40px)`, heading `clamp(40px, 5.2vw, 84px)`, display `clamp(88px, 13vw, 200px)`.

## Layout

- Tailwind's 4px grid. Common steps: 4, 8, 12, 16, 24px.
- **Frame**: sidebar `{spacing.sidebar-width}` 228px, top bar `{spacing.topbar-height}` 48px, sheet inset `{spacing.sheet-inset}` 8px from the right and bottom.
- **Page header**: `px-6 pt-5` (24px sides, 20px top), title, one muted line, actions on the right.
- **Controls**: 32px high (`h-8`) by default; 24px (`xs`) and 40px (`lg`) exist.
- **Search** in the top bar is at most 548px wide; issue descriptions are capped at 75ch.
- **Triage** is a two-pane grid on large screens: list `minmax(300px, 384px)` and detail.
- Landing: side margin `clamp(16px, 2.8vw, 40px)`, section gap `clamp(96px, 12vw, 200px)`.

## Elevation & Depth

Depth comes from **tone and edges, not shadows**. The sheet is a lighter plane on the ground frame with a 1px border and no shadow; cards are bordered surfaces. Shadows are reserved for things that float above the page:
- Menus and popovers: Tailwind `shadow-md`; dialogs and sheets: `shadow-lg`.
- Widget panel: `0 16px 48px -12px rgba(15,15,25,.28), 0 4px 12px -4px rgba(15,15,25,.12)` (light), `0 16px 48px -12px rgba(0,0,0,.7)` plus a 4% white ring (dark); hosts can replace it with `--tattle-shadow`.
- Overlays use the widget backdrop `rgba(9,9,11,.4)` (light) or `rgba(0,0,0,.55)` (dark).

## Shapes

| Token | Value | Use |
|---|---|---|
| `{rounded.xs}` | 2px | Dialog close button, tooltip arrow |
| `{rounded.sm}` | 4px | Menu items, inline code |
| `{rounded.md}` | 6px | Buttons, inputs, tooltips, menus (`--radius`) |
| `{rounded.lg}` | 8px | Cards, code blocks (`--radius-card`) |
| `{rounded.xl}` | 12px | Large panels |
| `{rounded.sheet}` | 16px | The work sheet (`--radius-sheet`) |
| `{rounded.full}` | 9999px | Pills, label chips, avatars, the widget launcher |
| `{rounded.widget}` | 10px | Widget fields and buttons (host can change it) |
| `{rounded.widget-panel}` | 16px | Widget panel (widget radius + 6px) |
| `{rounded.native}` | 11px | React Native sheet controls |

The brand mark is a speech bubble whose tail is a pin, drawn in the accent with a surface-coloured dot (`apps/web/src/components/brand.tsx`). Icons come from **lucide** (dashboard) and hand-drawn SVG sets in the widget and SDK.

## Motion & Micro-interaction

Motion is short and functional.
- **State changes** (hover, focus, colour): Tailwind transitions, 150ms, `{motion.state-change}`; the widget uses 150ms on fields and segmented buttons.
- **Popovers, menus, tooltips, dialogs**: `tw-animate-css` fade and zoom from 95%, sliding 8px from their side.
- **Widget panel**: enters in 180ms (`{motion.widget-panel-enter}`), bottom sheet in 240ms (`{motion.widget-sheet-enter}`), from `translateY(8px) scale(.98)` and opacity 0. Hosts choose `pop`, `slide`, `fade`, `none` or their own keyframes (capped at 5s).
- **Landing** reveals fade up in 350–500ms on `cubic-bezier(0.16, 1, 0.3, 1)` (`--ease`); hovers take 150ms.
- **Reduced motion**: the dashboard sets every transition and animation to 0ms under `prefers-reduced-motion: reduce`. Animate `transform` and `opacity`, not layout.

## Voice & Content Strategy

- **Tone**: plain, precise and calm. Say what happened and what to do next. No exclamation marks, no marketing words inside the product.
- **Capitalization**: sentence case for titles, buttons, labels and menu items.
- **Terminology**: a **report** is what someone sends from the widget; an **issue** groups reports; **Triage** is where new issues wait; **feature request** (not "suggestion" or "idea" in the dashboard); the **reporter** is the person who sent a report; **agents** are AI clients connected through MCP.
- **Actions**: short verbs or verb phrases naming the result ("Send", "Send feedback", "Merge into #12"), never "OK" or "Submit".
- **Page header**: a short noun as title and one muted line stating a finding.
- **Errors**: say what failed and what to do. Server errors are explained to the reader, not dumped.
- **Languages**: product interfaces exist in English and French. On `main` today the dashboard is English only; English and French catalogues, the language menu and the `/fr` public pages arrive with the i18n work (`docs/TRANSLATING.md` once merged). The widget and the SDK already ship English and French strings (`packages/*/src/i18n.ts`). Machine-facing text stays English: MCP tool names and descriptions, webhook payloads, API errors, logs.
- **Numbers and time**: tabular figures for counts; relative times ("2 hours ago", "Yesterday", "Nov 3") from `apps/web/src/components/time.tsx`, in the reader's time zone, inside a `<time datetime>` element.

## Components

The dashboard uses shadcn/ui ("new-york" style), restyled with the tokens above. Reuse them before writing anything new:

- **shadcn primitives** in `apps/web/src/components/ui/`: Button, Checkbox, Command, Dialog, DropdownMenu, Input, Label, Popover, Select, Sheet, Sonner (toasts), Textarea, Tooltip.
- **Product components** in `apps/web/src/components/`: `PageHeader`, `SettingsSection`, `AuthShell`, `StatusPage`, `Brand` / `BrandMark`, `Markdown`, `CodeBlock`, `IssueMeta` (state glyph, priority, labels, avatars), `Pickers`, `ReportEvidence`, `ReportsChart`, `Time`, `CommandMenu`, `NewIssueDialog`, `MergeDialog`, `DuplicateSuggestion`.

### Buttons
- `button-primary` (shadcn `default`): `{colors.primary}` fill, `{colors.on-primary}` text, 32px, `{rounded.md}`, 14px weight 500, hover at 90% opacity.
- `button-outline`: surface fill, 1px `{colors.control}` border, hover `{colors.raised}`.
- `button-ghost`: no fill, hover `{colors.active}`.
- `button-destructive`: `{colors.negative}` fill, white text (60% opacity in dark).
- Sizes: `xs` 24px, default and `sm` 32px, `lg` 40px; icon buttons 24, 32 or 40px square.
- Focus: border in `{colors.accent}` plus a 3px ring at 50%. Disabled: 50% opacity.

### Inputs
32px high, surface fill, 1px `{colors.control}` border, `{rounded.md}`, 12px side padding, 16px text on mobile and 14px from `md` (avoids iOS zoom). Same focus ring as buttons; invalid state uses the negative colour.

### Pills and chips
Status pills use the four pill pairs, fully rounded, 12px weight 500. Label chips are 20px high, bordered, muted text, with a 6px colour dot.

### Overlays
Tooltips invert the theme (text-coloured fill, surface-coloured text, 12px). Menus and popovers are surface cards with a border, `{rounded.md}`, 4px padding and `shadow-md`. Toasts (Sonner) use the popover colours and `--radius`.

### Widget (web and React Native)
- **Launcher**: 52px circle in the accent, 24px icon.
- **Panel**: background, 16px radius, the widget shadow, up to 680px high; a 32px close button; type picker as a two-option segmented control (38px).
- **Fields**: 10px 12px padding, `{rounded.widget}`, accent focus outline.
- **Submit**: full width, 42px, accent fill.
- Themable keys: `accent`, `accentText`, `background`, `text`, `mutedText`, `border`, `surface`, `danger`, `dangerBackground`, `backdrop`, `fontFamily`, `radius`, `buttonRadius`, `animation`, with a `dark` override set. On the web, each key also reads a `--tattle-*` variable from the page.

## Do's and Don'ts

- Do take every colour, radius and size from the tokens (`bg-surface`, `text-muted-foreground`, `rounded-md`…); don't write hex values or one-off pixel sizes in components.
- Do keep the accent for selection, focus, links and data; don't use it for large fills or for the main button.
- Do use one filled primary button per area; secondary actions are outline or ghost.
- Do use the workflow state colours on glyphs only; don't colour text with them.
- Don't add shadows to cards or the sheet; borders and tone carry the hierarchy.
- Don't add a font, a weight above 600, or a new icon set.
- Do keep the widget neutral and themable; don't hard-code Tattle's teal into it.
- Do test light and dark: the theme follows the operating system and there is no manual toggle.
- Do honour `prefers-reduced-motion`.

## Responsive Behavior

| Width | Tailwind | Dashboard |
|---|---|---|
| < 768px | base | No sidebar frame: the top bar shows a menu button, the project name and a search icon; screens are one column |
| ≥ 768px | `md` | Sidebar + top bar frame and inset sheet; search field in the top bar; inputs switch from 16px to 14px text |
| ≥ 1024px | `lg` | Triage becomes a list/detail two-pane view |

- Use `dvh` for full-height layouts (`min-h-dvh`, `md:h-dvh`).
- Reference screens: a Samsung Galaxy S25 (360 × 780 CSS px) and a desktop window (1280px and wider).
- The web widget becomes a bottom sheet under 640px wide; its screenshot row is 44px high, its buttons 36–42px. The React Native SDK respects safe-area insets.

## Known Gaps

- **Widget default accent**: the widget and the React Native SDK default to indigo `#2f55c9`, the dashboard and landing use teal `#1b6c80`. Intentional (neutral default for host apps) or to align with the brand: not decided.
- **No formal type scale**: titles use 20px (`text-xl`), 22px and 28px side by side, with arbitrary values (`text-[22px]`, `text-[15px]`, `text-[28px]`) rather than named tokens.
- **Landing tokens** duplicate the dashboard's under other names (`--bg`, `--ink`, `--ui-*`, `--w-*`) in `apps/landing/src/app/globals.css`, and its muted text is `#55585a` instead of `#5d5f60`.
- **Hard-coded colours**: initials avatars use `text-[#1f2328]`; the `theme-color` meta tags repeat `#f4f6f8` and `#0c0c0d`.
- **Shadows** use Tailwind's `shadow-md` / `shadow-lg` defaults, not Tattle tokens.
- **Dark mode** follows the operating system only; there is no manual choice in the dashboard.
- **Touch targets**: dashboard controls are 32px (24px for `xs`), under the 44px usually recommended on touch screens; no rule enlarges them on mobile.
- **Contrast below AA** (checked 03/12/2026 on the live app): the closed-state glyph on a highlighted menu row (#8a8c8e on #e9ecef, 2.85:1); placeholders at 70% muted in the New issue dialog (3.24:1 light, 4.19:1 dark); widget placeholders at 85% opacity in light (3.86:1); the widget's default accent #2f55c9 used as text, icon or focus border in dark (2.38–2.64:1), also in the React Native SDK. Proposed fixes, not applied: #858789, 90% muted, 95% opacity, and #7791df for accent text and icons in dark (fills keep #2f55c9).
- **Focus ring** colour is the accent at 50–60% opacity; its contrast against every surface has not been checked.
- **Languages**: French arrives with the i18n work, not yet merged.
- **Motion tokens**: landing reveals last 350, 450 or 500ms depending on the element; `landing-reveal` records the shortest. None of the durations are shared tokens in code.
