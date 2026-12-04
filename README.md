# Haunted Debt Manor

Turn any public GitHub repository's technical debt into a spooky 2D haunted mansion where clearing the fog means cleaning up the code. Built for the **Kiroween 2026 Hackathon Costume Contest**.

## Features

- **Instant Pre-Scanned Demo (`US-2`, `NFR-2`):** Explore a purpose-built sample repository (`haunted-sample`) immediately with zero external network calls and zero live AI calls.
- **Public GitHub Repo Scanning (`US-1`):** Makes **one** recursive GitHub Git Trees API call (`HEAD?recursive=1`) and fetches up to **25** whitelisted source files via `raw.githubusercontent.com/HEAD`, caching results in `sessionStorage` with rate-limit fallback.
- **Zero-AI Static Detectors (`D-1`, `D-2`, `D-3`):**
  - **D-1 (Long File):** `<= 400` lines clean; `401–500` light fog; `501–800` medium fog; `801+` heavy fog.
  - **D-2 (Comment Markers):** Case-insensitive `TODO` / `FIXME` / `HACK` strictly inside comments (`//`, `/* */`, `#`, `<!-- -->`) — ignores identifiers (`todoList`) and string literals; capped at **3 ghosts** per room.
  - **D-3 (Missing Docs):** Missing root `README*` renders a virtual **Entrance Hall** room (`heavy` fog, `line: null`, 0 ghosts); missing top-of-file JSDoc/docstring on `.ts`, `.js`, and `.py` modules triggers `heavy` fog.
- **2D SVG/CSS Mansion (`US-3`):** Folders become architectural wings and files become rooms in a deterministic grid (no 3D libraries, no heavy layout engine).
- **Curse Panel & AI Oracle (`US-4`, `US-5`):** Inspect detected curses with exact line references, consult the Gemini-powered Oracle via a Vercel serverless function (`api/generate-fix-spec.ts`), and view structured JSON fix specs rendered strictly as plain text and code blocks.
- **In-Browser Code Editor & Re-Scan (`US-6`):** Edit file contents in browser memory (or click **Load suggested fix**), then click **Re-scan this room** to run the real TypeScript detectors on that single room and watch the fog clear and lights turn on.
- **Accessibility (`NFR-5`, `NFR-6`, `NFR-8`):** WCAG AA color contrast (`>= 4.5:1`), `aria-label` on every room, keyboard navigation (`Tab`, `Enter`/`Space`, `Escape` with focus restoration), and `prefers-reduced-motion` support.

---

## Quick Start (Local Development)

```bash
npm install
npm run dev
```

### Verification Commands

```bash
npm run test       # Vitest unit & fast-check property-based detector tests
npx tsc --noEmit   # Strict TypeScript check (frontend, tests, and api/)
npm run build      # Vite production bundle
```

---

## 2-Minute Demo Walkthrough

1. Open the app and click **Enter Sample Manor** on **Haunted Sample Repo** (instant load, zero external API calls).
2. Observe the 2D manor: **Entrance Hall** (heavy fog, missing README), `src/main.ts` (medium fog, 2 ghosts), `src/utils.ts` (heavy fog, missing JSDoc), `src/legacy.js` (medium fog, 520 lines), and `package.json` (lit, clean).
3. Click **`src/main.ts`** to open the Curse Panel and inspect its `D-1` (423 lines) and `D-2` (lines 45 & 89) curses.
4. Click **Consult the Oracle** to view the pre-generated structured fix specification (`fix-spec.md` requirements, tasks, and code snippet).
5. Switch to the **Edit code** tab, click **Load suggested fix**, and click **Re-scan this room** — the real TypeScript detectors re-run in-browser, clearing the fog and lighting up `src/main.ts`.

---

## Vercel Deployment & Environment Variables

Copy `.env.example` to `.env.local` for local Vercel CLI testing (`vercel dev`) or configure these environment variables in your Vercel project settings:

| Variable | Required | Default | Description |
|---|---|---|---|
| `GEMINI_API_KEY` | Yes (live AI only) | — | Server-side Google AI Studio Gemini API key. Never exposed to the browser. |
| `GEMINI_MODEL` | No | `gemini-2.0-flash-lite` | Gemini model identifier used by `api/generate-fix-spec.ts`. |
| `AI_MAX_TOKENS` | No | `1024` | Max output tokens requested from Gemini. |

---

## Known Limitations (Honest Disclosure)

- **Best-Effort In-Memory Rate Limiting (`NFR-11`):** `api/generate-fix-spec.ts` enforces daily AI caps (**40 calls/day global**, **5 calls/day per IP**) using **in-memory counters per Vercel serverless instance**. Because this MVP intentionally uses **no KV store, no Redis, and no database**, counters reset on cold starts and are not shared across concurrent serverless instances. Upstream Gemini HTTP `429` responses are also caught and handled with a themed fallback message and static fallback content when available.
- **Public Repositories Only:** Private GitHub repositories and user authentication are out of scope.
- **No Auto-Applying Fixes to GitHub:** Editing and re-scanning run strictly in browser memory. Fetching latest commits from GitHub after external edits is a future stretch goal.

## Security Guarantees

- Repository code is treated strictly as **untrusted data** and is **never executed** in the browser.
- Untrusted code sent to Gemini is wrapped in `<<<UNTRUSTED_REPO_CODE>>> ... <<<END_UNTRUSTED_REPO_CODE>>>` delimiters alongside a strict `systemInstruction` prompt-injection guard.
- All AI output is rendered strictly as **plain text and code blocks** — raw HTML rendering (`dangerouslySetInnerHTML`) is never used.
- `GEMINI_API_KEY` exists solely in the server-side Vercel function environment and is never bundled into the client.
