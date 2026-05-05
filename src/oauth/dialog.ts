import type { ApprovalDialogOptions } from "./errors";
import { sanitizeText, sanitizeUrl } from "./sanitize";

/**
 * Renders an HTML approval dialog for OAuth authorization with CSRF protection.
 */
export function renderApprovalDialog(
  request: Request,
  options: ApprovalDialogOptions,
): Response {
  const { client, server, state, csrfToken, setCookie } = options;
  const encodedState = btoa(JSON.stringify(state));

  const serverName = sanitizeText(server.name);
  const clientName = client?.clientName
    ? sanitizeText(client.clientName)
    : "Unknown MCP Client";
  const serverDescription = server.description
    ? sanitizeText(server.description)
    : "";
  const logoUrl = server.logo ? sanitizeText(sanitizeUrl(server.logo)) : "";
  const clientUri = client?.clientUri
    ? sanitizeText(sanitizeUrl(client.clientUri))
    : "";
  const policyUri = client?.policyUri
    ? sanitizeText(sanitizeUrl(client.policyUri))
    : "";
  const tosUri = client?.tosUri ? sanitizeText(sanitizeUrl(client.tosUri)) : "";
  const contacts =
    client?.contacts && client.contacts.length > 0
      ? sanitizeText(client.contacts.join(", "))
      : "";
  const redirectUris =
    client?.redirectUris && client.redirectUris.length > 0
      ? client.redirectUris
          .map((uri) => {
            const validated = sanitizeUrl(uri);
            return validated ? sanitizeText(validated) : "";
          })
          .filter((uri) => uri !== "")
      : [];

  const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${clientName} | Authorization Request</title>
<style>
:root { --primary-color: #0070f3; --border-color: #e5e7eb; --text-color: #333; --bg-color: #fff; }
body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; line-height: 1.6; color: var(--text-color); background-color: #f9fafb; margin: 0; padding: 0; }
.container { max-width: 600px; margin: 2rem auto; padding: 1rem; }
.precard { padding: 2rem; text-align: center; }
.card { background-color: var(--bg-color); border-radius: 8px; box-shadow: 0 8px 36px 8px rgba(0,0,0,0.1); padding: 2rem; }
.header { display: flex; align-items: center; justify-content: center; margin-bottom: 1.5rem; }
.logo { width: 48px; height: 48px; margin-right: 1rem; border-radius: 8px; object-fit: contain; }
.title { margin: 0; font-size: 1.3rem; font-weight: 400; }
.alert { margin: 0; font-size: 1.5rem; font-weight: 400; margin: 1rem 0; text-align: center; }
.description { color: #555; }
.client-info { border: 1px solid var(--border-color); border-radius: 6px; padding: 1rem 1rem 0.5rem; margin-bottom: 1.5rem; }
.client-name { font-weight: 600; font-size: 1.2rem; margin: 0 0 0.5rem 0; }
.client-detail { display: flex; margin-bottom: 0.5rem; align-items: baseline; }
.detail-label { font-weight: 500; min-width: 120px; }
.detail-value { font-family: SFMono-Regular, Menlo, Monaco, Consolas, monospace; word-break: break-all; }
.detail-value.small { font-size: 0.8em; }
.actions { display: flex; justify-content: flex-end; gap: 1rem; margin-top: 2rem; }
.button { padding: 0.75rem 1.5rem; border-radius: 6px; font-weight: 500; cursor: pointer; border: none; font-size: 1rem; }
.button-primary { background-color: var(--primary-color); color: white; }
.button-secondary { background-color: transparent; border: 1px solid var(--border-color); color: var(--text-color); }
@media (max-width: 640px) {
  .container { margin: 1rem auto; padding: 0.5rem; }
  .card { padding: 1.5rem; }
  .client-detail { flex-direction: column; }
  .detail-label { min-width: unset; margin-bottom: 0.25rem; }
  .actions { flex-direction: column; }
  .button { width: 100%; }
}
</style>
</head>
<body>
<div class="container">
<div class="precard">
<div class="header">
${logoUrl ? `<img src="${logoUrl}" alt="${serverName} Logo" class="logo">` : ""}
<h1 class="title"><strong>${serverName}</strong></h1>
</div>
${serverDescription ? `<p class="description">${serverDescription}</p>` : ""}
</div>
<div class="card">
<h2 class="alert"><strong>${clientName || "A new MCP Client"}</strong> is requesting access</h2>
<div class="client-info">
<div class="client-detail"><div class="detail-label">Name:</div><div class="detail-value">${clientName}</div></div>
${clientUri ? `<div class="client-detail"><div class="detail-label">Website:</div><div class="detail-value small"><a href="${clientUri}" target="_blank" rel="noopener noreferrer">${clientUri}</a></div></div>` : ""}
${policyUri ? `<div class="client-detail"><div class="detail-label">Privacy Policy:</div><div class="detail-value"><a href="${policyUri}" target="_blank" rel="noopener noreferrer">${policyUri}</a></div></div>` : ""}
${tosUri ? `<div class="client-detail"><div class="detail-label">Terms of Service:</div><div class="detail-value"><a href="${tosUri}" target="_blank" rel="noopener noreferrer">${tosUri}</a></div></div>` : ""}
${redirectUris.length > 0 ? `<div class="client-detail"><div class="detail-label">Redirect URIs:</div><div class="detail-value small">${redirectUris.map((uri) => `<div>${uri}</div>`).join("")}</div></div>` : ""}
${contacts ? `<div class="client-detail"><div class="detail-label">Contact:</div><div class="detail-value">${contacts}</div></div>` : ""}
</div>
<p>This MCP Client is requesting to be authorized on ${serverName}. If you approve, you will be redirected to complete authentication.</p>
<form method="post" action="${new URL(request.url).pathname}">
<input type="hidden" name="state" value="${encodedState}">
<input type="hidden" name="csrf_token" value="${csrfToken}">
<div class="actions">
<button type="button" class="button button-secondary" onclick="window.history.back()">Cancel</button>
<button type="submit" class="button button-primary">Approve</button>
</div>
</form>
</div>
</div>
</body>
</html>`;

  return new Response(htmlContent, {
    headers: {
      "Content-Security-Policy": "frame-ancestors 'none'",
      "Content-Type": "text/html; charset=utf-8",
      "Set-Cookie": setCookie,
      "X-Frame-Options": "DENY",
    },
  });
}
