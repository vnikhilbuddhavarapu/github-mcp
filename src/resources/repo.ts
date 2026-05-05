import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { createGitHubClient } from "../github/client";
import { createLogger } from "../logger";

const logger = createLogger("resources:repo");

export function registerRepoResources(server: McpServer, accessToken: string) {
  const client = createGitHubClient(accessToken);

  server.resource(
    "repo",
    new ResourceTemplate("github://repo/{owner}/{repo}", { list: undefined }),
    { mimeType: "application/json", description: "Repository metadata" },
    async (uri, variables) => {
      const { owner, repo } = variables as Record<string, string>;
      try {
        const { data } = await client.rest.repos.get({ owner, repo });
        return {
          contents: [
            {
              uri: uri.href,
              mimeType: "application/json",
              text: JSON.stringify(
                {
                  name: data.name,
                  full_name: data.full_name,
                  description: data.description,
                  private: data.private,
                  html_url: data.html_url,
                  stars: data.stargazers_count,
                  forks: data.forks_count,
                  open_issues: data.open_issues_count,
                  language: data.language,
                  created_at: data.created_at,
                  updated_at: data.updated_at,
                },
                null,
                2,
              ),
            },
          ],
        };
      } catch (err: unknown) {
        logger.error("repo resource failed", {
          owner,
          repo,
          error: String(err),
        });
        return {
          contents: [
            {
              uri: uri.href,
              mimeType: "text/plain",
              text: `Error: ${String(err)}`,
            },
          ],
        };
      }
    },
  );

  server.resource(
    "repo-readme",
    new ResourceTemplate("github://repo/{owner}/{repo}/readme", {
      list: undefined,
    }),
    { mimeType: "text/markdown", description: "Repository README contents" },
    async (uri, variables) => {
      const { owner, repo } = variables as Record<string, string>;
      try {
        const { data } = await client.rest.repos.getReadme({ owner, repo });
        const decoded = atob(data.content.replace(/\n/g, ""));
        return {
          contents: [
            {
              uri: uri.href,
              mimeType: "text/markdown",
              text: decoded,
            },
          ],
        };
      } catch (err: unknown) {
        logger.error("repo-readme resource failed", {
          owner,
          repo,
          error: String(err),
        });
        return {
          contents: [
            {
              uri: uri.href,
              mimeType: "text/plain",
              text: `Error: ${String(err)}`,
            },
          ],
        };
      }
    },
  );
}
