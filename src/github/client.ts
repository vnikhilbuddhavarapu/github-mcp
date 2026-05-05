import { Octokit } from "octokit";

/**
 * Creates an authenticated Octokit client for a specific user.
 */
export function createGitHubClient(accessToken: string): Octokit {
	return new Octokit({ auth: accessToken });
}
