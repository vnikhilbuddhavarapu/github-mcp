import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerCodeReviewPrompt } from "./code-review";
import { registerReleaseNotesPrompt } from "./release-notes";
import { registerSummarizePrompt } from "./summarize";
import { registerPRDescPrompt } from "./pr-desc";

export function registerAllPrompts(server: McpServer, accessToken: string) {
	registerCodeReviewPrompt(server, accessToken);
	registerReleaseNotesPrompt(server, accessToken);
	registerSummarizePrompt(server, accessToken);
	registerPRDescPrompt(server, accessToken);
}
