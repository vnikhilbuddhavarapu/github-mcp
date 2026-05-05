import type {
  AuthRequest,
  OAuthHelpers,
} from "@cloudflare/workers-oauth-provider";
import { Hono } from "hono";
import { Octokit } from "octokit";
import { SERVER_METADATA } from "../constants";
import { createLogger } from "../logger";
import type { UserProps } from "../types";
import {
  addApprovedClient,
  bindStateToSession,
  createOAuthState,
  generateCSRFProtection,
  isClientApproved,
  OAuthError,
  renderApprovalDialog,
  validateCSRFToken,
  validateOAuthState,
} from "../oauth";
import { buildGitHubAuthorizeUrl, exchangeGitHubCode } from "./auth";

const logger = createLogger("github-handler");

const app = new Hono<{ Bindings: Env & { OAUTH_PROVIDER: OAuthHelpers } }>();

/**
 * GET /authorize
 * Shows an approval dialog (or skips if client already approved),
 * then redirects the user to GitHub OAuth.
 */
app.get("/authorize", async (c) => {
  const oauthReqInfo = await c.env.OAUTH_PROVIDER.parseAuthRequest(c.req.raw);
  const { clientId } = oauthReqInfo;

  if (!clientId) {
    return c.text("Invalid request: missing clientId", 400);
  }

  // Skip dialog if client already approved
  if (
    await isClientApproved(c.req.raw, clientId, c.env.COOKIE_ENCRYPTION_KEY)
  ) {
    const { stateToken } = await createOAuthState(oauthReqInfo, c.env.OAUTH_KV);
    const { setCookie: sessionCookie } = await bindStateToSession(stateToken);
    return redirectToGitHub(c.req.raw, stateToken, c.env.GITHUB_CLIENT_ID, {
      "Set-Cookie": sessionCookie,
    });
  }

  // Show approval dialog with CSRF protection
  const { token: csrfToken, setCookie } = generateCSRFProtection();
  const client = await c.env.OAUTH_PROVIDER.lookupClient(clientId);

  return renderApprovalDialog(c.req.raw, {
    client,
    server: SERVER_METADATA,
    csrfToken,
    setCookie,
    state: { oauthReqInfo },
  });
});

/**
 * POST /authorize
 * Handles the approval form submission, validates CSRF,
 * then redirects to GitHub OAuth.
 */
app.post("/authorize", async (c) => {
  try {
    const formData = await c.req.raw.formData();
    validateCSRFToken(formData, c.req.raw);

    const encodedState = formData.get("state");
    if (!encodedState || typeof encodedState !== "string") {
      return c.text("Missing state in form data", 400);
    }

    let state: { oauthReqInfo?: AuthRequest };
    try {
      state = JSON.parse(atob(encodedState));
    } catch {
      return c.text("Invalid state data", 400);
    }

    if (!state.oauthReqInfo || !state.oauthReqInfo.clientId) {
      return c.text("Invalid request", 400);
    }

    // Mark client as approved
    const approvedCookie = await addApprovedClient(
      c.req.raw,
      state.oauthReqInfo.clientId,
      c.env.COOKIE_ENCRYPTION_KEY,
    );

    // Create state and bind to session
    const { stateToken } = await createOAuthState(
      state.oauthReqInfo,
      c.env.OAUTH_KV,
    );
    const { setCookie: sessionCookie } = await bindStateToSession(stateToken);

    const headers = new Headers();
    headers.append("Set-Cookie", approvedCookie);
    headers.append("Set-Cookie", sessionCookie);

    return redirectToGitHub(
      c.req.raw,
      stateToken,
      c.env.GITHUB_CLIENT_ID,
      Object.fromEntries(headers),
    );
  } catch (error: unknown) {
    logger.error("POST /authorize failed", { error: String(error) });
    if (error instanceof OAuthError) {
      return error.toResponse();
    }
    return c.text(`Internal server error: ${String(error)}`, 500);
  }
});

/**
 * GET /callback
 * Handles the redirect from GitHub after user authentication.
 * Exchanges the code for a token, fetches user info, and completes OAuth.
 */
app.get("/callback", async (c) => {
  let oauthReqInfo: AuthRequest;
  let clearSessionCookie: string;

  try {
    const result = await validateOAuthState(c.req.raw, c.env.OAUTH_KV);
    oauthReqInfo = result.oauthReqInfo;
    clearSessionCookie = result.clearCookie;
  } catch (error: unknown) {
    if (error instanceof OAuthError) {
      return error.toResponse();
    }
    return c.text("Internal server error", 500);
  }

  if (!oauthReqInfo.clientId) {
    return c.text("Invalid OAuth request data", 400);
  }

  // Exchange code for GitHub access token
  const code = c.req.query("code");
  const [accessToken, errResponse] = await exchangeGitHubCode({
    clientId: c.env.GITHUB_CLIENT_ID,
    clientSecret: c.env.GITHUB_CLIENT_SECRET,
    code,
    redirectUri: new URL("/callback", c.req.url).href,
  });

  if (errResponse) {
    logger.error("GitHub token exchange failed", { code });
    return errResponse;
  }

  // Fetch authenticated user info from GitHub
  const user = await new Octokit({
    auth: accessToken,
  }).rest.users.getAuthenticated();
  const { login, name, email } = user.data;

  logger.info("User authenticated via GitHub", { login, name });

  // Complete the OAuth flow — issue a token for the MCP client
  const { redirectTo } = await c.env.OAUTH_PROVIDER.completeAuthorization({
    request: oauthReqInfo,
    scope: oauthReqInfo.scope,
    userId: login,
    metadata: { label: name },
    props: {
      login,
      name,
      email,
      accessToken,
    } as UserProps,
  });

  const headers = new Headers({ Location: redirectTo });
  if (clearSessionCookie) {
    headers.set("Set-Cookie", clearSessionCookie);
  }

  return new Response(null, { status: 302, headers });
});

function redirectToGitHub(
  request: Request,
  stateToken: string,
  clientId: string,
  extraHeaders: Record<string, string> = {},
): Response {
  const location = buildGitHubAuthorizeUrl({
    clientId,
    redirectUri: new URL("/callback", request.url).href,
    scope: "repo read:user",
    state: stateToken,
  });

  return new Response(null, {
    status: 302,
    headers: { ...extraHeaders, location },
  });
}

export { app as GitHubHandler };
