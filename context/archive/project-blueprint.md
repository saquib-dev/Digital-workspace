# Blueprint: DigitalDesk

## 1. Product & Profile
- **Selected Profile(s):** `spa-game` (local-only browser productivity SPA). No `ai-app` modifier (unused `@google/genai` dep treated as leftover unless promoted by decision).
- **User regions & personal-data footprint:** Global/local-use tool. Users may enter personal notes/tasks/habits/schedule data, but data stays on-device (IndexedDB, optional local folder sync, JSON export/import). No accounts, no backend, no telemetry. Privacy/compliance scope minimal/local-only; do not add remote data collection.
- **Overview:** DigitalDesk is a browser-based office desk that combines daily planning, notes, tasks, habits, learning, calendar, alarms, and local backup in one local-first workspace.
- **Measurable goals:** (1) User can plan and track daily work across planner/tasks/notes without data loss. (2) Workspace state restores correctly after reload from IndexedDB/folder/export. (3) Core screens remain usable on desktop and mobile with keyboard access.
- **Core user flow:** Open app -> workspace hydrates from local storage/folder -> user manages planner/tasks/notes/habits/learning/resources -> state auto-saves to IndexedDB (+ optional folder) -> user exports/restores JSON when needed.
- **Feature breakdown:** Dashboard, Planner, Notes/Collaborative notes, Tasks, To-do board, Habits, Learning paths, Favorites/Screenshots, Calendar, Alarms/Notifications, Wellness/Shortcuts/Search, Recycle bin, Data protection/export/import/undo.
- **IN SCOPE (active build):** Stabilize/maintain existing DigitalDesk MVP; local-first reliability; bug fixes and small UX/accessibility improvements; safe data import/export/folder sync.
- **OUT OF SCOPE (never build or suggest):** Cloud sync/accounts/multi-user backend, AI features, mobile native app, analytics/telemetry, server-side storage.
- **Success criteria (EARS):** (1) When a user creates/edits/deletes supported records, the system shall persist and restore them after reload. (2) If imported JSON is invalid or unsafe, then the system shall reject it with a clear error and keep existing data intact. (3) When a UI view loads, the system shall render a usable loading/empty/error/populated state as applicable with no runtime console errors.

## 2. Architecture & Invariants
- **Stack + exact versions (verified):** Next.js 15.4.9, React 19.2.1, TypeScript 5.9.3 (`strict`), Tailwind CSS 4.1.11, Motion 12.23.24, Recharts 3.11.3, lucide-react 0.553.0 (`package.json` lock present).
- **Non-obvious folder boundaries:** `app/` = Next entry/layout/global styles only; `components/` = UI panels/shell/modals (no direct persistence logic beyond WorkspaceContext API); `contexts/WorkspaceContext.tsx` = workspace state/actions/side effects; `lib/` = pure types, pure logic, storage/audio helpers (`lib/pure-logic.ts` must stay UI-free).
- **Single Source of Truth paths:** Dependency manifest/lock: `package.json` + `package-lock.json` (bun.lock also present). Primary state/storage contract: `lib/types.ts`, `lib/storage.ts` (`BUCKET_FILENAMES`, hydrate/save). Validation/normalization: `lib/pure-logic.ts` (`validateImportPayload`, normalize*). Config/env contract: `.env.example` (placeholders only), `next.config.ts`, `tsconfig.json`. DB: `None` (client IndexedDB/local folder only).
- **State, storage, and permission model:** All workspace state is client-side React context persisted to IndexedDB buckets; optional File System Access folder handle stored in IndexedDB; JSON export/import/undo snapshot for backup. No auth/ownership server model; browser permissions only for folder/notifications/audio as applicable.
- **Invariants (UNBREAKABLE):**
  1. **Validated local state only (`spa-game`):** all persisted/imported/localStorage/IndexedDB/folder data is schema-normalized before entering state (use `validateImportPayload`/normalize*); unknown/corrupt records must not crash the app.
  2. **Safe rendering (`spa-game`):** render untrusted note/task/import strings as text; never use raw `innerHTML`/`eval` or unsafe script injection.
  3. **Isolated persistence/UI failures (`spa-game`):** storage/notification/folder errors are handled and surfaced safely; corrupt state or permission denial must not blank-screen the workspace.
  4. **Local-first data safety (project):** destructive data actions require explicit user intent and preserve recoverability (recycle bin/undo/export) where already supported.

## 3. Design (`N/A` if non-UI profile)
- **Visual direction:** Calm "browser office desk" with slate surfaces, blue accent, card/panel layout.
- **Semantic color tokens:** Tailwind slate/blue/emerald/amber/red utility palette via classes; dark mode via `.dark` class. No dedicated CSS variable token file yet (Tech Debt if token system formalized).
- **Typography:** Plus Jakarta Sans (`--font-display`), DM Sans (`--font-sans`), JetBrains Mono (`--font-mono`) from `app/layout.tsx`.
- **Component reuse:** Shared shell (`AppShell`), modals (`DialogModal`), feature panels in `components/*`, icons via lucide-react.
- **Required view states:** data views handle loading/empty/error/populated as applicable; async import/folder actions show clear success/error feedback.

## 4. Standards, Testing, and Commands
- **Signal-only code constraints:** Keep pure logic in `lib/pure-logic.ts` (no DOM/React). Keep storage contracts in `lib/storage.ts`/`lib/types.ts`. Use explicit TypeScript types; avoid `any` and error suppression.
- **Test levels & mock boundary policy:** Existing `lib/pure-logic.test.ts` (no runner script wired). Prefer unit tests for pure logic; mock only browser APIs/external boundaries. E2E N/A for now.
- **Validation commands (verified):** Smoke `npm run lint`; Validate `npm run lint && npx tsc --noEmit && npm run build`.
- **Branch/commit convention:** `feat/*|fix/*|refactor/*|chore/*`; conventional commits.

## 5. Risks, Tier 3 Areas, and Applicable Privacy/Compliance Gates
- **Profile Tier 3 areas:** Save/schema migrations for persisted buckets/import payloads; permission/file-system access changes; destructive data overwrite/delete flows; dependency major upgrades/auth/crypto/native deps (if ever introduced).
- **Webhook/third-party risks:** None active (no backend webhooks). Browser File System Access and Notification APIs are permission-gated.
- **Spend/rate caps:** N/A (no paid API calls).
- **Applicable privacy/compliance gates:** Local-only by default; if remote sync/accounts/telemetry are ever added, re-evaluate GDPR/DPDP and update `product.md`/`release.md`.

## 6. Tooling and 3-Layer Guardrail Proposal
- **Max 3 capability tools:** (1) ESLint/TypeScript/Next build — deterministic checks. (2) Browser DevTools/manual UI runtime check — console/mobile/keyboard verification. (3) None required.
- **Layer 1 (Primary, developer-installed):** CI workflow on push/PR running `npm ci && npm run lint && npx tsc --noEmit && npm run build`; enable branch protection required status checks when hosted. Add local pre-commit hook to block secrets and bidi/unicode control chars in rule/skill files and run lint.
- **Layer 2 (Optional):** IDE/CLI deny rules for protected files (`.env*`, lockfiles, CI/agent config) and destructive commands (`git reset --hard`, `git clean -fd`, `git push --force*`, `git commit --no-verify`); allow path-scoped `git restore --staged --worktree -- <file>`.

## 7. Phase Plan and First Feature Plan (`<= 5` Tasks)
- **Ordered phases:** Phase 0 context install (this). Phase 1 reliability baseline (test script/CI guardrails, dependency cleanup decisions). Phase 2 feature/fix work per `progress.md`.
- **Task 1.0:** N/A for scaffold (app exists). Create follow-up Task 1.1 for guardrails/test harness if approved.
- **First Feature Plan (<=5):** see `context/progress.md`.

## 8. Assumptions and Open Questions
- `[ASSUMED]` No remote backend/auth/telemetry is intended. Default: keep local-only.
- `[ASSUMED]` `@google/genai` and `firebase-tools` are unused leftovers unless developer confirms a planned feature. Default: treat as out-of-scope/tech debt.
- `[ASSUMED]` Users are global; personal data remains local-only. Default: minimal privacy gate.
- Open: desired next milestone (bugfixes, UX polish, or new feature)?

## 9. Proposed File Set
- **Size:** STANDARD.
- **Files:** `AGENTS.md`, `context/product.md`, `context/architecture.md`, `context/standards.md`, `context/workflow.md`, `context/progress.md`, `context/decisions.md`, `context/release.md`, `context/archive/project-blueprint.md`, `context/archive/history.md`.
- **Active stub:** `GEMINI.md` only.
- **Rationale:** Existing multi-panel app needs separate architecture/standards/workflow/release docs; still small enough for STANDARD (no monorepo/runbook split needed).
