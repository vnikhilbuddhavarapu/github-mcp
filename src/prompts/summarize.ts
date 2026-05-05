import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { createGitHubClient } from "../github/client";
import { createLogger } from "../logger";

const logger = createLogger("prompts:summarize");

export function registerSummarizePrompt(server: McpServer, accessToken: string) {
	const client = createGitHubClient(accessToken);

	server.prompt(
		"summarize-open-issues",
		"Summarize the open issues in a repository",
		{
			owner: z.string().describe("Repository owner"),
			repo: z.string().describe("Repository name"),
		},
		async ({ owner, repo }) => {
			try {
				const { data } = await client.rest.issues.listForRepo({
					owner,
					repo,
					state: "open",
					per_page: 50,
				});

				const issues = data.map((i) => ({
					number: i.number,
					title: i.title,
					labels: i.labels.map((l) => (typeof l === "string" ? l : l.name)),
					created_at: i.created_at,
					body_preview: i.body?.slice(0, 200) || "",
				}));

				const issueList = issues
					.map((i) => `- #${i.number}: ${i.title} ${i.labels.length ? `[${i.labels.join(", ")}]` : ""}`)
					.join("\n");

				return {
					description: `Open issues summary for ${owner}/${repo}`,
					messages: [
						{
							role: "user",
							content: {
								type: "text",
								text: `Summarize the open issues in ${owner}/${repo}. There are ${issues.length} open issues shown below.\n\n${issueList}\n\nPlease categorize them by theme or priority, highlight any urgent items, and suggest a rough triage order.`,
							},
						},
					],
				};
			} catch (err: unknown) {
				logger.error("summarize-open-issues prompt failed", { owner, repo, error: String(err) });
				return {
					description: "Error summarizing issues",
					messages: [
						{
							role: "user",
							content: { type: "text", text: `Failed to fetch issues: ${String(err)}` },
						},
					],
				};
			}
		},
	);
}
