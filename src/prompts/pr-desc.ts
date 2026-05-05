import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { createGitHubClient } from "../github/client";
import { createLogger } from "../logger";

const logger = createLogger("prompts:pr-desc");

export function registerPRDescPrompt(server: McpServer, accessToken: string) {
	const client = createGitHubClient(accessToken);

	server.prompt(
		"pr-description",
		"Generate a pull request description based on the diff",
		{
			owner: z.string().describe("Repository owner"),
			repo: z.string().describe("Repository name"),
			pull_number: z.number().describe("Pull request number"),
		},
		async ({ owner, repo, pull_number }) => {
			try {
				const [{ data: pr }, { data: files }] = await Promise.all([
					client.rest.pulls.get({ owner, repo, pull_number }),
					client.rest.pulls.listFiles({ owner, repo, pull_number, per_page: 100 }),
				]);

				const fileChanges = files
					.map(
						(f) =>
							`- **${f.filename}** (${f.status}): +${f.additions} / -${f.deletions}\n\n${f.patch ? f.patch.slice(0, 1200) : "No patch available"}`,
					)
					.join("\n\n---\n\n");

				return {
					description: `PR description for #${pull_number} in ${owner}/${repo}`,
					messages: [
						{
							role: "user",
							content: {
								type: "text",
								text: `Generate a professional pull request description for the following PR.\n\n**Current Title:** ${pr.title}\n**Branch:** ${pr.head.ref} → ${pr.base.ref}\n\n**Files Changed:**\n\n${fileChanges}\n\nPlease write a concise, well-structured PR description that includes:\n1. What changed and why\n2. Any breaking changes or migration notes\n3. Testing instructions\n4. Related issues (if any)`,
							},
						},
					],
				};
			} catch (err: unknown) {
				logger.error("pr-description prompt failed", { owner, repo, pull_number, error: String(err) });
				return {
					description: "Error generating PR description",
					messages: [
						{
							role: "user",
							content: { type: "text", text: `Failed to fetch PR data: ${String(err)}` },
						},
					],
				};
			}
		},
	);
}
