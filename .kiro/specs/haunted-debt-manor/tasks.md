# Haunted Debt Manor — Implementation Tasks

## Day 1: Foundation & Core Services

### 1.1 Project Setup (2h)
- [ ] Initialize Vite + React + TypeScript project
- [ ] Install Tailwind CSS and configure
- [ ] Set up Vitest + fast-check for testing
- [ ] Configure TypeScript (strict mode, paths)
- [ ] Create .env.example with GEMINI_API_KEY, GEMINI_MODEL
- *References: NFR-10*

### 1.2 Shared Types & Constants (1h)
- [ ] Define Severity, DetectorType, CurseIssue, RoomData, WingData, ManorState, FixSpecRequest/Response types
- [ ] Create constants.ts with LINE_COUNT_THRESHOLD=400, MAX_FILES_TO_FETCH=25, etc.
- *References: design.md "TypeScript Data Models"*

### 1.3 GitHub Service (3h)
- [ ] Implement parseGitHubUrl() URL parser
- [ ] Implement fetchRepoTree() with ONE recursive tree API call (AC-1.1)
- [ ] Implement fetchFileContent() from raw.githubusercontent.com with HEAD ref (AC-1.2)
- [ ] Implement shouldSkip() with filtering rules (AC-1.3)
- [ ] Implement shouldScan() with extension whitelist (AC-1.4)
- [ ] Implement sessionStorage caching (AC-1.8)
- [ ] Handle rate limit fallback (AC-1.7)
- *References: AC-1.1, AC-1.2, AC-1.3, AC-1.4, AC-1.7, AC-1.8, tech.md "GitHub integration", design.md "GitHub Service Contract"*

### 1.4 Detector Module (4h)
- [ ] Implement detectLongFile() D-1 detector with severity tiers (D-1)
- [ ] Implement detectComments() D-2 detector with comment-only scanning (D-2)
- [ ] Implement hasRootReadme() for Entrance Hall (D-3)
- [ ] Implement detectMissingModuleDocs() for .ts/.js/.py JSDoc/docstring (D-3)
- [ ] Implement aggregateRoom() with proper severity/ghost aggregation (AC-3.5, AC-3.6)
- [ ] Write Vitest unit tests for D-1 boundaries (400 vs 401 lines) (NFR-9)
- [ ] Write Vitest unit tests for D-2 comment detection, no false positives (NFR-9)
- [ ] Write fast-check property tests for D-1 and D-2 (NFR-9)
- *References: D-1, D-2, D-3, AC-3.5, AC-3.6, NFR-9*

### 1.5 Sample Loader Service (1h)
- [ ] Implement loadSampleManifest() from public/samples/
- [ ] Implement loadRoomScan() and loadAIFix() from static JSON
- *References: AC-2.1, AC-2.2, AC-2.3*

### 1.6 Pre-scanned Sample Data (1h)
- [ ] Create public/samples/haunted-sample/ structure
- [ ] Create manifest.json with hasEntranceHall: true (NO README!)
- [ ] Create room scan JSONs with D-1, D-2, D-3 issues
- [ ] Create ai/ fix JSONs with suggestedCode having JSDoc, no TODO/FIXME/HACK, under 400 lines
- *References: AC-2.4, design.md "Pre-Scanned Sample Design"*

---

## Day 2: UI Components & Mansion Rendering

### 2.1 Layout Algorithm (2h)
- [ ] Implement assignWings() grouping files by top-level folder
- [ ] Implement calculateLayout() deterministic grid (max 25 rooms + optional Entrance Hall)
- *References: AC-3.1, AC-3.2, design.md "Deterministic Wing & Grid Layout Algorithm"*

### 2.2 MansionView & Room Components (4h)
- [ ] Create MansionView.tsx main SVG container
- [ ] Create Room.tsx individual room with SVG shapes
- [ ] Implement room states: lit, light, medium, heavy, selected, hover
- [ ] Implement fog overlay using SVG radialGradient (not CSS)
- [ ] Implement ghost badge with count indicator
- [ ] Implement keyboard navigation: Tab, Enter/Space, Escape (AC-3.9)
- [ ] Add aria-label with path, issue count, severity (AC-3.8)
- *References: AC-3.1, AC-3.2, AC-3.3, AC-3.4, AC-3.7, AC-3.8, AC-3.9, NFR-8, design.md "SVG Room Visual States", design.md "Accessibility Checklist"*

### 2.3 CursePanel Component (3h)
- [ ] Create CursePanel.tsx with 3 tabs: Details, Oracle, Edit code
- [ ] Implement Details tab showing issue list with line refs (AC-4.1, AC-4.2)
- [ ] Handle virtual Entrance Hall with line: null (AC-4.3)
- [ ] Implement panel open/close with room highlight (AC-4.4)
- [ ] Implement backdrop click and Escape close with focus restoration (AC-4.5, AC-4.6)
- [ ] Implement Oracle tab: "Consult the Oracle" button trigger, loading state display
- [ ] Render AI response strictly as plain text and code blocks (NO dangerouslySetInnerHTML) (AC-5.3, NFR-7)
- *References: AC-4.1, AC-4.2, AC-4.3, AC-4.4, AC-4.5, AC-4.6, AC-5.3, NFR-7*

### 2.4 CodeEditor Component (1h)
- [ ] Create simple in-memory textarea editor for Edit code tab
- *References: AC-6.1*

### 2.5 AI Client Service (2h)
- [ ] Implement ai-client.ts calling Vercel serverless function
- [ ] Handle loading states (AC-5.7)
- [ ] Handle rate limit and 429 fallbacks with themed messages (AC-5.5, AC-5.6)
- *References: AC-5.1, AC-5.5, AC-5.6, AC-5.7, design.md "AI Client"*

### 2.6 LandingView Component (1h)
- [ ] Create LandingView.tsx with sample repo cards
- [ ] Implement GitHub public repo URL input field
- [ ] Handle invalid URL / non-existent repo error display (AC-1.6)
- [ ] Display truncation notice when repo has >25 scannable files (AC-1.5)
- *References: AC-1.5, AC-1.6, AC-2.1, AC-2.2*

---

## Day 3: Integration, Serverless, & Polish

### 3.1 Vercel Serverless Function (3h)
- [ ] Create api/generate-fix-spec.ts with @vercel/node
- [ ] Enforce POST method only
- [ ] Implement client IP extraction from x-forwarded-for
- [ ] Implement best-effort in-memory rate limiter (40/day global, 5/day IP)
- [ ] Implement context slicer: first 300 lines + ±5 context around flagged lines
- [ ] Implement Gemini API call with systemInstruction and responseSchema
- [ ] Implement JSON parsing from Gemini response
- [ ] Handle 429 and rate limit fallbacks
- *References: AC-5.1, AC-5.2, AC-5.4, AC-5.5, AC-5.6, AC-5.8, NFR-11, design.md "Vercel Serverless API Specification"*

### 3.2 US-6 Re-scan Flow (2h)
- [ ] Implement "Load suggested fix" button preferring aiResponse first (AC-6.2)
- [ ] Implement "Re-scan this room" running real detectors on edited content (AC-6.3)
- [ ] Implement fog clearing when no issues remain (AC-6.4)
- [ ] Implement message when issues remain (AC-6.5)
- [ ] Implement single-room state update (AC-6.6)
- *References: AC-6.2, AC-6.3, AC-6.4, AC-6.5, AC-6.6*

### 3.3 App Integration (1h)
- [ ] Wire up LandingView → MansionView → CursePanel flow
- [ ] Connect GitHub service and sample loader to state
- *References: All US-1 through US-6*

### 3.4 Accessibility & Polish (2h)
- [ ] Audit WCAG AA contrast ratios (NFR-6)
- [ ] Implement prefers-reduced-motion variants (NFR-5)
- [ ] Add focus-visible styling (NFR-8)
- [ ] Implement tooltips on room hover (AC-3.7)
- [ ] Add themed toast notifications for errors
- *References: NFR-5, NFR-6, NFR-8*

### 3.5 Final Verification (1h)
- [ ] Run npm run build with zero errors (NFR-10)
- [ ] Run npx tsc --noEmit with zero errors (NFR-10)
- [ ] Run Vitest tests, ensure all pass
- [ ] Demo flow verification (2-minute target) (NFR-1)
- [ ] Create README.md honestly documenting best-effort per-instance in-memory rate-limit limitation (NFR-11)
- *References: NFR-1, NFR-10, NFR-11*

---

## Task → Requirement Mapping Matrix

| Task | ACs | D-NFRs |
|------|-----|--------|
| 1.1 Project Setup | — | NFR-10 |
| 1.2 Shared Types | — | — |
| 1.3 GitHub Service | AC-1.1, AC-1.2, AC-1.3, AC-1.4, AC-1.7, AC-1.8 | — |
| 1.4 Detector Module | AC-3.5, AC-3.6 | D-1, D-2, D-3, NFR-9 |
| 1.5 Sample Loader | AC-2.1, AC-2.2, AC-2.3 | — |
| 1.6 Sample Data | AC-2.4 | — |
| 2.1 Layout Algorithm | AC-3.1, AC-3.2 | — |
| 2.2 MansionView | AC-3.3, AC-3.4, AC-3.7, AC-3.8, AC-3.9 | NFR-8 |
| 2.3 CursePanel | AC-4.1, AC-4.2, AC-4.3, AC-4.4, AC-4.5, AC-4.6, AC-5.3 | NFR-7 |
| 2.4 CodeEditor | AC-6.1 | — |
| 2.5 AI Client | AC-5.1, AC-5.5, AC-5.6, AC-5.7 | — |
| 2.6 LandingView | AC-1.5, AC-1.6, AC-2.1, AC-2.2 | — |
| 3.1 Serverless API | AC-5.2, AC-5.4, AC-5.5, AC-5.6, AC-5.8 | NFR-11 |
| 3.2 US-6 Re-scan | AC-6.2, AC-6.3, AC-6.4, AC-6.5, AC-6.6 | — |
| 3.3 App Integration | All US | — |
| 3.4 Accessibility | AC-3.9 | NFR-5, NFR-6, NFR-8 |
| 3.5 Verification | — | NFR-1, NFR-10, NFR-11 |

---

## Daily Checkpoints

### End of Day 1
- [ ] Project builds and tests pass
- [ ] GitHub service fetches and caches repos
- [ ] All three detectors work correctly with tests
- [ ] Sample JSON data is available for UI testing

### End of Day 2
- [ ] Mansion renders with rooms, fog, ghosts
- [ ] Clicking rooms opens Curse panel
- [ ] Sample repos load and render
- [ ] Keyboard navigation works

### End of Day 3 (Feature Complete)
- [ ] AI Oracle calls work with rate limits
- [ ] Re-scan clears fog for fixed rooms
- [ ] Pre-scanned sample demo completes in under 2 minutes
- [ ] All accessibility requirements met
- [ ] Zero TypeScript errors
- [ ] All tests pass
- [ ] README documents rate-limit limitation honestly