import type { AuthRequest, ClientInfo } from "@cloudflare/workers-oauth-provider";

/**
 * OAuth 2.1 compliant error class.
 */
export class OAuthError extends Error {
	constructor(
		public code: string,
		public description: string,
		public statusCode = 400,
	) {
		super(description);
		this.name = "OAuthError";
	}

	toResponse(): Response {
		return new Response(
			JSON.stringify({
				error: this.code,
				error_description: this.description,
			}),
			{
				status: this.statusCode,
				headers: { "Content-Type": "application/json" },
			},
		);
	}
}

export interface OAuthStateResult {
	stateToken: string;
}

export interface ValidateStateResult {
	oauthReqInfo: AuthRequest;
	clearCookie: string;
}

export interface BindStateResult {
	setCookie: string;
}

export interface CSRFProtectionResult {
	token: string;
	setCookie: string;
}

export interface ValidateCSRFResult {
	clearCookie: string;
}

export interface ApprovalDialogOptions {
	client: ClientInfo | null;
	server: {
		name: string;
		logo?: string;
		description?: string;
	};
	state: Record<string, unknown>;
	csrfToken: string;
	setCookie: string;
}
