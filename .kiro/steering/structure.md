# Haunted Debt Manor — Folder Structure

```
haunted-debt-manor/
├── public/
│   ├── favicon.svg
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
│   │   ├── CursePanel.tsx           # "Curse" details + Deterministic Oracle + "Edit code" tab
│   │   ├── ExportKiroDialog.tsx     # Accessible modal dialog for "Export to Kiro"
│   │   └── CodeEditor.tsx           # Simple in-memory editor for US-6
│   ├── services/
│   │   ├── github.ts                # GitHub API client (1 tree call + raw.githubusercontent.com)
│   │   ├── detector.ts              # TypeScript detectors (D-1, D-2, D-3, zero AI)
│   │   ├── foundation.ts            # D-4 repo-level foundation detector ("The Cellar", zero AI)
│   │   ├── kiro-export.ts           # Deterministic "Export to Kiro" Markdown builder (4-metric playbook)
│   │   ├── ai-client.ts             # Deterministic local fix-plan builder + sample fix loader (zero API key)
│   │   └── sample-loader.ts         # Loads pre-scanned samples
│   ├── types/
│   │   └── index.ts                 # Shared TypeScript types (Severity, RoomData, etc.)
│   ├── hooks/
│   │   ├── useManor.ts              # Mansion state management
│   │   └── useAI.ts                 # Fix-plan orchestration
│   ├── utils/
│   │   ├── constants.ts             # Configuration constants (LINE_COUNT_THRESHOLD = 400, etc.)
│   │   ├── formatters.ts
│   │   └── layout.ts                # Deterministic wing/grid layout algorithm
│   ├── App.tsx
│   └── main.tsx
├── tests/                           # Vitest + fast-check test suites
│   ├── detector.test.ts
│   ├── foundation.test.ts
│   ├── github.test.ts
│   └── kiro-export.test.ts
├── tailwind.config.js
├── tsconfig.json
├── vite.config.ts
├── vitest.config.ts
└── README.md
```

## Key architectural decisions
- **100% static client-side SPA**: Zero backend server, zero database, zero API keys required — deploys cleanly to any static host
- **Mansion as data**: Deterministic folder wings (`Entrance`, code wings, `Foundation`) with arched room cards and multi-layer CSS fog
- **Detector pattern**: Pure TypeScript functions in `services/detector.ts` (`D-1`–`D-3`) and `services/foundation.ts` (`D-4`), tested with Vitest + `fast-check`
- **Kiro-native handoff**: `Export to Kiro` produces a sanitized, delimiter-isolated Markdown brief with conditional D-1–D-4 guidance for `.kiro/specs/debt-cleanup`
- **Static samples**: Mirror live data structure for instant zero-network demo
- **In-browser editing**: "Edit code" tab uses an in-memory content map with real detector re-scans, no GitHub write access
- **Sample data**: No README.md in sample, ensuring Entrance Hall appears; `The Cellar` computed from sample file paths; `suggestedCode` includes JSDoc, no TODO/FIXME/HACK, under 400 lines

## Severity Calibration (Single Source of Truth: `src/services/detector.ts` & `src/services/foundation.ts`)
| Detector | Trigger | Severity Mapping | Ghosts |
|---|---|---|---|
| **D-1 (Long File)** | `> 400` lines | `<= 400`: `none` · `401–500`: `light` · `501–800`: `medium` · `801+`: `heavy` | 0 |
| **D-2 (TODO/FIXME/HACK)** | Comments only (`//`, `/* */`, `#`, `<!-- -->`) | `0`: `none` · `1`: `light` · `2`: `medium` · `3+`: `heavy` | `min(3, hits)` |
| **D-3 (Missing Docs)** | Missing root README or missing leading header on `.ts`/`.js`/`.py` (`/*`, `/**`, leading `//` in first 10 non-empty lines, or Python docstring) | `light` (never `heavy` on its own) | 0 |
| **D-4 (Foundation / The Cellar)** | Tree-only heuristics (ignoring `node_modules`, `dist`, `build`, `vendor`, `.git`, etc.; skipped with neutral note if tree truncated): missing root `LICENSE`/`LICENSE.md`/`LICENSE.txt`/`COPYING`; no test dirs (`test`/`tests`/`__tests__`/`spec`) or test files (`*.test.*`, `*.spec.*`, `*_test.py`, `test_*.py`); no `.github/workflows/*.yml`/`.yaml`; very short fetched README (`< 10` non-empty lines) | `light` per finding (`none` when all pass) | 0 |
| **Room Overall** | All triggered issues in room | `max(detector severities)` | `min(3, D-2 hits)` |