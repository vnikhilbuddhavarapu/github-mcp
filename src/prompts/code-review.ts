import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { createGitHubClient } from "../github/client";
import { createLogger } from "../logger";

const logger = createLogger("prompts:code-review");

export function registerCodeReviewPrompt(server: McpServer, accessToken: string) {
	const client = createGitHubClient(accessToken);

	server.prompt(
		"code-review-pr",
		"Generate a structured code review for a pull request",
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

				const fileSummaries = files
					.map(
						(f) =>
							`- **${f.filename}** (${f.status}): +${f.additions} / -${f.deletions}\n\n${f.patch ? f.patch.slice(0, 1500) : "No patch available"}`,
					)
					.join("\n\n---\n\n");

				return {
					description: `Code review for PR #${pull_number} in ${owner}/${repo}`,
					messages: [
						{
							role: "user",
							content: {
								type: "text",
								text: `Please review this pull request and provide structured feedback.\n\n**PR Title:** ${pr.title}\n**Author:** ${pr.user?.login}\n**Description:**\n${pr.body || "No description provided."}\n\n**Files Changed:**\n\n${fileSummaries}\n\nPlease provide:\n1. A brief summary of what the PR does\n2. Code quality observations\n3. Security considerations\n4. Suggestions for improvement\n5. An overall verdict (approve / request changes / comment)`,
							},
						},
					],
				};
			} catch (err: unknown) {
				logger.error("code-review-pr prompt failed", { owner, repo, pull_number, error: String(err) });
				return {
					description: "Error generating code review",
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
