import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { createGitHubClient } from "../github/client";
import { createLogger } from "../logger";

const logger = createLogger("tools:commits");

export function registerCommitTools(server: McpServer, accessToken: string) {
	const client = createGitHubClient(accessToken);

	server.tool(
		"listCommits",
		"List commits in a repository or on a specific branch",
		{
			owner: z.string().describe("Repository owner"),
			repo: z.string().describe("Repository name"),
			sha: z.string().optional().describe("Branch name, tag, or SHA (defaults to default branch)"),
			per_page: z.number().min(1).max(100).optional().default(10),
		},
		async ({ owner, repo, sha, per_page }) => {
			try {
				const { data } = await client.rest.repos.listCommits({ owner, repo, sha, per_page });
				const summary = data.map((c) => ({
					sha: c.sha,
					message: c.commit.message.split("\n")[0],
					author: c.commit.author?.name,
					date: c.commit.author?.date,
					html_url: c.html_url,
				}));
				return { content: [{ type: "text", text: JSON.stringify(summary, null, 2) }] };
			} catch (err: unknown) {
				logger.error("listCommits failed", { owner, repo, error: String(err) });
				return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
			}
		},
	);

	server.tool(
		"getCommit",
		"Get detailed information about a specific commit by SHA",
		{
			owner: z.string().describe("Repository owner"),
			repo: z.string().describe("Repository name"),
			ref: z.string().describe("Commit SHA, branch, or tag"),
		},
		async ({ owner, repo, ref }) => {
			try {
				const { data } = await client.rest.repos.getCommit({ owner, repo, ref });
				return {
					content: [
						{
							type: "text",
							text: JSON.stringify(
								{
									sha: data.sha,
									message: data.commit.message,
									author: data.commit.author?.name,
									email: data.commit.author?.email,
									date: data.commit.author?.date,
									stats: data.stats,
									files: data.files?.map((f) => ({ filename: f.filename, status: f.status, additions: f.additions, deletions: f.deletions })),
									html_url: data.html_url,
								},
								null,
								2,
							),
						},
					],
				};
			} catch (err: unknown) {
				logger.error("getCommit failed", { owner, repo, ref, error: String(err) });
				return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
			}
		},
	);

	server.tool(
		"compareCommits",
		"Compare two refs (branches, tags, or SHAs) and see the diff",
		{
			owner: z.string().describe("Repository owner"),
			repo: z.string().describe("Repository name"),
			base: z.string().describe("Base ref (e.g. 'main')"),
			head: z.string().describe("Head ref (e.g. 'feature-branch')"),
		},
		async ({ owner, repo, base, head }) => {
			try {
				const { data } = await client.rest.repos.compareCommits({ owner, repo, base, head });
				return {
					content: [
						{
							type: "text",
							text: JSON.stringify(
								{
									status: data.status,
									ahead_by: data.ahead_by,
									behind_by: data.behind_by,
									total_commits: data.total_commits,
									commits: data.commits.map((c) => ({
										sha: c.sha,
										message: c.commit.message.split("\n")[0],
										author: c.commit.author?.name,
									})),
									files: data.files?.map((f) => ({
										filename: f.filename,
										status: f.status,
										additions: f.additions,
										deletions: f.deletions,
										changes: f.changes,
									})),
								},
								null,
								2,
							),
						},
					],
				};
			} catch (err: unknown) {
				logger.error("compareCommits failed", { owner, repo, base, head, error: String(err) });
				return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
			}
		},
	);
}
