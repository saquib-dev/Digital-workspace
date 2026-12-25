# Decisions Log

One row per architectural choice, profile customization, accepted Tier 3 risk, or workflow override. Append only; never auto-prune. Above `8 KiB` (~100 lines), ask the developer before consolidating.

| ID | Date | Decision | Why | Rejected alternatives |
|---|---|---|---|---|
| D-001 | 2026-12-25 | Adopt Adaptive Context System v8.0 in `MODE A`, `STANDARD`, profile `spa-game` (no `ai-app`). | Existing local-first Next.js SPA has no backend/auth/telemetry; needs structured context without overfitting server rules. | `MICRO` (too small for multi-panel app), `ENTERPRISE` (no monorepo/runbook), `web-saas` (no server/DB). |
| D-002 | 2026-12-25 | Treat user data as local-only/global; no privacy-remote-collection scope. | Code stores data in browser/folder/export only; no accounts/API data flows found. | Assume GDPR/DPDP cloud-processing scope now (would be speculative). |
| D-003 | 2026-12-25 | Use `npm run lint && npx tsc --noEmit && npm run build` as Validate; Smoke=`npm run lint`. | Commands verified in terminal on 2026-12-25 and pass. | Add unverified test command to Validate (no runner wired). |
| D-004 | 2026-12-25 | Create only `GEMINI.md` stub; no other tool stubs/CI/hooks/config edits. | Developer requested GEMINI-only stub and guardrails proposal without installing/editing agent/git configs. | Add all stubs / install hooks/CI automatically (violates request and R5). |
| D-005 | 2026-12-25 | Defer test runner wiring, CI, dependency cleanup, and README refresh as queued tasks. | Out of install scope; requires separate approval (Tier 2/3 where configs/deps involved). | Bundle into install without plan approval. |
| D-006 | 2026-12-25 | Wire `npm test` using Node 24 native `--experimental-strip-types` + `.ts` relative import in `lib/pure-logic.test.ts`; no new dependency. | Node v24.22.0 available; avoids adding runner/lockfile churn; 18 existing tests pass. | Install `tsx`/`vitest` (extra dependency + lockfile change without request). |
| D-007 | 2026-12-25 | Add `.github/workflows/ci.yml` (`npm ci`, lint, tsc, `npm test`, build; Node 24); classify Task 1.2 as Tier 3 per `workflow.md` section 5; Independent Review approved. | Developer-approved Tier 3 Manifest; local CI sequence passed and review found no workflow defects. | Keep CI absent or run `npm install` (would not validate lockfile). |
