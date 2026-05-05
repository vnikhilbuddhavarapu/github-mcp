import { OAuthError } from "./errors";
import type { CSRFProtectionResult, ValidateCSRFResult } from "./errors";

const CSRF_COOKIE_NAME = "__Host-CSRF_TOKEN";

/**
 * Generates a new CSRF token and corresponding cookie for form protection.
 */
export function generateCSRFProtection(): CSRFProtectionResult {
	const token = crypto.randomUUID();
	const setCookie = `${CSRF_COOKIE_NAME}=${token}; HttpOnly; Secure; Path=/; SameSite=Lax; Max-Age=600`;
	return { token, setCookie };
}

/**
 * Validates that the CSRF token from the form matches the token in the cookie.
 * Per RFC 9700, CSRF tokens must be one-time use.
 */
export function validateCSRFToken(formData: FormData, request: Request): ValidateCSRFResult {
	const tokenFromForm = formData.get("csrf_token");
	if (!tokenFromForm || typeof tokenFromForm !== "string") {
		throw new OAuthError("invalid_request", "Missing CSRF token in form data", 400);
	}

	const cookieHeader = request.headers.get("Cookie") || "";
	const cookies = cookieHeader.split(";").map((c) => c.trim());
	const csrfCookie = cookies.find((c) => c.startsWith(`${CSRF_COOKIE_NAME}=`));
	const tokenFromCookie = csrfCookie ? csrfCookie.substring(CSRF_COOKIE_NAME.length + 1) : null;

	if (!tokenFromCookie) {
		throw new OAuthError("invalid_request", "Missing CSRF token cookie", 400);
	}

	if (tokenFromForm !== tokenFromCookie) {
		throw new OAuthError("invalid_request", "CSRF token mismatch", 400);
	}

	const clearCookie = `${CSRF_COOKIE_NAME}=; HttpOnly; Secure; Path=/; SameSite=Lax; Max-Age=0`;
	return { clearCookie };
}
