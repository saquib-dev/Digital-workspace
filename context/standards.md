# Standards

Project-specific, non-discoverable constraints only. Pair non-obvious rules with a 1-line example. Mark unused sections `N/A` for the active profile.

## Code
- **Focused modules:** keep `lib/pure-logic.ts` pure (no DOM/React/storage); move side effects to `contexts/` or `lib/storage.ts`. Example: date/validation helper in pure-logic, IndexedDB write in storage.
- **Root-cause fixes:** do not suppress errors with `@ts-ignore`, `eslint-disable`, or blanket `catch {}`; handle and surface failures. Example: folder-permission errors return actionable message.
- **Types & schemas:** TS strict is on; avoid `any` and normalize unknown input through typed guards/normalizers before state use.
- **Project patterns:** bucket persistence flows through `lib/storage.ts` + `BUCKET_FILENAMES`; workspace mutations flow through `WorkspaceContext` actions; UI panels consume context, not direct storage.

## API, Events, and Server (`N/A` if no backend server / webhooks)
N/A (no backend server/webhooks). Browser permission events (notifications/folder access) must be handled defensively.

## Database (`N/A` if no DB)
N/A (no server DB). IndexedDB/local-folder JSON is the persistence boundary; validate before hydrate/save.

## Testing Strategy
- **Levels & mocks:** prefer unit tests for `lib/pure-logic.ts` normalization/scheduling logic; mock only browser APIs (IndexedDB, File System Access, Notification, Audio) at boundaries.
- **Coverage per change:** each bug fix/new rule gets happy-path + invalid/error-path coverage when runner exists; otherwise log exact manual repro + follow-up test debt.
- **Flaky-test policy:** no blind reruns; fix deterministic cause or quarantine only with developer approval + `Tech Debt` entry.

## UI (`N/A` if non-UI profile or headless extension)
- **Semantic tokens only:** use existing Tailwind semantic palette/classes (`slate` surfaces/text, `blue` accent, `red/amber/emerald` states) consistently; no raw hex in feature components except existing global/theme metadata.
- **Typography, primitives, & layout:** fonts from `app/layout.tsx` (`--font-display/sans/mono`); reuse `AppShell`/`ModalFrame`/panel patterns; keep layouts responsive (mobile + desktop).
- **Required states & accessibility:** data views handle Loading/Empty/Error/Populated as applicable; keep keyboard focus visible, labels on inputs/buttons, and pointer targets comfortably >= 24x24 CSS px.

## Protection
Soft review trigger at `12 KiB` (~200 lines). Never silently delete standards; ask the developer first.
