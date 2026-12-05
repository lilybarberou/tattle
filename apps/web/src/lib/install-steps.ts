/**
 * The steps of the widget's installation, checked off from the project's
 * own data: a key (every project has one), an allowed site, then the first
 * report. The last step waits, live, while nothing has arrived.
 */
export type InstallStepState = "done" | "todo" | "wait";

export type InstallState = {
	allowedOrigins: string[];
	firstReport: {
		at: string;
		origin: string | null;
		sdk: string | null;
		issueNumber: number | null;
	} | null;
};

export type InstallStep =
	| { id: "key"; state: "done" }
	| { id: "origin"; state: "done" | "todo"; origins: string[] }
	| {
			id: "report";
			state: "done" | "wait";
			report: InstallState["firstReport"];
	  };

export function installSteps(state: InstallState): InstallStep[] {
	const origins = state.allowedOrigins.filter((o) => o !== "*");
	return [
		{ id: "key", state: "done" },
		{
			id: "origin",
			// A report already came in: the site is set up well enough, the
			// list only tightens it (mobile apps send no site at all).
			state: origins.length > 0 || state.firstReport ? "done" : "todo",
			origins,
		},
		{
			id: "report",
			state: state.firstReport ? "done" : "wait",
			report: state.firstReport,
		},
	];
}

/** Whether every step is checked: the widget works. */
export const installed = (state: InstallState) => state.firstReport !== null;

/** How often the settings ask whether the first report arrived. */
export const FIRST_REPORT_POLL_MS = 4000;

const celebratedKey = (projectId: string) =>
	`tattle:first-report-celebrated:${projectId}`;

/**
 * The first report is celebrated once per project and browser: not again
 * when the page is reopened, nor in a second tab. Storage may be refused
 * (private mode): then it is celebrated once per page.
 */
export function claimFirstReportMoment(
	projectId: string,
	storage:
		| Pick<Storage, "getItem" | "setItem">
		| undefined = globalThis.localStorage,
): boolean {
	try {
		if (!storage) return true;
		if (storage.getItem(celebratedKey(projectId))) return false;
		storage.setItem(celebratedKey(projectId), new Date().toISOString());
		return true;
	} catch {
		return true;
	}
}
