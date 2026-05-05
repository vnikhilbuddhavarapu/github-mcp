import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { createGitHubClient } from "../github/client";
import { createLogger } from "../logger";

const logger = createLogger("tools:pulls");

export function registerPullTools(server: McpServer, accessToken: string) {
  const client = createGitHubClient(accessToken);

  server.tool(
    "listRepoPRs",
    "List pull requests for a repository",
    {
      owner: z.string().describe("Repository owner"),
      repo: z.string().describe("Repository name"),
      state: z
        .enum(["open", "closed", "all"])
        .optional()
        .default("open")
        .describe("PR state filter"),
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
        const { data } = await client.rest.pulls.list({
          owner,
          repo,
          state,
          per_page,
        });
        const summary = data.map((pr) => ({
          number: pr.number,
          title: pr.title,
          state: pr.state,
          user: pr.user?.login,
          html_url: pr.html_url,
          created_at: pr.created_at,
          updated_at: pr.updated_at,
          body: pr.body?.slice(0, 500),
        }));
        return {
          content: [{ type: "text", text: JSON.stringify(summary, null, 2) }],
        };
      } catch (err: unknown) {
        logger.error("listRepoPRs failed", { owner, repo, error: String(err) });
        return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
      }
    },
  );

  server.tool(
    "getPR",
    "Get a specific pull request by number",
    {
      owner: z.string().describe("Repository owner"),
      repo: z.string().describe("Repository name"),
      pull_number: z.number().describe("Pull request number"),
    },
    async ({ owner, repo, pull_number }) => {
      try {
        const { data } = await client.rest.pulls.get({
          owner,
          repo,
          pull_number,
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
                  additions: data.additions,
                  deletions: data.deletions,
                  changed_files: data.changed_files,
                  mergeable: data.mergeable,
                  merged: data.merged,
                },
                null,
                2,
              ),
            },
          ],
        };
      } catch (err: unknown) {
        logger.error("getPR failed", {
          owner,
          repo,
          pull_number,
          error: String(err),
        });
        return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
      }
    },
  );

  server.tool(
    "createPR",
    "Create a new pull request",
    {
      owner: z.string().describe("Repository owner"),
      repo: z.string().describe("Repository name"),
      title: z.string().describe("PR title"),
      head: z
        .string()
        .describe(
          "The name of the branch where your changes are implemented (e.g. 'feature-branch')",
        ),
      base: z
        .string()
        .describe(
          "The name of the branch you want the changes pulled into (e.g. 'main')",
        ),
      body: z
        .string()
        .optional()
        .describe("PR description (Markdown supported)"),
    },
    async ({ owner, repo, title, head, base, body }) => {
      try {
        const { data } = await client.rest.pulls.create({
          owner,
          repo,
          title,
          head,
          base,
          body,
        });
        return {
          content: [
            {
              type: "text",
              text: `Pull request created successfully!\n\nNumber: #${data.number}\nTitle: ${data.title}\nURL: ${data.html_url}\nState: ${data.state}`,
            },
          ],
        };
      } catch (err: unknown) {
        logger.error("createPR failed", { owner, repo, error: String(err) });
        return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
      }
    },
  );

  server.tool(
    "updatePR",
    "Update an existing pull request (title, body, state)",
    {
      owner: z.string().describe("Repository owner"),
      repo: z.string().describe("Repository name"),
      pull_number: z.number().describe("Pull request number"),
      title: z.string().optional().describe("New title"),
      body: z.string().optional().describe("New body (Markdown supported)"),
      state: z.enum(["open", "closed"]).optional().describe("New state"),
    },
    async ({ owner, repo, pull_number, title, body, state }) => {
      try {
        const { data } = await client.rest.pulls.update({
          owner,
          repo,
          pull_number,
          title,
          body,
          state,
        });
        return {
          content: [
            {
              type: "text",
              text: `PR #${data.number} updated successfully!\nTitle: ${data.title}\nState: ${data.state}\nURL: ${data.html_url}`,
            },
          ],
        };
      } catch (err: unknown) {
        logger.error("updatePR failed", {
          owner,
          repo,
          pull_number,
          error: String(err),
        });
        return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
      }
    },
  );

  server.tool(
    "mergePR",
    "Merge a pull request",
    {
      owner: z.string().describe("Repository owner"),
      repo: z.string().describe("Repository name"),
      pull_number: z.number().describe("Pull request number"),
      commit_title: z
        .string()
        .optional()
        .describe("Title for the automatic merge commit"),
      commit_message: z
        .string()
        .optional()
        .describe("Extra detail to append to the automatic merge commit"),
      merge_method: z
        .enum(["merge", "squash", "rebase"])
        .optional()
        .default("merge")
        .describe("Merge method"),
    },
    async ({
      owner,
      repo,
      pull_number,
      commit_title,
      commit_message,
      merge_method,
    }) => {
      try {
        const { data } = await client.rest.pulls.merge({
          owner,
          repo,
          pull_number,
          commit_title,
          commit_message,
          merge_method,
        });
        return {
          content: [
            {
              type: "text",
              text: `PR #${pull_number} merged successfully!\nCommit SHA: ${data.sha}\nMessage: ${data.message}`,
            },
          ],
        };
      } catch (err: unknown) {
        logger.error("mergePR failed", {
          owner,
          repo,
          pull_number,
          error: String(err),
        });
        return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
      }
    },
  );

  server.tool(
    "addPRComment",
    "Add a comment to a pull request",
    {
      owner: z.string().describe("Repository owner"),
      repo: z.string().describe("Repository name"),
      pull_number: z.number().describe("Pull request number"),
      body: z.string().describe("Comment body (Markdown supported)"),
    },
    async ({ owner, repo, pull_number, body }) => {
      try {
        const { data } = await client.rest.issues.createComment({
          owner,
          repo,
          issue_number: pull_number,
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
        logger.error("addPRComment failed", {
          owner,
          repo,
          pull_number,
          error: String(err),
        });
        return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
      }
    },
  );

  server.tool(
    "listPRComments",
    "List review comments on a specific pull request",
    {
      owner: z.string().describe("Repository owner"),
      repo: z.string().describe("Repository name"),
      pull_number: z.number().describe("Pull request number"),
      per_page: z.number().min(1).max(100).optional().default(10),
    },
    async ({ owner, repo, pull_number, per_page }) => {
      try {
        const { data } = await client.rest.pulls.listReviewComments({
          owner,
          repo,
          pull_number,
          per_page,
        });
        const summary = data.map((c) => ({
          id: c.id,
          user: c.user?.login,
          body: c.body?.slice(0, 300),
          path: c.path,
          line: c.line,
          created_at: c.created_at,
          html_url: c.html_url,
        }));
        return {
          content: [{ type: "text", text: JSON.stringify(summary, null, 2) }],
        };
      } catch (err: unknown) {
        logger.error("listPRComments failed", {
          owner,
          repo,
          pull_number,
          error: String(err),
        });
        return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
      }
    },
  );

  server.tool(
    "listPRFiles",
    "List files changed in a pull request",
    {
      owner: z.string().describe("Repository owner"),
      repo: z.string().describe("Repository name"),
      pull_number: z.number().describe("Pull request number"),
      per_page: z.number().min(1).max(100).optional().default(30),
    },
    async ({ owner, repo, pull_number, per_page }) => {
      try {
        const { data } = await client.rest.pulls.listFiles({
          owner,
          repo,
          pull_number,
          per_page,
        });
        const summary = data.map((f) => ({
          filename: f.filename,
          status: f.status,
          additions: f.additions,
          deletions: f.deletions,
          changes: f.changes,
          patch: f.patch?.slice(0, 500),
        }));
        return {
          content: [{ type: "text", text: JSON.stringify(summary, null, 2) }],
        };
      } catch (err: unknown) {
        logger.error("listPRFiles failed", {
          owner,
          repo,
          pull_number,
          error: String(err),
        });
        return { content: [{ type: "text", text: `Error: ${String(err)}` }] };
      }
    },
  );
}
