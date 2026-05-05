import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { createGitHubClient } from "../github/client";
import { createLogger } from "../logger";

const logger = createLogger("resources:pull");

export function registerPullResources(server: McpServer, accessToken: string) {
	const client = createGitHubClient(accessToken);

	server.resource(
		"repo-pull",
		new ResourceTemplate("github://repo/{owner}/{repo}/pulls/{number}", { list: undefined }),
		{ mimeType: "application/json", description: "Pull request details and body" },
		async (uri, variables) => {
			const { owner, repo, number } = variables as Record<string, string>;
			try {
				const { data } = await client.rest.pulls.get({
					owner,
					repo,
					pull_number: Number(number),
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
									head: data.head.ref,
									base: data.base.ref,
									additions: data.additions,
									deletions: data.deletions,
									changed_files: data.changed_files,
									mergeable: data.mergeable,
									merged: data.merged,
								},
								null,
								2,
							),
						},
					],
				};
			} catch (err: unknown) {
				logger.error("pull resource failed", { owner, repo, number, error: String(err) });
				return { contents: [{ uri: uri.href, mimeType: "text/plain", text: `Error: ${String(err)}` }] };
			}
		},
	);
}
