import OAuthProvider from "@cloudflare/workers-oauth-provider";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { McpAgent } from "agents/mcp";
import type { UserProps } from "./types";
import { registerAllTools } from "./tools";
import { registerAllResources } from "./resources";
import { registerAllPrompts } from "./prompts";
import { GitHubHandler } from "./github";

export class MyMCP extends McpAgent<Env, Record<string, never>, UserProps> {
  server = new McpServer({
    name: "GitHub MCP Server",
    version: "1.0.0",
  });

  async init() {
    if (!this.props?.accessToken) {
      throw new Error(
        "Missing accessToken in props — OAuth flow may not have completed",
      );
    }
    registerAllTools(this.server, this.props.accessToken);
    registerAllResources(this.server, this.props.accessToken);
    registerAllPrompts(this.server, this.props.accessToken);
  }
}

export default new OAuthProvider({
  apiHandler: MyMCP.serve("/mcp"),
  apiRoute: "/mcp",
  authorizeEndpoint: "/authorize",
  clientRegistrationEndpoint: "/register",
  defaultHandler: GitHubHandler as any,
  tokenEndpoint: "/token",
});
