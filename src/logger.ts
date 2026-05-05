/**
 * Structured logger for the MCP server.
 * Prefixes every log with a consistent tag and context.
 */
export function createLogger(context: string) {
	return {
		info: (message: string, meta?: Record<string, unknown>) => {
			console.log(`[${context}] ${message}`, meta ? JSON.stringify(meta) : "");
		},
		warn: (message: string, meta?: Record<string, unknown>) => {
			console.warn(`[${context}] WARN: ${message}`, meta ? JSON.stringify(meta) : "");
		},
		error: (message: string, meta?: Record<string, unknown>) => {
			console.error(`[${context}] ERROR: ${message}`, meta ? JSON.stringify(meta) : "");
		},
	};
}

export type Logger = ReturnType<typeof createLogger>;
