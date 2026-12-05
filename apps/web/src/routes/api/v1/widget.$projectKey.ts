import { createFileRoute } from "@tanstack/react-router";
import { clientIp, limitWidgetConfig } from "#/server/rate-limit";
import { runJson } from "#/server/runtime";
import { PUBLIC_KEY, widgetConfig } from "#/server/widget-config";

// The widgets ask for their project's look on start, from any site. A short
// cache: a change in the dashboard reaches the sites within a minute.
const headers = (request: Request): HeadersInit => ({
	"access-control-allow-origin": request.headers.get("origin") ?? "*",
	"access-control-allow-methods": "GET, OPTIONS",
	"access-control-max-age": "86400",
	"cache-control": "public, max-age=60",
	vary: "origin",
});

export const Route = createFileRoute("/api/v1/widget/$projectKey")({
	server: {
		handlers: {
			OPTIONS: ({ request }) =>
				new Response(null, { status: 204, headers: headers(request) }),
			GET: async ({ request, params }) => {
				const h = headers(request);
				const limit = limitWidgetConfig(clientIp());
				if (!limit.ok)
					return Response.json(
						{ error: "Too many requests. Try again in a few minutes." },
						{
							status: 429,
							headers: { ...h, "retry-after": String(limit.retryAfter) },
						},
					);
				if (!PUBLIC_KEY.test(params.projectKey))
					return Response.json(
						{ error: "Project not found" },
						{ status: 404, headers: h },
					);
				return runJson(widgetConfig(params.projectKey), { headers: h });
			},
		},
	},
});
