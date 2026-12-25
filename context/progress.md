# Progress Tracker

Updated in Step 8b after each green work commit (see R7 and `workflow.md` sections 2, 12). Approved task descriptions are **immutable** — never silently reword or delete an uncompleted task.

## Current Phase
- **Phase:** `Phase 1: Context baseline & reliability`
- **Active Feature Plan (`<= 5` tasks):** `Post-install baseline (Phase 2 install approved; Gate G2 "go ahead" on 2026-12-25).`

## Atomic Task Queue
- [x] **Task 1.0:** Install Adaptive Context System v8.0 (STANDARD, `spa-game`) `[verified: npm run lint && npx tsc --noEmit && npm run build -> exit 0 @ no-git-repo]`
- [ ] **Task 1.1 (NEXT, Tier 2):** Add deterministic test script/runner for `lib/pure-logic.test.ts` and wire into Validate command (TARGET: `package.json`, test config if needed). EARS: When Validate runs, system shall execute pure-logic tests and fail on failing assertions.
- [ ] **Task 1.2 (Tier 2):** Propose/install developer-approved Layer 1 CI workflow (`npm ci`, lint, tsc, build) and document branch protection; no silent CI/agent-config edits (TARGET: `.github/workflows/ci.yml` after explicit approval).
- [ ] **Task 1.3 (Tier 2):** Resolve leftover deps (`@google/genai`, `firebase-tools`) after developer decision: remove if unused or document/implement intended scope (TARGET: `package.json`, lockfile via approved package-manager command).
- [ ] **Task 1.4 (Tier 1):** Refresh `README.md` with real run/validate/storage notes (TARGET: `README.md`).

## Recently Completed
- v8.0 context installed (STANDARD, spa-game, GEMINI stub only); blueprint archived.

## Tech Debt & Deferred Refactors
- No `npm test` script; `lib/pure-logic.test.ts` not wired into validation.
- `eslint.ignoreDuringBuilds: true` in `next.config.ts` (review separately; config change is Tier 3/guarded).
- Possible unused deps: `@google/genai`, `firebase-tools` (confirm before removal).
- No git repo/CI/branch protection detected.

## Approved Deviations
- Task 1.0 used no work-commit SHA because workspace is not a git repository (`[ASSUMED]` git/CI bootstrap is a follow-up decision).

## Open Questions and Assumptions
- `[ASSUMED]` Local-only product, global users, personal data stays on-device. Recommended: keep local-only unless scope changes.
- `[ASSUMED]` Next milestone is reliability baseline (tests/CI/docs/deps), not new feature work. Recommended: confirm before Task 1.1.
- `[ASSUMED]` No remote backend/auth/telemetry planned. Recommended: treat any such request as scope/Tier 3 decision.

## Resume State
No git repo/branch. Gate G2 approved ("go ahead", 2026-12-25). Last validation: `npm run lint && npx tsc --noEmit && npm run build` -> exit 0. Next task: Task 1.1 (add test script/runner for `lib/pure-logic.test.ts`) after unconditional approval/priority confirmation.

## Protection & Auto-Pruning (`<= 8 KiB` STANDARD; `<= 4 KiB` MICRO)
Keep strictly `<= 8 KiB` (~130 lines) in `STANDARD`/`ENTERPRISE` or `<= 4 KiB` (~65 lines) in `MICRO`. Above the cap, move older `Recently Completed` items into `context/archive/history.md`, keeping active sprint state, `Tech Debt`, and `[ASSUMED]` items intact. Never move or delete entries from `decisions.md`.
