/**
 * User context propagated from the OAuth flow into the Durable Object.
 * Encrypted in the auth token and available as `this.props` inside MyMCP.
 */
export interface UserProps extends Record<string, unknown> {
  /** GitHub username */
  login: string;
  /** Display name from GitHub */
  name: string;
  /** Primary email from GitHub */
  email: string;
  /** GitHub OAuth access token (used for API calls) */
  accessToken: string;
}

/**
 * Server metadata shown in the OAuth approval dialog.
 */
export interface ServerMetadata {
  name: string;
  description: string;
  logo: string;
}
