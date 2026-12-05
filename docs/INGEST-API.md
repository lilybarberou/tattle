# Ingest API

Every report reaches Tattle through one request: `POST /api/v1/ingest`. The web widget (`@tattle/widget`) and the React Native SDK (`@tattle/react-native`) both use it. Native iOS and Android apps, Flutter, desktop apps or a backend can send reports the same way.

## Request

```http
POST https://your-server/api/v1/ingest
Content-Type: application/json
```

The project's **public key** (`pk_…`, in project settings) authenticates the request. It is meant to ship inside your app: it can only create reports.

```jsonc
{
  "projectKey": "pk_…",                 // required
  "type": "bug",                         // required: "bug" | "feature"
  "message": "Checkout button does nothing", // required, 1–5000 characters; the first line becomes the issue title
  "pageUrl": "Checkout",                 // required: a web address, or the screen name in a mobile app (max 4000)
  "pageTitle": "Checkout",               // optional (max 500)
  "screenshot": "data:image/jpeg;base64,…", // optional: PNG, JPEG or WebP data URL, at most 8 MB decoded
  "reporter": {                          // optional
    "id": "u_42",                        // max 200
    "email": "jo@example.com",           // max 320
    "name": "Jo Martin",                 // max 200
    "traits": { "plan": "pro" }          // any JSON object
  },
  "context": { "tenant": "acme" },       // optional: any JSON object
  "device": { },                         // required: any JSON object, see below
  "console": [                           // required, may be empty, at most 500 entries
    {
      "level": "error",                  // "log" | "info" | "warn" | "error" | "debug"
      "message": "TypeError: …",         // max 10,000
      "timestamp": 1731400000000,        // milliseconds since 1970
      "stack": "…"                       // optional, max 10,000
    }
  ],
  "network": [                           // required, may be empty, at most 300 entries
    {
      "method": "POST",                  // max 20
      "url": "https://api.example.com/cart", // max 4000
      "status": 500,                     // 0 when the request failed without a response
      "durationMs": 182,
      "timestamp": 1731400000000,
      "error": "Request timed out"       // optional, max 2000
    }
  ],
  "breadcrumbs": [                       // optional, at most 100 entries, oldest first
    {
      "category": "click",               // max 50: "navigation", "click", "input", "app", "custom" or your own
      "message": "button “Pay now” #pay", // max 500
      "timestamp": 1731400000000,        // milliseconds since 1970
      "data": { "attempt": 2 }           // optional: at most 10 keys, values are strings (max 500), numbers, booleans or null
    }
  ],
  "release": "1.4.2 (87)",               // optional, max 100: the app's version, see below
  "sdk": { "name": "my-ios-app", "version": "1.0.0" }, // optional
  "reporterKey": "…",                    // optional: this device's key, see "My reports" below
  "userHash": "…"                        // optional: identity hash of reporter.id, see below
}
```

The whole body may be up to 12 MB.

### `device`

The server stores any JSON object. The dashboard reads these fields when they are present:

| Field | Web | Mobile | Shown as |
|---|---|---|---|
| `browser: { name, version }` | ✓ | | Browser |
| `platform` | | `"ios"` or `"android"` | Marks the report as mobile |
| `app: { name, version, build }` | | ✓ | App, e.g. "Shop 1.4.2 (87)" |
| `manufacturer`, `model` | | ✓ | Device, e.g. "Google Pixel 9" |
| `os: { name, version }` | ✓ | ✓ | System |
| `viewport: { width, height }` | ✓ | ✓ | Window, or screen size on mobile |

Add anything else useful (locale, time zone, connection…): it appears in the report's **Device** tab and in what agents read through MCP.

### `release`

The version of the app that sent the report: a version number, a build, a commit SHA, whatever you ship under. Issues show the releases they were seen in (first and last), the issue list and agents filter by it, and a bug marked done that gets a report sent after that is reopened as a regression in that release.

Without `release`, the server uses `device.app.version`, followed by the build in parentheses when there is one (`"1.4.2 (87)"`), so mobile clients that fill `device.app` get it for free.

### `breadcrumbs`

The steps the user took before reporting. The dashboard shows them in the report's **Steps** tab, in time order with the console errors and failed requests in between, and agents read the same timeline through MCP. The SDKs keep the last 50.

| `category` | Shown as | Recorded by |
|---|---|---|
| `navigation` | navigate | Web: every URL change (redacted like `pageUrl`). Mobile: every screen change |
| `click` | click | Web: what was clicked, e.g. `button “Pay now” #pay` |
| `input` | input | Web: which field changed, e.g. `Changed “Email” (email)`, never its value |
| `app` | app | Leaving and coming back to the tab or the app |
| anything else | the category | Steps the app adds itself |

Never put passwords, payment details or other secrets in a step: they are stored and shown as they are.

## Responses

| Status | Body | Meaning |
|---|---|---|
| `201` | `{ "id": "…", "issueNumber": 12 }` | Saved; a new issue is in Triage |
| `400` | `{ "error": "…" }` | Invalid body, or a website the project does not allow |
| `404` | `{ "error": "Unknown project key" }` | |
| `413` | `{ "error": "Report is too large" }` | |
| `429` | `{ "error": "…" }` and a `Retry-After` header (seconds) | Rate limited: by default 20 requests per 10 minutes per IP, counted before the body is read (invalid ones included), and 300 reports per hour per project |
| `429` | `{ "error": "…", "code": "limit_reached", "limit": "reports_per_month" }` and a `Retry-After` header (seconds until the 1st of next month, UTC) | The workspace received all the reports this server allows this month (`LIMIT_REPORTS_PER_MONTH`). Nothing was saved |
| `429` | `{ "error": "…", "code": "limit_reached", "limit": "storage" }`, no `Retry-After` | The workspace's screenshot storage is full (`LIMIT_STORAGE_MB`). Nothing was saved: the same report **without** `screenshot` is accepted |

`error` messages are written for end users: you can show them as they are.

### Workspace limits

A server open to sign-ups can limit each workspace (see [Running a public instance](SELF-HOSTING.md#running-a-public-instance)). A report over a limit is refused before anything is stored, with `"code": "limit_reached"`. Tell it apart from the rate limit by that `code`, and **do not retry it automatically**: it lasts until the next month, or until the workspace frees storage. The Tattle widget and React Native SDK never retry; they show `error` in the form, and the person can send again later.

Unlike other errors, which are in English, the `error` of a reached limit is in the language of `device.language` (English or French; English otherwise), because the SDKs show it to the person reporting:

```json
{
  "error": "This app cannot receive more reports right now. Please try again later.",
  "code": "limit_reached",
  "limit": "reports_per_month"
}
```

## Allowed sites

A project's **Allowed sites** only apply to requests that carry an `Origin` header, which browsers always send and pages cannot change. Native apps send none, so the list never blocks them. (Any non-browser client could send any `Origin` anyway: the list stops other websites from using your key, not scripts.)

## My reports: follow-up and replies

A reporter can list their reports, read the team's replies and answer, the way the widgets do under **My reports**. Two things identify them; neither is ever trusted from the request alone.

- **The reporter key**: a random string your app generates once per device (32 to 128 letters, digits, `-` or `_`; the widgets use 32 random bytes in base64url) and keeps there, in the Keychain or Keystore if you can. Send it as `reporterKey` with each report. The server stores only its SHA-256 hash; whoever holds the key follows the reports sent with it.
- **Verified identity** (optional, per project, in project settings): your server computes `hash = HMAC-SHA256(identity secret, reporter.id)` in hex, and the app sends it as `userHash`. Then that user sees their reports on every device. While verification is on, reports sent under a verified identity are shown to that user only, not to the device; a missing or invalid hash (for example while a replaced secret rolls out to your servers) shows the device only its reports sent without a verified identity. When verification is turned off, the reporter key opens every report sent from that device again, verified or not. A `reporter.id` without a valid hash never opens anything.

  ```js
  // Node
  createHmac("sha256", process.env.TATTLE_IDENTITY_SECRET).update(String(user.id)).digest("hex")
  ```

  Any other language: HMAC-SHA256 of the user id with the secret, hex-encoded (PHP: `hash_hmac('sha256', $userId, $secret)`).

The endpoints take the same project key, allowed sites and CORS rules as ingest, with these headers:

| Header | |
|---|---|
| `x-tattle-project-key` | Required: `pk_…` |
| `x-tattle-reporter-key` | The device's key |
| `x-tattle-user-id`, `x-tattle-user-hash` | `reporter.id` and its hash, when the project verifies identities |

| Request | Response |
|---|---|
| `GET /api/v1/my-reports` | `{ "reports": [{ "id", "type", "title", "status", "unread", "createdAt", "updatedAt" }], "unread": 2 }`, newest activity first, at most 50 |
| `GET /api/v1/my-reports/:id` | `{ "id", "type", "title", "message", "status", "createdAt", "messages": [{ "id", "from": "team" \| "reporter", "name", "body", "createdAt" }] }` |
| `POST /api/v1/my-reports/:id/messages` with `{ "body": "…" }` (1–5000 characters) | `201` and the message |
| `POST /api/v1/my-reports/:id/read` | `{ "ok": true }`: the team's messages are read |

- `title` is the first line of the reporter's own message, never the team's issue title. `status` is one of `received`, `planned`, `in_progress`, `fixed`, `wont_fix`; a duplicate shows its original's status. Internal comments and fields never appear.
- A report that is not the caller's answers `404`, like one that does not exist.
- Limits per IP: 120 reads and 20 messages per 10 minutes (`REPORTER_READ_LIMIT_PER_IP`, `REPORTER_MESSAGE_LIMIT_PER_IP`), then `429` with `Retry-After`.
- Check for replies when the app starts and when the user opens your feedback screen, not on a timer.

## The widget's settings

The look chosen for the project in the dashboard (Settings → Widget), for a client that draws its own button:

```
GET https://your-server/api/v1/widget/pk_your_public_key
```

```json
{
  "appearance": {
    "launcher": "tab",
    "side": "left",
    "text": { "en": "Help", "fr": "Aide" },
    "accent": "#1f7a4d",
    "colorScheme": "dark",
    "icon": "bug",
    "foldOnScroll": false
  }
}
```

Every field is optional: a missing one keeps the default (`"label"`, `"right"`, the default words, ink, `"system"`, `"bubble"`, `true`), and `appearance` is `{}` for a project that never changed them. `launcher` is one of `"label"`, `"round"`, `"small"`, `"tab"`, `"none"`; `accent` is `#rrggbb`. The answer is public (any origin, no credentials), cached 60 seconds, `404` for an unknown key and `429` past 300 requests per IP per 10 minutes (`WIDGET_CONFIG_LIMIT_PER_IP`). What the app's own code sets always wins over these settings.

## Examples

### Swift

```swift
var request = URLRequest(url: URL(string: "https://your-server/api/v1/ingest")!)
request.httpMethod = "POST"
request.setValue("application/json", forHTTPHeaderField: "Content-Type")
request.httpBody = try JSONSerialization.data(withJSONObject: [
  "projectKey": "pk_…",
  "type": "bug",
  "message": message,
  "pageUrl": currentScreen,
  "device": [
    "platform": "ios",
    "os": ["name": UIDevice.current.systemName, "version": UIDevice.current.systemVersion],
    "app": [
      "version": Bundle.main.infoDictionary?["CFBundleShortVersionString"] ?? "",
      "build": Bundle.main.infoDictionary?["CFBundleVersion"] ?? "",
    ],
  ],
  "console": [],
  "network": [],
])
let (_, response) = try await URLSession.shared.data(for: request)

// A screenshot of the key window, as a data URL:
let image = UIGraphicsImageRenderer(bounds: window.bounds).image { _ in
  window.drawHierarchy(in: window.bounds, afterScreenUpdates: false)
}
let screenshot = "data:image/jpeg;base64," + image.jpegData(compressionQuality: 0.8)!.base64EncodedString()
```

### Kotlin (Android)

```kotlin
val body = JSONObject()
  .put("projectKey", "pk_…")
  .put("type", "bug")
  .put("message", message)
  .put("pageUrl", currentScreen)
  .put("device", JSONObject()
    .put("platform", "android")
    .put("os", JSONObject().put("name", "Android").put("version", Build.VERSION.RELEASE))
    .put("manufacturer", Build.MANUFACTURER)
    .put("model", Build.MODEL)
    .put("app", JSONObject()
      .put("version", BuildConfig.VERSION_NAME)
      .put("build", BuildConfig.VERSION_CODE.toString())))
  .put("console", JSONArray())
  .put("network", JSONArray())

val request = Request.Builder()
  .url("https://your-server/api/v1/ingest")
  .post(body.toString().toRequestBody("application/json".toMediaType()))
  .build()
OkHttpClient().newCall(request).execute().use { check(it.code == 201) }
```

### Flutter

```dart
final response = await http.post(
  Uri.parse('https://your-server/api/v1/ingest'),
  headers: {'Content-Type': 'application/json'},
  body: jsonEncode({
    'projectKey': 'pk_…',
    'type': 'bug',
    'message': message,
    'pageUrl': currentRoute,
    'device': {
      'platform': Platform.operatingSystem, // "ios" | "android"
      'os': {'name': Platform.operatingSystem, 'version': Platform.operatingSystemVersion},
    },
    'console': [],
    'network': [],
  }),
);
```

For a screenshot in Flutter, wrap the app in a `RepaintBoundary`, call `boundary.toImage()` and encode the result as a PNG data URL.
