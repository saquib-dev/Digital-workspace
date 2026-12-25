# Progress Tracker

Updated in Step 8b after each green work commit (see R7 and `workflow.md` sections 2, 12). Approved task descriptions are **immutable** — never silently reword or delete an uncompleted task.

## Current Phase
- **Phase:** `Phase 1: Context baseline & reliability`
- **Active Feature Plan (`<= 5` tasks):** `Post-install baseline (Phase 2 install approved; Gate G2 "go ahead" on 2026-12-25).`

## Atomic Task Queue
- [x] **Task 1.0:** Install Adaptive Context System v8.0 (STANDARD, `spa-game`) `[verified: npm run lint && npx tsc --noEmit && npm run build -> exit 0 @ no-git-repo]`
- [x] **Task 1.1a:** Initialize git repo and baseline commit (explicit staging, secret + Unicode scan clean) `[verified: npm run lint -> exit 0 @ 7c52b40]`
- [x] **Task 1.1:** Add deterministic test script/runner for `lib/pure-logic.test.ts` and wire into Validate command (TARGET: `package.json`, test config if needed). EARS: When Validate runs, system shall execute pure-logic tests and fail on failing assertions. `[verified: npm run lint && npx tsc --noEmit && npm test && npm run build -> exit 0 @ 20e72c1]`
- [x] **Task 1.2 (Tier 3 per `workflow.md` section 5):** Propose/install developer-approved Layer 1 CI workflow (`npm ci`, lint, tsc, build) and document branch protection; no silent CI/agent-config edits (TARGET: `.github/workflows/ci.yml` after explicit approval). `[verified: npm ci && npm run lint && npx tsc --noEmit && npm test && npm run build -> exit 0 @ b799b87]`
- [x] **Task 1.3 (Tier 3 per `workflow.md` section 5):** Resolve leftover deps (`@google/genai`, `firebase-tools`) after developer decision: remove if unused or document/implement intended scope (TARGET: `package.json`, lockfile via approved package-manager command). `[verified: npm ci && npm run lint && npx tsc --noEmit && npm test && npm run build -> exit 0 @ bd8fec1]`
- [ ] **Task 1.4 (Tier 1):** Refresh `README.md` with real run/validate/storage notes (TARGET: `README.md`).

## Recently Completed
- v8.0 context installed (STANDARD, spa-game, GEMINI stub only); blueprint archived.
- Git initialized and baseline committed (53 tracked files; `.aistudio/` and `tsconfig.tsbuildinfo` intentionally untracked; `.gitignore` unchanged).
- `npm test` wired via native Node TS strip-types; all 18 pure-logic tests pass; Validate now includes `npm test` (D-006).
- Layer 1 CI workflow added (`.github/workflows/ci.yml`, Node 24, `npm ci` + all Validate gates); Tier 3 Independent Review APPROVE (D-007).
- Unused `@google/genai` and `firebase-tools` removed via `npm uninstall`; 573 lock entries dropped; Tier 3 Independent Review APPROVE (D-008).

## Tech Debt & Deferred Refactors
- `eslint.ignoreDuringBuilds: true` in `next.config.ts` (review separately; config change is Tier 3/guarded).
- `bun.lock` still lists the two removed deps (bun CLI unavailable; regenerate with `bun install` when bun is installed; CI uses `npm ci` and is unaffected).
- Hosted branch protection (`validate` required status check) and local hooks not configured; `.aistudio/` and `tsconfig.tsbuildinfo` not gitignored (avoid `git add .`).

## Approved Deviations
- Task 1.0 used no work-commit SHA because workspace was not a git repository at install time.
- Task 1.1a added before Task 1.1 to bootstrap git/history per developer-approved Feature Plan.

## Open Questions and Assumptions
- `[ASSUMED]` Local-only product, global users, personal data stays on-device. Recommended: keep local-only unless scope changes.
- `[ASSUMED]` Next milestone is reliability baseline (tests/CI/docs/deps), not new feature work. Recommended: confirm before Task 1.1.
- `[ASSUMED]` No remote backend/auth/telemetry planned. Recommended: treat any such request as scope/Tier 3 decision.

## Resume State
Branch `chore/test-runner`, work commit bd8fec1 + tracker commit (pending). Gate G2 approved ("go ahead", 2026-12-25); Tasks 1.1a, 1.1, 1.2, and 1.3 (Tier 3, Independent Review APPROVE) complete. Next queued task: Task 1.4 (refresh `README.md`, Tier 1) — requires separate approval; no README edits yet.

## Protection & Auto-Pruning (`<= 8 KiB` STANDARD; `<= 4 KiB` MICRO)
Keep strictly `<= 8 KiB` (~130 lines) in `STANDARD`/`ENTERPRISE` or `<= 4 KiB` (~65 lines) in `MICRO`. Above the cap, move older `Recently Completed` items into `context/archive/history.md`, keeping active sprint state, `Tech Debt`, and `[ASSUMED]` items intact. Never move or delete entries from `decisions.md`.
