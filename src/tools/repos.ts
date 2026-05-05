import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { createGitHubClient } from "../github/client";
import { createLogger } from "../logger";

const logger = createLogger("tools:repos");

export function registerRepoTools(server: McpServer, accessToken: string) {
	const client = createGitHubClient(accessToken);

	server.tool(
		"listUserRepos",
		"List repositories for the authenticated user",
		{
			visibility: z
				.enum(["all", "public", "private"])
				.optional()
				.default("all")
				.describe("Filter by repository visibility"),
			sort: z
				.enum(["created", "updated", "pushed", "full_name"])
				.optional()
				.default("updated")
				.describe("Sort repositories by this field"),
			per_page: z.number().min(1).max(100).optional().default(30).describe("Results per page"),
		},
		async ({ visibility, sort, per_page }) => {
			try {
				const { data } = await client.rest.repos.listForAuthenticatedUser({
					visibility,
					sort,
					per_page,
				});
				const summary = data.map((r) => ({
					name: r.name,
					full_name: r.full_name,
					private: r.private,
					html_url: r.html_url,
					updated_at: r.updated_at,
				}));
				return { content: [{ type: "text", text: JSON.stringify(summary, null, 2) }] };
			} catch (err: unknown) {
				logger.error("listUserRepos failed", { error: String(err) });
				return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
			}
		},
	);

	server.tool(
		"getRepo",
		"Get detailed information about a specific repository",
		{
			owner: z.string().describe("Repository owner (user or organization)"),
			repo: z.string().describe("Repository name"),
		},
		async ({ owner, repo }) => {
			try {
				const { data } = await client.rest.repos.get({ owner, repo });
				return {
					content: [
						{
							type: "text",
							text: JSON.stringify(
								{
									name: data.name,
									full_name: data.full_name,
									description: data.description,
									private: data.private,
									html_url: data.html_url,
									stars: data.stargazers_count,
									forks: data.forks_count,
									open_issues: data.open_issues_count,
									language: data.language,
									created_at: data.created_at,
									updated_at: data.updated_at,
								},
								null,
								2,
							),
						},
					],
				};
			} catch (err: unknown) {
				logger.error("getRepo failed", { owner, repo, error: String(err) });
				return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
			}
		},
	);

	server.tool(
		"searchRepos",
		"Search for repositories on GitHub",
		{
			query: z.string().describe("Search query (e.g. 'language:typescript stars:>100')"),
			per_page: z.number().min(1).max(100).optional().default(10).describe("Results per page"),
		},
		async ({ query, per_page }) => {
			try {
				const { data } = await client.rest.search.repos({ q: query, per_page });
				const summary = data.items.map((r) => ({
					full_name: r.full_name,
					description: r.description,
					stars: r.stargazers_count,
					language: r.language,
					html_url: r.html_url,
				}));
				return { content: [{ type: "text", text: JSON.stringify(summary, null, 2) }] };
			} catch (err: unknown) {
				logger.error("searchRepos failed", { query, error: String(err) });
				return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
			}
		},
	);
}
