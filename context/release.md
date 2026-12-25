# Release, Quality, Privacy, and Emergency Gates

Run applicable audits as separate passes before launch (list gaps -> fix -> re-verify). Mark items outside the active Project Profile `N/A`.

## 1. Security & Profile Hardening
1. **Access & isolation (`spa-game`):** verify safe DOM/state handling (no raw `innerHTML`/`eval`), validated `localStorage`/IndexedDB/import/folder JSON, and isolated render/storage/audio/permission errors. Server auth/RLS, MV3 permissions, CLI path safety, LLM tool controls: `N/A`.
2. **Input & webhook integrity:** validate/normalize all imported JSON and local persisted payloads before hydrate; reject unsafe image/data URLs as already constrained. Webhook signature/idempotency: `N/A`.
3. **Abuse, secrets, & supply chain:** no paid/AI endpoints (`N/A` rate/spend). Keep secrets out of repo/client bundles; `.env.example` placeholders only. CI runs clean lockfile install (`npm ci`); current install-scripts audit leaves 1 allowed-by-npm package (`@tailwindcss/oxide`). Audit high/critical vulns before release.
4. **Uploads, errors, & transactions:** screenshot/image imports constrained to safe data URLs and size-checked in UI logic; surface errors clearly; no silent data loss. DB transactions: `N/A`.

## 2. Quality & Privacy Gates (Profile-Conditional)
- [ ] **Accessibility (UI profiles):** semantic labels, visible keyboard focus, no keyboard traps, pointer targets >= 24x24 CSS px; loading/empty/error/populated states where applicable.
- [ ] **Performance budget:** reasonable local SPA load/bundle; verify no obvious long-task regressions on key screens. CWV/INP p75 targets apply if deployed publicly; otherwise record manual check.
- [ ] **Privacy & data erasure (local-only):** no remote personal-data collection by default. If remote sync/accounts/telemetry added, re-check applicable law (GDPR/DPDP etc.), consent/notice, and deletion path before release.

## 3. Deployment Readiness
- [x] CI enforces clean install (`npm ci`), lint, typecheck, `npm test`, and build on push/PR (`.github/workflows/ci.yml`, Node 24 pinned).
- [ ] Hosted branch protection: require the `validate` status check on protected branches (developer configures in hosting UI).
- [ ] Production env vars verified (`N/A` unless deployment adds env-dependent features); backup/export path tested before risky data migrations.
- [ ] Rollback plan ready (prior static build redeployable); persistence/schema changes backward-safe.
- [ ] Post-deploy smoke check executed (load app, create/edit note/task, reload, export/import sanity).

## 4. Emergency Protocols
- **Leaked secret:** treat any committed secret as compromised immediately -> **(1) revoke/rotate at provider FIRST**, **(2) scrub Git history** (`git filter-repo`) with explicit developer approval, **(3) audit provider logs** and add secret-scan hook.
- **Production hotfix:** branch `hotfix/<issue>` from production tag -> minimal root-cause fix (`R3`) -> pass CI status checks -> deploy -> **mandatory next task:** add full regression test and Prevention Rule check.
- **Failed production migration:** halt rollout/roll back app binary if compatible -> never edit an already-applied migration -> restore verified backup OR ship tested forward-fix migration. For local-storage schema regressions, preserve export/undo recovery path and add backward-safe normalization.
