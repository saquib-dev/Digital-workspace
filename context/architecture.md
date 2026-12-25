# Architecture

## Technology Stack
| Layer | Technology & Exact Version | Role |
|---|---|---|
| Core / Runtime | Next.js 15.4.9, React 19.2.1, TypeScript 5.9.3 | App framework, UI runtime, strict typing |
| UI / Interface | Tailwind CSS 4.1.11, Motion 12.23.24, lucide-react 0.553.0, Recharts 3.11.3 | Styling, animation, icons, charts |
| Data / State | Browser IndexedDB + localStorage recovery + optional File System Access JSON files (`None` server DB) | Local-first persistence and export/import |
| Auth / Permissions | `None` auth; browser permissions for folder/notifications/audio only | Local access boundaries |
| Validation & Testing | `lib/pure-logic.ts` normalizers/validators; ESLint 9.39.1; `lib/pure-logic.test.ts` exists (no npm test script) | Input normalization and deterministic checks |

## Non-Obvious Folder Boundaries
- `app/`: Next.js entry (`layout.tsx`, `page.tsx`, `globals.css`) only; no persistence/business rules.
- `components/`: UI panels/shell/modals; call WorkspaceContext actions, do not duplicate storage contracts.
- `contexts/WorkspaceContext.tsx`: workspace state, actions, persistence/scheduler side effects; owns cross-panel coordination.
- `lib/pure-logic.ts`: pure functions only (no DOM/React/storage side effects). Example: date/schedule/validation helpers.
- `lib/storage.ts`: IndexedDB/folder/export/import primitives and bucket hydration; no UI rendering.

## Single Source of Truth
- Dependency manifest & lockfile: `package.json` + `package-lock.json` (`bun.lock` also present).
- Primary state / storage contract: `lib/types.ts` (`WorkspaceState`, bucket types) and `lib/storage.ts` (`BUCKET_FILENAMES`, `createInitialWorkspaceState`, `extractBucketPayload`, `hydrateBucketIntoState`).
- Validation schemas & shared types: `lib/pure-logic.ts` (`validateImportPayload`, `normalize*`) and `lib/types.ts`.
- Environment / config contract: `.env.example` (placeholders only), `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`.

## State, Storage, and Permission Model
- State & storage: single React workspace state (`WorkspaceState`) persisted by bucket to IndexedDB (`bucket:*`) with localStorage recovery mirror (screenshots excluded from mirror). Optional user-selected folder stores per-bucket JSON files. Recycle bin/export/import/undo snapshot provide recovery.
- Identity & access: no user accounts; data is local to browser/profile/folder chosen by user. Permission checks gate folder sync and browser notification/audio behavior.

## Invariants (UNBREAKABLE — active Profile Invariants + project-specific rules)
1. **Validated local state only (`spa-game`):** normalize/validate persisted, imported, and folder-loaded data before it enters state (`validateImportPayload`/normalize*). Corrupt/unknown records must degrade safely, not crash.
2. **Safe rendering (`spa-game`):** treat notes/tasks/imported strings as untrusted text; never use raw `innerHTML`, `eval`, or script injection.
3. **Isolated persistence/UI failures (`spa-game`):** storage, notification, audio, and folder-permission errors must be caught and surfaced with safe fallback; no blank screen.
4. **Local-first data safety (project):** destructive actions require explicit user intent and preserve recoverability (recycle bin/undo/export) where supported; never silently overwrite workspace data.

## Protection
Soft review trigger at `12 KiB` (~200 lines); apply the Discoverability Test before adding lines. Never silently delete or archive invariants; ask the developer first.
