# Haunted Debt Manor

Turn any public GitHub repository's technical debt into a spooky 2D haunted mansion where clearing the fog means cleaning up the code — then hand off remaining findings straight into **Kiro** to build a cleanup spec. Built for the **Kiroween 2026 Hackathon Costume Contest**.

**100% static client-side app — zero API keys, zero backend server, zero database.**

## Features

- **Instant Pre-Scanned Demo (`US-2`):** Explore a purpose-built sample repository (`haunted-sample`) immediately with zero external network calls.
- **Public GitHub Repo Scanning (`US-1`):** Makes **one** recursive GitHub Git Trees API call (`HEAD?recursive=1`) and fetches up to **25** whitelisted files via `raw.githubusercontent.com/HEAD` (root README first, then source code, then `.md`/`.json`), caching results in `sessionStorage` — re-scanning the same repo within 10 minutes makes **zero** GitHub API calls, and an older cache is used as a fallback when rate-limited.
- **Zero-AI Static Detectors (`D-1`–`D-4`):**
  - **D-1 (Long File, source-code files only — not `.md`/`.json`):** `<= 400` lines clean; `401–500` light fog; `501–800` medium fog; `801+` heavy fog.
  - **D-2 (Comment Markers):** Case-insensitive `TODO` / `FIXME` / `HACK` strictly inside comments (`//`, `/* */`, `#`, `<!-- -->`) — ignores identifiers (`todoList`) and string literals; capped at **3 ghosts** per room.
  - **D-3 (Missing Docs):** Missing root `README*` renders a virtual **Entrance Hall** room (`light` fog, `line: null`, 0 ghosts); missing leading header comment (`/*`, `/**`, leading `//` within first 10 non-empty lines, or Python module docstring) on `.ts`, `.js`, and `.py` files triggers `light` fog.
  - **D-4 (Foundation — "The Cellar"):** Pure tree-only checks for missing root license (`LICENSE*`/`COPYING`), missing test files/directories, missing `.github/workflows/*.yml`/`.yaml` CI, and very short already-fetched READMEs (`< 10` non-empty lines) — automatically skipped with a neutral note if the GitHub tree is truncated.
- **Atmospheric 2D Mansion (`US-3`):** Arched gothic room cards grouped by top-level folder wings, multi-layer drifting CSS fog (pale blue-grey / muted violet / deep violet-green), inline SVG 4-pane window icons, and an animated `"N / total rooms lit"` progress bar.
- **In-Browser Code Editor, Clearing Moment & Deterministic Fix Plans (`US-4`–`US-6`):** Inspect curses, generate an instant local fix plan with zero API keys, edit code in browser memory (including deterministic D-3 header prepend or sample fixes), and click **Re-scan this room** to watch the fog fade, ghosts float away, and window lights warm up.
- **Export to Kiro:** One-click accessible dialog generating a prompt-injection-safe Markdown brief (with conditional D-1–D-4 remediation guidance and sanitized findings isolated between `BEGIN FINDINGS` and `END FINDINGS`) ready to paste into Kiro chat or download as `.md` to create `.kiro/specs/debt-cleanup`.
- **Procedural Sound Effects:** The clearing moment has its own sound: a rising whoosh, a ghostly "boo", a warm candle chime as the room lights up, and a whoosh as the ghost flees to the moon. Everything is synthesized live with the Web Audio API, so there are no audio files and no third-party assets. Sound is on by default and plays only after a click; the speaker button in the header mutes it (remembered in `localStorage`).
- **Accessibility:** WCAG AA contrast (`>= 4.5:1`), `aria-label` on every room, keyboard navigation (`Tab`, `Enter`/`Space`, `Escape` with focus restoration), focus-trapped Export dialog, and `prefers-reduced-motion` support.

---

## Quick Start (Local Development)

```bash
npm install
npm run dev
```

### Verification Commands

```bash
npm run test       # Vitest unit & fast-check property tests (D-1..D-4 + Export to Kiro)
npx tsc --noEmit   # Strict TypeScript check
npm run build      # Vite static production bundle
```

---

## 2-Minute Demo Walkthrough

1. Open the app and click **Enter Sample Manor** on **Haunted Sample Repo** (instant load, zero network calls).
2. Observe the manor wings (`Entrance`, `Root`, `src`, `Foundation → The Cellar`) and the top `"1 / 6 rooms lit"` progress bar.
3. Click **`src/main.ts`**, inspect its curses (`D-1` 423 lines + `D-2` lines 45 & 89), and view the fix plan under **Oracle**.
4. Switch to **Edit code**, click **Load suggested fix**, and click **Re-scan this room** — real TypeScript detectors re-run in-browser, playing the 800ms clearing sequence (fog fades, ghosts float upward, window pulses warm yellow, progress bar advances to `2 / 6 rooms lit`).
5. Click **Export to Kiro** in the header (notice `src/main.ts` is now excluded), copy the sanitized Markdown brief with D-1–D-4 guidance, and paste it into Kiro chat to scaffold `.kiro/specs/debt-cleanup`.

---

## Deployment

Because Haunted Debt Manor is a **100% static client-side application** with **no environment variables or API keys**, build and deploy `dist/` to any static host (Vercel, Netlify, Cloudflare Pages, or GitHub Pages):

```bash
npm run build
```

## Security Guarantees

- Repository code is treated strictly as **untrusted data** and is **never executed** in the browser.
- Every repo-derived string in **Export to Kiro** is sanitized (newlines, tabs, backticks, and `BEGIN FINDINGS`/`END FINDINGS` markers stripped; comment text truncated to 120 characters).
- All fix plans and exports render strictly as plain text / `<textarea>` / `<pre><code>` — `dangerouslySetInnerHTML` is never used.
- No API keys or secrets exist anywhere in the client or deployment configuration.
