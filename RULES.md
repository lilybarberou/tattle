# Rules for changing Tattle's interface

Every person or agent who changes a screen of Tattle follows these rules: the dashboard and public pages (`apps/web`), the web widget (`packages/widget`), the React Native SDK (`packages/react-native`) and the landing (`apps/landing`). Read [DESIGN.md](DESIGN.md) first: it holds the tokens and the reasons behind them. Each rule below can be checked on a diff or a screenshot.

## Components

- Reuse the shadcn primitives in `apps/web/src/components/ui/` (Button, Checkbox, Command, Dialog, DropdownMenu, Input, Label, Popover, Select, Sheet, Sonner, Textarea, Tooltip). Do not write another button, input, menu, dialog or toast.
- Reuse the product components in `apps/web/src/components/`: `PageHeader` for every screen title, `SettingsSection` for settings blocks, `AuthShell` for sign-in pages, `StatusPage` for error and empty pages, `Brand` / `BrandMark` for the logo, `Markdown` for user text, `CodeBlock` for snippets, `IssueMeta` for state, priority, labels and avatars, `Time` for dates, `Pickers` for selects of states, priorities, labels and people.
- A new shadcn primitive is added with the shadcn CLI (`components.json`, style "new-york"), then restyled with Tattle's tokens. It is not copied from another project.
- Icons come from `lucide-react` in the dashboard. The widget and the SDK keep their own small SVG sets (`packages/*/src/ui/icons.ts(x)`), with no icon library.
- Widget and SDK changes are made in both packages when the feature exists in both, with the same option names.

## Tokens

- No hex, `rgb()` or `hsl()` value in components: use the Tailwind classes of the tokens (`bg-surface`, `bg-raised`, `text-ink`, `text-muted-foreground`, `text-brand`, `border-control`, `bg-pill-*`, `text-state-*`, `text-series-*`). A new colour is added to `apps/web/src/styles.css`, in light and dark, and to DESIGN.md.
- No new arbitrary size (`text-[17px]`, `h-[37px]`, `rounded-[5px]`): use Tailwind's scale and the radii `rounded-sm` / `md` / `lg` / `xl`. Existing exceptions are listed in DESIGN.md → Known Gaps; do not add to them.
- Font weights 400, 500 and 600 only. Fonts stay IBM Plex Sans and IBM Plex Mono, self-hosted through `@fontsource`; no font or stylesheet from another server.
- The accent (`brand`) marks selection, focus, links and data. The main button uses `primary` (near-black in light, near-white in dark), not the accent.
- Workflow state colours colour the state glyph only, never text.
- Cards and the sheet have a border and no shadow. Shadows only on menus, popovers, dialogs and the widget panel.
- In the widget, styles read the `--fb-*` variables built by `packages/widget/src/theme.ts`. In the SDK, they read the `Theme` from `packages/react-native/src/ui/theme.ts`. Never Tattle's teal written in.

## Accessibility

- Text contrast at least 4.5:1 (WCAG AA), 3:1 for large text, icons and borders that carry meaning, in light **and** dark. Check new colour pairs and give the ratio in the pull request.
- Touch targets of new controls are at least 44 × 44 px on mobile (widget, SDK, and dashboard screens under 768px). Desktop controls keep the 32px height of the Button and Input.
- Every focusable element shows a visible focus: keep the `focus-visible` ring of the shadcn components; never remove an outline without a replacement.
- Every input has a `Label` (or `aria-label`), every icon-only button an `aria-label`, every meaningful image an `alt`.
- Everything works with the keyboard: menus, dialogs and the widget panel open, move and close with it, and focus returns where it was.
- Motion respects `prefers-reduced-motion`. Animate `transform` and `opacity`, not layout.

## Text and languages

- The interface exists in English and in French. A new or changed text is written in both. The widget and the SDK use `packages/*/src/i18n.ts`. Once the i18n work is merged, the dashboard uses its catalogues (`docs/TRANSLATING.md`), and text written straight into JSX fails the tests.
- English is the reference language of the code, the docs, commit messages and pull requests. Machine-facing text stays English in every case: MCP tool names and descriptions, webhook payloads, API errors, logs.
- Tone: plain, precise, calm. Sentence case. No exclamation marks, no marketing words inside the product. Buttons say what happens ("Send", "Merge into #12").
- Words: report, issue, Triage, feature request, reporter, agent (see DESIGN.md → Voice & Content Strategy). Use one word per concept, in both languages.

## Screens to check

- Check every change on a **Samsung Galaxy S25** (360 × 780 CSS px) and on a **desktop** window (1280 × 800 or wider), in **light and dark**.
- The widget is checked on its demo page (`packages/widget/demo/`); the React Native SDK in its playground app (`apps/rn-playground`, once merged) or in a host app.
- No horizontal scroll at 360px; no text cut off; the bottom sheet of the widget stays above the keyboard.

## Screenshots before validation

- A pull request that changes the interface includes **before and after screenshots** of each changed screen, on mobile (S25) and on desktop when both are concerned, in light and dark when colours change.
- No request to review, merge or deploy an interface change goes out without these screenshots.

## Load on the development machine

- One heavy job at a time on the machine, all agents together: Playwright end-to-end runs (with one worker: `E2E_WORKERS=1 pnpm test:e2e`), production builds, Docker builds, video renders.
- No Android emulator unless the maintainer asks for one. Screens are checked in a browser at the S25 size, or on a real phone.

## Repository rules already in force

- `pnpm check` (Biome: tabs, sorted imports) and `pnpm test` pass before a pull request; typecheck the packages you touch.
- One branch per topic, small atomic commits. Commit messages and pull requests describe the change in plain English, with no tool or co-author trailers.
- Pull request title: `type(scope): what changes`. Link the Tattle issue with "Fixes Tattle #12" in the description.
- Nothing is pushed to `main`, merged, released, published (Docker image, npm) or deployed without the maintainer's explicit agreement.
- Compatibility: the widget is served live by every Tattle server and older SDK builds are vendored in apps already in use. Never remove or rename a theme key, a `--tattle-*` variable, an option or a string key; add new ones beside them.
- No third-party analytics, tracker or external request in the server, the widget, the SDK or the landing.
- Secrets stay out of the repository: development uses `apps/web/.env` (from `.env.example`), production its host's environment.
