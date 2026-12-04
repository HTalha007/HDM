# Haunted Debt Manor — Folder Structure

```
haunted-debt-manor/
├── public/
│   └── samples/              # Pre-scanned repo data (static JSON)
│       └── haunted-sample/
│           ├── manifest.json # Sample metadata (hasEntranceHall: true - NO README!)
│           ├── src/
│           │   ├── main.ts   # 423 lines, 2 TODO/FIXME comments
│           │   ├── utils.ts  # 150 lines, no JSDoc
│           │   └── legacy.js # 520 lines, has JSDoc
│           └── ai/
│               ├── src-main-ts-fix.json    # Pre-generated fix with clean suggestedCode
│               └── src-utils-ts-fix.json   # Pre-generated fix
├── src/
│   ├── components/
│   │   ├── LandingView.tsx          # Landing screen with sample repos
│   │   ├── manor/
│   │   │   ├── MansionView.tsx      # 2D SVG mansion with deterministic wing/grid layout
│   │   │   ├── Room.tsx             # Individual room SVG component
│   │   │   └── FogOverlay.tsx       # CSS fog effects
│   │   ├── ui/
│   │   │   ├── Button.tsx
│   │   │   ├── Toast.tsx
│   │   │   └── Tooltip.tsx
│   │   ├── CursePanel.tsx           # "Curse" details + Oracle + "Edit code" tab
│   │   └── CodeEditor.tsx           # Simple in-memory editor for US-6
│   ├── services/
│   │   ├── github.ts                # GitHub API client (1 tree call + raw.githubusercontent.com)
│   │   ├── detector.ts              # TypeScript detectors (D-1, D-2, D-3, zero AI)
│   │   ├── foundation.ts            # D-4 repo-level foundation detector ("The Cellar", zero AI)
│   │   ├── kiro-export.ts           # Deterministic "Export to Kiro" Markdown builder
│   │   ├── ai-client.ts             # Serverless function interface + Offline Oracle template
│   │   └── sample-loader.ts         # Loads pre-scanned samples
│   ├── types/
│   │   └── index.ts                 # Shared TypeScript types (Severity, RoomData, etc.)
│   ├── hooks/
│   │   ├── useManor.ts              # Mansion state management
│   │   └── useAI.ts                 # AI call orchestration with rate-limit handling
│   ├── utils/
│   │   ├── constants.ts             # Configuration constants (LINE_COUNT_THRESHOLD = 400, etc.)
│   │   ├── formatters.ts
│   │   └── layout.ts                # Deterministic wing/grid layout algorithm
│   ├── App.tsx
│   └── main.tsx
├── api/                             # Vercel serverless function (NO other backend)
│   └── generate-fix-spec.ts         # Gemini API call + best-effort in-memory rate limits
├── .env.example                     # Environment variables template (GEMINI_API_KEY, GEMINI_MODEL)
├── tailwind.config.js
├── tsconfig.json
├── vite.config.ts
├── vitest.config.ts                 # Vitest + fast-check for detector property tests
└── README.md                        # Documents rate-limit best-effort limitation
```

## Key architectural decisions
- **Mansion as data**: Room positions computed deterministically by folder grouping (wings) + grid (max 25 rooms + optional Entrance Hall)
- **No separate layout engine**: deterministic algorithm in `utils/layout.ts`
- **Detector pattern**: Pure TypeScript functions in `services/detector.ts`, tested with Vitest + fast-check
- **AI interface**: Single function with provider swap capability, output via `responseSchema` for structured JSON
- **Static samples**: Mirror live data structure for drop-in fallback
- **In-browser editing**: "Edit code" tab uses in-memory content map, no GitHub write access
- **Rate limits**: Best-effort in-memory per Vercel instance, documented honestly in README
- **Sample data**: No README.md in sample, ensuring Entrance Hall appears; suggestedCode includes JSDoc, no TODO/FIXME/HACK, under 400 lines

## Severity Calibration (Single Source of Truth: `src/services/detector.ts` & `src/services/foundation.ts`)
| Detector | Trigger | Severity Mapping | Ghosts |
|---|---|---|---|
| **D-1 (Long File)** | `> 400` lines | `<= 400`: `none` · `401–500`: `light` · `501–800`: `medium` · `801+`: `heavy` | 0 |
| **D-2 (TODO/FIXME/HACK)** | Comments only (`//`, `/* */`, `#`, `<!-- -->`) | `0`: `none` · `1`: `light` · `2`: `medium` · `3+`: `heavy` | `min(3, hits)` |
| **D-3 (Missing Docs)** | Missing root README or missing leading header on `.ts`/`.js`/`.py` (`/*`, `/**`, leading `//` in first 10 non-empty lines, or Python docstring) | `light` (never `heavy` on its own) | 0 |
| **D-4 (Foundation / The Cellar)** | Tree-only heuristics (ignoring `node_modules`, `dist`, `build`, `vendor`, `.git`, etc.; skipped with neutral note if tree truncated): missing root `LICENSE`/`LICENSE.md`/`LICENSE.txt`/`COPYING`; no test dirs (`test`/`tests`/`__tests__`/`spec`) or test files (`*.test.*`, `*.spec.*`, `*_test.py`, `test_*.py`); no `.github/workflows/*.yml`/`.yaml`; very short fetched README (`< 10` non-empty lines) | `light` per finding (`none` when all pass) | 0 |
| **Room Overall** | All triggered issues in room | `max(detector severities)` | `min(3, D-2 hits)` |