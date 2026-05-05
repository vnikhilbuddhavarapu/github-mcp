import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { createGitHubClient } from "../github/client";
import { createLogger } from "../logger";

const logger = createLogger("resources:issue");

export function registerIssueResources(server: McpServer, accessToken: string) {
	const client = createGitHubClient(accessToken);

	server.resource(
		"repo-issue",
		new ResourceTemplate("github://repo/{owner}/{repo}/issues/{number}", { list: undefined }),
		{ mimeType: "application/json", description: "Issue details and body" },
		async (uri, variables) => {
			const { owner, repo, number } = variables as Record<string, string>;
			try {
				const { data } = await client.rest.issues.get({
					owner,
					repo,
					issue_number: Number(number),
				});
				return {
					contents: [
						{
							uri: uri.href,
							mimeType: "application/json",
							text: JSON.stringify(
								{
									number: data.number,
									title: data.title,
									state: data.state,
									user: data.user?.login,
									html_url: data.html_url,
									created_at: data.created_at,
									updated_at: data.updated_at,
									body: data.body,
									comments: data.comments,
									labels: data.labels.map((l) => (typeof l === "string" ? l : l.name)),
								},
								null,
								2,
							),
						},
					],
				};
			} catch (err: unknown) {
				logger.error("issue resource failed", { owner, repo, number, error: String(err) });
				return { contents: [{ uri: uri.href, mimeType: "text/plain", text: `Error: ${String(err)}` }] };
			}
		},
	);
}
