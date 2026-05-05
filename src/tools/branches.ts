import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { createGitHubClient } from "../github/client";
import { createLogger } from "../logger";

const logger = createLogger("tools:branches");

export function registerBranchTools(server: McpServer, accessToken: string) {
	const client = createGitHubClient(accessToken);

	server.tool(
		"listBranches",
		"List branches in a repository",
		{
			owner: z.string().describe("Repository owner"),
			repo: z.string().describe("Repository name"),
			per_page: z.number().min(1).max(100).optional().default(30),
		},
		async ({ owner, repo, per_page }) => {
			try {
				const { data } = await client.rest.repos.listBranches({ owner, repo, per_page });
				const summary = data.map((b) => ({ name: b.name, protected: b.protected }));
				return { content: [{ type: "text", text: JSON.stringify(summary, null, 2) }] };
			} catch (err: unknown) {
				logger.error("listBranches failed", { owner, repo, error: String(err) });
				return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
			}
		},
	);

	server.tool(
		"getBranch",
		"Get details about a specific branch",
		{
			owner: z.string().describe("Repository owner"),
			repo: z.string().describe("Repository name"),
			branch: z.string().describe("Branch name"),
		},
		async ({ owner, repo, branch }) => {
			try {
				const { data } = await client.rest.repos.getBranch({ owner, repo, branch });
				return {
					content: [
						{
							type: "text",
							text: JSON.stringify(
								{
									name: data.name,
									protected: data.protected,
									sha: data.commit.sha,
									url: data._links?.html,
								},
								null,
								2,
							),
						},
					],
				};
			} catch (err: unknown) {
				logger.error("getBranch failed", { owner, repo, branch, error: String(err) });
				return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
			}
		},
	);

	server.tool(
		"createBranch",
		"Create a new branch from an existing ref (branch, tag, or SHA)",
		{
			owner: z.string().describe("Repository owner"),
			repo: z.string().describe("Repository name"),
			branch: z.string().describe("Name for the new branch"),
			from_ref: z.string().describe("Existing branch name, tag, or commit SHA to branch from"),
		},
		async ({ owner, repo, branch, from_ref }) => {
			try {
				// Get the SHA of the ref
				const { data: refData } = await client.rest.git.getRef({
					owner,
					repo,
					ref: `heads/${from_ref}`,
				});
				const sha = refData.object.sha;

				// Create the new branch
				const { data } = await client.rest.git.createRef({
					owner,
					repo,
					ref: `refs/heads/${branch}`,
					sha,
				});
				return {
					content: [
						{
							type: "text",
							text: `Branch '${branch}' created successfully!\nSHA: ${data.object.sha}\nRef: ${data.ref}`,
						},
					],
				};
			} catch (err: unknown) {
				logger.error("createBranch failed", { owner, repo, branch, from_ref, error: String(err) });
				return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
			}
		},
	);

	server.tool(
		"deleteBranch",
		"Delete a branch from a repository",
		{
			owner: z.string().describe("Repository owner"),
			repo: z.string().describe("Repository name"),
			branch: z.string().describe("Branch name to delete"),
		},
		async ({ owner, repo, branch }) => {
			try {
				await client.rest.git.deleteRef({ owner, repo, ref: `heads/${branch}` });
				return { content: [{ type: "text", text: `Branch '${branch}' deleted successfully.` }] };
			} catch (err: unknown) {
				logger.error("deleteBranch failed", { owner, repo, branch, error: String(err) });
				return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
			}
		},
	);
}
