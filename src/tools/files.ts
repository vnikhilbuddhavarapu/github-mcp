import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { createGitHubClient } from "../github/client";
import { createLogger } from "../logger";

const logger = createLogger("tools:files");

export function registerFileTools(server: McpServer, accessToken: string) {
	const client = createGitHubClient(accessToken);

	server.tool(
		"getFileContents",
		"Read the contents of a file from a repository",
		{
			owner: z.string().describe("Repository owner"),
			repo: z.string().describe("Repository name"),
			path: z.string().describe("Path to the file (e.g. 'src/index.ts')"),
			ref: z.string().optional().describe("Branch, tag, or SHA (defaults to default branch)"),
		},
		async ({ owner, repo, path, ref }) => {
			try {
				const { data } = await client.rest.repos.getContent({ owner, repo, path, ref });
				if (Array.isArray(data)) {
					return { content: [{ type: "text", text: JSON.stringify(data.map((item) => ({ name: item.name, type: item.type, path: item.path })), null, 2) }] };
				}
				if (data.type === "file" && "content" in data) {
					const decoded = atob(data.content.replace(/\n/g, ""));
					return { content: [{ type: "text", text: decoded }] };
				}
				return { content: [{ type: "text", text: `Unexpected content type: ${data.type}` }] };
			} catch (err: unknown) {
				logger.error("getFileContents failed", { owner, repo, path, error: String(err) });
				return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
			}
		},
	);

	server.tool(
		"createOrUpdateFile",
		"Create or update a file in a repository (commits directly to the specified branch)",
		{
			owner: z.string().describe("Repository owner"),
			repo: z.string().describe("Repository name"),
			path: z.string().describe("Path to the file (e.g. 'src/index.ts')"),
			message: z.string().describe("Commit message"),
			content: z.string().describe("File content (plain text, will be base64-encoded automatically)"),
			branch: z.string().describe("Branch to commit to"),
			sha: z.string().optional().describe("Required if updating an existing file (the blob SHA of the existing file)"),
		},
		async ({ owner, repo, path, message, content, branch, sha }) => {
			try {
				const encodedContent = btoa(content);
				const { data } = await client.rest.repos.createOrUpdateFileContents({
					owner,
					repo,
					path,
					message,
					content: encodedContent,
					branch,
					sha,
				});
				return {
					content: [
						{
							type: "text",
							text: `File ${path} ${sha ? "updated" : "created"} successfully!\nCommit SHA: ${data.commit.sha}\nURL: ${data.commit.html_url}`,
						},
					],
				};
			} catch (err: unknown) {
				logger.error("createOrUpdateFile failed", { owner, repo, path, error: String(err) });
				return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
			}
		},
	);
}
