import { handleMcpRequest } from "#/server/mcp";

type JsonRpcResponse = {
	result?: {
		tools?: Array<{ name: string }>;
		content?: Array<{ type: string; text?: string }>;
		isError?: boolean;
	};
	error?: { code: number; message: string };
};

let id = 0;

const send = async (token: string, method: string, params: object) => {
	const response = await handleMcpRequest(
		new Request("http://localhost:3000/api/mcp", {
			method: "POST",
			headers: {
				"content-type": "application/json",
				accept: "application/json, text/event-stream",
				"mcp-protocol-version": "2025-06-18",
				authorization: `Bearer ${token}`,
			},
			body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method, params }),
		}),
	);
	const body = await response.text();
	const json = response.headers
		.get("content-type")
		?.includes("text/event-stream")
		? (body
				.split("\n")
				.filter((line) => line.startsWith("data:"))
				.map((line) => line.slice(5).trim())
				.filter(Boolean)
				.at(-1) ?? "{}")
		: body || "{}";
	return {
		status: response.status,
		message: JSON.parse(json) as JsonRpcResponse,
	};
};

/** The tools an MCP client with this token sees, sorted. */
export const listedTools = async (token: string) =>
	((await send(token, "tools/list", {})).message.result?.tools ?? [])
		.map((t) => t.name)
		.sort();

/** Calls a tool as an MCP client with this token. */
export const callTool = async (token: string, name: string, args: object) => {
	const { status, message } = await send(token, "tools/call", {
		name,
		arguments: args,
	});
	return {
		status,
		refused: Boolean(message.error || message.result?.isError),
		text: message.error?.message ?? message.result?.content?.[0]?.text ?? "",
	};
};
