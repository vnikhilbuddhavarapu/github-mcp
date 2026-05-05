import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { createGitHubClient } from "../github/client";
import { createLogger } from "../logger";

const logger = createLogger("resources:file");

export function registerFileResources(server: McpServer, accessToken: string) {
	const client = createGitHubClient(accessToken);

	server.resource(
		"repo-file",
		new ResourceTemplate("github://repo/{owner}/{repo}/file/{path}", { list: undefined }),
		{ mimeType: "text/plain", description: "File contents from a repository (default branch)" },
		async (uri, variables) => {
			const { owner, repo, path } = variables as Record<string, string>;
			try {
				const { data } = await client.rest.repos.getContent({ owner, repo, path });
				if (Array.isArray(data)) {
					return {
						contents: [
							{
								uri: uri.href,
								mimeType: "application/json",
								text: JSON.stringify(data.map((item) => ({ name: item.name, type: item.type, path: item.path })), null, 2),
							},
						],
					};
				}
				if (data.type === "file" && "content" in data) {
					const decoded = atob(data.content.replace(/\n/g, ""));
					return {
						contents: [
							{
								uri: uri.href,
								mimeType: data.name.endsWith(".md") ? "text/markdown" : "text/plain",
								text: decoded,
							},
						],
					};
				}
				return { contents: [{ uri: uri.href, mimeType: "text/plain", text: `Unexpected content type: ${data.type}` }] };
			} catch (err: unknown) {
				logger.error("file resource failed", { owner, repo, path, error: String(err) });
				return { contents: [{ uri: uri.href, mimeType: "text/plain", text: `Error: ${String(err)}` }] };
			}
		},
	);

	server.resource(
		"repo-file-ref",
		new ResourceTemplate("github://repo/{owner}/{repo}/file/{path}@{ref}", { list: undefined }),
		{ mimeType: "text/plain", description: "File contents from a repository at a specific ref" },
		async (uri, variables) => {
			const { owner, repo, path, ref } = variables as Record<string, string>;
			try {
				const { data } = await client.rest.repos.getContent({ owner, repo, path, ref });
				if (Array.isArray(data)) {
					return {
						contents: [
							{
								uri: uri.href,
								mimeType: "application/json",
								text: JSON.stringify(data.map((item) => ({ name: item.name, type: item.type, path: item.path })), null, 2),
							},
						],
					};
				}
				if (data.type === "file" && "content" in data) {
					const decoded = atob(data.content.replace(/\n/g, ""));
					return {
						contents: [
							{
								uri: uri.href,
								mimeType: data.name.endsWith(".md") ? "text/markdown" : "text/plain",
								text: decoded,
							},
						],
					};
				}
				return { contents: [{ uri: uri.href, mimeType: "text/plain", text: `Unexpected content type: ${data.type}` }] };
			} catch (err: unknown) {
				logger.error("file-ref resource failed", { owner, repo, path, ref, error: String(err) });
				return { contents: [{ uri: uri.href, mimeType: "text/plain", text: `Error: ${String(err)}` }] };
			}
		},
	);
}
