import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { createGitHubClient } from "../github/client";
import { createLogger } from "../logger";

const logger = createLogger("resources:user");

export function registerUserResources(server: McpServer, accessToken: string) {
	const client = createGitHubClient(accessToken);

	server.resource(
		"github-user",
		new ResourceTemplate("github://user/{login}", { list: undefined }),
		{ mimeType: "application/json", description: "GitHub user profile" },
		async (uri, variables) => {
			const { login } = variables as Record<string, string>;
			try {
				const { data } = await client.rest.users.getByUsername({ username: login });
				return {
					contents: [
						{
							uri: uri.href,
							mimeType: "application/json",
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
				logger.error("user resource failed", { login, error: String(err) });
				return { contents: [{ uri: uri.href, mimeType: "text/plain", text: `Error: ${String(err)}` }] };
			}
		},
	);
}
