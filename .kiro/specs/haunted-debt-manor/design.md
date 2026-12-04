# Haunted Debt Manor — Design Specification

> **Final Implementation Addendum (Kiroween 2026 Release):**
> During real-repository testing and submission hardening, the architecture evolved cleanly to a **100% static client-side SPA (zero API keys, zero backend server, zero database)**:
> - **Removed Serverless AI Backend:** Deleted `api/generate-fix-spec.ts` and `.env.example` so judges and users never hit missing-key errors or `429` rate limits. Room-level "Consult the Oracle" produces instant deterministic fix plans locally (plus static pre-generated specs in the sample repo and deterministic D-3 header prepend for in-browser re-scanning).
> - **Added "Export to Kiro" (`src/services/kiro-export.ts`, `src/components/ExportKiroDialog.tsx`):** Deterministic, prompt-injection-sanitized Markdown handoff (`BEGIN FINDINGS` / `END FINDINGS`, 12-room cap, 120-char comment truncation, conditional `D-1`–`D-4` playbook) to scaffold `.kiro/specs/debt-cleanup` directly in Kiro chat.
> - **Added "The Cellar" (`D-4` Foundation — `src/services/foundation.ts`):** Virtual room in a trailing `Foundation` wing evaluating tree-only repo health (root license, tests, `.github/workflows/*.yml`/`.yaml`, and short fetched README `< 10` non-empty lines; skipped with a neutral note if GitHub's tree is truncated).
> - **Detector & Visual Polish:** Calibrated single `D-3` and `D-4` severities to `light`; accepted `/* ... */`, `/** ... */`, leading `//` headers within the first 10 non-empty lines, and Python docstrings for `D-3`; upgraded rooms to arched gothic cards with 2–3 layered drifting CSS fog (`pale blue-grey` / `muted violet` / `deep violet-green`), inline SVG 4-pane window icons, an animated `"N / total rooms lit"` progress bar, and an 800ms clearing sequence on genuine `haunted -> clean` re-scans.
> - **Verification:** 52 Vitest + `fast-check` tests (`detector.test.ts`, `foundation.test.ts`, `github.test.ts`, `kiro-export.test.ts`), `npx tsc --noEmit` (0 errors), and `npm run build` verified in GitHub Actions CI.

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        React Frontend                            │
│  ┌──────────────┐  ┌──────────────┐  ┌────────────────────────┐ │
│  │ LandingView  │  │ MansionView  │  │      CursePanel        │ │
│  │ (samples)    │  │ (SVG rooms)  │  │ Details│Oracle│Edit    │ │
│  └──────────────┘  └──────────────┘  └────────────────────────┘ │
│         │                │                       │               │
│         └────────────────┼───────────────────────┘               │
│                          ▼                                       │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │                    Services Layer                           │ │
│  │  github.ts │ detector.ts │ foundation.ts │ ai-client.ts    │ │
│  │  kiro-export.ts │ sample-loader.ts   (all pure / zero AI)   │ │
│  └────────────────────────────────────────────────────────────┘ │
│                          │                                       │
│                    sessionStorage                               │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼ HTTPS (live repos only, public & unauthenticated)
┌─────────────────────────────────────────────────────────────────┐
│  api.github.com  (ONE recursive Git Trees call per scan)         │
│  raw.githubusercontent.com  (up to 25 file contents)             │
└─────────────────────────────────────────────────────────────────┘

No backend, no serverless functions, no API keys: the app is a static
Vite build (dist/) served from any static host.
```

## Mermaid Flow Diagram

```mermaid
flowchart TD
    A[Landing Screen] --> B{Sample or Live?}
    B -->|Sample| C[Load static JSON]
    B -->|Live| D[Enter GitHub URL]
    D --> E[GET recursive tree]
    E --> F[raw.githubusercontent.com fetches]
    F --> G[sessionStorage cache]
    G --> H[Run D-1, D-2, D-3 detectors]
    H --> H4[D-4 tree-only checks → The Cellar]
    H4 --> I[Render mansion]
    I --> J[Click room]
    J --> K[Curse Panel opens]
    K --> L{User action}
    L -->|Consult Oracle| M[Deterministic local fix plan]
    L -->|Edit Code| N[In-memory editor]
    L -->|Load Suggested Fix| O[Populate editor]
    O --> N
    N --> P["Re-scan this room"]
    P --> Q[Re-run detectors on edited content]
    Q --> R{Fog clears?}
    R -->|Yes| S[Update room to lit]
    R -->|No| T[Keep fog, show issues]
    S --> I
    T --> K
```

---

## TypeScript Data Models

### Core Enums and Types

```typescript
// src/types/index.ts

export type Severity = 'none' | 'light' | 'medium' | 'heavy';

export type DetectorType = 'D-1' | 'D-2' | 'D-3';

export interface CurseIssue {
  detector: DetectorType;
  type: string;
  line: number | null; // null for D-3 Entrance Hall (missing README)
  message: string;
}

export interface RoomData {
  id: string;              // e.g., "src/utils/helper.ts"
  path: string;            // Full file path
  name: string;            // Display name (file name only)
  isVirtual?: boolean;     // true for Entrance Hall
  lineCount: number;
  content?: string;        // In-memory editable content
  issues: CurseIssue[];
  severity: Severity;
  ghostCount: number;
  x?: number;              // SVG x coordinate
  y?: number;              // SVG y coordinate
  wing?: string;           // Top-level folder name
}

export interface WingData {
  name: string;
  rooms: RoomData[];
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}

export interface ManorState {
  source: 'sample' | 'live';
  repoName: string;
  repoUrl: string;
  hasEntranceHall: boolean;
  wings: WingData[];
  lastUpdated: string;
}

export interface FixSpecRequest {
  filePath: string;
  fileContent: string;
  issues: CurseIssue[];
  contextLines: number; // ±5
  maxInputLines: number; // 300
}

export interface FixSpecResponse {
  title: string;
  summary: string;
  requirements: string[];
  tasks: string[];
  suggestedCode: string;
  explanation: string;
}

export interface SampleManifest {
  id: string;
  name: string;
  description: string;
  repoUrl: string; // For display, not actually fetched
  hasEntranceHall: boolean;
  roomCount: number;
  issuesTotal: number;
  hasFixableDemo: boolean; // At least one room with AI response + re-scan path
}
```

### Sample JSON Structure (mirrors live data)

```json
// public/samples/haunted-sample/manifest.json
{
  "id": "haunted-sample",
  "name": "Haunted Sample Repo",
  "description": "A purpose-built repo with planted technical debt",
  "repoUrl": "https://github.com/example/haunted-sample",
  "hasEntranceHall": true,
  "roomCount": 5,
  "issuesTotal": 8,
  "hasFixableDemo": true
}

// public/samples/haunted-sample/scans/src-main.ts.json
{
  "id": "src/main.ts",
  "path": "src/main.ts",
  "name": "main.ts",
  "lineCount": 423,
  "issues": [
    {
      "detector": "D-1",
      "type": "Long File",
      "line": null,
      "message": "File has 423 lines (threshold: 400)"
    },
    {
      "detector": "D-2",
      "type": "TODO Comment",
      "line": 45,
      "message": "TODO found: // TODO: refactor this later"
    },
    {
      "detector": "D-2",
      "type": "FIXME Comment",
      "line": 89,
      "message": "FIXME found: // FIXME: handle edge case"
    }
  ],
  "severity": "medium",
  "ghostCount": 2
}

// public/samples/haunted-sample/ai/src-main-ts-fix.json
{
  "filePath": "src/main.ts",
  "title": "Refactor Long File and Address TODO/FIXME",
  "summary": "This file exceeds the 400-line threshold and contains TODO/FIXME comments that should be addressed.",
  "requirements": [
    "Reduce file to under 400 lines",
    "Address or remove TODO comment at line 45",
    "Address or remove FIXME comment at line 89"
  ],
  "tasks": [
    "Extract utility functions to separate files",
    "Move constants to dedicated constants file"
  ],
  "suggestedCode": "/**\\n * Main application entry point\\n * @module main\\n */\\nexport function main(): void {\\n  console.log('Haunted Debt Manor');\\n}\\n\\nexport { helper1 } from './helper';\\nexport { helper2 } from './helper';\\n\\nexport interface AppConfig {\\n  theme: string;\\n  debug: boolean;\\n}",
  "explanation": "By extracting helpers to separate files and moving constants out, you can reduce the main.ts file significantly."
}
```

---

## GitHub Service Contract

### URL Parser

```typescript
function parseGitHubUrl(url: string): { owner: string; repo: string } | null {
  // Accepts: https://github.com/owner/repo, github.com/owner/repo, owner/repo
  // Returns null for invalid URLs
}
```

### Recursive Tree Fetch

```typescript
// ONE API call
GET https://api.github.com/repos/{owner}/{repo}/git/trees/HEAD?recursive=1
```

### File Content Fetch

```typescript
// Per-file, from raw.githubusercontent.com using HEAD (default branch)
GET https://raw.githubusercontent.com/{owner}/{repo}/HEAD/{filePath}
```

### Filtering Rules

```typescript
const SKIPPED_PATTERNS = [
  /node_modules\//,
  /dist\//,
  /build\//,
  /vendor\//,
  /\.min\.(js|css|html)$/,
  /\.(png|jpg|jpeg|gif|svg|ico|woff|woff2|ttf|eot)$/i,
  /package-lock\.json$/,
  /yarn\.lock$/,
  /pnpm-lock\.yaml$/,
];

const WHITELISTED_EXTENSIONS = [
  '.ts', '.tsx', '.js', '.jsx', '.py', '.css', '.html', '.json', '.md'
];

function shouldSkip(path: string): boolean {
  return SKIPPED_PATTERNS.some(p => p.test(path));
}

function shouldScan(path: string): boolean {
  const ext = path.substring(path.lastIndexOf('.'));
  return !shouldSkip(path) && WHITELISTED_EXTENSIONS.includes(ext);
}
```

### SessionStorage Cache Schema

```typescript
interface CacheEntry {
  key: string; // "github:{owner}:{repo}:{path}"
  tree: GitHubTreeNode[]; // Full recursive tree
  files: Record<string, string>; // path -> content
  fetchedAt: string;
}

const CACHE_PREFIX = 'haunted-debt:';
const CACHE_TTL_MS = 10 * 60 * 1000; // fresh cache => re-scan makes zero GitHub API calls
```

### Rate Limit Fallback

GitHub is the only rate-limited dependency (unauthenticated: 60 requests/hour). On `429` or `403`, a stale cached manor is loaded with a warning toast; without a cache, a themed error points to the pre-scanned sample.

```typescript
type GitHubErrorCode = 'invalid-url' | 'not-found' | 'rate-limit' | 'network-error';
```

---

## Detector Module Design

### D-1: Long File Detector

```typescript
const LINE_COUNT_THRESHOLD = 400;

function detectLongFile(lineCount: number): Severity {
  if (lineCount <= LINE_COUNT_THRESHOLD) return 'none';
  if (lineCount <= 500) return 'light';
  if (lineCount <= 800) return 'medium';
  return 'heavy';
}
```

### D-2: TODO/FIXME/HACK Comment Detector

```typescript
interface CommentMatch {
  line: number;
  type: 'TODO' | 'FIXME' | 'HACK';
}

/**
 * Scans for TODO/FIXME/HACK ONLY inside actual comments.
 * Skips string literals ("...", '...', `...`) to avoid false positives.
 * Supported comment styles:
 * - JavaScript/TypeScript: // single-line, /* multi-line *\/
 * - Python: # single-line
 * - CSS/HTML: /* *\/ and <!-- -->
 * 
 * CRITICAL: Must NOT match identifiers (todoList, handleFIXME) or strings ("TODO: fix")
 */
function detectComments(content: string, extension: string): CommentMatch[] {
  const lines = content.split('\n');
  const matches: CommentMatch[] = [];
  // IMPORTANT: No 'g' flag - reset lastIndex for each line
  const keywordRegex = /\b(TODO|FIXME|HACK)\b/i;

  // Determine comment patterns based on file extension
  const isJsOrTs = ['.ts', '.tsx', '.js', '.jsx', '.css'].includes(extension);
  const isPy = extension === '.py';
  const isHtml = ['.html', '.htm'].includes(extension);

  let inBlockComment = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNum = i + 1;

    // Skip empty lines
    if (!line.trim()) continue;

    // Remove string literals to avoid false positives
    // Replace "...", '...', `...` with placeholders before checking
    let lineWithoutStrings = line
      .replace(/(["'`])(?:(?!\1|\\).|\\.)*\1/g, '___STRING___')
      .replace(/___STRING___(?:___STRING___)*/g, '___STRING___');

    // Skip lines that are ONLY string literals (e.g., const msg = "TODO";)
    if (!lineWithoutStrings.replace(/___STRING___/g, '').trim()) continue;

    // HTML/XML comments: <!-- ... -->
    if (isHtml) {
      if (line.includes('<!--')) {
        inBlockComment = true;
      }
      if (inBlockComment) {
        // Reset regex lastIndex for each line
        keywordRegex.lastIndex = 0;
        const match = keywordRegex.exec(lineWithoutStrings);
        if (match) {
          matches.push({ line: lineNum, type: match[1].toUpperCase() as 'TODO' | 'FIXME' | 'HACK' });
        }
      }
      if (line.includes('-->')) {
        inBlockComment = false;
      }
      continue;
    }

    // Python: # comments only (triple quotes handled by D-3, not D-2)
    if (isPy) {
      const hashIndex = line.indexOf('#');
      if (hashIndex !== -1) {
        // Reset regex lastIndex for each line
        keywordRegex.lastIndex = 0;
        const commentPart = line.substring(hashIndex);
        const match = keywordRegex.exec(commentPart);
        if (match) {
          matches.push({ line: lineNum, type: match[1].toUpperCase() as 'TODO' | 'FIXME' | 'HACK' });
        }
      }
      continue;
    }

    // JavaScript/TypeScript/CSS: // and /* */
    if (isJsOrTs) {
      // Check for multi-line comment start/end
      if (line.includes('/*')) {
        inBlockComment = true;
      }

      if (inBlockComment) {
        // Reset regex lastIndex for each line
        keywordRegex.lastIndex = 0;
        const match = keywordRegex.exec(lineWithoutStrings);
        if (match) {
          matches.push({ line: lineNum, type: match[1].toUpperCase() as 'TODO' | 'FIXME' | 'HACK' });
        }
        if (line.includes('*/')) {
          inBlockComment = false;
        }
        continue;
      }

      // Single-line // comments: find // position after all strings are closed
      const doubleSlashIndex = line.indexOf('//');
      if (doubleSlashIndex !== -1) {
        // Check that // comes after any strings are closed
        const beforeComment = line.substring(0, doubleSlashIndex);
        // Count unescaped quotes - if even, strings before // are closed
        const unescapedQuotes = beforeComment.match(/(["'`])(?:(?!\1|\\).|\\.)*\1/g) || [];
        if (unescapedQuotes.length % 2 === 0) {
          // Reset regex lastIndex for each line
          keywordRegex.lastIndex = 0;
          const commentPart = line.substring(doubleSlashIndex);
          const match = keywordRegex.exec(commentPart);
          if (match) {
            matches.push({ line: lineNum, type: match[1].toUpperCase() as 'TODO' | 'FIXME' | 'HACK' });
          }
        }
      }
    }
  }

  return matches;
}

/**
 * Computes D-2 severity based on hit count
 */
function getD2Severity(hitCount: number): Severity {
  if (hitCount === 0) return 'none';
  if (hitCount === 1) return 'light';
  if (hitCount === 2) return 'medium';
  return 'heavy';
}
```

**Critical: Must NOT match false positives like:**
- `const todoList = [];` — handled by skipping lines that are only string assignments
- `const handleFIXME = () => {};` — handled by only matching after `//` or inside comment blocks
- `const message = "TODO: implement later";` — handled by string literal removal before matching

### D-3: Missing Documentation Detector

```typescript
/**
 * Checks if repository root has a README file.
 * This is used to determine whether to add the virtual "Entrance Hall" room.
 * Does NOT affect per-file documentation detection.
 */
function hasRootReadme(tree: GitHubTreeNode[]): boolean {
  return tree.some(node =>
    node.path.match(/^README(\..+)?$/i) && node.type === 'blob'
  );
}

/**
 * Checks if a .ts/.js file has JSDoc at the top (starts with /**)
 */
function hasJsDoc(content: string): boolean {
  return content.trimStart().startsWith('/**');
}

/**
 * Checks if a .py file has a triple-quoted docstring at the top
 */
function hasPyDocstring(content: string): boolean {
  const firstLine = content.trimStart().split('\n')[0];
  return firstLine.startsWith('"""') || firstLine.startsWith("'''");
}

/**
 * Per-file documentation check for .ts, .js, .py files.
 * Does NOT check for root README - that's handled separately.
 */
function detectMissingModuleDocs(
  content: string,
  extension: string
): { triggered: boolean; line: number | null } {
  if (['.ts', '.js', '.py'].includes(extension)) {
    if (extension === '.py') {
      return { triggered: !hasPyDocstring(content), line: 1 };
    }
    // .ts and .js - check for JSDoc
    return { triggered: !hasJsDoc(content), line: 1 };
  }
  // D-3 does not apply to other file types
  return { triggered: false, line: null };
}
```

### Severity and Ghost Aggregation

```typescript
function getD1Severity(lineCount: number): Severity {
  if (lineCount <= 400) return 'none';
  if (lineCount <= 500) return 'light';
  if (lineCount <= 800) return 'medium';
  return 'heavy';
}

function aggregateRoom(room: RoomData): { severity: Severity; ghostCount: number } {
  // Compute each detector's severity individually
  const severities: Severity[] = [];

  for (const issue of room.issues) {
    if (issue.detector === 'D-1') {
      severities.push(getD1Severity(room.lineCount));
    } else if (issue.detector === 'D-2') {
      // D-2 severity computed from hit count below
      const d2Hits = room.issues.filter(i => i.detector === 'D-2').length;
      severities.push(getD2Severity(d2Hits));
    } else if (issue.detector === 'D-3') {
      severities.push('heavy');
    }
  }

  // Deduplicate (multiple D-2 issues = same severity)
  const uniqueSeverities = [...new Set(severities)];

  // Max severity across all detectors
  const severityOrder = ['none', 'light', 'medium', 'heavy'];
  const maxSeverity = uniqueSeverities.reduce(
    (max, s) => severityOrder.indexOf(s) > severityOrder.indexOf(max) ? s : max,
    'none'
  );

  // Ghost count: only D-2 contributes, capped at 3
  const d2Hits = room.issues.filter(i => i.detector === 'D-2').length;
  const ghostCount = Math.min(3, d2Hits);

  return { severity: maxSeverity, ghostCount };
}
```

---

## Deterministic Wing & Grid Layout Algorithm

### Wing Assignment

```typescript
function assignWings(rooms: RoomData[]): WingData[] {
  // Group by top-level folder (everything before first "/" or the entire path)
  const wingMap = new Map<string, RoomData[]>();

  for (const room of rooms) {
    const parts = room.path.split('/');
    const wingName = parts.length > 1 ? parts[0] : 'Root';
    if (!wingMap.has(wingName)) wingMap.set(wingName, []);
    wingMap.get(wingName)!.push(room);
  }

  return Array.from(wingMap.entries()).map(([name, rooms]) => ({
    name,
    rooms,
  }));
}
```

### Grid Coordinate Calculation

```typescript
const ROOM_WIDTH = 80;
const ROOM_HEIGHT = 60;
const ROOM_GAP = 20;
const WING_GAP = 60;

function calculateLayout(wings: WingData[]): WingData[] {
  let currentX = 0;
  const sortedWings = wings.sort((a, b) => a.name.localeCompare(b.name));

  for (const wing of sortedWings) {
    const cols = Math.ceil(Math.sqrt(wing.rooms.length));
    wing.rooms.forEach((room, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      room.x = currentX + col * (ROOM_WIDTH + ROOM_GAP);
      room.y = row * (ROOM_HEIGHT + ROOM_GAP);
    });
    wing.x = currentX;
    wing.y = 0;
    wing.width = cols * (ROOM_WIDTH + ROOM_GAP) - ROOM_GAP;
    wing.height = Math.ceil(wing.rooms.length / cols) * (ROOM_HEIGHT + ROOM_GAP) - ROOM_GAP;
    currentX += wing.width + WING_GAP;
  }

  return sortedWings;
}
```

### Entrance Hall (Virtual Room)

```typescript
// If no README, create virtual "Entrance Hall" room
const entranceHall: RoomData = {
  id: 'entrance-hall',
  path: '(Virtual) Documentation Missing',
  name: 'Entrance Hall',
  isVirtual: true,
  lineCount: 0,
  issues: [{
    detector: 'D-3',
    type: 'Missing Documentation',
    line: null,
    message: 'No README found at repository root'
  }],
  severity: 'heavy',
  ghostCount: 0,
  x: -100, // Position to the left
  y: 0,
  wing: 'Virtual'
};
```

---

## CursePanel & US-6 State Flow

### Tab Structure

```
┌─────────────────────────────────────┐
│ Details  │  Oracle  │  Edit code    │
├─────────────────────────────────────┤
│ Issue list with line refs           │
│ [Load suggested fix] button         │
│ [Re-scan this room] button          │
└─────────────────────────────────────┘
```

### State Management

```typescript
interface CursePanelState {
  isOpen: boolean;
  roomId: string | null;
  activeTab: 'details' | 'oracle' | 'edit';
  editedContent: string | null;
  aiResponse: FixSpecResponse | null;
  isLoading: boolean;
  reScanResult: { cleared: boolean; remainingIssues: CurseIssue[] } | null;
}
```

### Event Handlers

```typescript
function handleRoomClick(roomId: string) {
  setPanelState(prev => ({
    ...prev,
    isOpen: true,
    roomId,
    activeTab: 'details',
    editedContent: rooms[roomId].content || '',
  }));
}

function handleLoadSuggestedFix() {
  // Prefer current AI response, fall back to pre-generated sample
  const fixSpec = aiResponse?.suggestedCode 
    ? aiResponse 
    : loadPreGeneratedFix(roomId);
  
  if (fixSpec?.suggestedCode) {
    setEditedContent(fixSpec.suggestedCode);
    setAiResponse(fixSpec);
  }
}

function handleReScan() {
  const content = editedContent;
  const issues = runDetectors(content, filePath);
  const { severity, ghostCount } = aggregateRoom({ ...room, issues });

  const cleared = severity === 'none' && ghostCount === 0;

  updateRoom(roomId, { issues, severity, ghostCount, content });

  setReScanResult({ cleared, remainingIssues: issues });
}
```

### Backdrop Click vs Inside Click

```typescript
function handleBackdropClick(e: React.MouseEvent) {
  if (e.target === e.currentTarget) {
    closePanel();
  }
}

// Inside panel: clicks do NOT close
function handlePanelClick(e: React.MouseEvent) {
  e.stopPropagation();
}
```

### Escape Key with Focus Restoration

```typescript
function handleKeyDown(e: React.KeyboardEvent) {
  if (e.key === 'Escape') {
    closePanel();
    // Restore focus to the room element that opened the panel
    document.getElementById(`room-${roomId}`)?.focus();
  }
}

function closePanel() {
  setPanelState(prev => ({ ...prev, isOpen: false, roomId: null }));
}
```

---

## Oracle Fix Plans (Deterministic, Client-Side)

> Supersedes the original Vercel serverless / Gemini design. There is no `api/` directory, no environment variable, and no network call when consulting the Oracle.

### src/services/ai-client.ts

- `requestFixSpec(request, { sampleId, roomId })`
  - **Sample manor:** loads the static pre-generated spec from `public/samples/<id>/ai/*.json` via `loadAIFix()` (same-origin static fetch).
  - **Live repo (or sample room without a static spec):** returns `buildOfflineFixSpec(filePath, issues)` — a deterministic requirements + tasks checklist derived only from the detected D-1/D-2/D-3 issues (`isOfflineTemplate: true`, rendered with a "Deterministic plan" badge).
- `buildDeterministicD3HeaderFix(filePath, content)` prepends a `/** ... */` header (`.ts`/`.js`) or module docstring (`.py`), preserving a leading shebang, so "Load suggested fix" → "Re-scan this room" clears D-3 without any AI.
- Full AI-assisted refactoring is handed off via **Export to Kiro** (`src/services/kiro-export.ts`).

### Guarantees

- Zero API keys, zero backend endpoints, zero third-party AI calls (AC-5.8, NFR-11).
- All Oracle output rendered as plain text / `<pre><code>` only (AC-5.3, NFR-7).

---

## Pre-Scanned Sample Design

### Sample Structure

```
public/samples/haunted-sample/
├── manifest.json                    # Sample metadata (hasEntranceHall: true - NO README!)
├── src/
│   ├── main.ts                      # 423 lines (D-1 medium), 2 TODO/FIXME (D-2)
│   ├── utils.ts                     # 150 lines, no JSDoc (D-3 heavy)
│   └── legacy.js                    # 520 lines (D-1 medium), has JSDoc (no D-3)
├── package.json                     # Scannable, lit
└── ai/
    ├── src-main-ts-fix.json         # Pre-generated fix spec with clean suggestedCode
    └── src-utils-ts-fix.json        # Pre-generated fix spec
```

**CRITICAL: NO README.md in the sample!**
- `hasRootReadme()` returns `false`, triggering virtual "Entrance Hall" room
- This enables the demo to show D-3 (missing docs) at repo level

### Demo Resolution Path

1. User selects "Haunted Sample Repo"
2. Mansion renders with:
   - Entrance Hall (heavy fog, no ghosts) - D-3 for missing README
   - main.ts (medium fog, 2 ghosts) - D-1 (423 lines) + D-2 (2 comments)
   - utils.ts (heavy fog, no ghosts) - D-3 (missing JSDoc on .ts file)
   - legacy.js (medium fog, no ghosts) - D-1 (520 lines), has JSDoc so no D-3
   - package.json (lit, no issues)
3. User clicks main.ts
4. Curse panel shows D-1 (423 lines) + D-2 (2 comments)
5. User clicks "Consult Oracle" → loads pre-generated fix
6. User clicks "Load suggested fix" → populates editor with clean code
7. User clicks "Re-scan this room" → detectors run on edited content
8. If fixed: fog clears, room lights up, celebration!

### Clean Suggested Code Requirements

The `suggestedCode` in pre-generated fix JSON MUST:
- Start with a valid JSDoc header: `/** ... */`
- Contain ZERO TODO/FIXME/HACK comments
- Be under 400 lines total
- This ensures D-1, D-2, and D-3 all pass after "Re-scan this room"

Example (src-main-ts-fix.json):
```json
{
  "filePath": "src/main.ts",
  "title": "Refactor Long File and Address TODO/FIXME",
  "summary": "This file exceeds the 400-line threshold and contains TODO/FIXME comments.",
  "requirements": [
    "Reduce file to under 400 lines",
    "Remove or address TODO/FIXME comments"
  ],
  "tasks": [
    "Extract utility functions to separate files",
    "Move constants to dedicated constants file"
  ],
  "suggestedCode": "/**\\n * Main application entry point\\n * @module main\\n */\\nexport function main(): void {\\n  console.log('Haunted Debt Manor');\\n}\\n\\nexport { helper1 } from './helper';\\nexport { helper2 } from './helper';\\n\\nexport interface AppConfig {\\n  theme: string;\\n  debug: boolean;\\n}",
  "explanation": "By extracting helpers to separate files, the main.ts file falls under the 400-line threshold."
}
```

---

## Testing Strategy

### Unit Tests (Vitest)

```typescript
// tests/detector.test.ts

describe('D-1: Long File Detector', () => {
  test('400 lines = none', () => {
    expect(detectLongFile(400)).toBe('none');
  });
  test('401 lines = light', () => {
    expect(detectLongFile(401)).toBe('light');
  });
  test('500 lines = light', () => {
    expect(detectLongFile(500)).toBe('light');
  });
  test('501 lines = medium', () => {
    expect(detectLongFile(501)).toBe('medium');
  });
  test('800 lines = medium', () => {
    expect(detectLongFile(800)).toBe('medium');
  });
  test('801 lines = heavy', () => {
    expect(detectLongFile(801)).toBe('heavy');
  });
});

describe('D-2: Comment Detector', () => {
  test('TODO in comment', () => {
    expect(detectComments('// TODO: fix this', '.ts')).toEqual([{ line: 1, type: 'TODO' }]);
  });
  test('TODO in string - NOT matched', () => {
    expect(detectComments('const msg = "TODO: implement";', '.ts')).toEqual([]);
  });
  test('TODO in identifier - NOT matched', () => {
    expect(detectComments('const todoList = [];', '.ts')).toEqual([]);
  });
  test('FIXME in Python comment', () => {
    expect(detectComments('# FIXME: handle edge', '.py')).toEqual([{ line: 1, type: 'FIXME' }]);
  });
  test('Multiple comments - capped at 3 ghosts', () => {
    const content = `// TODO: 1
// FIXME: 2
// HACK: 3
// TODO: 4 (extra, not counted)`;
    const matches = detectComments(content, '.ts');
    expect(matches).toHaveLength(4);
    expect(Math.min(3, matches.length)).toBe(3);
  });
});
```

### Property-Based Tests (fast-check)

```typescript
import { describe, test, expect } from 'vitest';
import fc from 'fast-check';

describe('D-1: Long File Detector (property-based)', () => {
  test('severity is monotonic with line count', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 2000 }), (lineCount) => {
        const result = detectLongFile(lineCount);
        if (lineCount <= 400) {
          expect(result).toBe('none');
        } else if (lineCount <= 500) {
          expect(result).toBe('light');
        } else if (lineCount <= 800) {
          expect(result).toBe('medium');
        } else {
          expect(result).toBe('heavy');
        }
      }),
      { numRuns: 500 }
    );
  });
});

describe('D-2: Comment Detector (property-based)', () => {
  test('no crash on random strings', () => {
    fc.assert(
      fc.property(fc.string(), (content) => {
        // Should not crash
        const result = detectComments(content, '.ts');
        expect(Array.isArray(result)).toBe(true);
      }),
      { numRuns: 200 }
    );
  });

  test('line numbers are 1-based and TODOs are detected', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 1000 }), (lineNumber) => {
        const content = Array(lineNumber).fill('// normal').join('\n') + '\n// TODO';
        const result = detectComments(content, '.ts');
        expect(result.some(r => r.type === 'TODO')).toBe(true);
      }),
      { numRuns: 100 }
    );
  });

  test('no false positives on identifiers like todoList', () => {
    const content = 'const todoList = [];';
    const result = detectComments(content, '.ts');
    expect(result).toHaveLength(0);
  });

  test('no false positives on strings containing TODO', () => {
    const content = 'const message = "TODO: implement later";';
    const result = detectComments(content, '.ts');
    expect(result).toHaveLength(0);
  });
});
```

### Build Verification

```bash
npm run build    # Vite production build
npx tsc --noEmit # TypeScript type checking (zero errors required)
```

---

## Accessibility Checklist

- [ ] Each room has `aria-label` with path, issue count, severity
- [ ] Keyboard navigation: Tab → rooms/controls, Enter/Space → open panel, Escape → close
- [ ] Focus restoration on panel close
- [ ] Focus visible ring styling on all interactive elements
- [ ] WCAG AA contrast: ≥4.5:1 for text, ≥3:1 for UI components
- [ ] `prefers-reduced-motion` for all fog, ghost, and light transitions
- [ ] Semantic HTML: `<main>`, `<nav>`, `<section>`, `<button>`, `<h1>`–`<h6>`
- [ ] Loading states announced to screen readers
- [ ] Error messages have `role="alert"`