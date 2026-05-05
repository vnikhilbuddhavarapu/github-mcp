import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { createGitHubClient } from "../github/client";
import { createLogger } from "../logger";

const logger = createLogger("tools:search");

export function registerSearchTools(server: McpServer, accessToken: string) {
	const client = createGitHubClient(accessToken);

	server.tool(
		"searchIssues",
		"Search for issues and pull requests across GitHub",
		{
			query: z.string().describe("Search query (e.g. 'repo:owner/repo is:open label:bug')"),
			sort: z.enum(["comments", "reactions", "created", "updated"]).optional().describe("Sort field"),
			order: z.enum(["asc", "desc"]).optional().default("desc"),
			per_page: z.number().min(1).max(100).optional().default(10),
		},
		async ({ query, sort, order, per_page }) => {
			try {
				const { data } = await client.rest.search.issuesAndPullRequests({ q: query, sort, order, per_page });
				const summary = data.items.map((item) => ({
					number: item.number,
					title: item.title,
					state: item.state,
					repo: item.repository_url?.split("/").slice(-2).join("/"),
					user: item.user?.login,
					comments: item.comments,
					created_at: item.created_at,
					html_url: item.html_url,
				}));
				return { content: [{ type: "text", text: JSON.stringify(summary, null, 2) }] };
			} catch (err: unknown) {
				logger.error("searchIssues failed", { query, error: String(err) });
				return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
			}
		},
	);

	server.tool(
		"searchCode",
		"Search for code across GitHub repositories",
		{
			query: z.string().describe("Search query (e.g. 'language:typescript className in:file repo:owner/repo')"),
			sort: z.enum(["indexed"]).optional().describe("Sort field (only 'indexed' supported)"),
			order: z.enum(["asc", "desc"]).optional().default("desc"),
			per_page: z.number().min(1).max(100).optional().default(10),
		},
		async ({ query, sort, order, per_page }) => {
			try {
				const { data } = await client.rest.search.code({ q: query, sort, order, per_page });
				const summary = data.items.map((item) => ({
					name: item.name,
					path: item.path,
					repo: item.repository?.full_name,
					html_url: item.html_url,
				}));
				return { content: [{ type: "text", text: JSON.stringify(summary, null, 2) }] };
			} catch (err: unknown) {
				logger.error("searchCode failed", { query, error: String(err) });
				return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
			}
		},
	);
}
