import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerRepoTools } from "./repos";
import { registerIssueTools } from "./issues";
import { registerPullTools } from "./pulls";
import { registerUserTools } from "./user";
import { registerFileTools } from "./files";
import { registerBranchTools } from "./branches";
import { registerCommitTools } from "./commits";
import { registerSearchTools } from "./search";
import { registerRepoMgmtTools } from "./repo-mgmt";

/**
 * Registers all GitHub tools on the MCP server using the authenticated user's token.
 */
export function registerAllTools(server: McpServer, accessToken: string) {
  registerUserTools(server, accessToken);
  registerRepoMgmtTools(server, accessToken);
  registerRepoTools(server, accessToken);
  registerBranchTools(server, accessToken);
  registerCommitTools(server, accessToken);
  registerFileTools(server, accessToken);
  registerIssueTools(server, accessToken);
  registerPullTools(server, accessToken);
  registerSearchTools(server, accessToken);
}
