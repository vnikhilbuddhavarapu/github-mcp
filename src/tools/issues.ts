import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { createGitHubClient } from "../github/client";
import { createLogger } from "../logger";

const logger = createLogger("tools:issues");

export function registerIssueTools(server: McpServer, accessToken: string) {
  const client = createGitHubClient(accessToken);

  server.tool(
    "listRepoIssues",
    "List issues for a repository",
    {
      owner: z.string().describe("Repository owner"),
      repo: z.string().describe("Repository name"),
      state: z
        .enum(["open", "closed", "all"])
        .optional()
        .default("open")
        .describe("Issue state filter"),
      per_page: z
        .number()
        .min(1)
        .max(100)
        .optional()
        .default(10)
        .describe("Results per page"),
    },
    async ({ owner, repo, state, per_page }) => {
      try {
        const { data } = await client.rest.issues.listForRepo({
          owner,
          repo,
          state,
          per_page,
        });
        const summary = data.map((i) => ({
          number: i.number,
          title: i.title,
          state: i.state,
          user: i.user?.login,
          html_url: i.html_url,
          created_at: i.created_at,
          updated_at: i.updated_at,
          body: i.body?.slice(0, 500),
        }));
        return {
          content: [{ type: "text", text: JSON.stringify(summary, null, 2) }],
        };
      } catch (err: unknown) {
        logger.error("listRepoIssues failed", {
          owner,
          repo,
          error: String(err),
        });
        return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
      }
    },
  );

  server.tool(
    "getIssue",
    "Get a specific issue by number",
    {
      owner: z.string().describe("Repository owner"),
      repo: z.string().describe("Repository name"),
      issue_number: z.number().describe("Issue number"),
    },
    async ({ owner, repo, issue_number }) => {
      try {
        const { data } = await client.rest.issues.get({
          owner,
          repo,
          issue_number,
        });
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  number: data.number,
                  title: data.title,
                  state: data.state,
                  user: data.user?.login,
                  html_url: data.html_url,
                  created_at: data.created_at,
                  updated_at: data.updated_at,
                  body: data.body,
                  comments: data.comments,
                },
                null,
                2,
              ),
            },
          ],
        };
      } catch (err: unknown) {
        logger.error("getIssue failed", {
          owner,
          repo,
          issue_number,
          error: String(err),
        });
        return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
      }
    },
  );

  server.tool(
    "createIssue",
    "Create a new issue in a repository",
    {
      owner: z.string().describe("Repository owner"),
      repo: z.string().describe("Repository name"),
      title: z.string().describe("Issue title"),
      body: z.string().optional().describe("Issue body (Markdown supported)"),
    },
    async ({ owner, repo, title, body }) => {
      try {
        const { data } = await client.rest.issues.create({
          owner,
          repo,
          title,
          body,
        });
        return {
          content: [
            {
              type: "text",
              text: `Issue created successfully!\n\nNumber: #${data.number}\nTitle: ${data.title}\nURL: ${data.html_url}`,
            },
          ],
        };
      } catch (err: unknown) {
        logger.error("createIssue failed", { owner, repo, error: String(err) });
        return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
      }
    },
  );

  server.tool(
    "updateIssue",
    "Update an existing issue (title, body, state, labels)",
    {
      owner: z.string().describe("Repository owner"),
      repo: z.string().describe("Repository name"),
      issue_number: z.number().describe("Issue number"),
      title: z.string().optional().describe("New title"),
      body: z.string().optional().describe("New body (Markdown supported)"),
      state: z.enum(["open", "closed"]).optional().describe("New state"),
    },
    async ({ owner, repo, issue_number, title, body, state }) => {
      try {
        const { data } = await client.rest.issues.update({
          owner,
          repo,
          issue_number,
          title,
          body,
          state,
        });
        return {
          content: [
            {
              type: "text",
              text: `Issue #${data.number} updated successfully!\nTitle: ${data.title}\nState: ${data.state}\nURL: ${data.html_url}`,
            },
          ],
        };
      } catch (err: unknown) {
        logger.error("updateIssue failed", {
          owner,
          repo,
          issue_number,
          error: String(err),
        });
        return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
      }
    },
  );

  server.tool(
    "addIssueComment",
    "Add a comment to an existing issue",
    {
      owner: z.string().describe("Repository owner"),
      repo: z.string().describe("Repository name"),
      issue_number: z.number().describe("Issue number"),
      body: z.string().describe("Comment body (Markdown supported)"),
    },
    async ({ owner, repo, issue_number, body }) => {
      try {
        const { data } = await client.rest.issues.createComment({
          owner,
          repo,
          issue_number,
          body,
        });
        return {
          content: [
            {
              type: "text",
              text: `Comment added successfully!\nURL: ${data.html_url}`,
            },
          ],
        };
      } catch (err: unknown) {
        logger.error("addIssueComment failed", {
          owner,
          repo,
          issue_number,
          error: String(err),
        });
        return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
      }
    },
  );

  server.tool(
    "listIssueComments",
    "List comments on a specific issue",
    {
      owner: z.string().describe("Repository owner"),
      repo: z.string().describe("Repository name"),
      issue_number: z.number().describe("Issue number"),
      per_page: z.number().min(1).max(100).optional().default(10),
    },
    async ({ owner, repo, issue_number, per_page }) => {
      try {
        const { data } = await client.rest.issues.listComments({
          owner,
          repo,
          issue_number,
          per_page,
        });
        const summary = data.map((c) => ({
          id: c.id,
          user: c.user?.login,
          body: c.body?.slice(0, 300),
          created_at: c.created_at,
          html_url: c.html_url,
        }));
        return {
          content: [{ type: "text", text: JSON.stringify(summary, null, 2) }],
        };
      } catch (err: unknown) {
        logger.error("listIssueComments failed", {
          owner,
          repo,
          issue_number,
          error: String(err),
        });
        return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
      }
    },
  );

  server.tool(
    "closeIssue",
    "Close an issue (convenience wrapper over updateIssue)",
    {
      owner: z.string().describe("Repository owner"),
      repo: z.string().describe("Repository name"),
      issue_number: z.number().describe("Issue number to close"),
    },
    async ({ owner, repo, issue_number }) => {
      try {
        const { data } = await client.rest.issues.update({
          owner,
          repo,
          issue_number,
          state: "closed",
        });
        return {
          content: [
            {
              type: "text",
              text: `Issue #${data.number} closed successfully.\nURL: ${data.html_url}`,
            },
          ],
        };
      } catch (err: unknown) {
        logger.error("closeIssue failed", {
          owner,
          repo,
          issue_number,
          error: String(err),
        });
        return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
      }
    },
  );
}
