import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { createGitHubClient } from "../github/client";
import { createLogger } from "../logger";

const logger = createLogger("tools:user");

export function registerUserTools(server: McpServer, accessToken: string) {
	const client = createGitHubClient(accessToken);

	server.tool(
		"getAuthenticatedUser",
		"Get the authenticated user's GitHub profile",
		{},
		async () => {
			try {
				const { data } = await client.rest.users.getAuthenticated();
				return {
					content: [
						{
							type: "text",
							text: JSON.stringify(
								{
									login: data.login,
									name: data.name,
									email: data.email,
									avatar_url: data.avatar_url,
									html_url: data.html_url,
									bio: data.bio,
									public_repos: data.public_repos,
									followers: data.followers,
									following: data.following,
								},
								null,
								2,
							),
						},
					],
				};
			} catch (err: unknown) {
				logger.error("getAuthenticatedUser failed", { error: String(err) });
				return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
			}
		},
	);
}
