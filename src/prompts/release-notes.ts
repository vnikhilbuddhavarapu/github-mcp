import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { createGitHubClient } from "../github/client";
import { createLogger } from "../logger";

const logger = createLogger("prompts:release-notes");

export function registerReleaseNotesPrompt(server: McpServer, accessToken: string) {
	const client = createGitHubClient(accessToken);

	server.prompt(
		"generate-release-notes",
		"Generate release notes from commits between two refs",
		{
			owner: z.string().describe("Repository owner"),
			repo: z.string().describe("Repository name"),
			base: z.string().describe("Base ref (e.g. 'v1.0.0' or 'main')"),
			head: z.string().describe("Head ref (e.g. 'v1.1.0' or 'release-branch')"),
		},
		async ({ owner, repo, base, head }) => {
			try {
				const { data } = await client.rest.repos.compareCommits({ owner, repo, base, head });
				const commits = data.commits.map((c) => ({
					sha: c.sha.slice(0, 7),
					message: c.commit.message.split("\n")[0],
					author: c.commit.author?.name,
				}));

				const commitList = commits.map((c) => `- \`${c.sha}\` ${c.message} — _${c.author}_`).join("\n");

				return {
					description: `Release notes for ${owner}/${repo} (${base}...${head})`,
					messages: [
						{
							role: "user",
							content: {
								type: "text",
								text: `Generate release notes for the comparison between ${base} and ${head} in ${owner}/${repo}.\n\n**Commits (${data.total_commits} total):**\n\n${commitList}\n\n**Stats:**\n- Ahead: ${data.ahead_by}\n- Behind: ${data.behind_by}\n- Files changed: ${data.files?.length || 0}\n\nPlease format this as clean release notes with sections for Features, Bug Fixes, and Other Changes.`,
							},
						},
					],
				};
			} catch (err: unknown) {
				logger.error("generate-release-notes prompt failed", { owner, repo, base, head, error: String(err) });
				return {
					description: "Error generating release notes",
					messages: [
						{
							role: "user",
							content: { type: "text", text: `Failed to fetch comparison data: ${String(err)}` },
						},
					],
				};
			}
		},
	);
}
