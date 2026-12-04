# Haunted Debt Manor — Technical Stack & Constraints

## Frontend (100% Static Client-Side SPA)
- React 18+ with TypeScript (strict mode)
- Tailwind CSS for styling
- Vite as build tool
- HTML/CSS arched room cards + inline SVG graphics (NO 3D libraries)

## State management
- Browser-only: React state + `sessionStorage` for GitHub scan caching
- Zero database, zero backend server, zero required API keys
- In-memory content map for "Edit code" tab in CursePanel

## GitHub integration
- ONE recursive tree API call: `GET /repos/{owner}/{repo}/git/trees/HEAD?recursive=1` (preserving `truncated` flag for D-4)
- Individual file contents fetched from `raw.githubusercontent.com/{owner}/{repo}/HEAD/{filePath}` (not REST API content endpoint)
- `MAX_FILES_TO_FETCH = 25` (strict cap)
- Skipped paths: binaries, lockfiles, `node_modules/`, `dist/`, `build/`, `vendor/`, `*.min.*`
- Whitelisted extensions: `.ts`, `.tsx`, `.js`, `.jsx`, `.py`, `.css`, `.html`, `.json`, `.md`
- Respect unauthenticated rate limits; fall back to cached `sessionStorage` data when available

## Fix Plans & Kiro Handoff (Zero AI / Zero API Key)
- Room-level Oracle generates instant deterministic fix plans (requirements + tasks) locally in the browser, plus deterministic D-3 header-template prepend for in-browser re-scanning
- Pre-scanned sample rooms also display static pre-generated fix specs with clean `suggestedCode`
- **Export to Kiro** (`src/services/kiro-export.ts`) generates a deterministic Markdown brief with conditional D-1–D-4 remediation guidance and sanitized findings bounded by `BEGIN FINDINGS` / `END FINDINGS`, ready to paste into Kiro chat to author `.kiro/specs/debt-cleanup`

## Security
- Repo content treated as untrusted input and never executed in the browser
- All repo-derived strings in Kiro exports are sanitized (newlines, tabs, backticks, and `BEGIN FINDINGS`/`END FINDINGS` markers stripped; comment text truncated to 120 chars)
- All fix-plan and export output rendered strictly as plain text / `<textarea>` / `<pre><code>` — NO `dangerouslySetInnerHTML`

## Pre-scanned samples
- Static JSON in `public/samples/haunted-sample/`
- Zero network calls and zero live AI calls in demo-critical path
- Demonstrates D-1, D-2, D-3, D-4 ("The Cellar"), and the "Load suggested fix" -> "Re-scan this room" resolution path

## Configuration constants
- `LINE_COUNT_THRESHOLD`: 400 (single configurable constant)
- `MAX_FILES_TO_FETCH`: 25
- `GHOST_CAP`: 3 (for D-2)
- `DEFAULT_EXPORT_MAX_ROOMS`: 12 (for Export to Kiro)
- `MAX_COMMENT_TEXT_LENGTH`: 120 (for Export to Kiro sanitization)

## Testing
- Vitest with property-based tests (`fast-check`) for `detector.ts`, plus unit suites for `foundation.ts` (`D-4`) and `kiro-export.ts`
- `npm run build`, `npx tsc --noEmit`, and `npm run test` must pass with zero errors
