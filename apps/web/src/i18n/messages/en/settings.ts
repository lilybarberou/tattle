/** Project settings. */
export const settings = {
	title: "Project settings",
	description: (name: string, key: string) => `${name} · public key ${key}`,
	ownersAndAdminsOnly: "Only owners and admins can change this.",
	navTitle: "Settings",
	navLabel: "Settings sections",
	nav: {
		general: "General",
		install: "Install the widget",
		widget: "Widget",
		keys: "Keys and identity",
		origins: "Allowed sites",
		chat: "Discord and Slack",
		webhooks: "Webhooks",
		github: "GitHub",
		portal: "Public requests",
		members: "Members",
		danger: "Danger zone",
	},
	general: {
		title: "General",
		description:
			"The project's name, shown in the sidebar and in webhook payloads.",
		name: "Name",
	},
	install: {
		title: "Install the widget",
		description1:
			"Adds a button to your app. Users report a bug with an annotated screenshot, or suggest an idea.",
		description2:
			"The steps before the report, console errors, failed requests and the device are attached automatically.",
		platform: "Platform",
		tabWeb: "Website",
		tabApi: "Mobile and other apps (API)",
		releaseBefore: "Set",
		releaseAfter:
			"to your app's version on each deploy: issues show the releases they were seen in, and a done bug reported again is reopened as a regression.",
		identify: "Then identify the signed-in user",
		identifyComment: "After sign-in, so every report says who sent it:",
		apiBefore:
			"Swift, Kotlin, Flutter, React Native or a backend: send reports with one JSON request. The",
		apiLink: "ingest API reference",
		apiAfter: "lists every field.",
		keyLine: (name: string) => `${name} · public key`,
		copyKey: "Copy the public key",
		keyCopied: "Public key copied",
		tabReactNative: "React Native",
		tabOther: "Other app (API)",
		pasteBefore: "Paste it before",
		pasteAfter: "on every page. Then say who is signed in with",
		rnIntro:
			"Wrap your app with the provider, around your navigation: what it wraps is what screenshots show.",
		rnPackageBefore: "The package is not on npm yet: the",
		rnPackageLink: "SDK's guide",
		rnPackageAfter: "says how to install it.",
		stepsLabel: "Installation steps",
		steps: {
			keyTitle: "Key created",
			keyText: (name: string) => `For ${name}`,
			originTitle: "Site allowed",
			originNone:
				"Any site can send reports for now. List yours before going live.",
			originAfterReport:
				"Reports already come in. List your sites to keep the others out.",
			originAdd: "Add a site",
			originList: (first: string, more: number) =>
				more > 0 ? `${first} and ${more} more` : first,
			waitTitle: "Waiting for the first report…",
			waitText: "Open your site or app and send a test.",
			reportTitle: "First report received",
			reportFrom: (where: string) => `From ${where}`,
			openIssue: (number: number) => `Open #${number}`,
			openTriage: "See it in Triage",
		},
	},
	keys: {
		title: "Keys and identity",
		description:
			"The public key goes in your app's code. The identity secret stays on your server.",
		publicKey: "Public key",
		publicKeyHelp:
			"It is public: it sits in your pages' code. It only lets reports in, from your allowed sites.",
	},
	origins: {
		title: "Allowed sites",
		anySite:
			"Any site can send reports with this key. Fine while testing; list your app's address before you go live.",
		onlyThese: "Only these sites can send reports with this key.",
		mobile: "Mobile apps are not affected: they send no site address.",
		label: "One address per line",
		save: "Save sites",
		list: "Sites allowed to send reports",
		addLabel: "Add a site",
		addPlaceholder: "shop.example.com",
		add: "Add",
		hint: "The https:// is added for you. A pasted page address keeps its site only.",
		remove: (site: string) => `Remove ${site}`,
		invalid: (value: string) => `“${value}” is not a site address.`,
		already: (site: string) => `${site} is already listed.`,
		added: (site: string) => `${site} added`,
		removed: (site: string) => `${site} removed`,
		removeTitle: (site: string) => `Remove ${site}?`,
		removeDescription: (site: string) =>
			`The widget on ${site} will no longer send reports: they will be refused.`,
		removeLastDescription: (site: string) =>
			`It is the last site listed: once it is removed, any site, ${site} included, can send reports with this key.`,
		removeConfirm: "Remove the site",
	},
	identity: {
		title: "Verified identity",
		description1:
			"People follow their reports and talk with you from the widget. By default, each device sees the reports sent from it.",
		description2:
			"Turn this on so a signed-in user sees all their reports, on every device: your server signs their id with this secret and the widget passes the signature along. A user id without a valid signature never opens anyone's reports.",
		description3:
			"While it is on, a report sent by a verified user is theirs only: the device it came from no longer lists it on its own. Replacing the secret breaks every signature made with the old one, so until your server signs with the new secret, signed-in users see only what their device sent without signing in. Turning it off gives each device back every report sent from it, verified or not.",
		secret: "Identity secret: keep it on your server",
		server: "On your server, for the signed-in user (Node)",
		serverComment:
			"Send it to the page with the rest of the signed-in user's data.",
		otherLanguage:
			"Any other language: the HMAC-SHA256 of the user id with this secret, in hex. In PHP,",
		client: "Then in your app, with the same id",
		replaced:
			"New secret. Update your server: signatures made with the old one no longer work, and until then signed-in users only see what their device sent without signing in.",
		replace: "Replace the secret",
		turnedOff:
			"Verified identity is off. Each device sees every report sent from it, verified or not.",
		turnOff: "Turn off",
		replaceTitle: "Replace the identity secret?",
		replaceDescription:
			"Apps that sign their users' identity with the current secret will no longer be recognized until their server signs with the new one. Until then, signed-in users only see what their device sent without signing in.",
		replaceConfirm: "Replace the secret",
		turnOffTitle: "Turn off verified identity?",
		turnOffDescription:
			"The secret is deleted: apps that sign their users' identity with it will no longer be recognized, and turning this back on creates a new secret their server will need. Each device sees every report sent from it again, verified or not.",
		turnOffConfirm: "Turn off verified identity",
		turnedOn: "Verified identity is on. Add the signature on your server.",
		turnOn: "Turn on verified identity",
		state: (on: boolean) =>
			`Verified identity is ${on ? "on" : "off"}. Only owners and admins can see the secret or change this.`,
	},
	chat: {
		title: "Discord and Slack",
		description1:
			"Posts new reports, status and assignee changes, and comments to a channel.",
		description2:
			"Discord: channel settings → Integrations → Webhooks → New webhook → Copy URL. Slack: an Incoming Webhook URL.",
		testSent: "Test message sent",
		testFailed: (error: string) => `Test failed: ${error}`,
		sendTest: "Send a test",
		remove: "Remove this channel",
		removed: "Channel removed",
		removeTitle: (service: string) => `Remove this ${service} channel?`,
		removeDescription:
			"New reports, changes and comments will no longer be posted to this channel. This cannot be undone.",
		removeConfirm: "Remove the channel",
		removing: "Removing…",
		ownersOnly: "Only owners and admins can add or remove channels.",
		added: (service: string) => `${service} channel added`,
		addFailed: "Could not add the channel",
		url: "Webhook URL",
		add: "Add channel",
		language: "Language",
		languageHelp:
			"Discord and Slack messages of this project are written in this language.",
	},
	webhooks: {
		title: "Webhooks",
		description1:
			"We POST each event as JSON to your agent or server, and retry 5 times if it fails.",
		checkBefore: "Check the",
		checkMiddle: "header: an HMAC-SHA256 of",
		checkAfter: "with the secret.",
		eventHelp: {
			"report.created": "A user sent a report from the widget",
			"issue.created": "An issue was opened, from a report or by hand",
			"issue.updated": "Status, priority, labels, assignee or PR changed",
			"comment.created": "Someone, or an agent, commented",
			"message.created":
				"A reporter wrote to the team, or the team replied to a reporter",
		},
		pingDelivered: (status: number) => `Ping delivered (HTTP ${status})`,
		pingFailed: (error: string) => `Ping failed: ${error}`,
		delete: "Delete this webhook",
		deleted: "Webhook deleted",
		deleteTitle: "Delete this webhook?",
		deleteDescription:
			"Events will no longer be sent to this address, and its signing secret stops working. This cannot be undone.",
		deleteConfirm: "Delete the webhook",
		deleting: "Deleting…",
		everyEvent: "Every event",
		signingSecret: "Signing secret",
		ownersOnly:
			"Only owners and admins can add, remove or see the secret of a webhook.",
		added: "Webhook added",
		addFailed: "Could not add the webhook",
		endpoint: "Add an endpoint",
		events: "Events, or none for every event",
		add: "Add webhook",
		recent: "Recent deliveries",
		event: "Event",
		result: "Result",
		tries: "Tries",
		when: "When",
		delivered: "Delivered",
		failed: "Failed",
		retrying: "Retrying",
		test: "Test",
		healthOk: (status: number | null) =>
			status ? `Delivered · ${status}` : "Delivered",
		healthRetrying: (tries: number) =>
			`Failed, trying again (${tries} ${tries === 1 ? "try" : "tries"})`,
		healthFailing: (failures: number) =>
			failures === 1 ? "1 failure" : `${failures} failures in a row`,
		healthIdle: "Nothing sent yet",
		deliveryResult: (status: number | null, tries: number) =>
			`${status ? `${status} · ` : ""}${tries} ${tries === 1 ? "try" : "tries"}`,
		eventShort: {
			"report.created": "Report received",
			"issue.created": "Issue opened",
			"issue.updated": "Issue changed",
			"comment.created": "Comment",
			"message.created": "Message",
		},
		noneMeansAll: "None checked: every event.",
		recentFor: (url: string) => `Recent deliveries to ${url}`,
	},
	github: {
		title: "GitHub",
		description1:
			"Moves an issue to Done when its pull request is merged into the repository's default branch, so nobody has to do it by hand. Reporters of a shipped feature get their email as usual.",
		linkedBefore:
			"A pull request is linked when it is the issue's PR (agents set it with",
		linkedMiddle: "), or when its title or description says",
		linkedOr: "(or",
		linkedAfter:
			": fix, close or resolve in any form, right before the reference; a bare mention links nothing, and a plain #12 is GitHub's own issue). Opening such a pull request links it and moves the issue from Todo or In progress to In review. An issue whose pull request is another one is left alone.",
		turnedOn: "GitHub sync turned on",
		turnedOff: "GitHub sync turned off",
		toggle: "Move issues to Done when their pull request is merged",
		step1: "In your repository on GitHub:",
		step1Path: "Settings → Webhooks → Add webhook",
		payloadUrl: "Payload URL",
		step2: ": the address below.",
		contentType: "Content type",
		colon: ":",
		secret: "Secret",
		step4: ": the secret below.",
		selectEvents: "Let me select individual events",
		step5Check: ", check",
		pullRequests: "Pull requests",
		step5Then: "only, then",
		addWebhook: "Add webhook",
		step5Ping: ". GitHub sends a ping right away.",
		newSecretCreated: "New secret created: paste it in GitHub",
		newSecret: "New secret",
		oldStops: "The old one stops working at once.",
		newSecretTitle: "Create a new GitHub secret?",
		newSecretDescription:
			"The current secret stops working at once: GitHub's deliveries are refused until you paste the new one in the repository's webhook.",
		newSecretConfirm: "Replace the secret",
		lastDelivery: "Last delivery",
		toggleShort: "Sync pull requests",
		connected: "Connected",
		waiting: "Waiting for GitHub",
		off: "Off",
		stepsLabel: "Connect a repository",
		stepOpenTitle: "Open Settings → Webhooks → Add webhook in the repository",
		stepOpenText: "On GitHub, in the repository your pull requests go to.",
		stepPasteTitle: "Paste the address and the secret",
		stepPasteText: "Content type: application/json.",
		stepEventsTitle: "Check “Pull requests” only",
		stepEventsText:
			"Under “Let me select individual events”, then Add webhook. GitHub sends a test right away.",
		stepPingWait: "Waiting for GitHub's test…",
		stepPingTitle: "Test received",
	},
	widget: {
		title: "Widget",
		description:
			"How the widget looks on your sites and in your apps. What your code sets (data-* attributes, init options, props) always wins over these settings.",
		preview: "Preview",
		previewClosed: "On a page",
		previewOpen: "Open",
		previewLabel: "Preview of the widget",
		button: "Button",
		shapes: {
			label: {
				name: "Round and words",
				description: "The bubble and the words. People see what it is for.",
			},
			round: {
				name: "Round",
				description: "The icon alone, 52 px. Discreet and familiar.",
			},
			small: {
				name: "Small round",
				description: "44 px, the smallest touch target. Almost invisible.",
			},
			tab: {
				name: "Tab on the edge",
				description:
					"A vertical tab against the edge. Never covers a button of the site.",
			},
			none: {
				name: "No button",
				description: "Your app opens the widget itself, with Tattle.open().",
			},
		},
		position: "Position",
		sides: { right: "Bottom right", left: "Bottom left" },
		edges: { right: "Right edge", left: "Left edge" },
		words: "Words on the button",
		wordsHint:
			"Shown by “Round and words” and the tab. Empty: the default words.",
		wordsEnglish: "English",
		wordsFrench: "French",
		icon: "Icon",
		icons: { bubble: "Speech bubble", bug: "Bug" },
		accent: "Color",
		accentInk: "Ink (default)",
		accentInkHint:
			"Near black by day, near white by night. Goes with every site.",
		accentCustom: "Your color",
		accentValue: "Hex color",
		accentPick: "Pick a color",
		accentInvalid: "Use a hex color, like #1f7a4d.",
		contrastGood: (text: string, ratio: string) =>
			`Text in ${text} on it: ${ratio}:1, easy to read.`,
		contrastLow: (text: string, ratio: string) =>
			`Text in ${text} on it: ${ratio}:1, hard to read. Pick a darker or lighter color (4.5:1 or more).`,
		textWhite: "white",
		textInk: "ink",
		scheme: "Theme",
		schemes: {
			system: "Auto (follows the device)",
			light: "Light",
			dark: "Dark",
		},
		fold: "Fold into a circle while scrolling on phones",
		foldHint: "Only for “Round and words”.",
		reset: "Back to the defaults",
		saved: "Widget settings saved",
		codeWins:
			"Each setting has its code option: data-launcher, data-position, data-icon, data-accent-color, data-color-scheme, data-fold-on-scroll and data-show-button on the script tag, the same names in Tattle.init() and on TattleProvider.",
		sample: {
			title: "Send feedback",
			bug: "Report a bug",
			feature: "Suggest an idea",
			message: "What went wrong?",
			capture: "Capture the screen",
			send: "Send",
		},
	},
	portal: {
		title: "Public feature requests",
		description:
			"A public page where anyone can see what you plan, vote for ideas and suggest new ones. Only requests you accepted from Triage appear there.",
		publish: "Publish the page",
		address: "Address",
		open: "Open the public page",
	},
	members: {
		title: "Members",
		description: (organization: string) =>
			`Everyone in ${organization} sees this project, triages it and answers its reporters.`,
		manage: "Invite or manage members",
	},
	danger: {
		title: "Delete this project",
		description:
			"Deletes every issue, report, screenshot, webhook and vote of this project. The widget stops accepting reports. This cannot be undone.",
		deleted: (name: string) => `${name} was deleted`,
		delete: (name: string) => `Delete ${name}`,
		open: "Delete this project…",
		dialogTitle: (name: string) => `Delete ${name}?`,
		dialogDescription: (name: string) =>
			`Every issue, report, screenshot, webhook and vote of ${name} will be deleted, and its widget will stop accepting reports. This cannot be undone.`,
		deleting: "Deleting…",
	},
};
