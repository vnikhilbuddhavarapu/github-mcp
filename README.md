# GitHub MCP Server with OAuth Proxy

A [Model Context Protocol (MCP)](https://modelcontextprotocol.io/introduction) server for GitHub, deployed on [Cloudflare Workers](https://developers.cloudflare.com/workers/). GitHub acts as the identity provider via OAuth — each user authenticates with their own GitHub account and all API calls are made with their personal token.

## Architecture

```
MCP Client
    |
    |--MCP Protocol-->
    |
Cloudflare Worker
    |-- OAuthProvider  (DCR, /register, /authorize, /token)
    |-- Hono Routes    (/authorize, /callback)
    |-- Durable Object  (per-user session, stores GitHub token)
    |
GitHub OAuth (Identity Provider)
    |
GitHub REST API (Octokit)
```

## Features

### 30 Tools

- **User**: `getAuthenticatedUser`
- **Repo Management**: `createRepo`
- **Repos**: `listUserRepos`, `getRepo`, `searchRepos`
- **Branches**: `listBranches`, `getBranch`, `createBranch`, `deleteBranch`
- **Commits**: `listCommits`, `getCommit`, `compareCommits`
- **Files**: `getFileContents`, `createOrUpdateFile`
- **Issues**: `listRepoIssues`, `getIssue`, `createIssue`, `updateIssue`, `addIssueComment`, `listIssueComments`, `closeIssue`
- **Pull Requests**: `listRepoPRs`, `getPR`, `createPR`, `updatePR`, `mergePR`, `addPRComment`, `listPRComments`, `listPRFiles`
- **Search**: `searchIssues`, `searchCode`

### 7 Resources

Readable via URI templates:
- `github://repo/{owner}/{repo}` — repo metadata
- `github://repo/{owner}/{repo}/readme` — README contents
- `github://repo/{owner}/{repo}/file/{path}` — file at default branch
- `github://repo/{owner}/{repo}/file/{path}@{ref}` — file at specific ref
- `github://repo/{owner}/{repo}/issues/{number}` — issue details
- `github://repo/{owner}/{repo}/pulls/{number}` — PR details
- `github://user/{login}` — user profile

### 4 Prompts

Pre-built templates that fetch data and return structured prompts:
- `code-review-pr` — structured code review for a PR
- `generate-release-notes` — release notes from commit comparison
- `summarize-open-issues` — categorized summary of open issues
- `pr-description` — professional PR description from diff

## Setup & Deployment

### Prerequisites

- [Cloudflare account](https://dash.cloudflare.com/sign-up)
- [Node.js](https://nodejs.org/) 18+
- [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/install-and-update/)

### 1. Clone & Install

```bash
git clone <repo-url> github-mcp-proxy
cd github-mcp-proxy
npm install
```

### 2. Create a GitHub OAuth App

1. Go to **GitHub Settings → Developer Settings → OAuth Apps → New OAuth App**
2. **Application name**: `GitHub MCP Server` (or your choice)
3. **Homepage URL**: `https://github-mcp-proxy.<your-subdomain>.workers.dev`
4. **Authorization callback URL**: `https://github-mcp-proxy.<your-subdomain>.workers.dev/callback`
5. Save the **Client ID** and generate a **Client Secret**

### 3. Set Wrangler Secrets

```bash
npx wrangler secret put GITHUB_CLIENT_ID      # paste your GitHub Client ID
npx wrangler secret put GITHUB_CLIENT_SECRET  # paste your GitHub Client Secret
npx wrangler secret put COOKIE_ENCRYPTION_KEY # run: openssl rand -hex 32
```

> When prompted to create a new Worker, answer **Y**.

### 4. Create KV Namespace

```bash
npx wrangler kv:namespace create OAUTH_KV
```

Paste the returned ID into `wrangler.jsonc`:

```jsonc
"kv_namespaces": [
  {
    "binding": "OAUTH_KV",
    "id": "<your-kv-id-here>"
  }
]
```

Then regenerate types:

```bash
npx wrangler types
```

### 5. Deploy

```bash
npx wrangler deploy
```

Your server will be live at `https://github-mcp-proxy.<your-subdomain>.workers.dev`.

### 6. Test with MCP Inspector

```bash
npx @modelcontextprotocol/inspector@latest
```

Enter your Worker URL (`https://...workers.dev/mcp`) and connect. You'll be redirected to GitHub OAuth, then the Inspector will list all 30 tools, 7 resources, and 4 prompts.

## Local Development

Create a separate GitHub OAuth App for local dev:
- **Homepage URL**: `http://localhost:8788`
- **Authorization callback URL**: `http://localhost:8788/callback`

Create `.dev.vars`:

```
GITHUB_CLIENT_ID=your_dev_client_id
GITHUB_CLIENT_SECRET=your_dev_client_secret
COOKIE_ENCRYPTION_KEY=any_random_string_for_local_dev
```

Run locally:

```bash
npx wrangler dev
```

Test at `http://localhost:8788/mcp` in the Inspector.

## File Structure

```
src/
├── index.ts              # MyMCP agent + OAuthProvider wiring
├── types.ts              # UserProps interface
├── constants.ts          # GitHub scopes, URLs, metadata
├── logger.ts             # Structured logging utility
├── env.d.ts              # Wrangler secret type augmentation
├── github/
│   ├── handler.ts        # Hono OAuth routes (/authorize, /callback)
│   ├── auth.ts           # GitHub URL builder + token exchange
│   ├── client.ts         # Octokit factory with per-user token
│   └── index.ts          # Barrel exports
├── oauth/
│   ├── errors.ts         # OAuthError classes
│   ├── state.ts          # OAuth state management (KV)
│   ├── csrf.ts           # CSRF token generation/validation
│   ├── cookies.ts        # Approved client cookie handling
│   ├── dialog.ts         # HTML approval dialog renderer
│   ├── sanitize.ts       # HTML/URL sanitization
│   └── index.ts          # Barrel exports
├── tools/
│   ├── index.ts          # registerAllTools dispatcher
│   ├── repos.ts          # Repo tools (list, get, search)
│   ├── issues.ts         # Issue tools (create, update, close, comment)
│   ├── pulls.ts          # PR tools (create, merge, update, comment)
│   ├── user.ts           # Authenticated user tool
│   ├── files.ts          # File read/write tools
│   ├── branches.ts       # Branch tools
│   ├── commits.ts        # Commit tools
│   ├── search.ts         # GitHub search tools
│   └── repo-mgmt.ts      # Repo creation tool
├── resources/
│   ├── index.ts          # registerAllResources dispatcher
│   ├── repo.ts           # Repo + README resources
│   ├── file.ts           # File content resources
│   ├── issue.ts          # Issue resource
│   ├── pull.ts           # PR resource
│   └── user.ts           # User profile resource
└── prompts/
    ├── index.ts          # registerAllPrompts dispatcher
    ├── code-review.ts    # PR code review prompt
    ├── release-notes.ts  # Release notes prompt
    ├── summarize.ts      # Open issues summary prompt
    └── pr-desc.ts        # PR description prompt
```

## Security

- GitHub OAuth secrets stored as Wrangler secrets (encrypted at rest)
- Cookie encryption via `COOKIE_ENCRYPTION_KEY` (Wrangler secret)
- Single-use, time-limited OAuth state tokens
- CSRF protection on approval dialogs
- Per-user token isolation in Durable Objects
- Review [Securing MCP Servers](https://github.com/cloudflare/agents/blob/main/docs/securing-mcp-servers.md) before production use
