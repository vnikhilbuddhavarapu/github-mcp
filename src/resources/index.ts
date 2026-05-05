import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerRepoResources } from "./repo";
import { registerFileResources } from "./file";
import { registerIssueResources } from "./issue";
import { registerPullResources } from "./pull";
import { registerUserResources } from "./user";

export function registerAllResources(server: McpServer, accessToken: string) {
	registerRepoResources(server, accessToken);
	registerFileResources(server, accessToken);
	registerIssueResources(server, accessToken);
	registerPullResources(server, accessToken);
	registerUserResources(server, accessToken);
}
