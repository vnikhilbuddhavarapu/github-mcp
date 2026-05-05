import type { AuthRequest } from "@cloudflare/workers-oauth-provider";
import { OAuthError } from "./errors";
import type { OAuthStateResult, ValidateStateResult, BindStateResult } from "./errors";

const CONSENTED_STATE_COOKIE = "__Host-CONSENTED_STATE";
const STATE_TTL_SECONDS = 600;

/**
 * Creates and stores OAuth state in KV, returning a state token.
 */
export async function createOAuthState(
	oauthReqInfo: AuthRequest,
	kv: KVNamespace,
): Promise<OAuthStateResult> {
	const stateToken = crypto.randomUUID();
	await kv.put(`oauth:state:${stateToken}`, JSON.stringify(oauthReqInfo), {
		expirationTtl: STATE_TTL_SECONDS,
	});
	return { stateToken };
}

/**
 * Binds an OAuth state token to the user's browser session using a secure cookie.
 * Hashes the state token for defense-in-depth.
 */
export async function bindStateToSession(stateToken: string): Promise<BindStateResult> {
	const encoder = new TextEncoder();
	const data = encoder.encode(stateToken);
	const hashBuffer = await crypto.subtle.digest("SHA-256", data);
	const hashHex = Array.from(new Uint8Array(hashBuffer))
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");

	const setCookie = `${CONSENTED_STATE_COOKIE}=${hashHex}; HttpOnly; Secure; Path=/; SameSite=Lax; Max-Age=600`;
	return { setCookie };
}

/**
 * Validates OAuth state from the request:
 * 1. State exists in KV
 * 2. State hash matches the session cookie (prevents CSRF)
 */
export async function validateOAuthState(
	request: Request,
	kv: KVNamespace,
): Promise<ValidateStateResult> {
	const url = new URL(request.url);
	const stateFromQuery = url.searchParams.get("state");

	if (!stateFromQuery) {
		throw new OAuthError("invalid_request", "Missing state parameter", 400);
	}

	const storedDataJson = await kv.get(`oauth:state:${stateFromQuery}`);
	if (!storedDataJson) {
		throw new OAuthError("invalid_request", "Invalid or expired state", 400);
	}

	const cookieHeader = request.headers.get("Cookie") || "";
	const cookies = cookieHeader.split(";").map((c) => c.trim());
	const consentedStateCookie = cookies.find((c) => c.startsWith(`${CONSENTED_STATE_COOKIE}=`));
	const consentedStateHash = consentedStateCookie
		? consentedStateCookie.substring(CONSENTED_STATE_COOKIE.length + 1)
		: null;

	if (!consentedStateHash) {
		throw new OAuthError(
			"invalid_request",
			"Missing session binding cookie - authorization flow must be restarted",
			400,
		);
	}

	const encoder = new TextEncoder();
	const data = encoder.encode(stateFromQuery);
	const hashBuffer = await crypto.subtle.digest("SHA-256", data);
	const stateHash = Array.from(new Uint8Array(hashBuffer))
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");

	if (stateHash !== consentedStateHash) {
		throw new OAuthError(
			"invalid_request",
			"State token does not match session - possible CSRF attack detected",
			400,
		);
	}

	let oauthReqInfo: AuthRequest;
	try {
		oauthReqInfo = JSON.parse(storedDataJson) as AuthRequest;
	} catch {
		throw new OAuthError("server_error", "Invalid state data", 500);
	}

	await kv.delete(`oauth:state:${stateFromQuery}`);
	const clearCookie = `${CONSENTED_STATE_COOKIE}=; HttpOnly; Secure; Path=/; SameSite=Lax; Max-Age=0`;
	return { oauthReqInfo, clearCookie };
}
