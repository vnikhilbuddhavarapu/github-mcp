import { GITHUB_AUTHORIZE_URL, GITHUB_TOKEN_URL } from "../constants";

/**
 * Builds the GitHub OAuth authorization URL.
 */
export function buildGitHubAuthorizeUrl(options: {
	clientId: string;
	redirectUri: string;
	scope: string;
	state: string;
}): string {
	const url = new URL(GITHUB_AUTHORIZE_URL);
	url.searchParams.set("client_id", options.clientId);
	url.searchParams.set("redirect_uri", options.redirectUri);
	url.searchParams.set("scope", options.scope);
	url.searchParams.set("state", options.state);
	url.searchParams.set("response_type", "code");
	return url.href;
}

/**
 * Exchanges an authorization code for a GitHub access token.
 * Returns [token, null] on success or [null, Response] on error.
 */
export async function exchangeGitHubCode(options: {
	clientId: string;
	clientSecret: string;
	code: string | undefined;
	redirectUri: string;
}): Promise<[string, null] | [null, Response]> {
	if (!options.code) {
		return [null, new Response("Missing authorization code", { status: 400 })];
	}

	const resp = await fetch(GITHUB_TOKEN_URL, {
		method: "POST",
		headers: { "Content-Type": "application/x-www-form-urlencoded" },
		body: new URLSearchParams({
			client_id: options.clientId,
			client_secret: options.clientSecret,
			code: options.code,
			redirect_uri: options.redirectUri,
		}).toString(),
	});

	if (!resp.ok) {
		const text = await resp.text();
		console.error("GitHub token exchange failed:", text);
		return [null, new Response("Failed to exchange code for access token", { status: 500 })];
	}

	const body = await resp.formData();
	const accessToken = body.get("access_token") as string | null;
	if (!accessToken) {
		return [null, new Response("Missing access token from GitHub", { status: 400 })];
	}

	return [accessToken, null];
}
