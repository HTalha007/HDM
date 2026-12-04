# Haunted Debt Manor — Technical Stack & Constraints

## Frontend
- React 18+ with TypeScript
- Tailwind CSS for styling
- Vite as build tool
- SVG/CSS for mansion rendering (NO 3D libraries)

## State management
- Browser-only: sessionStorage for caching
- No database, no backend server
- In-memory content map for "Edit code" tab in CursePanel

## GitHub integration
- ONE recursive tree API call: `GET /repos/{owner}/{repo}/git/trees/HEAD?recursive=1`
- Individual file contents fetched from `raw.githubusercontent.com` (not REST API content endpoint)
- MAX_FILES_TO_FETCH = 25 (strict cap)
- Skipped paths: binaries, lockfiles, node_modules/, dist/, build/, vendor/, *.min.*
- Whitelisted extensions: .ts, .tsx, .js, .jsx, .py, .css, .html, .json, .md
- Respect unauthenticated rate limits
- Cache results in sessionStorage

## AI integration (Vercel serverless function)
- Provider: Google Gemini (AI Studio free tier)
- Function: `api/generate-fix-spec.ts`
- API key: server-side env var only, never exposed to client
- Model: configurable via env var (Flash-Lite default)
- Input: first 300 lines of file + ±5 lines context around flagged lines
- Output: structured JSON via Gemini `responseSchema`
- Rate limits (best-effort, in-memory per instance, no KV/Redis):
  - 40 calls/day global cap
  - 5 calls/day per-IP cap
- On cap/429: themed fallback message + static JSON fallback
- Document rate-limit limitation honestly in README.md

## Security
- Repo content treated as untrusted input
- Never execute repo code in browser
- Guard AI prompts: wrap repo content in `<<<UNTRUSTED_REPO_CODE>>>...<<<END_UNTRUSTED_REPO_CODE>>>` delimiters
- AI output rendered as plain text/code blocks only — NO `dangerouslySetInnerHTML`

## Pre-scanned samples
- Static JSON in `public/samples/haunted-sample/`
- Zero live AI calls in demo-critical path
- Demonstrates D-1, D-2, D-3 and includes "Load suggested fix" -> "Re-scan" resolution path

## Configuration constants
- LINE_COUNT_THRESHOLD: 400 (single configurable constant)
- MAX_FILES_TO_FETCH: 25
- AI_MAX_TOKENS: configurable (small)
- GHOST_CAP: 3 (for D-2)
- CONTEXT_LINES: 5 (lines around flagged lines for AI prompt)
- MAX_AI_INPUT_LINES: 300

## Testing
- Vitest with property-based tests (fast-check) for detector.ts
- D-1 boundaries: 400 vs 401 lines, severity tiers
- D-2: comment-only matching, false-positive prevention (todoList, strings), exact line refs, ghost cap
- `npm run build` and `npx tsc --noEmit` must pass with zero errors