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
- [x] **Task 1.5 (Tier 1):** Mobile header + More actions overflow menu below 1024px (TARGET: `components/AppShell.tsx`). EARS: at 360/768px Menu/title/Data & Backups visible with no h-scroll/overlap; moved controls reachable by touch/keyboard via overflow; desktop unchanged. `[verified: npm run lint && npx tsc --noEmit && npm test && npm run build -> exit 0 @ 5b1e4e3; browser 360/768/1024/1280px check passed]`
- [x] **Task 1.6 (Tier 1):** Touch targets for header/menu/task-row actions below 1024px (no refactor/extraction) (TARGET: `components/AppShell.tsx`, `components/TasksView.tsx`). EARS: primary controls ~44x44px (min 40px, no overlap) at 360/768px; row actions wrap without page h-scroll; desktop unchanged. `[verified: npm run lint && npx tsc --noEmit && npm test && npm run build -> exit 0 @ 28018d3; browser 360/768/1024px check passed]`
- [x] **Task 1.7 (Tier 1):** Task form + inline-edit mobile sizing below 1024px (TARGET: `components/TasksView.tsx`). EARS: Add Task inputs/selects/buttons and inline-edit controls >=40px tap height, no horizontal overflow at 360/768px; desktop unchanged. `[verified: npm run lint && npx tsc --noEmit && npm test && npm run build -> exit 0 @ 6ab1c84; browser 360/768/1024px check passed]`
- [x] **Task 1.8 (Tier 1):** Dashboard/Tasks layout wrap/overflow pass below 1024px (TARGET: `components/DashboardView.tsx`, `components/TasksView.tsx`). EARS: no horizontal page scroll at 360/768px; quick actions/filters/lists wrap cleanly; desktop unchanged. `[verified: npm run lint && npx tsc --noEmit && npm test && npm run build -> exit 0 @ f43d194; browser 360/768/1024px check passed; DashboardView.tsx unchanged (already wrapped cleanly)]`
- [x] **Task 2.1 (Tier 1):** Rename brand text in app title/loading/shell to `Digital Workspace`, keep external guide URL and storage IDs (TARGET: `app/layout.tsx`, `app/page.tsx`, `components/AppShell.tsx`). EARS: browser title, loading text, logo label, Home aria-label, and alarm/guide labels say `Digital Workspace`; layout unchanged. `[verified: npm run lint && npx tsc --noEmit && npm test && npm run build -> exit 0 @ d5264d7]`
- [x] **Task 2.2 (Tier 1):** Rename remaining UI/copy/test strings (TARGET: `components/AlarmsNotificationsView.tsx`, `components/LibraryViews.tsx`, `components/SearchAndBackupViews.tsx`, `contexts/WorkspaceContext.tsx`, `lib/pure-logic.ts`, `lib/pure-logic.test.ts`). EARS: diagnostic/notification/guide copy and Pomodoro tab-title fallback/suffix say `Digital Workspace`; 18/18 tests pass. `[verified: npm run lint && npx tsc --noEmit && npm test && npm run build -> exit 0 @ 6506942]`
- [ ] **Task 2.3 (Tier 1):** Rename active project name and docs (TARGET: `metadata.json`, `AGENTS.md`, `context/product.md`, `context/workflow.md`, `context/progress.md`). EARS: active docs read `Digital Workspace`; remaining `digitaldesk` matches are storage IDs, external guide URL, backup prefix, and archived/historical files.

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
- `AppShell.tsx` (~1000 lines) mixes nav/header/palette/dialogs/toasts; extract in a dedicated Tier 2 Two-Hats refactor after mobile pass.
- Repeated panel header/filter-pill/empty-state/card patterns across views; consolidate into shared UI primitives in a dedicated Tier 2 refactor (not during mobile usability pass).
- Header density below 1024px mitigated by minimal More actions overflow menu; revisit if more header actions are added.

## Approved Deviations
- Task 1.0 used no work-commit SHA because workspace was not a git repository at install time.
- Task 1.1a added before Task 1.1 to bootstrap git/history per developer-approved Feature Plan.

## Open Questions and Assumptions
- `[ASSUMED]` Local-only product, global users, personal data stays on-device. Recommended: keep local-only unless scope changes.
- `[ASSUMED]` Next milestone is reliability baseline (tests/CI/docs/deps), not new feature work. Recommended: confirm before Task 1.1.
- `[ASSUMED]` No remote backend/auth/telemetry planned. Recommended: treat any such request as scope/Tier 3 decision.

## Resume State
Branch `fix/mobile-usability-pass` (from `chore/test-runner`). Mobile usability pass (Tasks 1.5–1.8) complete; browser checks passed at 360/768/1024/1280px. Approved brand rename (`DigitalDesk` → `Digital Workspace`, brand text only) in progress: Tasks 2.1–2.2 complete, next Task 2.3. Queued with separate approval: Task 1.4 (`README.md`) and stale-context fix 1.4b.

## Protection & Auto-Pruning (`<= 8 KiB` STANDARD; `<= 4 KiB` MICRO)
Keep strictly `<= 8 KiB` (~130 lines) in `STANDARD`/`ENTERPRISE` or `<= 4 KiB` (~65 lines) in `MICRO`. Above the cap, move older `Recently Completed` items into `context/archive/history.md`, keeping active sprint state, `Tech Debt`, and `[ASSUMED]` items intact. Never move or delete entries from `decisions.md`.
