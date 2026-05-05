/**
 * Extends the auto-generated Env type with Wrangler secrets.
 * These are injected at runtime and do not appear in wrangler.jsonc.
 */
interface Env {
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
  COOKIE_ENCRYPTION_KEY: string;
}
