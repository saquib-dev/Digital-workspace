'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Download,
  ExternalLink,
  FolderSync,
  HardDrive,
  RotateCcw,
  Search,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { ModalFrame } from '@/components/DialogModal';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { searchWorkspace, validateImportPayload } from '@/lib/pure-logic';
import {
  verifyFolderIntegrity,
  type IntegrityCheckRow,
} from '@/lib/storage';
import type { PanelId } from '@/lib/types';

const SEARCH_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'notes', label: 'Notes' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'planner', label: 'Planner' },
  { id: 'todolist', label: 'To-Dos' },
  { id: 'habits', label: 'Habits' },
  { id: 'learning', label: 'Learning' },
  { id: 'collaborative', label: 'Collab' },
  { id: 'favorites', label: 'Favorites' },
  { id: 'screenshots', label: 'Screenshots' },
  { id: 'alarms', label: 'Alarms' },
  { id: 'recyclebin', label: 'Recycle Bin' },
];

export function SearchView() {
  const {
    state,
    searchQuery,
    setSearchQuery,
    searchFilter,
    setSearchFilter,
    jumpToRecord,
  } = useWorkspace();

  const groups = useMemo(
    () => searchWorkspace(state, searchQuery, searchFilter),
    [searchFilter, searchQuery, state]
  );

  const totalMatches = groups.reduce((acc, g) => acc + g.items.length, 0);

  return (
    <div className="space-y-6">
      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search notes, tasks, planner blocks, habits, learning paths..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {SEARCH_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setSearchFilter(f.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium ${
                searchFilter === f.id
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {!searchQuery.trim() ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-12 text-center text-sm text-slate-500">
          Enter a keyword above to search across your entire Digital Workspace.
        </div>
      ) : groups.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-12 text-center text-sm text-slate-500">
          No matches found for &ldquo;{searchQuery}&rdquo;.
        </div>
      ) : (
        <div className="space-y-5">
          <p className="text-xs text-slate-500 tabular-nums">
            Found {totalMatches} matching item{totalMatches === 1 ? '' : 's'}
          </p>
          {groups.map((group) => (
            <section
              key={group.key}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
            >
              <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 flex items-center justify-between">
                <h3 className="font-display font-semibold text-sm">{group.label}</h3>
                <span className="text-xs text-slate-500 tabular-nums">{group.items.length}</span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {group.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => jumpToRecord(item.targetPanel as PanelId, item.id)}
                    className="w-full p-4 text-left flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {item.title}
                      </p>
                      {item.subtitle ? (
                        <p className="text-xs text-slate-600 dark:text-slate-300 truncate mt-0.5">
                          {item.subtitle}
                        </p>
                      ) : null}
                      <p className="text-[11px] text-slate-400 mt-0.5">{item.meta}</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function formatBytes(bytes: number): string {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DataProtectionModal() {
  const {
    state,
    isDataProtectionOpen,
    setIsDataProtectionOpen,
    folderHandle,
    folderName,
    folderPermissionGranted,
    folderSyncAvailability,
    connectFolder,
    reconnectFolder,
    disconnectFolder,
    exportFullBackup,
    importBackupPayload,
    undoLastBulkChange,
    undoSnapshotInfo,
    protectionEvents,
    storageEstimate,
    confirmAction,
    pushToast,
  } = useWorkspace();

  const [auditRows, setAuditRows] = useState<IntegrityCheckRow[] | null>(null);
  const [auditing, setAuditing] = useState(false);

  const importReplaceRef = useRef<HTMLInputElement | null>(null);
  const importMergeRef = useRef<HTMLInputElement | null>(null);

  const handleRunAudit = async () => {
    if (!folderHandle) return;
    setAuditing(true);
    try {
      const rows = await verifyFolderIntegrity(folderHandle);
      setAuditRows(rows);
    } finally {
      setAuditing(false);
    }
  };

  const handleJsonPick = async (
    e: React.ChangeEvent<HTMLInputElement>,
    mode: 'replace' | 'merge'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as Record<string, unknown>;
      validateImportPayload(parsed);
      if (mode === 'replace') {
        const ok = await confirmAction({
          title: 'Replace entire workspace with this backup?',
          message:
            'Your current workspace will be replaced. An automatic undo point will be saved first so you can revert if needed.',
          confirmLabel: 'Replace Workspace',
          danger: true,
        });
        if (!ok) return;
      }
      await importBackupPayload(parsed, mode);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Invalid backup JSON file.', 'error');
    }
  };

  return (
    <ModalFrame
      open={isDataProtectionOpen}
      onClose={() => setIsDataProtectionOpen(false)}
      title="Data Protection & Backups"
      subtitle="Manage browser IndexedDB storage, optional local folder sync, JSON backups, and undo points"
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-6">
        {/* Storage & Integrity Overview */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <HardDrive className="w-3.5 h-3.5" />
              Browser IndexedDB
            </div>
            <p className="text-sm font-semibold">
              {storageEstimate
                ? `${formatBytes(storageEstimate.usageBytes)} used`
                : 'Active & persisting locally'}
            </p>
            <p className="text-xs text-slate-500 tabular-nums">
              {state.notes.length} {state.notes.length === 1 ? 'note' : 'notes'} ·{' '}
              {state.tasks.length} {state.tasks.length === 1 ? 'task' : 'tasks'} ·{' '}
              {state.habits.length} {state.habits.length === 1 ? 'habit' : 'habits'} ·{' '}
              {state.plannerItems.length} {state.plannerItems.length === 1 ? 'plan block' : 'plan blocks'}
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <FolderSync className="w-3.5 h-3.5" />
              Optional Local Folder Mirror
            </div>
            {folderName ? (
              <div className="space-y-2">
                <p className="text-sm font-semibold truncate">
                  {folderName}{' '}
                  <span className="text-xs font-normal text-slate-500">
                    ({folderPermissionGranted ? 'Connected' : 'Needs permission'})
                  </span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {!folderPermissionGranted ? (
                    <button
                      type="button"
                      onClick={reconnectFolder}
                      className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                    >
                      Reconnect
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleRunAudit}
                      disabled={auditing}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
                    >
                      {auditing ? 'Checking...' : 'Verify Integrity'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={disconnectFolder}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-rose-600"
                  >
                    Disconnect
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-slate-500">
                  {folderSyncAvailability === 'available'
                    ? 'Optionally mirror JSON files to a local folder on disk.'
                    : folderSyncAvailability === 'iframe-blocked'
                    ? 'Folder picking is blocked inside embedded preview frames. Open Digital Workspace in its own tab to sync a folder, or use JSON Export & Restore below.'
                    : 'Folder picker not available in this browser; IndexedDB & JSON export are fully active.'}
                </p>
                {folderSyncAvailability === 'available' ? (
                  <button
                    type="button"
                    onClick={connectFolder}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Connect Folder
                  </button>
                ) : folderSyncAvailability === 'iframe-blocked' && typeof window !== 'undefined' ? (
                  <a
                    href={window.location.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open in New Tab
                  </a>
                ) : null}
              </div>
            )}
          </div>
        </div>

        {/* Integrity Audit Table */}
        {auditRows ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-4 py-2 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold">
              Folder Integrity Audit
            </div>
            <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {auditRows.map((row) => (
                <div key={row.bucket} className="px-4 py-2 flex items-center justify-between gap-2">
                  <span className="font-mono">{row.filename}</span>
                  <span
                    className={`inline-flex items-center gap-1 ${
                      row.status === 'ok'
                        ? 'text-emerald-600'
                        : row.status === 'missing'
                        ? 'text-slate-400'
                        : 'text-rose-600'
                    }`}
                  >
                    {row.status === 'ok' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : row.status === 'corrupted' ? (
                      <AlertTriangle className="w-3.5 h-3.5" />
                    ) : null}
                    {row.message}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {/* Backups & Undo */}
        <div className="space-y-3">
          <h3 className="font-display font-semibold text-sm flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            Full Workspace Backup & Restore
          </h3>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={exportFullBackup}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              Export Full Backup (.json)
            </button>
            <button
              type="button"
              onClick={() => importMergeRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Upload className="w-3.5 h-3.5" />
              Restore Backup (Merge)
            </button>
            <button
              type="button"
              onClick={() => importReplaceRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Upload className="w-3.5 h-3.5" />
              Import (Replace All)
            </button>
            <input
              ref={importMergeRef}
              type="file"
              accept=".json,application/json"
              onChange={(e) => handleJsonPick(e, 'merge')}
              className="hidden"
            />
            <input
              ref={importReplaceRef}
              type="file"
              accept=".json,application/json"
              onChange={(e) => handleJsonPick(e, 'replace')}
              className="hidden"
            />
          </div>

          {undoSnapshotInfo ? (
            <div className="flex items-center justify-between gap-3 p-3 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 text-xs">
              <span>
                Undo point saved before <strong>{undoSnapshotInfo.reason}</strong> (
                {new Date(undoSnapshotInfo.savedAt).toLocaleString()})
              </span>
              <button
                type="button"
                onClick={undoLastBulkChange}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-600 text-white font-semibold shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Undo Change
              </button>
            </div>
          ) : null}
        </div>

        {/* Recent Protection Log */}
        {protectionEvents.length > 0 ? (
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Recent Data Protection Activity
            </h4>
            <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {protectionEvents.slice(0, 10).map((ev, idx) => (
                <div key={idx} className="px-3 py-2 flex items-center justify-between gap-3">
                  <span className="text-slate-700 dark:text-slate-200 truncate">{ev.message}</span>
                  <span className="text-slate-400 tabular-nums shrink-0">
                    {new Date(ev.at).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </ModalFrame>
  );
}
