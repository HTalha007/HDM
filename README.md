<p align="center">
  <img src="docs/assets/cover.jpg" alt="Haunted Debt Manor — Moonlit Gothic Cover" width="760" />
</p>

<h1 align="center">Haunted Debt Manor</h1>

<p align="center">
  <strong>Turn any public GitHub repository's technical debt into a moonlit 2D haunted mansion.</strong><br/>
  Inspect curses, banish ghosts in-browser to light up rooms, and export sanitized cleanup specs straight into <strong>Kiro</strong>.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Kiroween%202026-Costume%20Contest-D4A84B?style=for-the-badge" alt="Kiroween 2026 Costume Contest" />
  <img src="https://img.shields.io/badge/100%25%20Static-Zero%20API%20Keys-7CB87C?style=for-the-badge" alt="100% Static Zero API Keys" />
  <img src="https://img.shields.io/badge/Tests-57%20Passing%20(Vitest%20%2B%20PBT)-6C6684?style=for-the-badge" alt="57 Passing Tests" />
  <img src="https://img.shields.io/badge/React%20%7C%20TypeScript%20%7C%20Vite-18181B?style=for-the-badge&logo=vite&logoColor=F5CC6A" alt="React TypeScript Vite" />
  <img src="https://img.shields.io/badge/License-MIT-3B4659?style=for-the-badge" alt="MIT License" />
</p>

---

## The Clearing Moment in Action

<p align="center">
  <img src="docs/assets/clearing-demo.jpg" alt="Haunted Debt Manor — Clearing src/main.ts as ghosts flee toward the moon" width="840" />
</p>

<p align="center">
  <em>Editing <code>src/main.ts</code> in-browser and clicking <strong>Re-scan this room</strong>: fog lifts, ghosts bolt toward the moon, procedural Web Audio SFX plays, and the arched window warms with golden candlelight.</em>
</p>

> [!TIP]
> **Zero setup, zero API keys, zero backend.** Open the app and click **Enter Sample Manor** for an instant zero-network demo, or paste any public `github.com/owner/repo` URL.

---

## How It Works

```mermaid
flowchart LR
    A["Public GitHub Repo<br/>or Pre-scanned Sample"] --> B["1 GitHub Trees API Call<br/>+ raw.githubusercontent.com"]
    B --> C["Zero-AI Detectors<br/>D-1 · D-2 · D-3 · D-4"]
    C --> D["Moonlit Manor UI<br/>Arched Windows · Fog · Ghosts"]
    D --> E["Edit Code & Re-scan<br/>Ghosts Flee · Candle Lights"]
    E --> F["Export to Kiro<br/>.kiro/specs/debt-cleanup"]
```

---

## Zero-AI Static Detectors (`D-1`–`D-4`)

| Detector | What It Checks | Severity Calibration | Ghosts |
|---|---|---|---|
| **D-1 · Long File** | Source files over `400` lines (excludes `.md`/`.json`) | `401–500` Light · `501–800` Medium · `801+` Heavy | `0` |
| **D-2 · Comment Markers** | `TODO` / `FIXME` / `HACK` strictly inside comments (`//`, `/* */`, `#`, `<!-- -->`) — ignores strings, URLs & identifiers | `1` Light · `2` Medium · `3+` Heavy | `min(3, hits)` 👻 |
| **D-3 · Missing Docs** | Missing root `README*` (**Entrance Hall**) or missing leading header comment on `.ts`, `.js`, `.py` | Light fog | `0` |
| **D-4 · Foundation** | Virtual **The Cellar** room (tree-only, zero extra fetches): missing root license, tests, `.github/workflows/*.yml`, or `<10`-line README | Light fog *(or neutral note if tree truncated)* | `0` |

---

## Key Features

- **Moonlit Gothic Architecture (`US-3`):** Symmetrical stone manor with twin towers, moonlit night sky, folder-based wings, multi-layer drifting CSS fog, arched mullioned windows, and an animated `"N / total rooms lit"` counter & progress bar.
- **Instant Pre-Scanned Demo (`US-2`):** Purpose-built `haunted-sample` repository loads with zero external network calls.
- **Rate-Limit-Friendly GitHub Scanning (`US-1`):** Uses **one** recursive GitHub Trees API call (`HEAD?recursive=1`) + `raw.githubusercontent.com/HEAD` for up to 25 whitelisted files, cached in `sessionStorage` with stale-cache rate-limit fallback.
- **In-Browser Editor & Local Oracle (`US-4`–`US-6`):** Inspect curses, generate deterministic local fix plans (zero API keys), load suggested fixes, and re-scan in-memory to trigger the ghost-to-moon clearing sequence.
- **Procedural Web Audio SFX:** Live-synthesized whoosh, ghostly "boo", and warm candle chime using the Web Audio API (no external audio files; mute toggle in header persisted in `localStorage`).
- **Prompt-Injection-Safe Export to Kiro:** Accessible modal generating sanitized Markdown isolated between `BEGIN FINDINGS` and `END FINDINGS` (excluding already-cleared rooms) ready for `.kiro/specs/debt-cleanup`.
- **Accessibility First:** WCAG AA contrast (`>= 4.5:1`), full keyboard navigation (`Tab`, `Enter`/`Space`, `Escape` focus restore), focus-trapped dialogs, and full `prefers-reduced-motion` support.

---

## Built with Kiro

| Kiro Capability | Location in Repo | Role |
|---|---|---|
| **Specs** | [`.kiro/specs/haunted-debt-manor/`](.kiro/specs/haunted-debt-manor/) | EARS `requirements.md`, `design.md`, and `tasks.md` |
| **Steering** | [`.kiro/steering/`](.kiro/steering/) | `product.md`, `tech.md`, `structure.md` (detector calibration), `design.md` |
| **Agent Hooks** | [`.kiro/hooks/test-detectors-on-save.json`](.kiro/hooks/test-detectors-on-save.json) | Auto-runs Vitest when `src/services/detector.ts` is saved |
| **MCP** | [`.kiro/settings/mcp.json`](.kiro/settings/mcp.json) | Live verification tooling during development |
| **PBT + Unit Tests** | [`tests/`](tests/) | **57 passing Vitest tests** including `fast-check` property-based tests |

---

## Quick Start

```bash
npm install
npm run dev
```

### Verification Commands

```bash
npm run typecheck   # Strict TypeScript check (tsc --noEmit)
npm run test        # 57 Vitest unit & fast-check property tests
npm run build       # Static production bundle (dist/)
```

---

## 2-Minute Demo Walkthrough

1. Click **Enter Sample Manor** on **Haunted Sample Repo** (instant load, `0` external network calls).
2. Explore the wings (`Entrance`, `Root`, `src`, `Foundation → The Cellar`) and the top `1 / 6 rooms lit` plaque.
3. Open **`src/main.ts`**, inspect `D-1` (423 lines) + `D-2` (lines 45 & 89), and check the deterministic **Oracle** plan.
4. Switch to **Edit code** → **Load suggested fix** → **Re-scan this room** — watch the fog clear, ghosts bolt to the moon, and the counter roll to `2 / 6 rooms lit`.
5. Click **Export to Kiro** (notice `src/main.ts` is excluded) to copy or download the sanitized `.md` brief for `.kiro/specs/debt-cleanup`.

---

## Static Deployment & Security

> [!NOTE]
> Haunted Debt Manor is a **100% static client-side SPA** requiring **zero environment variables**. Deploy `dist/` directly to Vercel, Netlify, Cloudflare Pages, or GitHub Pages via `npm run build`.

- Repository code is treated strictly as **untrusted data** and is **never executed**.
- All **Export to Kiro** output is sanitized (strips newlines, tabs, backticks, and `BEGIN FINDINGS`/`END FINDINGS`; truncates comments to 120 chars).
- Zero `dangerouslySetInnerHTML`, zero `eval`/`new Function`, and zero API keys anywhere in `src/` or `dist/`.
