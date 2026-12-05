import { numberer, pluralizer } from "../../format";

const p = pluralizer("en");
const n = numberer("en");

/** Triage, Feature requests, duplicate suggestions and the merge dialog. */
export const triage = {
	title: "Triage",
	anonymous: "Anonymous",
	errors: (count: number) => p(count, { one: "# error", other: "# errors" }),
	failed: (count: string) => `${count} failed`,
	hasScreenshot: "Has a screenshot",
	accepted: (number: number) => `#${number} accepted into Backlog`,
	declined: (number: number) => `#${number} declined`,
	merged: (number: number, original: number) =>
		`#${number} merged into #${original}`,
	queueLabel: "Reports waiting for a decision",
	nothingWaiting: "Nothing is waiting for a decision.",
	withErrors: (count: number, total: string) =>
		`${n(count)} of ${total} came with console errors or failed requests.`,
	newOldestFirst: (count: number) => `${n(count)} new, oldest first.`,
	emptyText:
		"New reports from the widget land here. Your agent can sort them too, through MCP.",
	installWidget: "Install the widget",
	recentlyDecided: "Recently decided",
	keyMove: "move",
	keyAccept: "accept",
	keyMerge: "merge",
	keyDecline: "decline",
	reportedCount: (count: number) =>
		p(count, { one: "# person reported it", other: "# people reported it" }),
	keyPriority: "priority",
	keyAssignee: "person",
	keyLabels: "labels",
	typeFilter: "Show",
	typeAll: "All",
	typeBugs: (count: number) => `Bugs ${n(count)}`,
	typeRequests: (count: number) => `Requests ${n(count)}`,
	noneOfType: "None of this kind is waiting.",
	selectedLabel: "Selected report",
	backToQueue: "Back to the queue",
	position: (index: string, total: string) => `${index} of ${total}`,
	accept: "Accept",
	merge: "Merge",
	decline: "Decline",
	openFullIssue: "Open the full issue",
	decisionLabel: "Decision",
	writtenInDashboard: "This issue was written in the dashboard.",
	allSorted: "All sorted",
	sortedDecided: (count: number) =>
		p(count, {
			one: "You decided # report. The next ones land here, and your agent can sort them too, through MCP.",
			other:
				"You decided # reports. The next ones land here, and your agent can sort them too, through MCP.",
		}),
	sortedNext:
		"New reports land here, and your agent can sort them too, through MCP.",
	seeOpenCount: (count: number) =>
		p(count, {
			one: "See the open issue",
			other: "See the # open issues",
		}),
	duplicate: {
		label: "Possible duplicate",
		probable: (number: number) => `Probable duplicate of #${number}`,
		whatHappens: (number: number) =>
			`Its reports and their conversations will go to #${number}.`,
		byAi: "suggested by your AI",
		byText: "near-identical wording",
		mergeInto: (number: number) => `Merge into #${number}`,
		notDuplicate: "Not a duplicate",
	},
	mergeDialog: {
		title: (number: number | undefined) => `Merge #${number ?? ""} into…`,
		description:
			"Its reports move to the issue you pick, so you keep everyone who hit the problem.",
		placeholder: "Search by words or #number",
		searching: "Searching…",
		noResult: "No similar issue. Try other words.",
		results: "Results",
		similar: "Similar issues",
	},
	replies: {
		title: "To answer",
		waiting: (count: number) =>
			p(count, {
				one: "# person waits for an answer from the team, the longest waiting first.",
				other:
					"# people wait for an answer from the team, the longest waiting first.",
			}),
		nobody: "No one is waiting for an answer.",
		emptyText:
			"When someone writes to you from the widget or by email, their conversation lands here until the team answers.",
		quote: (text: string) => `“${text}”`,
		queueLabel: "Conversations waiting for an answer",
		about: (number: number, title: string) => `About #${number} ${title}`,
		keyMove: "next and previous",
	},
	requests: {
		title: "Feature requests",
		shippedCount: (count: number) => `${n(count)} shipped.`,
		summary: (people: number, ideas: number, leader: string, demand: string) =>
			`${p(people, { one: "# request", other: "# requests" })} across ${p(ideas, { one: "# idea", other: "# ideas" })}. Most asked: “${leader}” (${demand}).`,
		newRequest: "New request",
		views: "Views",
		mostRequested: "Most requested",
		shipped: "Shipped",
		emptyShipped:
			"Nothing shipped yet. Requests you mark Done land here, so you can tell the people who asked.",
		emptyOpen:
			"No open requests. Users send ideas from the widget's “Suggest an idea” tab; similar ideas merged together add up here.",
		people: (count: number) => p(count, { one: "person", other: "people" }),
	},
};
