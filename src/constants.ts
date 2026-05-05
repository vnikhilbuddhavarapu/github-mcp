import type { ServerMetadata } from "./types";

/**
 * GitHub OAuth scope requested during authorization.
 * repo = full repository access (read/write)
 * read:user = basic user profile read
 */
export const GITHUB_SCOPE = "repo read:user";

/**
 * GitHub OAuth endpoints.
 */
export const GITHUB_AUTHORIZE_URL = "https://github.com/login/oauth/authorize";
export const GITHUB_TOKEN_URL = "https://github.com/login/oauth/access_token";

/**
 * Metadata shown to users in the OAuth approval dialog.
 */
export const SERVER_METADATA: ServerMetadata = {
	name: "Cloudflare GitHub MCP Server",
	description:
		"This MCP server connects to your GitHub account to provide repository, issue, and pull request tools via AI.",
	logo: "https://avatars.githubusercontent.com/u/314135?s=200&v=4",
};

/**
 * GitHub usernames allowed access to elevated/sensitive tools.
 * Leave empty to allow all authenticated users.
 */
export const ALLOWED_USERNAMES = new Set<string>([
	// Add GitHub usernames here for admin-only tools
	// e.g. 'yourusername'
]);
