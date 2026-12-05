# @tattle/widget

A drop-in bug report and feedback widget for any web app. It has no framework dependency and renders in a Shadow DOM.

Users click a floating button (**Feedback?**), choose **Report a bug** or **Suggest an idea**, write what happened, and can attach an annotated screenshot of the page (outline, arrow, pen, hide, in red, yellow or black, with undo). They write a message and send it, then follow it under **My reports** and talk with your team there. Each report also carries the steps the user took before reporting (pages, clicks, field changes), the recent console logs, JS errors, network requests, device info, and the user and context your app provides.

- Vanilla TypeScript. UI isolated in a closed Shadow DOM, with light and dark themes that follow `prefers-color-scheme` or your app
- Themable to look like part of your app: colors, font, corner radius, texts, and extra CSS
- French and English UI
- One runtime dependency: [`html-to-image`](https://github.com/bubkoo/html-to-image) (bundled in the script-tag build)
- About 27 KB gzipped for the script-tag build, `html-to-image` included

## Install

```html
<script
  src="https://tattle.example.com/widget.js"
  data-project-key="pk_..."
  data-api-url="https://tattle.example.com"
  data-release="1.4.2"
  defer
></script>
```

The script initializes itself from its `data-*` attributes and exposes `window.Tattle`.

| Attribute            | Maps to                                    |
| -------------------- | ------------------------------------------ |
| `data-project-key`   | `projectKey` (required for auto-init)      |
| `data-api-url`       | `apiUrl` (defaults to the script's origin) |
| `data-position`      | `position`: `"bottom-right"`, `"bottom-left"`, `"right"` or `"left"` |
| `data-locale`        | `locale`                                   |
| `data-accent-color`  | `accentColor`                              |
| `data-color-scheme`  | `colorScheme`                              |
| `data-show-button`   | `"false"` sets `showButton: false`, `"true"` `showButton: true` |
| `data-launcher`      | `launcher`: `"label"`, `"round"`, `"small"`, `"tab"` or `"none"` |
| `data-button-style`  | `buttonStyle`: `"label"` or `"round"`      |
| `data-icon`          | `icon`: `"bubble"` or `"bug"`              |
| `data-fold-on-scroll`| `"false"` sets `foldOnScroll: false`       |
| `data-release`       | `release`                                  |
| `data-collect`       | `collect`: the collectors to keep, e.g. `"console, network"`, or `"none"` |
| `data-defer-requests`| `"true"` sets `deferRequests: true`        |

With `defer`/`async` your code may run before the script has loaded. To call the API that early, add this stub first. Queued calls are replayed in order when the SDK loads:

```html
<script>
  window.Tattle = window.Tattle || { q: [] };
  ["init", "identify", "setContext", "addBreadcrumb", "setTheme", "setColorScheme", "open", "close", "destroy"].forEach(function (m) {
    Tattle[m] = Tattle[m] || function () { Tattle.q.push([m].concat([].slice.call(arguments))); };
  });
  Tattle.identify({ id: "u_42", email: "jane@acme.com", name: "Jane" });
</script>
```

## The project's settings, and what your code sets

The dashboard sets the widget's look for each project: **Settings → Widget** (the button's shape, its side, its words in English and French, the color, the theme, the icon, and whether the button folds while scrolling on phones). The widget reads them on start from `GET <apiUrl>/api/v1/widget/<projectKey>`, keeps them in `localStorage` for the next visit, and falls back to the last ones it knew, or to the defaults, when the server does not answer. A change in the dashboard reaches your sites within a minute.

Each setting is decided in this order, the first one that says something wins:

1. **Your code**: an attribute or option (`data-launcher`, `launcher`, `buttonStyle`, `showButton`, `position`, `icon`, `foldOnScroll`, `accentColor`, `theme.accent`, `colorScheme`, `strings.launcherText`…) or a `--tattle-*` variable of your stylesheet.
2. **The project's settings** in the dashboard.
3. **The defaults**: "label" at the bottom right, the speech bubble, ink, "system".

So an integration that sets something keeps it whatever the dashboard says, and one that sets nothing follows the dashboard. A few details:

- `showButton: false` (or `data-show-button="false"`) never shows a button; `showButton: true` shows one even if the project chose "No button".
- `launcher` wins over `buttonStyle`, which keeps its meaning: `"round"` is the same as `launcher: "round"`.
- Any accent set by the app (`accentColor`, `theme.accent`, `theme.dark.accent`, `--tattle-accent`) keeps the project's color out entirely. The project's color comes with white or ink text, whichever reads best on it.
- A `theme` that sets surface colors without `theme.dark` stays light, as before, whatever the project's theme.
- On a first visit the button waits for the project's settings (at most 2.5 s) so it does not change shape a moment later; with `showButton` or `launcher` in your code, it shows at once.
- On a page with a Content-Security-Policy, the settings come from the same server as the reports: nothing to add to `connect-src`.
- `deferRequests: true` (or `data-defer-requests="true"`) keeps the widget silent until the panel is first opened: it does not read the project's settings at all, so the look is the one your code fixes (and the defaults), and "My reports" is checked when the panel opens. Use it on a page that must contact no other server on load; with the script served from your own domain, nothing leaves the page before the person asks.

| Shape       | `launcher` | What it is |
| ----------- | ---------- | ---------- |
| Round and words | `"label"` | The icon and "Feedback?" ("Un retour ?" in French). On a phone it folds into a circle while the page scrolls down (`foldOnScroll`). |
| Round       | `"round"`  | The icon alone, 52 px. |
| Small round | `"small"`  | A 44 px circle, the smallest touch target. |
| Tab on the edge | `"tab"` | A vertical tab against the right or left edge (`position`), with the words. The panel opens beside it. |
| No button   | `"none"`   | Your app opens the widget with `Tattle.open()`. Same as `showButton: false`. |

## API

```ts
Tattle.init(options: {
  projectKey: string
  apiUrl?: string                        // server base URL; default: the script's origin
  // The look: each one left out follows the project's settings, else the default.
  position?: "bottom-right" | "bottom-left" | "right" | "left"   // default "bottom-right"; the tab's edge
  showButton?: boolean                   // false: no button, open the panel with Tattle.open(); true: a button even if the project hides it
  launcher?: "label" | "round" | "small" | "tab" | "none"   // default "label"; wins over buttonStyle
  buttonStyle?: "label" | "round"        // "label": icon and "Feedback?"; "round": the icon alone
  icon?: "bubble" | "bug"                // default "bubble"
  foldOnScroll?: boolean                 // default true: on a phone, "label" folds into a circle while scrolling
  deferRequests?: boolean                // true: no request before the panel is first opened; the project's settings are not read
  locale?: "fr" | "en"                   // default from navigator.language
  accentColor?: string                   // any CSS color, default the project's, else ink (#18181b, #f4f4f5 in dark mode); same as theme.accent
  theme?: TattleTheme                    // colors, font, corner radius: see "Match your app's design"
  colorScheme?: "light" | "dark" | "system"   // default the project's, else "system"
  strings?: Partial<TattleStrings>       // replaces any text
  css?: string                           // extra CSS inside the Shadow DOM
  maskSelectors?: string[]               // extra selectors to mask in screenshots
  release?: string                       // your app's version, e.g. "1.4.2" or a commit SHA (max 100)
  collect?: { console?: boolean; network?: boolean; steps?: boolean }   // all true by default
  beforeSend?: (report: IngestPayload) => IngestPayload | null | Promise<IngestPayload | null>
}): void

Tattle.setTheme(theme: TattleTheme): void                       // replaces the theme, keeps the open form
Tattle.setColorScheme(scheme: "light" | "dark" | "system"): void

Tattle.identify(user: { id?: string; email?: string; name?: string; hash?: string; [trait: string]: unknown } | null): void
Tattle.setContext(context: Record<string, unknown>): void   // shallow-merged into previous context
Tattle.addBreadcrumb(step: { message: string; category?: string; data?: Record<string, unknown> }): void
Tattle.open(options?: { type?: "bug" | "feature" }): void
Tattle.close(): void
Tattle.destroy(): void
```

- You can call `identify`, `setContext`, `addBreadcrumb`, `setTheme`, `setColorScheme` and `open` before `init`. They are stored and applied when `init` runs; a `theme` or `colorScheme` given to `init` wins.
- Calling `init` again replaces the current widget, for example to change locale or position.
- `destroy` removes the UI and restores the original `console`, `fetch`, `XMLHttpRequest` and `history` methods. It also clears buffers, user and context.
- `addBreadcrumb` adds a step of your own to the trail, for what the page alone does not show: `Tattle.addBreadcrumb({ message: "Applied coupon", category: "cart", data: { code: "SPRING" } })`. `category` defaults to `"custom"`; `data` keeps up to 10 strings, numbers, booleans or nulls. Never put secrets in it.
- When `identify` gives a user email, the form hides its optional email field.
- `collect` turns collectors off: `{ console: false }`, `{ network: false }`, `{ steps: false }` (steps you add with `addBreadcrumb` are still recorded). The collectors start when the script loads, so errors before `init` are kept; turning one off at `init` restores what it patched and forgets what it had kept, so nothing from before is sent.
- `beforeSend` gets a copy of each report right before it is sent. Return it, changed or not: remove the screenshot, rewrite a log line, drop a field. Return `null` to drop the report; the person sees that it could not be sent. If it throws, the report is dropped too.

  ```js
  Tattle.init({
    projectKey: "pk_...",
    beforeSend(report) {
      report.console = report.console.filter((entry) => entry.level !== "debug");
      report.message = report.message.replace(/\b\d{16}\b/g, "[card]");
      return report;
    },
  });
  ```
- `release` files every report under your app's version. Issues show the releases they were seen in, the dashboard filters by it, and a bug marked done that gets a newer report is reopened as a regression in that release. Set it from your build, e.g. `release: import.meta.env.VITE_APP_VERSION`.

## My reports: follow-up and replies

Once someone has sent a report, the form shows **My reports**: their reports with a status in their words (Received, Planned, In progress, Fixed, Won't fix), the team's replies, and a box to answer. When the team replies, the launcher shows a badge, and opening the widget goes straight to the conversations. The widget checks for replies when the page loads and each time it opens, never in the background.

A sent report shows "Thanks, it's sent", where the reply will come (here, and by email when the widget knows the address), and buttons to close or open **My reports**. The panel closes after 6 seconds, never while the pointer or focus is on it. The check arrives with a small spring and a burst of bubbles, and the launcher jumps when new replies come; with `prefers-reduced-motion`, none of it moves. When sending fails for want of a network, the widget says the message is kept and its button becomes **Try again**.

Who sees what:

- **Each device sees its own reports.** The first report stores a random key in `localStorage` (`tattle:reporter-key:<projectKey>`), sent with each report and each request for replies. The server only keeps its hash. Without `localStorage` (private modes, sandboxed frames), the key lasts until the page reloads.
- **A signed-in user sees their reports on every device** when the project has **Verified identity** on (project settings). Your server signs the user's id with the project's identity secret, and you pass that signature as `hash`:

  ```js
  // On your server (Node). Keep the secret there, never in the browser.
  import { createHmac } from "node:crypto";
  const tattleHash = createHmac("sha256", process.env.TATTLE_IDENTITY_SECRET)
    .update(String(user.id))
    .digest("hex");
  ```

  ```js
  // In the page
  Tattle.identify({ id: user.id, email: user.email, name: user.name, hash: tattleHash });
  ```

  Any other language: the HMAC-SHA256 of the user id with the secret, in hex (PHP: `hash_hmac('sha256', $userId, $secret)`). A user id without a valid hash never opens anyone's reports. Reports sent under a verified identity are then shown to that user only, not to whoever uses the device next. If the project turns Verified identity off, each device sees every report sent from it again, verified or not; after the secret is replaced, a hash signed with the old one opens only what the device sent without signing in. The hash is never stored.

The team's replies are also emailed when the reporter's email is known and the server has SMTP, with a link to read and answer without the widget.

## Match your app's design

The widget can take your app's colors, font, corner radius and wording, so it reads as part of your app.

```ts
Tattle.init({
  projectKey: "pk_...",
  showButton: false,                 // open it from your own button or menu
  theme: {
    accent: "#c2410c",               // primary buttons, selection, focus ring, launcher
    accentText: "#ffffff",           // text on accent
    background: "#fffaf3",           // panel and fields
    text: "#3b2f2f",
    mutedText: "#8a7560",            // hints and placeholders
    border: "#ead9c2",
    surface: "#f3e6d3",              // type switch, secondary buttons
    danger: "#b91c1c",
    dangerBackground: "#fef2f2",
    backdrop: "rgba(0, 0, 0, .4)",   // behind the bottom sheet on phones
    dark: { background: "#1c1917", text: "#f5f5f4" },   // optional, see below
    fontFamily: "inherit",           // your <body> font, or any font-family
    radius: 4,                       // fields and cards, px or any CSS length
    buttonRadius: 999,               // pill buttons
  },
  strings: { title: "Something wrong?", send: "Send to the team" },
});
document.querySelector("#feedback").addEventListener("click", () => Tattle.open());
```

- Every key is optional. The colors you leave out keep their default. Invalid colors are ignored with a console warning.
- **Dark mode.** The colors at the top level apply to both schemes; `dark` replaces some of them in dark mode. With `colorScheme: "system"` the widget follows `prefers-color-scheme`. If your app has its own switch, call `Tattle.setColorScheme("dark")` from it. When you set surface colors (`background`, `text`…) without `dark`, the widget stays light unless you pass `colorScheme`, so your colors never mix with its default dark ones.
- **Fonts.** Fonts loaded by your page (`@font-face`, Google Fonts) work inside the widget. `"inherit"` reads the computed font of `<body>`.
- **Texts.** `strings` replaces any text by its key, in any language. The keys are in [`src/i18n.ts`](src/i18n.ts) and typed as `TattleStrings`. Where a newer text took over from an older one, your older one is kept: a custom `networkError` fills the "No connection" box (`offlineBody`), a custom `launcher` is also the launcher's words (`launcherText`).
- **Default color.** Without `accent` (in `init`, `theme` or `--tattle-accent`), the widget is ink: near black by day, near white by night, which suits any site. An accent you choose keeps white text by default, at night too.

### Animations

`theme.animation` sets how the panel appears and disappears. A preset sets both: `"pop"` (the default: it fades in while growing a little), `"slide"`, `"fade"` or `"none"`. On phones, the default is `"slide"`: the bottom sheet comes up from the screen's edge.

```ts
Tattle.init({
  projectKey: "pk_...",
  theme: {
    animation: {
      enter: "slide",
      exit: "fade",                    // default: the entrance, played backwards
      duration: 260,                   // ms, default 180 (240 for the bottom sheet)
      exitDuration: 150,               // default: duration
      easing: "cubic-bezier(.34, 1.56, .64, 1)",   // any CSS easing
      exitEasing: "ease-in",           // default: easing
    },
  },
});
```

For your own motion, `enter` and `exit` also take [Web Animations keyframes](https://developer.mozilla.org/docs/Web/API/Web_Animations_API/Keyframe_Formats): the entrance goes from hidden to shown, the exit from shown to hidden. Without `exit`, the entrance's keyframes play backwards.

```ts
theme: {
  animation: {
    enter: [{ opacity: 0, transform: "translateX(40px)" }, { opacity: 1, transform: "none" }],
    exit: [{ opacity: 1 }, { opacity: 0, transform: "scale(.9)" }],
  },
}
```

The backdrop behind the bottom sheet fades along. With `prefers-reduced-motion`, the panel never animates. `Tattle.setTheme` changes the animation at runtime too.

### From your stylesheet

Each token is also a CSS variable the widget reads from the page, so you can map your design tokens without JavaScript, and let your own dark mode selector switch them:

```css
:root {
  --tattle-accent: hsl(var(--primary));
  --tattle-background: hsl(var(--popover));
  --tattle-text: hsl(var(--popover-foreground));
  --tattle-font-family: var(--font-sans);
  --tattle-radius: var(--radius);
}
.dark {
  --tattle-background: hsl(var(--popover));   /* set the dark values where your app sets its own */
}
```

Variables: `--tattle-accent`, `--tattle-accent-text`, `--tattle-background`, `--tattle-text`, `--tattle-muted-text`, `--tattle-border`, `--tattle-surface`, `--tattle-danger`, `--tattle-danger-background`, `--tattle-backdrop`, `--tattle-font-family`, `--tattle-radius`, `--tattle-button-radius` and `--tattle-shadow` (the panel's `box-shadow`). A value given to `init` wins over the variable. The variables apply in both schemes: if your page sets them for light only, also set them for dark, or pass `colorScheme: "light"`.

### Extra CSS

For anything else (sizes, spacing, the launcher's shape), `css` is added inside the Shadow DOM after the widget's own styles:

```ts
Tattle.init({
  projectKey: "pk_...",
  css: ".fb-launcher { border-radius: 12px } .fb-panel { width: 420px }",
});
```

It targets the widget's internal `fb-*` classes (see [`src/ui/styles.ts`](src/ui/styles.ts)), which can change between versions. Prefer the theme for what it covers.

## What is sent

Submitting a report sends `POST {apiUrl}/api/v1/ingest` with `Content-Type: application/json`:

```ts
{
  projectKey, type: "bug" | "feature", message,   // 1..5000 chars
  screenshot?,             // "data:image/jpeg;base64,…" (bug reports only, when captured)
  pageUrl, pageTitle?,     // URL with sensitive query values redacted
  reporter?: { id?, email?, name?, traits? },   // from identify(); extra keys → traits; typed email fills email
  context?,                // from setContext()
  release?,                // from init({ release }) or data-release
  device: { userAgent, browser, os, platform, language, languages, timezone,
            screen, viewport, colorScheme, online, deviceMemory?, connection? },
  console: [{ level, message, timestamp, stack? }],                  // last 200
  network: [{ method, url, status, durationMs, timestamp, error? }],  // last 100
  breadcrumbs: [{ category, message, timestamp, data? }],            // last 50
  sdk: { name: "@tattle/widget", version: "0.1.0" },
  reporterKey?,            // this device's key, for "My reports"
  userHash?                // the hash given to identify()
}
```

The server answers `201 { id, issueNumber? }`. On an error status it answers `{ error }`, and the widget shows that message.

### Collectors

- **Console**: wraps `console.log/info/warn/error/debug`. The original methods still run. Arguments are serialized safely: Errors become `name: message` with their stack. Objects are stringified with circular references handled, a depth limit of 4, and strings cut to 1000 chars; one call serializes at most 2,000 values, and getters are not run. Each message is capped at 4000 chars and scrubbed (see [Privacy](#privacy)).
- **Errors**: uncaught errors, unhandled promise rejections and failed resource loads become `error` entries.
- **Network**: wraps `fetch` and `XMLHttpRequest`. It records only method, URL, status (0 on network failure), duration and timestamp, never bodies or headers. The widget's own requests are not recorded: the ingest call, the "My reports" calls and the assets fetched while taking a screenshot.
- **Steps before the report** (`breadcrumbs`): the last 50 of these, with their time:
  - `navigation`: every URL change (`pushState`, `replaceState`, back and forward, `#hash` changes), redacted like `pageUrl` and without the origin when it is the page's own.
  - `click`: a short description of what was clicked: its role, accessible name (or up to 40 characters of its text), and id, e.g. `button “Pay now” #pay`. Clicks inside fields and editable areas (`contenteditable`, `role="textbox"`) are skipped: their changes are recorded instead, and what was typed there is never read.
  - `input`: which field changed, by its label and type, e.g. `Changed “Email” (email)`. Never the value. Password and payment card fields (`autocomplete="cc-…"`) are skipped entirely.
  - `app`: leaving the tab and coming back.
  - Your own steps, from `addBreadcrumb`.

  Clicks and changes inside the widget are not recorded. The dashboard shows the steps in time order, with the console errors and failed requests in between.
- **Device**: a small built-in UA parser covers Chrome, Edge, Firefox, Safari and Opera on Windows, macOS, iOS, Android and Linux. Screen, viewport, timezone, color scheme and connection info are read when the report is sent.

## Content-Security-Policy

On a page with a strict CSP, add the Tattle server (here `https://tattle.example.com`) and what the widget needs:

```
script-src  https://tattle.example.com     (widget.js)
connect-src https://tattle.example.com     (sending reports, "My reports", the project's settings)
style-src   'unsafe-inline'                (the widget's styles, inside its Shadow DOM)
img-src     data: blob:                    (the screenshot and its preview)
```

The widget has no nonce support yet, so `style-src` needs `'unsafe-inline'`: without it the widget shows unstyled. The screenshot redraws the page from its own images and fonts, which your policy already allows. The end-to-end suite runs the widget under exactly this policy (`apps/web/e2e/csp.spec.ts`), with `default-src 'self'` for the rest.

## Privacy

- **URL redaction.** Query (and `#fragment`) parameters whose key matches `/token|key|secret|password|auth|session|code/i` have their value replaced with `[redacted]`. This applies to network entries, navigation steps and `pageUrl`.
- **Console scrubbing.** Console messages lose JWTs, the secrets of the URLs they contain, and what follows `Bearer`, `Basic` or `Token` when it looks like a credential (a digit, a symbol, mixed case, or 16 characters or more), or comes after `token:` or `token=`. Object properties named like credentials (`authorization`, `cookie`, `password`, `secret`, `apiKey`, `accessToken`…) become `[redacted]`; counts such as `maxTokens` or `tokenCount` are kept.
- **Steps.** Field values are never recorded. Inside an element with `data-tattle-mask`, a click is described by its role and label (`aria-label`, `title`) only, never by its text.
- **Screenshot masking.** Elements matching any of these selectors are covered with a solid block in the screenshot:
  - `input[type=password]`
  - `[data-tattle-mask]`
  - `input[autocomplete^="cc-"]`
  - every selector in `maskSelectors`

  The block is painted on the captured pixels, using each element's on-screen box measured just before capture. The live page is never changed, so nothing needs restoring afterwards.
- Add `data-tattle-mask` to anything else that should never show in a screenshot:

  ```html
  <div data-tattle-mask>IBAN: FR76 …</div>
  ```

- Users can blur any other area themselves in the annotation editor.
- The widget's own UI is excluded from screenshots.

## Screenshot notes

- Only the visible viewport is captured, at the current scroll position. `position: fixed` elements stay in place.
- The pixel ratio is capped at 2.
- The final image is a JPEG, at most 1920 px wide, quality 0.85.
- Capture relies on `html-to-image` (SVG `foreignObject`). Known limits:
  - Cross-origin images without CORS headers come out blank.
  - Inner scroll containers are captured at their top.
  - `<iframe>` content is not captured.

## Development

```sh
pnpm --filter @tattle/widget build       # dist/widget.iife.js, dist/index.js, dist/*.d.ts
pnpm --filter @tattle/widget dev         # rebuild the IIFE on change
pnpm --filter @tattle/widget typecheck
pnpm --filter @tattle/widget demo        # serves demo/index.html (build first)
```

`demo/index.html` loads `../dist/widget.iife.js` with `data-api-url="http://localhost:3000"`. It has buttons that log, throw, call `fetch`/XHR, and call the widget API, plus fields that should be masked.

## License

MIT
