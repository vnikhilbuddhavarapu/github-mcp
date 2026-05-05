/**
 * Escapes HTML special characters for safe display.
 */
export function sanitizeText(text: string): string {
	return text
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#039;");
}

/**
 * Validates a URL scheme. Only allows http: and https:.
 * Returns empty string if invalid.
 */
export function sanitizeUrl(url: string): string {
	const normalized = url.trim();
	if (normalized.length === 0) return "";

	for (let i = 0; i < normalized.length; i++) {
		const code = normalized.charCodeAt(i);
		if ((code >= 0x00 && code <= 0x1f) || (code >= 0x7f && code <= 0x9f)) {
			return "";
		}
	}

	let parsed: URL;
	try {
		parsed = new URL(normalized);
	} catch {
		return "";
	}

	const scheme = parsed.protocol.slice(0, -1).toLowerCase();
	if (!["https", "http"].includes(scheme)) return "";

	return normalized;
}
