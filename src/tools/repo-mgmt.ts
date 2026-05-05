import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { createGitHubClient } from "../github/client";
import { createLogger } from "../logger";

const logger = createLogger("tools:repo-mgmt");

export function registerRepoMgmtTools(server: McpServer, accessToken: string) {
	const client = createGitHubClient(accessToken);

	server.tool(
		"createRepo",
		"Create a new repository for the authenticated user",
		{
			name: z.string().describe("Repository name"),
			description: z.string().optional().describe("Repository description"),
			private: z.boolean().optional().default(false).describe("Whether the repo should be private"),
			auto_init: z.boolean().optional().default(false).describe("Initialize with a README"),
		},
		async ({ name, description, private: isPrivate, auto_init }) => {
			try {
				const { data } = await client.rest.repos.createForAuthenticatedUser({
					name,
					description,
					private: isPrivate,
					auto_init,
				});
				return {
					content: [
						{
							type: "text",
							text: `Repository created successfully!\n\nName: ${data.full_name}\nPrivate: ${data.private}\nURL: ${data.html_url}\nClone URL: ${data.clone_url}`,
						},
					],
				};
			} catch (err: unknown) {
				logger.error("createRepo failed", { name, error: String(err) });
				return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
			}
		},
	);
}
