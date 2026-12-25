# DigitalDesk

## Profile and User Footprint
- **Project Profile:** `spa-game` (local-only browser productivity SPA)
- **User regions & personal data:** Global/local-use. Users may enter personal notes/tasks/habits/schedule content; data stays on-device (IndexedDB, optional local folder sync, JSON export/import). No accounts, backend, telemetry, or remote data collection. Privacy/compliance scope: minimal/local-only until remote collection is added.

## Overview
DigitalDesk is a local-first browser "office desk" that combines daily focus planning, notes, tasks, habits, learning paths, calendar, alarms/notifications, and local backup in one workspace.

## Goals
1. Let a user plan and track daily work across planner/tasks/notes/habits/learning without data loss.
2. Restore workspace state reliably after reload/import from local storage or user-selected folder/export.
3. Keep core screens usable on desktop and mobile with keyboard access and clear feedback.

## Core Flow
1. User opens app -> workspace hydrates from IndexedDB/folder/recovery snapshot.
2. User creates/updates records in a panel (planner, notes, tasks, etc.).
3. State saves locally (and to connected folder when enabled); user can export/import/undo/restore.

## Scope
### IN SCOPE (active build)
- Maintain/stabilize existing DigitalDesk MVP panels and local-first persistence.
- Bug fixes, small UX/accessibility improvements, and safe data import/export/folder-sync reliability.

### OUT OF SCOPE (never build or suggest)
- Cloud sync, accounts, multi-user backend, or server-side storage.
- AI features/LLM flows.
- Mobile native app.
- Analytics/telemetry or remote personal-data collection.

## Existing Baseline (`MODE A` only)
- Works: Multi-panel workspace (dashboard/planner/notes/tasks/todo/habits/learning/calendar/alarms/notifications/favorites/screenshots/wellness/shortcuts/search/recycle bin), local IndexedDB persistence, optional File System Access folder sync, JSON export/import/undo, dark mode.
- Partial: `lib/pure-logic.test.ts` exists but no `npm test` script/CI; README is placeholder.
- Missing: Git repo/CI/hooks context, formal test runner wiring, explicit tokenized design system.

## Success Criteria (EARS format where testable)
1. `When a user creates, edits, or deletes a supported record, the system shall persist it and restore it after reload.`
2. `If imported JSON is invalid, unsafe, or schema-incompatible, then the system shall reject it with a clear error and leave existing data unchanged.`
3. `When a data view is shown, the system shall render the applicable loading, empty, error, or populated state without uncaught runtime errors.`
4. `When storage/folder permission fails, the system shall show actionable feedback and keep the workspace usable with local fallback where possible.`
