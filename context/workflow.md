# Workflow Engine

Defines HOW to execute rules `R1–R8` from `AGENTS.md` without restating them.

## 1. Atomic Task & Task 1.0 Foundation
- **Bounds:** `<= 150` changed lines across `1–4` files, single layer where practical, verifiable in ~2 minutes (Tier 0: `<= 20` lines across `1–2` files). Exceed `150` lines only when genuinely indivisible AND approved; log in `progress.md`.
- **Task 1.0 (Foundation, Smoke Check & Day-One CI):** in `MODE B` (or `MODE A` missing validation/CI), Task 1.0 sets up the minimal scaffold, smoke/validation scripts, and a day-one CI workflow (clean lockfile install + validate on push/PR), runs every `AGENTS.md` section 2 command in a real terminal, and strips `[PENDING TASK 1.0]` before Feature 1 starts. (DigitalDesk: app exists; CI/test runner are follow-up tasks.)

## 2. Session-Start Ritual & Execution Loop
0. **SESSION START:** run the Session-Start ritual (`AGENTS.md` section 1); if the working tree is dirty or Smoke fails, stop and report before starting new work.
1. **INGEST:** load task-relevant files from the Load Map; inspect real contracts and installed manifest versions/types (R4). Delegate broad read-only exploration to a subagent when supported (section 12).
2. **PLAN (R1):** classify Risk Tier (section 5):
   - **Tier 0:** state the `1–2` target files in one line and proceed to Step 3.
   - **Tier 1–2 Feature Plan:** present at most **5 ordered atomic tasks** with EARS acceptance criteria and `TARGET FILES` (section 3), and WAIT for **unconditional approval** (mixed replies remain conditional). Once approved, execute those `<= 5` Tier 1–2 tasks sequentially, printing **`git diff --stat` + validation command output after every task**, and **stop immediately** at the first failing check, unlisted-file need (R2), or conflict (R8).
   - **Tier 3:** output the single-task File Manifest (section 3) and WAIT for **per-task** unconditional approval before coding (`"Execute immediately"` never waives Tier 3 approval or Independent Review).
3. **CLEAN START:** work on a feature branch (`feat/*`, `fix/*`, `refactor/*`, `chore/*`); confirm `git status` is clean.
4. **TEST FIRST (anti-tampering):** for Tier 1–3 where feasible, write/identify the failing test proving the EARS criteria. **Anti-tampering:** never delete, `.skip`, weaken, mock away assertions, or write **vacuous tests**; never hardcode test-input literals instead of general logic.
5. **EXECUTE (R2):** edit approved `TARGET FILES` only.
6. **VERIFY:** run full validation (`AGENTS.md` section 2) and `git diff --stat` (confirming only `TARGET FILES` changed).
7. **REVIEW:** pass the active Risk Tier checks (section 5).
8. **CHECKPOINT (R7 — two-commit SHA sequence):**
   - **Step 8a (Work Commit):** stage explicit `TARGET FILES` and commit (`type(scope): summary`), capturing the short `<work-commit-sha>`.
   - **Step 8b (Tracker Commit):** mark the task `[x]` in `progress.md` with rerunnable 1-line proof `[verified: <cmd> -> exit 0 @ <work-commit-sha | CI-green>]`, append to `decisions.md` if a choice/risk was approved, propose a 1-line Prevention Rule only when needed (revert/repeated mistake/non-trivial bug fix), commit `context/*`, and check Handoff Triggers (section 12).

## 3. Feature Plan & File Manifest Format
- **Feature Plan (`<= 5` Tier 1–2 tasks):** list `Task X.1..X.k` with `Risk Tier`, `TARGET FILES`, `READ-ONLY FILES`, EARS criteria, and `VALIDATION`.
- **Tier 3 Single-Task Manifest:** `TASK` | `EARS ACCEPTANCE CRITERIA` | `TARGET FILES (write-allowed)` | `READ-ONLY FILES` | `RISK TIER: 3` | `TEST PLAN (happy + negative/abuse + boundary)` | `VALIDATION`.

## 4. Surgical Bug-Fix Procedure (R3)
1. **Reproduce** from exact error text/steps. 2. **Failing non-vacuous regression test** first (or exact manual repro logged in `progress.md` if no runner). 3. **Isolate** `file:function:lines`. 4. **Minimal root-cause diff**. 5. **Verify** test + full validation pass with zero test/harness tampering. 6. **Grep all callers** if shared behavior changed. 7. **Checkpoint** via Step 8a/8b + Prevention Rule check.

## 5. Risk Tiers, Refactors, and Review

| Tier | Task types | Required review |
|---|---|---|
| **0 (Fast-Track)** | `<= 20` changed lines, `1–2` files; copy/typo/minor style; ZERO logic, state, config, API, DB, permission impact | Validation command + `git diff --stat` |
| **1 (Low)** | UI views, styling, static content, read-only presentation | Validation + 4 UI states & tokens + **`UI Runtime Check`** |
| **2 (Medium)** | CRUD/state wiring, search/filters, **Two-Hats behavior-preserving refactors**, **new non-major/non-auth dependency or minor/patch update (section 9 checks)**, **performance tuning**, **idempotent background jobs** | Validation + **Tier 2 Self-Check** (+ `UI Runtime Check` if UI touched) |
| **3 (High)** | Active **Profile Tier 3 triggers** (save/schema migrations for persisted/imported state, permission/file-system destructive flows, major dep/auth/crypto/native changes), **CI/build/security config edits**, **webhooks/external mutations** | Validation + **Independent Review** + developer sign-off |

- **Two-Hats Refactor Rule:** never mix structural refactoring with feature/bug-fix behavior changes. Run refactors as standalone Tier 2 tasks where all existing tests pass before AND after with zero behavior change; log deferred cleanups under `Tech Debt`.
- **`UI Runtime Check` (Tier 1 and any UI edit):** verify `0` console/hydration/runtime errors and check desktop + mobile layout + keyboard focus via browser/DevTools if available; otherwise provide `2–3` exact 30-second manual steps.
- **Optional `UI Polish Pass` (major UI feature/phase end):** grade live UI via read-only subagent or fresh session against hierarchy, 4 view states, mobile targets/keyboard focus, and semantic token compliance.
- **Tier 2 Self-Check:** input normalized/validated; permission boundaries respected; errors surfaced safely; negative path tested; refactors have zero behavior delta.
- **Tier 3 Independent Review:** assemble Review Packet (manifest, EARS criteria, `git diff`, checklists) and run via isolated read-only subagent or fresh session — never self-review in authoring context.
  - *Security & Profile Boundaries:* safe DOM/state parsing, no `innerHTML`/`eval`, no secret leakage, folder/notification permission handling, import payload validation.
  - *Data & Migrations:* backward-safe bucket/schema/default changes, recovery/export/undo paths preserved, no silent destructive overwrite.
  - *Webhooks & Business Logic:* N/A unless external mutation introduced; then idempotency/signature rules required.

## 6. Per-Task Definition of Done
- [ ] EARS acceptance criteria met; non-vacuous happy + negative tests pass when feasible with zero tampering.
- [ ] Validation command passes (`npm run lint && npx tsc --noEmit && npm run build`).
- [ ] `git diff --stat` on work commit shows only declared `TARGET FILES`.
- [ ] Active Risk Tier review passed (including `UI Runtime Check` on UI changes).
- [ ] `architecture.md` / `standards.md` updated if boundaries/contracts/patterns changed; two-step Checkpoint (8a -> 8b) completed.

## 7. Failure Protocols, Safe Revert, and `BLOCKED` Exit
- **Validation fails:** read full error trace, fix root cause, re-verify (no stacked band-aids or blind flaky reruns).
- **Two failed fix attempts (2-strike revert):** revert uncommitted changes ONLY on manifest files using path-scoped `git restore --staged --worktree -- <manifest-files>` (delete only newly created untracked manifest files after checking `git status`; **never** `git reset --hard` or `git clean -fd`), then re-plan or handoff.
- **`BLOCKED` exit (anti-cheating escape hatch):** if criteria cannot be met within file locks/permissions/real behavior, STOP and report `BLOCKED: [exact blocker + 1–2 safe options]`. Never weaken tests or bypass configs.
- **Task exceeds `150` lines:** pause at green sub-step and split remainder.
- **Conflict (R8) or mid-session stop:** hard stop on R8; if ending mid-task, make `wip:` commit on feature branch and update `Resume State`.

## 8. Git and Explicit Staging
- Feature branch per feature/fix; explicit file staging (`git add <path1> <path2>`; avoid `git add .` / `-A` except initial scaffold).
- Never commit failing build; never run `--no-verify`, `push --force*`, `reset --hard`, or history rewrites without explicit command naming that exact flag.

## 9. Protected Files, Test Harnesses, Agent Configs, and Dependencies (R5)
Locked unless developer explicitly names exact file/operation:
- **Data, secrets, & lockfiles:** `.env*` secrets (edit `.env.example` only), lockfiles (only via approved package-manager runs), generated artifacts.
- **Test & evaluation harnesses:** test config/setup files if added (`vitest/jest/playwright` configs) — never weaken to hide failures.
- **Agent, IDE, & CI execution files:** `.github/workflows/*`, `.vscode/*`, `.cursor/*`, `.gemini/*`, `.claude/*`, hook scripts. Scan rule/skill files for non-printable/bidi Unicode before commit.
- **Dependency hygiene:** add/upgrade packages in dedicated tasks only; verify package exists in official registry with established maintainers and inspect install scripts before proposing; use clean lockfile installs in CI.

## 10. Ambiguity
Ask `1–2` direct questions, each with a **Recommended default**, or log under Open Questions in `progress.md` before coding.

## 11. Phase-End Context Audit & Model-Upgrade Ablation
At every phase boundary: (1) diff context files against real manifests/folders/schemas; flag stale/discoverable content. (2) Append Phase Health Log row in `context/archive/history.md`. (3) After major model upgrades, run 1-by-1 ablation (comment one suspect rule for one phase; delete if 0 regressions, restore if mistake returns). Apply edits only after developer approval.

## 12. Subagent Isolation, Concrete Handoff Triggers, and Session Reset
- **Subagent isolation:** use read-only subagents for broad search, Tier 3 Independent Review, and UI Polish Pass when supported.
- **Concrete Handoff Triggers:** after a green Step 8b checkpoint, output the 2-line Fresh-Session Handoff Prompt when: feature finished; before Tier 3 Independent Review (if no read-only subagent); after 2-strike revert; or context bloat/rule drift (`>=60%` context, `>=15` turns, compaction, or forgotten rule).
  > `Read AGENTS.md and context/progress.md, run the Session-Start Ritual on branch [branch], and resume from Resume State.`
  > `Load only the Load Map files for [Task/Feature ID], present its Plan/Manifest, and wait for unconditional approval.`
