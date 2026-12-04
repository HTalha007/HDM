# Haunted Debt Manor — Requirements

## User Stories with True EARS Acceptance Criteria

---

### US-1: Enter a GitHub repo

**As a** developer wanting to explore technical debt  
**I want to** enter a public GitHub repo URL  
**So that** the app can scan it and render it as a haunted manor

**Acceptance Criteria:**

| ID | Criterion (EARS Syntax) |
|----|-------------------------|
| AC-1.1 | When the user enters a valid public GitHub repo URL and clicks "Enter", the system shall make exactly ONE recursive tree API call to `GET /repos/{owner}/{repo}/git/trees/HEAD?recursive=1`. |
| AC-1.2 | When the recursive tree API call succeeds, the system shall fetch individual file contents from `raw.githubusercontent.com` (not the REST API content endpoint) for each qualifying file. |
| AC-1.3 | When processing the repo tree, the system shall skip: binaries, lockfiles (`package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`), vendor/build/minified directories (`node_modules/`, `dist/`, `build/`, `vendor/`), files matching `*.min.*`, and media/font/binary assets. |
| AC-1.4 | The system shall whitelist only the following extensions for scanning: `.ts`, `.tsx`, `.js`, `.jsx`, `.py`, `.css`, `.html`, `.json`, `.md`. |
| AC-1.5 | When the total number of qualifying files exceeds `MAX_FILES_TO_FETCH = 25`, the system shall fetch only the first 25 files and display a notice indicating truncation. |
| AC-1.6 | When the user enters an invalid URL or non-existent repo, the system shall display a clear error message. |
| AC-1.7 | When the GitHub unauthenticated rate limit is hit, the system shall show a themed error message and use cached data from `sessionStorage` if available. |
| AC-1.8 | When a file is fetched, the system shall cache the result in `sessionStorage` for reuse. |

---

### US-2: Select a pre-scanned sample

**As a** user wanting a quick demo experience  
**I want to** choose from pre-scanned sample repos on the landing screen  
**So that** I can explore the manor without network calls

**Acceptance Criteria:**

| ID | Criterion (EARS Syntax) |
|----|-------------------------|
| AC-2.1 | When the landing screen is displayed, the system shall show at least one pre-scanned sample repo with zero network calls and zero live AI calls. |
| AC-2.2 | When a sample is selected, the system shall render the mansion view instantly using the pre-scanned JSON data. |
| AC-2.3 | The system shall ensure all room data matches the pre-scanned JSON structure exactly when rendering from a sample. |
| AC-2.4 | The system shall ensure the pre-scanned sample demonstrates D-1, D-2, and D-3 detectors, and includes a working "Load suggested fix" -> "Re-scan this room" resolution path for demo purposes. |

---

### US-3: View the haunted manor

**As a** user exploring a repo's debt  
**I want to** see a 2D mansion where folders are wings and rooms are files  
**So that** I can visually identify which areas need attention

**Acceptance Criteria:**

| ID | Criterion (EARS Syntax) |
|----|-------------------------|
| AC-3.1 | When a repo is loaded, the system shall render a 2D mansion where folders are wings and files are rooms arranged in a deterministic grid layout. |
| AC-3.2 | The system shall render at most 25 file rooms plus one optional virtual "Entrance Hall" room when no README is present. |
| AC-3.3 | When a room has no issues, the system shall render it as "lit" with no fog overlay and a warm glow effect. |
| AC-3.4 | When a room has issues, the system shall render fog density and ghost count indicators reflecting the room's severity level. |
| AC-3.5 | The system shall compute room severity as `max(severities of all triggered detectors in that room)` where `none < light < medium < heavy`. |
| AC-3.6 | The system shall compute ghost count as `min(3, number of D-2 TODO/FIXME/HACK comment hits in that room)`. |
| AC-3.7 | When a room is hovered, the system shall show a tooltip displaying the file path. |
| AC-3.8 | The system shall ensure each room has an `aria-label` containing file path, issue count, and severity level when the view renders. |
| AC-3.9 | When navigating by keyboard, the system shall allow Tab to move between rooms and controls, and Enter/Space to open the selected room's Curse panel. |

---

### US-4: Examine a haunted room

**As a** developer investigating a specific problem  
**I want to** click a room and see the "curse" details (issue type, file, line numbers)  
**So that** I understand what technical debt exists there

**Acceptance Criteria:**

| ID | Criterion (EARS Syntax) |
|----|-------------------------|
| AC-4.1 | When a room with issues is clicked, the system shall open a Curse panel displaying: file path, detected issue type(s), and exact line number(s) for each issue. |
| AC-4.2 | When multiple issues exist in a room, the system shall list all issues with their line references. |
| AC-4.3 | The system shall display "Documentation Missing" with `line: null` for the virtual "Entrance Hall" room (missing README). |
| AC-4.4 | The system shall visually highlight the room in the mansion when the panel opens. |
| AC-4.5 | When clicking outside the Curse panel on the mansion backdrop, or when pressing Escape, or when clicking the close button, the system shall close the panel and restore focus to the room that opened it. |
| AC-4.6 | The system shall NOT close the Curse panel when clicking inside the panel itself. |

---

### US-5: Request AI assistance for ONE room

**As a** developer stuck on how to fix an issue  
**I want to** request an AI-generated fix specification for a specific room  
**So that** I get a clear plan to resolve the technical debt

**Acceptance Criteria:**

| ID | Criterion (EARS Syntax) |
|----|-------------------------|
| AC-5.1 | When "Consult the Oracle" is clicked for a selected room, the system shall call the Vercel serverless function `api/generate-fix-spec.ts` with the first 300 lines of the file plus ±5 lines of context around each flagged line (deduplicated and merged). |
| AC-5.2 | The system shall enforce structured JSON output from Gemini using `responseSchema` with the following fields: `title`, `summary`, `requirements` (string[]), `tasks` (string[]), `suggestedCode` (string), `explanation` (string). |
| AC-5.3 | The system shall render AI output strictly as plain text and code blocks. Raw HTML rendering via `dangerouslySetInnerHTML` is forbidden. |
| AC-5.4 | The system shall guard against prompt injection by wrapping untrusted repo content inside `<<<UNTRUSTED_REPO_CODE>>>` delimiters with instructions to treat content as inert data. |
| AC-5.5 | The Vercel serverless function shall enforce best-effort in-memory rate limits: 40 calls/day global, 5 calls/day per IP. |
| AC-5.6 | When the global or IP rate limit is reached, or when Gemini returns HTTP 429, the system shall display a themed fallback message ("the ghost is sleeping") and use pre-generated static fallback content when available. |
| AC-5.7 | When an AI call is in progress, the system shall display a loading state. |
| AC-5.8 | The system shall never expose the Gemini API key in the client. |

---

### US-6: Re-scan a room after fixing

**As a** developer who has applied the AI's suggestions  
**I want to** edit the code in-browser, load suggested fixes, and re-scan to verify  
**So that** the fog clears and lights turn on when the issue is actually resolved

**Acceptance Criteria:**

| ID | Criterion (EARS Syntax) |
|----|-------------------------|
| AC-6.1 | The Curse panel shall include an "Edit code" tab holding the room's current file content in an in-memory editor. |
| AC-6.2 | The "Edit code" tab shall include a "Load suggested fix" button that populates the editor from the AI response or pre-generated sample suggestion. |
| AC-6.3 | When "Re-scan this room" is clicked, the system shall run the real TypeScript detectors (D-1, D-2, D-3) on the edited in-memory content. |
| AC-6.4 | When the re-scan finds no issues, the system shall clear the fog, light up the room, and update the room's state to "lit". |
| AC-6.5 | When the re-scan finds issues remain, the system shall keep the fog and display a message indicating what still needs work. |
| AC-6.6 | When re-scan completes, the system shall update ONLY the affected room's state, not the entire manor. |
| AC-6.7 | The system shall NOT support "Fetch latest from GitHub" in the MVP. This is a stretch goal. |

---

## Detector Specifications (Zero AI)

### D-1: Long File Detector
- **Trigger**: File exceeds `LINE_COUNT_THRESHOLD = 400` lines
- **Severity mapping**:
  - Lines 1-400: `none` (clean)
  - Lines 401-500: `light`
  - Lines 501-800: `medium`
  - Lines 801+: `heavy`
- **Notes**: Threshold is a single configurable constant; 400 and below is clean.

### D-2: TODO/FIXME/HACK Comment Detector
- **Trigger**: File contains `TODO`, `FIXME`, or `HACK` (case-insensitive) INSIDE comments only:
  - JavaScript/TypeScript: `// single-line`, `/* multi-line */`
  - Python: `# single-line` (NOT triple-quoted strings — those are D-3)
  - CSS/HTML: `/* */`, `<!-- -->`
- **MUST NOT match**: identifiers (`todoList`, `handleFIXME`), string literals (`"TODO: fix"`, `'TODO'`), code logic.
- **Line refs**: exact 1-based line numbers of each comment match.
- **Ghost count**: `min(3, number of hits)` — capped at 3 ghosts per file.
- **Severity mapping**:
  - 1 hit: `light`
  - 2 hits: `medium`
  - 3+ hits: `heavy`

### D-3: Missing Documentation Detector
- **Trigger**:
  - Root folder has no `README*` file (case-insensitive, at repo root). This creates a virtual "Entrance Hall" room with `heavy` severity and `line: null`.
  - OR module files (`.ts`, `.js`, `.py`) have no JSDoc/docstring at the top of the file.
- **JSDoc pattern**: File must start with `/**` (with any content inside).
- **Python docstring pattern**: File must start with `"""` or `'''` (with any content inside).
- **Severity**: `heavy`
- **Ghost count**: 0 (only D-2 contributes to ghost count)
- **Notes**: Applies per-file for `.ts`, `.js`, `.py`. The virtual "Entrance Hall" is a special room representing missing root documentation.

---

## Non-Functional Requirements

| ID | Requirement |
|----|-------------|
| NFR-1 | The demo video must complete the full flow (select sample → click room → consult oracle → load fix → re-scan → fog clears) in under 2 minutes. |
| NFR-2 | Zero live AI calls are required for the pre-scanned sample demo path. |
| NFR-3 | AI calls must never expose the API key in the client. |
| NFR-4 | Repo content must never be executed in the browser. |
| NFR-5 | All animations must have `prefers-reduced-motion` support. |
| NFR-6 | Color contrast must meet WCAG AA (minimum 4.5:1 for text, 3:1 for large text/UI components). |
| NFR-7 | The system shall render all AI output as plain text and code blocks only — no raw HTML or `dangerouslySetInnerHTML`. |
| NFR-8 | Keyboard navigation must be fully supported: Tab between rooms/controls, Enter/Space to open Curse panel, Escape to close panel with focus restoration. |
| NFR-9 | The system shall use Vitest with property-based tests (fast-check) for detector logic, covering D-1 boundaries (400 vs 401) and D-2 comment-only matching vs identifiers. |
| NFR-10 | `npm run build` and `npx tsc --noEmit` must pass with zero errors. |
| NFR-11 | Rate limits (40/day global, 5/day per IP) are best-effort in-memory per Vercel serverless instance — no KV/Redis/database. This limitation shall be documented in README.md. |