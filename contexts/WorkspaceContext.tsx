'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  getNotificationEnvironment,
  playPomodoroChime,
  requestBrowserNotificationPermission,
  sendBrowserNotification,
  startAlarmLoop,
  stopAlarmLoop,
  stopAllAmbientAudio,
  syncAmbientAudio,
  type NotificationEnvironment,
} from '@/lib/audio';
import {
  buildLocalDueDate,
  buildSampleWorkspacePayload,
  createReliableId,
  defaultPlannerWorkspaceData,
  findFreeSlotForDay,
  getEffectiveSchedule,
  getNextAlarmTime,
  getNextPomodoroMode,
  getNextRecurringTaskDate,
  getPomodoroDurationSeconds,
  getPomodoroRemainingSeconds,
  isEditableTarget,
  localDateKey,
  mergeBackupIntoState,
  normalizeHabitRecords,
  normalizeLearningPathRecords,
  normalizePomodoroSettings,
  plannerStartSlot,
  resolveGlobalPanelShortcut,
  resolveOverlayQuickJumpKey,
  shouldToggleShortcutsOverlay,
  tallyPomodoroFocusMinutes,
  toggleAmbientChannel,
  toggleAmbientMasterPlay,
  workMinutes,
} from '@/lib/pure-logic';
import {
  buildFullExportPayload,
  clearUndoSnapshot,
  connectWorkspaceFolder,
  createInitialWorkspaceState,
  defaultBackupFilename,
  disconnectWorkspaceFolder,
  downloadJsonFile,
  getFolderSyncAvailability,
  getProtectionEvents,
  getStorageQuotaEstimate,
  getUndoSnapshot,
  isFileSystemAccessSupported,
  loadWorkspaceFromStorage,
  recordProtectionEvent,
  saveAllBuckets,
  saveBucket,
  saveUndoSnapshot,
  stateFromValidatedPayload,
  verifyFolderPermission,
  type FileSystemDirectoryHandleLike,
  type FolderSyncAvailability,
} from '@/lib/storage';
import type {
  AlarmItem,
  AlarmRecurrence,
  AlarmSoundType,
  AmbientSoundId,
  BucketKey,
  CollaborativeNoteItem,
  DataProtectionEvent,
  FavoriteItem,
  HabitCheckInStatus,
  HabitItem,
  IncompleteReason,
  LearningPathItem,
  LearningPathStatus,
  NoteItem,
  PanelId,
  PlannerActivity,
  PlannerReminderConfig,
  PlannerSnapshot,
  PlannerStatus,
  PomodoroMode,
  PomodoroSessionLog,
  PomodoroSettings,
  RecycleBinItem,
  RecycleBinType,
  RepeatingReminder,
  ScreenshotItem,
  TaskItem,
  TaskRecurrence,
  TodoItem,
  TodoStatus,
  WorkSchedule,
  WorkspaceState,
} from '@/lib/types';

export interface ToastMessage {
  id: string;
  title: string;
  tone: 'info' | 'success' | 'warning' | 'error';
  action?: {
    label: string;
    onClick: () => void;
  };
}

export interface ConfirmDialogOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

interface PendingDialogState {
  mode: 'confirm' | 'info';
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  danger: boolean;
  resolve?: (confirmed: boolean) => void;
}

interface UndoSnapshotSummary {
  id: string;
  reason: string;
  savedAt: string;
}

interface WorkspaceContextValue {
  state: WorkspaceState;
  nowMs: number;
  isHydrated: boolean;
  activePanel: PanelId;
  setActivePanel: (panel: PanelId) => void;
  jumpToRecord: (panel: PanelId, recordId?: string | null) => void;
  highlightedRecordId: string | null;
  clearHighlight: () => void;
  calendarPrefillDate: string | null;
  setCalendarPrefillDate: (date: string | null) => void;

  searchQuery: string;
  setSearchQuery: (q: string) => void;
  searchFilter: string;
  setSearchFilter: (filter: string) => void;

  isCommandPaletteOpen: boolean;
  setIsCommandPaletteOpen: (open: boolean) => void;
  isShortcutsOverlayOpen: boolean;
  setIsShortcutsOverlayOpen: (open: boolean) => void;
  isDataProtectionOpen: boolean;
  setIsDataProtectionOpen: (open: boolean) => void;

  saveStatus: 'saved' | 'saving' | 'error';
  folderHandle: FileSystemDirectoryHandleLike | null;
  folderName: string | null;
  folderPermissionGranted: boolean;
  isFolderSyncSupported: boolean;
  folderSyncAvailability: FolderSyncAvailability;
  connectFolder: () => Promise<void>;
  reconnectFolder: () => Promise<void>;
  disconnectFolder: () => Promise<void>;

  exportFullBackup: () => Promise<void>;
  importBackupPayload: (raw: Record<string, unknown>, mode: 'replace' | 'merge') => Promise<{ addedCounts?: Record<string, number> }>;
  loadSampleWorkspace: () => Promise<void>;
  undoLastBulkChange: () => Promise<boolean>;
  undoSnapshotInfo: UndoSnapshotSummary | null;
  protectionEvents: DataProtectionEvent[];
  storageEstimate: { usageBytes: number; quotaBytes: number; percent: number } | null;
  refreshDataProtectionMeta: () => Promise<void>;

  toggleDarkMode: () => void;

  // Notes & Collaborative
  upsertNote: (note: Omit<NoteItem, 'id' | 'date'> & { id?: string }) => NoteItem;
  deleteNote: (id: string) => Promise<void>;
  upsertCollaborativeNote: (
    note: Omit<CollaborativeNoteItem, 'id' | 'date' | 'likes' | 'liked'> & { id?: string }
  ) => CollaborativeNoteItem;
  toggleCollaborativeLike: (id: string) => void;
  deleteCollaborativeNote: (id: string) => Promise<void>;

  // Tasks
  createTask: (input: {
    text: string;
    dueDate?: string | null;
    dueTime?: string | null;
    recurrence?: TaskRecurrence;
    repeatReminderMinutes?: number;
    priority?: boolean;
  }) => TaskItem;
  updateTask: (
    id: string,
    input: {
      text: string;
      dueDate?: string | null;
      dueTime?: string | null;
      priority?: boolean;
    }
  ) => void;
  toggleTask: (id: string) => void;
  toggleTaskPriority: (id: string) => void;
  deleteTask: (id: string) => Promise<void>;
  createAlarmForTask: (taskId: string) => AlarmItem | null;
  cancelTaskReminders: (taskId: string) => void;
  clearAllRepeatingReminders: () => Promise<void>;

  // To-Do
  createTodo: (text: string, description: string, priority?: boolean) => TodoItem;
  updateTodo: (id: string, input: { text: string; description: string; priority?: boolean }) => void;
  updateTodoStatus: (id: string, status: TodoStatus) => void;
  toggleTodoPriority: (id: string) => void;
  deleteTodo: (id: string) => Promise<void>;

  // Habits
  upsertHabit: (input: {
    id?: string;
    name: string;
    reason: string;
    scheduleDays: number[];
  }) => HabitItem;
  setHabitCheckIn: (habitId: string, dateKey: string, status: HabitCheckInStatus | 'clear') => void;
  toggleHabitArchive: (habitId: string) => void;
  deleteHabit: (habitId: string) => Promise<void>;
  importHabits: (raw: unknown) => Promise<number>;

  // Learning Paths
  upsertLearningPath: (input: {
    id?: string;
    title: string;
    subject: string;
    outcome: string;
    targetDate: string;
    steps: LearningPathItem['steps'];
  }) => LearningPathItem;
  toggleLearningStep: (pathId: string, stepId: string) => void;
  reorderLearningStep: (pathId: string, stepId: string, direction: -1 | 1) => void;
  addLearningSession: (pathId: string, input: { date: string; minutes: number; note: string }) => void;
  setLearningPathStatus: (pathId: string, status: LearningPathStatus) => void;
  deleteLearningPath: (pathId: string) => Promise<void>;
  importLearningPaths: (raw: unknown) => Promise<number>;

  // Planner
  addPlannerActivity: (input: {
    title: string;
    project?: string;
    date: string;
    minutes: number;
    start?: string;
    taskId?: string;
  }) => PlannerActivity;
  updatePlannerActivity: (id: string, patch: Partial<PlannerActivity>) => void;
  setPlannerStatus: (id: string, status: PlannerStatus) => void;
  setPlannerIncompleteReason: (id: string, reason: IncompleteReason) => void;
  setPlannerReminder: (id: string, reminder: PlannerReminderConfig) => void;
  togglePlannerTimer: (id: string) => void;
  deletePlannerActivity: (id: string) => void;
  saveWorkSchedule: (schedule: WorkSchedule) => void;
  saveDayException: (dateKey: string, schedule: WorkSchedule | null) => void;
  autoPlanPendingTasks: (dateKey: string) => number;
  moveUnfinishedForward: (dateKey: string) => number;
  finalizePlannerDay: (dateKey: string) => PlannerSnapshot;
  scheduleProjectBatch: (input: {
    project: string;
    startDate: string;
    endDate: string;
    dailyRepeat: boolean;
    lines: Array<{ title: string; minutes: number }>;
  }) => { added: number; skippedDays: number };

  // Pomodoro Focus Timer
  pomodoroNowMs: number;
  startPomodoro: () => void;
  pausePomodoro: () => void;
  resetPomodoro: () => void;
  switchPomodoroMode: (mode: PomodoroMode) => void;
  completePomodoroEarly: () => void;
  setPomodoroLabel: (label: string) => void;
  setPomodoroLinkedActivity: (activityId: string | null) => void;
  setPomodoroLinkedTask: (taskId: string | null) => void;
  startPomodoroForActivity: (activityId: string) => void;
  startPomodoroForTask: (taskId: string) => void;
  startPomodoroForLabel: (label: string) => void;
  updatePomodoroSettings: (patch: Partial<PomodoroSettings>) => void;
  deletePomodoroSession: (id: string) => void;
  clearPomodoroSessions: () => void;

  // Ambient Sound Generator
  ambientPlaying: boolean;
  toggleAmbientPlay: () => void;
  toggleAmbientSound: (id: AmbientSoundId) => void;
  setAmbientChannelVolume: (id: AmbientSoundId, volume: number) => void;
  setAmbientMasterVolume: (volume: number) => void;
  setAmbientAutoPlayWithPomodoro: (enabled: boolean) => void;

  // Favorites & Screenshots
  addFavorite: (name: string, url: string) => FavoriteItem;
  deleteFavorite: (id: string) => Promise<void>;
  addScreenshot: (item: Omit<ScreenshotItem, 'id' | 'date'>) => ScreenshotItem;
  deleteScreenshot: (id: string) => Promise<void>;

  // Alarms & Notifications
  addAlarm: (input: {
    time: string;
    recurrence: AlarmRecurrence;
    soundEnabled: boolean;
    soundType: AlarmSoundType;
    taskName?: string | null;
    taskId?: string | null;
  }) => AlarmItem;
  toggleAlarmActive: (id: string) => void;
  deleteAlarm: (id: string) => void;
  ringingAlarm: AlarmItem | null;
  stopRingingAlarm: () => void;
  notificationEnv: NotificationEnvironment;
  requestNotificationAccess: () => Promise<NotificationPermission | 'unsupported'>;
  logAndNotify: (title: string, body: string, tag?: string) => void;
  clearNotificationHistory: () => void;

  // Recycle Bin
  restoreFromRecycleBin: (id: string) => void;
  deletePermanentlyFromRecycleBin: (id: string) => Promise<void>;
  emptyRecycleBin: () => Promise<void>;

  // Dialogs & Toasts
  toasts: ToastMessage[];
  pushToast: (
    title: string,
    tone?: ToastMessage['tone'],
    action?: { label: string; onClick: () => void },
    durationMs?: number
  ) => void;
  dismissToast: (id: string) => void;
  confirmAction: (opts: ConfirmDialogOptions) => Promise<boolean>;
  showInfoDialog: (title: string, message: string) => void;
  pendingDialog: PendingDialogState | null;
  resolvePendingDialog: (confirmed: boolean) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<WorkspaceState>(() => createInitialWorkspaceState());
  const stateRef = useRef<WorkspaceState>(state);

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [pomodoroNowMs, setPomodoroNowMs] = useState<number>(() => Date.now());
  const [ambientPlaying, setAmbientPlaying] = useState<boolean>(false);
  const [isHydrated, setIsHydrated] = useState(false);
  const [activePanel, setActivePanelState] = useState<PanelId>('dashboard');
  const [highlightedRecordId, setHighlightedRecordId] = useState<string | null>(null);
  const [calendarPrefillDate, setCalendarPrefillDate] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFilter, setSearchFilter] = useState('all');
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isShortcutsOverlayOpen, setIsShortcutsOverlayOpen] = useState(false);
  const [isDataProtectionOpen, setIsDataProtectionOpen] = useState(false);

  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const [folderHandle, setFolderHandle] = useState<FileSystemDirectoryHandleLike | null>(null);
  const folderHandleRef = useRef<FileSystemDirectoryHandleLike | null>(null);
  const [folderPermissionGranted, setFolderPermissionGranted] = useState(false);
  const [folderSyncAvailability, setFolderSyncAvailability] =
    useState<FolderSyncAvailability>('unsupported');

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    folderHandleRef.current = folderHandle;
  }, [folderHandle]);

  const [undoSnapshotInfo, setUndoSnapshotInfo] = useState<UndoSnapshotSummary | null>(null);
  const [protectionEvents, setProtectionEvents] = useState<DataProtectionEvent[]>([]);
  const [storageEstimate, setStorageEstimate] = useState<{
    usageBytes: number;
    quotaBytes: number;
    percent: number;
  } | null>(null);

  const [ringingAlarm, setRingingAlarm] = useState<AlarmItem | null>(null);
  const [notificationEnv, setNotificationEnv] = useState<NotificationEnvironment>(() =>
    getNotificationEnvironment()
  );

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [pendingDialog, setPendingDialog] = useState<PendingDialogState | null>(null);

  const pushToast = useCallback(
    (
      title: string,
      tone: ToastMessage['tone'] = 'info',
      action?: { label: string; onClick: () => void },
      durationMs = 4200
    ) => {
      const id = createReliableId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, title, tone, action }]);
      if (typeof window !== 'undefined') {
        window.setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== id));
        }, durationMs);
      }
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const confirmAction = useCallback((opts: ConfirmDialogOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      setPendingDialog({
        mode: 'confirm',
        title: opts.title,
        message: opts.message,
        confirmLabel: opts.confirmLabel || 'Confirm',
        cancelLabel: opts.cancelLabel || 'Cancel',
        danger: !!opts.danger,
        resolve,
      });
    });
  }, []);

  const showInfoDialog = useCallback((title: string, message: string) => {
    setPendingDialog({
      mode: 'info',
      title,
      message,
      confirmLabel: 'OK',
      cancelLabel: 'Close',
      danger: false,
    });
  }, []);

  const resolvePendingDialog = useCallback((confirmed: boolean) => {
    setPendingDialog((current) => {
      if (current?.resolve) current.resolve(confirmed);
      return null;
    });
  }, []);

  const refreshDataProtectionMeta = useCallback(async () => {
    const [undo, events, estimate] = await Promise.all([
      getUndoSnapshot(),
      getProtectionEvents(),
      getStorageQuotaEstimate(),
    ]);
    setUndoSnapshotInfo(undo ? { id: undo.id, reason: undo.reason, savedAt: undo.savedAt } : null);
    setProtectionEvents(events);
    setStorageEstimate(estimate);
  }, []);

  // Hydrate initial workspace from IndexedDB / connected folder
  useEffect(() => {
    let active = true;
    loadWorkspaceFromStorage()
      .then(({ state: loaded, folderHandle: handle, folderPermissionGranted: granted }) => {
        if (!active) return;
        stateRef.current = loaded;
        setState(loaded);
        setFolderHandle(handle);
        setFolderPermissionGranted(granted);
        setFolderSyncAvailability(getFolderSyncAvailability());
        setIsHydrated(true);
        setNotificationEnv(getNotificationEnvironment());
        refreshDataProtectionMeta();
      })
      .catch(() => {
        if (!active) return;
        setFolderSyncAvailability(getFolderSyncAvailability());
        setIsHydrated(true);
      });
    return () => {
      active = false;
    };
  }, [refreshDataProtectionMeta]);

  // Apply dark mode class onto <html>
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('dark', state.darkMode);
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('theme', state.darkMode ? 'dark' : 'light');
      } catch {
        // ignore storage access errors in restricted embedded frames
      }
    }
  }, [state.darkMode]);

  const persistBuckets = useCallback(async (nextState: WorkspaceState, buckets: BucketKey[]) => {
    setSaveStatus('saving');
    try {
      await Promise.all(buckets.map((b) => saveBucket(b, nextState, folderHandleRef.current)));
      setSaveStatus('saved');
    } catch {
      setSaveStatus('error');
    }
  }, []);

  const updateAndPersist = useCallback(
    (updater: (prev: WorkspaceState) => WorkspaceState, buckets: BucketKey[]) => {
      const next = updater(stateRef.current);
      stateRef.current = next;
      setState(next);
      persistBuckets(next, buckets);
      return next;
    },
    [persistBuckets]
  );

  const setActivePanel = useCallback((panel: PanelId) => {
    setActivePanelState(panel);
    setHighlightedRecordId(null);
    if (panel !== 'tasks' && panel !== 'planner') {
      setCalendarPrefillDate(null);
    }
  }, []);

  const jumpToRecord = useCallback((panel: PanelId, recordId?: string | null) => {
    setActivePanelState(panel);
    setHighlightedRecordId(recordId || null);
  }, []);

  const clearHighlight = useCallback(() => setHighlightedRecordId(null), []);

  // Scroll jumped-to records smoothly into view and fade the highlight automatically
  useEffect(() => {
    if (!highlightedRecordId || typeof document === 'undefined') return;
    const scrollTimer = window.setTimeout(() => {
      const target = Array.from(document.querySelectorAll<HTMLElement>('[data-record-id]')).find(
        (el) => el.dataset.recordId === highlightedRecordId
      );
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 90);
    const clearTimer = window.setTimeout(() => {
      setHighlightedRecordId((current) => (current === highlightedRecordId ? null : current));
    }, 4500);
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [activePanel, highlightedRecordId]);

  // Theme
  const toggleDarkMode = useCallback(() => {
    updateAndPersist((prev) => ({ ...prev, darkMode: !prev.darkMode }), ['theme']);
  }, [updateAndPersist]);

  // Folder Sync
  const connectFolder = useCallback(async () => {
    try {
      const handle = await connectWorkspaceFolder();
      setFolderHandle(handle);
      setFolderPermissionGranted(true);
      await saveAllBuckets(stateRef.current, handle);
      await refreshDataProtectionMeta();
      pushToast(`Synced workspace to folder "${handle.name}"`, 'success');
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      pushToast(err instanceof Error ? err.message : 'Unable to connect folder.', 'error');
    }
  }, [pushToast, refreshDataProtectionMeta]);

  const reconnectFolder = useCallback(async () => {
    if (!folderHandleRef.current) return;
    const ok = await verifyFolderPermission(folderHandleRef.current, true);
    setFolderPermissionGranted(ok);
    if (ok) {
      await saveAllBuckets(stateRef.current, folderHandleRef.current);
      pushToast('Folder permissions restored and synced.', 'success');
    } else {
      pushToast('Folder write permission was not granted.', 'warning');
    }
  }, [pushToast]);

  const disconnectFolder = useCallback(async () => {
    await disconnectWorkspaceFolder();
    setFolderHandle(null);
    setFolderPermissionGranted(false);
    await refreshDataProtectionMeta();
    pushToast('Switched back to browser-only IndexedDB storage.', 'info');
  }, [pushToast, refreshDataProtectionMeta]);

  // Export / Import / Restore / Undo
  const exportFullBackup = useCallback(async () => {
    const payload = buildFullExportPayload(stateRef.current);
    downloadJsonFile(defaultBackupFilename(), payload);
    await recordProtectionEvent('export', defaultBackupFilename(), 'Exported complete workspace JSON backup.');
    await refreshDataProtectionMeta();
    pushToast('Full workspace backup downloaded.', 'success');
  }, [pushToast, refreshDataProtectionMeta]);

  const importBackupPayload = useCallback(
    async (raw: Record<string, unknown>, mode: 'replace' | 'merge') => {
      await saveUndoSnapshot(
        stateRef.current,
        mode === 'replace' ? 'Import (Replace)' : 'Restore Backup (Merge)'
      );
      if (mode === 'replace') {
        const next = stateFromValidatedPayload(raw, stateRef.current.darkMode);
        stateRef.current = next;
        setState(next);
        await saveAllBuckets(next, folderHandleRef.current);
        await recordProtectionEvent('import-replace', 'backup.json', 'Replaced workspace from JSON backup.');
        await refreshDataProtectionMeta();
        pushToast('Workspace replaced from backup.', 'success');
        return {};
      } else {
        const { nextState, addedCounts } = mergeBackupIntoState(stateRef.current, raw);
        stateRef.current = nextState;
        setState(nextState);
        await saveAllBuckets(nextState, folderHandleRef.current);
        const totalAdded = Object.values(addedCounts).reduce((a, b) => a + b, 0);
        await recordProtectionEvent('restore-merge', 'backup.json', `Merged ${totalAdded} items into workspace.`);
        await refreshDataProtectionMeta();
        pushToast(`Restored and merged ${totalAdded} records.`, 'success');
        return { addedCounts };
      }
    },
    [pushToast, refreshDataProtectionMeta]
  );

  const undoLastBulkChange = useCallback(async () => {
    const snapshot = await getUndoSnapshot();
    if (!snapshot) return false;
    const restored = stateFromValidatedPayload(snapshot.payload, stateRef.current.darkMode);
    stateRef.current = restored;
    setState(restored);
    await saveAllBuckets(restored, folderHandleRef.current);
    await clearUndoSnapshot();
    await recordProtectionEvent('undo-restore', 'workspace', `Reverted: ${snapshot.reason}`);
    await refreshDataProtectionMeta();
    pushToast(`Reverted: ${snapshot.reason}`, 'success');
    return true;
  }, [pushToast, refreshDataProtectionMeta]);

  const loadSampleWorkspace = useCallback(async () => {
    await saveUndoSnapshot(stateRef.current, 'Load Sample Workspace');
    const samplePayload = buildSampleWorkspacePayload(new Date());
    const { nextState } = mergeBackupIntoState(stateRef.current, samplePayload);
    stateRef.current = nextState;
    setState(nextState);
    await saveAllBuckets(nextState, folderHandleRef.current);
    await recordProtectionEvent('sample-loaded', 'workspace', 'Loaded starter sample workspace records.');
    await refreshDataProtectionMeta();
    pushToast('Sample workspace loaded. You can revert anytime in Data & Backups.', 'success');
  }, [pushToast, refreshDataProtectionMeta]);

  // Helper to move an item into Recycle Bin
  const moveItemToRecycleBin = useCallback(
    (prev: WorkspaceState, item: Record<string, unknown>, type: RecycleBinType): RecycleBinItem[] => {
      const entry: RecycleBinItem = {
        ...item,
        id: String(item.id || createReliableId('item')),
        type,
        deletedAt: new Date().toISOString(),
      };
      return [entry, ...prev.recycleBin];
    },
    []
  );

  // Notes & Collaborative
  const upsertNote = useCallback(
    (input: Omit<NoteItem, 'id' | 'date'> & { id?: string }) => {
      const nowIso = new Date().toISOString();
      let savedNote: NoteItem | null = null;
      updateAndPersist((prev) => {
        const existingIdx = input.id ? prev.notes.findIndex((n) => n.id === input.id) : -1;
        if (existingIdx >= 0) {
          const updated: NoteItem = {
            ...prev.notes[existingIdx],
            ...input,
            id: prev.notes[existingIdx].id,
            date: nowIso,
          };
          savedNote = updated;
          const nextNotes = [...prev.notes];
          nextNotes[existingIdx] = updated;
          return { ...prev, notes: nextNotes };
        }
        const created: NoteItem = {
          id: createReliableId('note'),
          title: input.title,
          content: input.content,
          category: input.category || 'General',
          date: nowIso,
          createdAt: nowIso,
        };
        savedNote = created;
        return { ...prev, notes: [created, ...prev.notes] };
      }, ['notes']);
      pushToast('Note saved.', 'success');
      return savedNote!;
    },
    [pushToast, updateAndPersist]
  );

  const deleteNote = useCallback(
    async (id: string) => {
      const ok = await confirmAction({
        title: 'Move note to Recycle Bin?',
        message: 'You can restore this note from the Recycle Bin for up to 30 days.',
        confirmLabel: 'Move to Bin',
        danger: true,
      });
      if (!ok) return;
      updateAndPersist((prev) => {
        const target = prev.notes.find((n) => n.id === id);
        if (!target) return prev;
        return {
          ...prev,
          notes: prev.notes.filter((n) => n.id !== id),
          recycleBin: moveItemToRecycleBin(prev, target as unknown as Record<string, unknown>, 'note'),
        };
      }, ['notes', 'recyclebin']);
      pushToast('Note moved to Recycle Bin.', 'info');
    },
    [confirmAction, moveItemToRecycleBin, pushToast, updateAndPersist]
  );

  const upsertCollaborativeNote = useCallback(
    (input: Omit<CollaborativeNoteItem, 'id' | 'date' | 'likes' | 'liked'> & { id?: string }) => {
      const nowIso = new Date().toISOString();
      let saved: CollaborativeNoteItem | null = null;
      updateAndPersist((prev) => {
        const existingIdx = input.id ? prev.collaborative.findIndex((c) => c.id === input.id) : -1;
        if (existingIdx >= 0) {
          const updated: CollaborativeNoteItem = {
            ...prev.collaborative[existingIdx],
            title: input.title,
            content: input.content,
            category: input.category || 'General',
            author: input.author || prev.collaborative[existingIdx].author || 'You',
            date: nowIso,
          };
          saved = updated;
          const next = [...prev.collaborative];
          next[existingIdx] = updated;
          return { ...prev, collaborative: next };
        }
        const created: CollaborativeNoteItem = {
          id: createReliableId('collab'),
          title: input.title,
          content: input.content,
          category: input.category || 'General',
          author: input.author || 'You',
          date: nowIso,
          likes: 0,
          liked: false,
        };
        saved = created;
        return { ...prev, collaborative: [created, ...prev.collaborative] };
      }, ['collaborative']);
      pushToast('Collaborative note saved.', 'success');
      return saved!;
    },
    [pushToast, updateAndPersist]
  );

  const toggleCollaborativeLike = useCallback(
    (id: string) => {
      updateAndPersist((prev) => {
        const next = prev.collaborative.map((item) => {
          if (item.id !== id) return item;
          const liked = !item.liked;
          return {
            ...item,
            liked,
            likes: Math.max(0, (item.likes || 0) + (liked ? 1 : -1)),
          };
        });
        return { ...prev, collaborative: next };
      }, ['collaborative']);
    },
    [updateAndPersist]
  );

  const deleteCollaborativeNote = useCallback(
    async (id: string) => {
      const ok = await confirmAction({
        title: 'Move collaborative note to Recycle Bin?',
        message: 'It will remain recoverable in the Recycle Bin for 30 days.',
        confirmLabel: 'Move to Bin',
        danger: true,
      });
      if (!ok) return;
      updateAndPersist((prev) => {
        const target = prev.collaborative.find((c) => c.id === id);
        if (!target) return prev;
        return {
          ...prev,
          collaborative: prev.collaborative.filter((c) => c.id !== id),
          recycleBin: moveItemToRecycleBin(prev, target as unknown as Record<string, unknown>, 'collaborative'),
        };
      }, ['collaborative', 'recyclebin']);
      pushToast('Collaborative note moved to Recycle Bin.', 'info');
    },
    [confirmAction, moveItemToRecycleBin, pushToast, updateAndPersist]
  );

  // Tasks
  const createTask = useCallback(
    (input: {
      text: string;
      dueDate?: string | null;
      dueTime?: string | null;
      recurrence?: TaskRecurrence;
      repeatReminderMinutes?: number;
      priority?: boolean;
    }) => {
      const taskId = createReliableId('task');
      const dueDate = input.dueDate || null;
      const dueTime = input.dueTime || null;
      const dueDateTime = dueDate ? `${dueDate}T${dueTime || '23:59'}` : null;
      const recurrence = dueDate && input.recurrence ? input.recurrence : null;
      const recurrenceDay =
        recurrence === 'monthly' && dueDate ? Number(dueDate.split('-')[2]) || null : null;
      const repeatReminderMinutes = Math.max(0, Number(input.repeatReminderMinutes) || 0);

      const created: TaskItem = {
        id: taskId,
        name: input.text,
        text: input.text,
        completed: false,
        priority: !!input.priority,
        dueDate,
        dueTime,
        dueDateTime,
        recurrence,
        recurrenceDay,
        repeatReminderMinutes,
        seriesId: recurrence ? createReliableId('series') : null,
        createdAt: new Date().toISOString(),
      };

      const buckets: BucketKey[] = ['tasks'];
      updateAndPersist((prev) => {
        let nextReminders = prev.reminders;
        if (repeatReminderMinutes > 0) {
          buckets.push('reminders');
          const rem: RepeatingReminder = {
            id: createReliableId('rem'),
            taskId,
            taskName: input.text,
            intervalMinutes: repeatReminderMinutes,
            createdAt: new Date().toISOString(),
            lastFiredAt: null,
            nextFireAt: Date.now() + repeatReminderMinutes * 60000,
            enabled: true,
          };
          nextReminders = [rem, ...prev.reminders];
        }
        return {
          ...prev,
          tasks: [created, ...prev.tasks],
          reminders: nextReminders,
        };
      }, buckets);

      pushToast('Task added.', 'success');
      return created;
    },
    [pushToast, updateAndPersist]
  );

  const toggleTask = useCallback(
    (id: string) => {
      let spawnedNextDue: string | null = null;
      updateAndPersist((prev) => {
        const target = prev.tasks.find((t) => t.id === id);
        if (!target) return prev;
        const completed = !target.completed;
        const completedAt = completed ? new Date().toISOString() : null;
        let nextTasks = prev.tasks.map((t) =>
          t.id === id ? { ...t, completed, completedAt } : t
        );
        let nextReminders = prev.reminders;

        if (completed) {
          nextReminders = prev.reminders.filter((r) => r.taskId !== id);
          if (target.recurrence && target.dueDate) {
            const nextDue = getNextRecurringTaskDate(target);
            if (nextDue) {
              const alreadyExists = nextTasks.some(
                (t) =>
                  !t.completed &&
                  t.dueDate === nextDue &&
                  ((target.seriesId && t.seriesId === target.seriesId) || t.generatedFrom === target.id)
              );
              if (!alreadyExists) {
                spawnedNextDue = nextDue;
                const clone: TaskItem = {
                  ...target,
                  id: createReliableId('task'),
                  completed: false,
                  completedAt: null,
                  dueDate: nextDue,
                  dueDateTime: `${nextDue}T${target.dueTime || '23:59'}`,
                  generatedFrom: target.id,
                  createdAt: new Date().toISOString(),
                };
                nextTasks = [clone, ...nextTasks];
              }
            }
          }
        }

        return { ...prev, tasks: nextTasks, reminders: nextReminders };
      }, ['tasks', 'reminders']);

      if (spawnedNextDue) {
        pushToast(`Recurring task scheduled for ${spawnedNextDue}.`, 'info');
      }
    },
    [pushToast, updateAndPersist]
  );

  const toggleTaskPriority = useCallback(
    (id: string) => {
      updateAndPersist(
        (prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) => (t.id === id ? { ...t, priority: !t.priority } : t)),
        }),
        ['tasks']
      );
    },
    [updateAndPersist]
  );

  const updateTask = useCallback(
    (
      id: string,
      input: {
        text: string;
        dueDate?: string | null;
        dueTime?: string | null;
        priority?: boolean;
      }
    ) => {
      const cleanText = input.text.trim();
      if (!cleanText) return;
      const dueDate = input.dueDate || null;
      const dueTime = dueDate && input.dueTime ? input.dueTime : null;
      updateAndPersist(
        (prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === id
              ? {
                  ...t,
                  name: cleanText,
                  text: cleanText,
                  dueDate,
                  dueTime,
                  dueDateTime: dueDate ? `${dueDate}T${dueTime || '23:59'}` : null,
                  priority: input.priority !== undefined ? input.priority : t.priority,
                }
              : t
          ),
        }),
        ['tasks']
      );
      pushToast('Task updated.', 'success');
    },
    [pushToast, updateAndPersist]
  );

  const deleteTask = useCallback(
    async (id: string) => {
      const ok = await confirmAction({
        title: 'Move task to Recycle Bin?',
        message: 'Linked task reminders will be stopped. You can restore the task from the Recycle Bin.',
        confirmLabel: 'Move to Bin',
        danger: true,
      });
      if (!ok) return;
      updateAndPersist((prev) => {
        const target = prev.tasks.find((t) => t.id === id);
        if (!target) return prev;
        return {
          ...prev,
          tasks: prev.tasks.filter((t) => t.id !== id),
          reminders: prev.reminders.filter((r) => r.taskId !== id),
          recycleBin: moveItemToRecycleBin(prev, target as unknown as Record<string, unknown>, 'task'),
        };
      }, ['tasks', 'reminders', 'recyclebin']);
      pushToast('Task moved to Recycle Bin.', 'info');
    },
    [confirmAction, moveItemToRecycleBin, pushToast, updateAndPersist]
  );

  const cancelTaskReminders = useCallback(
    (taskId: string) => {
      updateAndPersist(
        (prev) => ({
          ...prev,
          reminders: prev.reminders.filter((r) => r.taskId !== taskId),
        }),
        ['reminders']
      );
      pushToast('Repeating reminder stopped.', 'info');
    },
    [pushToast, updateAndPersist]
  );

  const clearAllRepeatingReminders = useCallback(async () => {
    const ok = await confirmAction({
      title: 'Stop all repeating reminders?',
      message: 'This cancels all active repeating task reminders across your workspace.',
      confirmLabel: 'Stop All',
      danger: true,
    });
    if (!ok) return;
    updateAndPersist((prev) => ({ ...prev, reminders: [] }), ['reminders']);
    pushToast('All repeating reminders stopped.', 'info');
  }, [confirmAction, pushToast, updateAndPersist]);

  // To-Do
  const createTodo = useCallback(
    (text: string, description: string, priority = false) => {
      const item: TodoItem = {
        id: createReliableId('todo'),
        text,
        description,
        status: 'not-started',
        priority,
        date: new Date().toISOString(),
        completedDate: null,
      };
      updateAndPersist((prev) => ({ ...prev, todolist: [item, ...prev.todolist] }), ['todolist']);
      pushToast('To-Do added.', 'success');
      return item;
    },
    [pushToast, updateAndPersist]
  );

  const updateTodo = useCallback(
    (id: string, input: { text: string; description: string; priority?: boolean }) => {
      const cleanText = input.text.trim();
      if (!cleanText) return;
      updateAndPersist(
        (prev) => ({
          ...prev,
          todolist: prev.todolist.map((t) =>
            t.id === id
              ? {
                  ...t,
                  text: cleanText,
                  description: input.description.trim(),
                  priority: input.priority !== undefined ? input.priority : t.priority,
                }
              : t
          ),
        }),
        ['todolist']
      );
      pushToast('To-Do updated.', 'success');
    },
    [pushToast, updateAndPersist]
  );

  const updateTodoStatus = useCallback(
    (id: string, status: TodoStatus) => {
      updateAndPersist(
        (prev) => ({
          ...prev,
          todolist: prev.todolist.map((t) =>
            t.id === id
              ? {
                  ...t,
                  status,
                  completedDate: status === 'completed' ? new Date().toISOString() : null,
                }
              : t
          ),
        }),
        ['todolist']
      );
    },
    [updateAndPersist]
  );

  const toggleTodoPriority = useCallback(
    (id: string) => {
      updateAndPersist(
        (prev) => ({
          ...prev,
          todolist: prev.todolist.map((t) => (t.id === id ? { ...t, priority: !t.priority } : t)),
        }),
        ['todolist']
      );
    },
    [updateAndPersist]
  );

  const deleteTodo = useCallback(
    async (id: string) => {
      const ok = await confirmAction({
        title: 'Move to-do to Recycle Bin?',
        message: 'It can be restored from the Recycle Bin for up to 30 days.',
        confirmLabel: 'Move to Bin',
        danger: true,
      });
      if (!ok) return;
      updateAndPersist((prev) => {
        const target = prev.todolist.find((t) => t.id === id);
        if (!target) return prev;
        return {
          ...prev,
          todolist: prev.todolist.filter((t) => t.id !== id),
          recycleBin: moveItemToRecycleBin(prev, target as unknown as Record<string, unknown>, 'todo'),
        };
      }, ['todolist', 'recyclebin']);
      pushToast('To-Do moved to Recycle Bin.', 'info');
    },
    [confirmAction, moveItemToRecycleBin, pushToast, updateAndPersist]
  );

  // Habits
  const upsertHabit = useCallback(
    (input: { id?: string; name: string; reason: string; scheduleDays: number[] }) => {
      const nowIso = new Date().toISOString();
      let saved: HabitItem | null = null;
      updateAndPersist((prev) => {
        const idx = input.id ? prev.habits.findIndex((h) => h.id === input.id) : -1;
        if (idx >= 0) {
          const updated: HabitItem = {
            ...prev.habits[idx],
            name: input.name,
            reason: input.reason,
            scheduleDays: input.scheduleDays,
            updatedAt: nowIso,
          };
          saved = updated;
          const next = [...prev.habits];
          next[idx] = updated;
          return { ...prev, habits: next };
        }
        const created: HabitItem = {
          id: createReliableId('habit'),
          name: input.name,
          reason: input.reason,
          scheduleDays: input.scheduleDays,
          createdAt: nowIso,
          active: true,
          checkIns: {},
        };
        saved = created;
        return { ...prev, habits: [created, ...prev.habits] };
      }, ['habits']);
      pushToast(input.id ? 'Habit updated.' : 'Habit created.', 'success');
      return saved!;
    },
    [pushToast, updateAndPersist]
  );

  const setHabitCheckIn = useCallback(
    (habitId: string, dateKey: string, status: HabitCheckInStatus | 'clear') => {
      updateAndPersist(
        (prev) => ({
          ...prev,
          habits: prev.habits.map((h) => {
            if (h.id !== habitId) return h;
            const nextCheckIns = { ...(h.checkIns || {}) };
            if (status === 'clear') {
              delete nextCheckIns[dateKey];
            } else {
              nextCheckIns[dateKey] = { status, at: new Date().toISOString() };
            }
            return { ...h, checkIns: nextCheckIns, updatedAt: new Date().toISOString() };
          }),
        }),
        ['habits']
      );
    },
    [updateAndPersist]
  );

  const toggleHabitArchive = useCallback(
    (habitId: string) => {
      updateAndPersist(
        (prev) => ({
          ...prev,
          habits: prev.habits.map((h) =>
            h.id === habitId ? { ...h, active: h.active === false ? true : false } : h
          ),
        }),
        ['habits']
      );
    },
    [updateAndPersist]
  );

  const deleteHabit = useCallback(
    async (habitId: string) => {
      const ok = await confirmAction({
        title: 'Move habit to Recycle Bin?',
        message: 'Your check-in history will remain intact if you restore it.',
        confirmLabel: 'Move to Bin',
        danger: true,
      });
      if (!ok) return;
      updateAndPersist((prev) => {
        const target = prev.habits.find((h) => h.id === habitId);
        if (!target) return prev;
        return {
          ...prev,
          habits: prev.habits.filter((h) => h.id !== habitId),
          recycleBin: moveItemToRecycleBin(prev, target as unknown as Record<string, unknown>, 'habit'),
        };
      }, ['habits', 'recyclebin']);
      pushToast('Habit moved to Recycle Bin.', 'info');
    },
    [confirmAction, moveItemToRecycleBin, pushToast, updateAndPersist]
  );

  const importHabits = useCallback(
    async (raw: unknown) => {
      const normalized = normalizeHabitRecords(raw);
      await saveUndoSnapshot(stateRef.current, 'Import habits.json');
      updateAndPersist((prev) => ({ ...prev, habits: normalized }), ['habits']);
      await refreshDataProtectionMeta();
      pushToast(`Imported ${normalized.length} habits.`, 'success');
      return normalized.length;
    },
    [pushToast, refreshDataProtectionMeta, updateAndPersist]
  );

  // Learning Paths
  const upsertLearningPath = useCallback(
    (input: {
      id?: string;
      title: string;
      subject: string;
      outcome: string;
      targetDate: string;
      steps: LearningPathItem['steps'];
    }) => {
      const nowIso = new Date().toISOString();
      let saved: LearningPathItem | null = null;
      updateAndPersist((prev) => {
        const idx = input.id ? prev.learningPaths.findIndex((p) => p.id === input.id) : -1;
        if (idx >= 0) {
          const prevPath = prev.learningPaths[idx];
          const allDone = input.steps.length > 0 && input.steps.every((s) => s.completed);
          const nextStatus: LearningPathStatus =
            prevPath.status === 'archived'
              ? 'archived'
              : allDone
              ? 'completed'
              : prevPath.status === 'paused'
              ? 'paused'
              : 'active';
          const updated: LearningPathItem = {
            ...prevPath,
            title: input.title,
            subject: input.subject,
            outcome: input.outcome,
            targetDate: input.targetDate,
            steps: input.steps,
            status: nextStatus,
            updatedAt: nowIso,
          };
          saved = updated;
          const next = [...prev.learningPaths];
          next[idx] = updated;
          return { ...prev, learningPaths: next };
        }
        const created: LearningPathItem = {
          id: createReliableId('path'),
          title: input.title,
          subject: input.subject,
          outcome: input.outcome,
          targetDate: input.targetDate,
          status: 'active',
          createdAt: nowIso,
          updatedAt: nowIso,
          steps: input.steps,
          sessions: [],
        };
        saved = created;
        return { ...prev, learningPaths: [created, ...prev.learningPaths] };
      }, ['learningPaths']);
      pushToast(input.id ? 'Learning path updated.' : 'Learning path created.', 'success');
      return saved!;
    },
    [pushToast, updateAndPersist]
  );

  const toggleLearningStep = useCallback(
    (pathId: string, stepId: string) => {
      const nowIso = new Date().toISOString();
      updateAndPersist(
        (prev) => ({
          ...prev,
          learningPaths: prev.learningPaths.map((p) => {
            if (p.id !== pathId) return p;
            const steps = p.steps.map((s) => {
              if (s.id !== stepId) return s;
              const completed = !s.completed;
              return { ...s, completed, completedAt: completed ? nowIso : null };
            });
            const allDone = steps.length > 0 && steps.every((s) => s.completed);
            const status: LearningPathStatus =
              p.status === 'archived'
                ? 'archived'
                : allDone
                ? 'completed'
                : p.status === 'completed'
                ? 'active'
                : p.status;
            return { ...p, steps, status, updatedAt: nowIso };
          }),
        }),
        ['learningPaths']
      );
    },
    [updateAndPersist]
  );

  const reorderLearningStep = useCallback(
    (pathId: string, stepId: string, direction: -1 | 1) => {
      updateAndPersist(
        (prev) => ({
          ...prev,
          learningPaths: prev.learningPaths.map((p) => {
            if (p.id !== pathId) return p;
            const idx = p.steps.findIndex((s) => s.id === stepId);
            const target = idx + direction;
            if (idx < 0 || target < 0 || target >= p.steps.length) return p;
            const steps = [...p.steps];
            const [moved] = steps.splice(idx, 1);
            steps.splice(target, 0, moved);
            return { ...p, steps, updatedAt: new Date().toISOString() };
          }),
        }),
        ['learningPaths']
      );
    },
    [updateAndPersist]
  );

  const addLearningSession = useCallback(
    (pathId: string, input: { date: string; minutes: number; note: string }) => {
      updateAndPersist(
        (prev) => ({
          ...prev,
          learningPaths: prev.learningPaths.map((p) => {
            if (p.id !== pathId) return p;
            const session = {
              id: createReliableId('session'),
              date: input.date || localDateKey(new Date()),
              minutes: Math.max(1, Math.min(720, Math.round(input.minutes))),
              note: input.note.slice(0, 160),
              loggedAt: new Date().toISOString(),
            };
            return {
              ...p,
              sessions: [...(p.sessions || []), session].slice(-500),
              updatedAt: new Date().toISOString(),
            };
          }),
        }),
        ['learningPaths']
      );
      pushToast('Study session logged.', 'success');
    },
    [pushToast, updateAndPersist]
  );

  const setLearningPathStatus = useCallback(
    (pathId: string, status: LearningPathStatus) => {
      updateAndPersist(
        (prev) => ({
          ...prev,
          learningPaths: prev.learningPaths.map((p) =>
            p.id === pathId ? { ...p, status, updatedAt: new Date().toISOString() } : p
          ),
        }),
        ['learningPaths']
      );
    },
    [updateAndPersist]
  );

  const deleteLearningPath = useCallback(
    async (pathId: string) => {
      const ok = await confirmAction({
        title: 'Move learning path to Recycle Bin?',
        message: 'Steps and study session logs will be kept if you restore it.',
        confirmLabel: 'Move to Bin',
        danger: true,
      });
      if (!ok) return;
      updateAndPersist((prev) => {
        const target = prev.learningPaths.find((p) => p.id === pathId);
        if (!target) return prev;
        return {
          ...prev,
          learningPaths: prev.learningPaths.filter((p) => p.id !== pathId),
          recycleBin: moveItemToRecycleBin(
            prev,
            target as unknown as Record<string, unknown>,
            'learning path'
          ),
        };
      }, ['learningPaths', 'recyclebin']);
      pushToast('Learning path moved to Recycle Bin.', 'info');
    },
    [confirmAction, moveItemToRecycleBin, pushToast, updateAndPersist]
  );

  const importLearningPaths = useCallback(
    async (raw: unknown) => {
      const normalized = normalizeLearningPathRecords(raw);
      await saveUndoSnapshot(stateRef.current, 'Import learning-paths.json');
      updateAndPersist((prev) => ({ ...prev, learningPaths: normalized }), ['learningPaths']);
      await refreshDataProtectionMeta();
      pushToast(`Imported ${normalized.length} learning paths.`, 'success');
      return normalized.length;
    },
    [pushToast, refreshDataProtectionMeta, updateAndPersist]
  );

  // Planner
  const addPlannerActivity = useCallback(
    (input: {
      title: string;
      project?: string;
      date: string;
      minutes: number;
      start?: string;
      taskId?: string;
    }) => {
      const schedule = getEffectiveSchedule(stateRef.current.plannerData, input.date);
      const dayItems = stateRef.current.plannerItems.filter((item) => item.date === input.date);
      const fallbackSlot =
        findFreeSlotForDay(dayItems, input.minutes, schedule) ||
        plannerStartSlot(input.date, schedule.workStart, schedule);
      const activity: PlannerActivity = {
        id: createReliableId('plan'),
        title: input.title,
        project: input.project || 'General',
        date: input.date,
        minutes: Math.max(5, Math.min(720, Number(input.minutes) || 30)),
        start: input.start || fallbackSlot || '09:00',
        status: 'not-started',
        completed: false,
        createdAt: new Date().toISOString(),
        actualMinutes: 0,
        taskId: input.taskId,
      };
      updateAndPersist(
        (prev) => ({
          ...prev,
          plannerItems: [...prev.plannerItems, activity],
        }),
        ['planner']
      );
      pushToast('Activity scheduled.', 'success');
      return activity;
    },
    [pushToast, updateAndPersist]
  );

  const updatePlannerActivity = useCallback(
    (id: string, patch: Partial<PlannerActivity>) => {
      updateAndPersist(
        (prev) => ({
          ...prev,
          plannerItems: prev.plannerItems.map((item) => (item.id === id ? { ...item, ...patch } : item)),
        }),
        ['planner']
      );
    },
    [updateAndPersist]
  );

  const setPlannerStatus = useCallback(
    (id: string, status: PlannerStatus) => {
      const now = Date.now();
      const nowIso = new Date().toISOString();
      updateAndPersist((prev) => {
        const current = prev.plannerItems.find((i) => i.id === id);
        if (!current) return prev;
        const from = current.status;
        const nextItems = prev.plannerItems.map((item) => {
          if (item.id !== id) return item;
          let actualMinutes = Number(item.actualMinutes || 0);
          let timerStart = item.timerStart || null;
          if (status === 'in-progress') {
            timerStart = timerStart || now;
          } else if (timerStart) {
            actualMinutes += Math.max(0, Math.round((now - timerStart) / 60000));
            timerStart = null;
          }
          return {
            ...item,
            status,
            completed: status === 'completed',
            startedAt: status === 'in-progress' ? item.startedAt || nowIso : item.startedAt,
            completedAt: status === 'completed' ? nowIso : null,
            timerStart,
            actualMinutes,
            incompleteReason: status === 'completed' ? '' : item.incompleteReason,
          };
        });
        const event = {
          id: createReliableId('evt'),
          activityId: id,
          from,
          to: status,
          at: nowIso,
        };
        return {
          ...prev,
          plannerItems: nextItems,
          plannerData: {
            ...prev.plannerData,
            events: [event, ...(prev.plannerData.events || [])].slice(0, 500),
          },
        };
      }, ['planner']);
    },
    [updateAndPersist]
  );

  const setPlannerIncompleteReason = useCallback(
    (id: string, reason: IncompleteReason) => {
      updatePlannerActivity(id, { incompleteReason: reason });
    },
    [updatePlannerActivity]
  );

  const setPlannerReminder = useCallback(
    (id: string, reminder: PlannerReminderConfig) => {
      updatePlannerActivity(id, { reminder });
      pushToast(
        reminder.enabled
          ? `Reminder set every ${reminder.intervalMinutes} min.`
          : 'Task reminder disabled.',
        'info'
      );
    },
    [pushToast, updatePlannerActivity]
  );

  const togglePlannerTimer = useCallback(
    (id: string) => {
      const now = Date.now();
      updateAndPersist(
        (prev) => ({
          ...prev,
          plannerItems: prev.plannerItems.map((item) => {
            if (item.id !== id) return item;
            if (item.timerStart) {
              const elapsed = Math.max(1, Math.round((now - item.timerStart) / 60000));
              return {
                ...item,
                timerStart: null,
                actualMinutes: Number(item.actualMinutes || 0) + elapsed,
              };
            }
            return {
              ...item,
              status: item.status === 'not-started' ? 'in-progress' : item.status,
              startedAt: item.startedAt || new Date().toISOString(),
              timerStart: now,
            };
          }),
        }),
        ['planner']
      );
    },
    [updateAndPersist]
  );

  const deletePlannerActivity = useCallback(
    (id: string) => {
      updateAndPersist(
        (prev) => ({
          ...prev,
          plannerItems: prev.plannerItems.filter((item) => item.id !== id),
        }),
        ['planner']
      );
      pushToast('Planned activity removed.', 'info');
    },
    [pushToast, updateAndPersist]
  );

  const saveWorkSchedule = useCallback(
    (schedule: WorkSchedule) => {
      updateAndPersist(
        (prev) => ({
          ...prev,
          plannerData: {
            ...prev.plannerData,
            defaultSchedule: { ...prev.plannerData.defaultSchedule, ...schedule },
          },
        }),
        ['planner']
      );
      pushToast('Work schedule updated.', 'success');
    },
    [pushToast, updateAndPersist]
  );

  const saveDayException = useCallback(
    (dateKey: string, schedule: WorkSchedule | null) => {
      updateAndPersist((prev) => {
        const nextEx = { ...(prev.plannerData.exceptions || {}) };
        if (schedule) nextEx[dateKey] = schedule;
        else delete nextEx[dateKey];
        return {
          ...prev,
          plannerData: { ...prev.plannerData, exceptions: nextEx },
        };
      }, ['planner']);
      pushToast(schedule ? `Custom hours saved for ${dateKey}.` : `Reset ${dateKey} to default schedule.`, 'info');
    },
    [pushToast, updateAndPersist]
  );

  const autoPlanPendingTasks = useCallback(
    (dateKey: string) => {
      let addedCount = 0;
      updateAndPersist((prev) => {
        const existingTaskIds = new Set(
          prev.plannerItems.filter((p) => p.date === dateKey && p.taskId).map((p) => p.taskId)
        );
        const candidates = prev.tasks
          .filter((t) => !t.completed && !existingTaskIds.has(t.id))
          .sort((a, b) => Number(b.priority) - Number(a.priority))
          .slice(0, 6);

        const schedule = getEffectiveSchedule(prev.plannerData, dateKey);
        const dayItems = prev.plannerItems.filter((p) => p.date === dateKey);
        const added: PlannerActivity[] = [];

        for (const task of candidates) {
          const duration = Number(task.estimatedMinutes) || 30;
          const slot = findFreeSlotForDay([...dayItems, ...added], duration, schedule);
          if (!slot) break;
          added.push({
            id: createReliableId('plan'),
            title: task.text || task.name,
            project: task.priority ? 'Priority Task' : 'Tasks',
            date: dateKey,
            minutes: duration,
            start: slot,
            status: 'not-started',
            completed: false,
            createdAt: new Date().toISOString(),
            actualMinutes: 0,
            taskId: task.id,
          });
        }
        addedCount = added.length;
        return added.length ? { ...prev, plannerItems: [...prev.plannerItems, ...added] } : prev;
      }, ['planner']);

      pushToast(
        addedCount
          ? `Auto-planned ${addedCount} pending task${addedCount === 1 ? '' : 's'}.`
          : 'No pending tasks fit into remaining open slots.',
        addedCount ? 'success' : 'info'
      );
      return addedCount;
    },
    [pushToast, updateAndPersist]
  );

  const moveUnfinishedForward = useCallback(
    (dateKey: string) => {
      const nextDay = new Date(`${dateKey}T12:00:00`);
      nextDay.setDate(nextDay.getDate() + 1);
      const targetKey = localDateKey(nextDay);
      let moved = 0;

      updateAndPersist((prev) => {
        const schedule = getEffectiveSchedule(prev.plannerData, targetKey);
        const targetExisting = prev.plannerItems.filter((p) => p.date === targetKey);
        const nextItems = prev.plannerItems.map((item) => {
          if (item.date !== dateKey || item.status === 'completed') return item;
          const slot = findFreeSlotForDay(targetExisting, item.minutes, schedule) || schedule.workStart;
          const updated: PlannerActivity = {
            ...item,
            date: targetKey,
            start: slot,
            timerStart: null,
          };
          targetExisting.push(updated);
          moved++;
          return updated;
        });
        return moved ? { ...prev, plannerItems: nextItems } : prev;
      }, ['planner']);

      pushToast(
        moved ? `Moved ${moved} unfinished item${moved === 1 ? '' : 's'} to ${targetKey}.` : 'All activities for this day are already completed.',
        moved ? 'success' : 'info'
      );
      return moved;
    },
    [pushToast, updateAndPersist]
  );

  const finalizePlannerDay = useCallback(
    (dateKey: string) => {
      let createdSnapshot: PlannerSnapshot | null = null;
      updateAndPersist((prev) => {
        const list = prev.plannerItems.filter((i) => i.date === dateKey);
        const schedule = getEffectiveSchedule(prev.plannerData, dateKey);
        const capacityMinutes = Math.max(
          0,
          workMinutes(schedule.workStart, schedule.workEnd) - (schedule.breakMinutes || 0)
        );
        const snapshot: PlannerSnapshot = {
          id: createReliableId('snap'),
          date: dateKey,
          schedule: {
            workStart: schedule.workStart,
            workEnd: schedule.workEnd,
            breakMinutes: schedule.breakMinutes,
            bufferMinutes: schedule.bufferMinutes,
            capacityMinutes,
          },
          plannedMinutes: list.reduce((a, i) => a + (Number(i.minutes) || 0), 0),
          completedPlannedMinutes: list
            .filter((i) => i.status === 'completed')
            .reduce((a, i) => a + (Number(i.minutes) || 0), 0),
          actualMinutes: list.reduce((a, i) => a + (Number(i.actualMinutes) || 0), 0),
          completedCount: list.filter((i) => i.status === 'completed').length,
          inProgressCount: list.filter((i) => i.status === 'in-progress').length,
          notStartedCount: list.filter((i) => i.status === 'not-started').length,
          blockedCount: list.filter((i) => i.incompleteReason === 'blocked').length,
          carryForwardCount: list.filter((i) => i.status !== 'completed').length,
          priorityCompleted: list.filter((i) => i.status === 'completed' && i.project === 'Priority Task')
            .length,
          activitySnapshot: list.map((i) => ({
            id: i.id,
            title: i.title,
            project: i.project,
            status: i.status,
            minutes: i.minutes,
            actualMinutes: i.actualMinutes || 0,
            incompleteReason: i.incompleteReason || '',
            start: i.start,
          })),
          finalizedAt: new Date().toISOString(),
        };
        createdSnapshot = snapshot;
        const filteredSnapshots = (prev.plannerData.snapshots || []).filter((s) => s.date !== dateKey);
        return {
          ...prev,
          plannerData: {
            ...prev.plannerData,
            snapshots: [snapshot, ...filteredSnapshots].slice(0, 180),
          },
        };
      }, ['planner']);
      pushToast(`Day ${dateKey} finalized and saved to performance history.`, 'success');
      return createdSnapshot!;
    },
    [pushToast, updateAndPersist]
  );

  const scheduleProjectBatch = useCallback(
    (input: {
      project: string;
      startDate: string;
      endDate: string;
      dailyRepeat: boolean;
      lines: Array<{ title: string; minutes: number }>;
    }) => {
      let added = 0;
      let skippedDays = 0;
      updateAndPersist((prev) => {
        const startD = new Date(`${input.startDate}T12:00:00`);
        const endD = new Date(`${input.endDate}T12:00:00`);
        const workingDays = prev.plannerData.defaultSchedule.workingDays || [1, 2, 3, 4, 5];
        const nextItems = [...prev.plannerItems];
        const queue = [...input.lines];
        const cursor = new Date(startD);

        for (let guard = 0; guard < 120 && cursor <= endD; guard++) {
          const dateKey = localDateKey(cursor);
          if (!workingDays.includes(cursor.getDay())) {
            skippedDays++;
            cursor.setDate(cursor.getDate() + 1);
            continue;
          }
          const schedule = getEffectiveSchedule(prev.plannerData, dateKey);
          const dayItems = nextItems.filter((i) => i.date === dateKey);

          if (input.dailyRepeat) {
            for (const step of input.lines) {
              const slot = findFreeSlotForDay(dayItems, step.minutes, schedule);
              if (!slot) break;
              const entry: PlannerActivity = {
                id: createReliableId('plan'),
                title: step.title,
                project: input.project || 'Project',
                date: dateKey,
                minutes: step.minutes,
                start: slot,
                status: 'not-started',
                completed: false,
                createdAt: new Date().toISOString(),
                actualMinutes: 0,
              };
              dayItems.push(entry);
              nextItems.push(entry);
              added++;
            }
          } else {
            while (queue.length > 0) {
              const step = queue[0];
              const slot = findFreeSlotForDay(dayItems, step.minutes, schedule);
              if (!slot) break;
              queue.shift();
              const entry: PlannerActivity = {
                id: createReliableId('plan'),
                title: step.title,
                project: input.project || 'Project',
                date: dateKey,
                minutes: step.minutes,
                start: slot,
                status: 'not-started',
                completed: false,
                createdAt: new Date().toISOString(),
                actualMinutes: 0,
              };
              dayItems.push(entry);
              nextItems.push(entry);
              added++;
            }
            if (queue.length === 0) break;
          }
          cursor.setDate(cursor.getDate() + 1);
        }
        return { ...prev, plannerItems: nextItems };
      }, ['planner']);

      pushToast(`Scheduled ${added} project activities.`, added ? 'success' : 'warning');
      return { added, skippedDays };
    },
    [pushToast, updateAndPersist]
  );

  // Favorites & Screenshots
  const addFavorite = useCallback(
    (name: string, url: string) => {
      const created: FavoriteItem = { id: createReliableId('fav'), name, url };
      updateAndPersist((prev) => ({ ...prev, favorites: [created, ...prev.favorites] }), ['favorites']);
      pushToast('Favorite saved.', 'success');
      return created;
    },
    [pushToast, updateAndPersist]
  );

  const deleteFavorite = useCallback(
    async (id: string) => {
      const ok = await confirmAction({
        title: 'Move favorite to Recycle Bin?',
        message: 'It can be restored from the Recycle Bin for up to 30 days.',
        confirmLabel: 'Move to Bin',
        danger: true,
      });
      if (!ok) return;
      updateAndPersist((prev) => {
        const target = prev.favorites.find((f) => f.id === id);
        if (!target) return prev;
        return {
          ...prev,
          favorites: prev.favorites.filter((f) => f.id !== id),
          recycleBin: moveItemToRecycleBin(prev, target as unknown as Record<string, unknown>, 'favorite'),
        };
      }, ['favorites', 'recyclebin']);
      pushToast('Favorite moved to Recycle Bin.', 'info');
    },
    [confirmAction, moveItemToRecycleBin, pushToast, updateAndPersist]
  );

  const addScreenshot = useCallback(
    (item: Omit<ScreenshotItem, 'id' | 'date'>) => {
      const created: ScreenshotItem = {
        ...item,
        id: createReliableId('screenshot'),
        date: new Date().toISOString(),
      };
      updateAndPersist(
        (prev) => ({ ...prev, screenshots: [created, ...prev.screenshots] }),
        ['screenshots']
      );
      pushToast('Screenshot added to library.', 'success');
      return created;
    },
    [pushToast, updateAndPersist]
  );

  const deleteScreenshot = useCallback(
    async (id: string) => {
      const ok = await confirmAction({
        title: 'Move screenshot to Recycle Bin?',
        message: 'You can restore it from the Recycle Bin within 30 days.',
        confirmLabel: 'Move to Bin',
        danger: true,
      });
      if (!ok) return;
      updateAndPersist((prev) => {
        const target = prev.screenshots.find((s) => s.id === id);
        if (!target) return prev;
        return {
          ...prev,
          screenshots: prev.screenshots.filter((s) => s.id !== id),
          recycleBin: moveItemToRecycleBin(prev, target as unknown as Record<string, unknown>, 'screenshot'),
        };
      }, ['screenshots', 'recyclebin']);
      pushToast('Screenshot moved to Recycle Bin.', 'info');
    },
    [confirmAction, moveItemToRecycleBin, pushToast, updateAndPersist]
  );

  // Alarms & Notifications
  const addAlarm = useCallback(
    (input: {
      time: string;
      recurrence: AlarmRecurrence;
      soundEnabled: boolean;
      soundType: AlarmSoundType;
      taskName?: string | null;
      taskId?: string | null;
    }) => {
      const nextTime = getNextAlarmTime(
        { time: input.time, recurrence: input.recurrence, triggeredAt: null, scheduledFor: null },
        new Date(),
        false
      );
      const created: AlarmItem = {
        id: createReliableId('alarm'),
        time: input.time,
        recurrence: input.recurrence,
        active: true,
        soundEnabled: input.soundEnabled,
        soundType: input.soundType,
        taskName: input.taskName || null,
        taskId: input.taskId || null,
        createdAt: new Date().toISOString(),
        scheduledFor: input.recurrence === 'once' && nextTime ? nextTime.toISOString() : null,
        triggeredAt: null,
      };
      updateAndPersist((prev) => ({ ...prev, alarms: [created, ...prev.alarms] }), ['alarms']);
      pushToast('Alarm scheduled.', 'success');
      return created;
    },
    [pushToast, updateAndPersist]
  );

  const createAlarmForTask = useCallback(
    (taskId: string) => {
      const task = stateRef.current.tasks.find((t) => t.id === taskId);
      if (!task) return null;
      const defaultTime = task.dueTime || '09:00';
      const alarm = addAlarm({
        time: defaultTime,
        recurrence:
          task.recurrence === 'daily'
            ? 'daily'
            : task.recurrence === 'weekly'
            ? 'once'
            : 'once',
        soundEnabled: true,
        soundType: 'classic',
        taskName: task.text || task.name,
        taskId: task.id,
      });
      setActivePanelState('alarms');
      return alarm;
    },
    [addAlarm]
  );

  const toggleAlarmActive = useCallback(
    (id: string) => {
      updateAndPersist(
        (prev) => ({
          ...prev,
          alarms: prev.alarms.map((a) => (a.id === id ? { ...a, active: !a.active, triggeredAt: null } : a)),
        }),
        ['alarms']
      );
    },
    [updateAndPersist]
  );

  const deleteAlarm = useCallback(
    (id: string) => {
      updateAndPersist((prev) => ({ ...prev, alarms: prev.alarms.filter((a) => a.id !== id) }), ['alarms']);
      pushToast('Alarm deleted.', 'info');
    },
    [pushToast, updateAndPersist]
  );

  const stopRingingAlarm = useCallback(() => {
    stopAlarmLoop();
    setRingingAlarm(null);
  }, []);

  const logAndNotify = useCallback(
    (title: string, body: string, tag?: string) => {
      sendBrowserNotification(title, body, tag);
      const entry = {
        id: createReliableId('notif'),
        title,
        body,
        firedAt: new Date().toISOString(),
      };
      updateAndPersist(
        (prev) => ({
          ...prev,
          notificationLog: [entry, ...prev.notificationLog].slice(0, 50),
        }),
        ['notificationState']
      );
      pushToast(`${title}: ${body}`, 'info');
    },
    [pushToast, updateAndPersist]
  );

  const requestNotificationAccess = useCallback(async () => {
    const result = await requestBrowserNotificationPermission();
    setNotificationEnv(getNotificationEnvironment());
    if (result === 'granted') {
      pushToast('Browser notifications enabled.', 'success');
    } else if (result === 'denied') {
      pushToast('Browser notifications were blocked. Enable them in site settings.', 'warning');
    }
    return result;
  }, [pushToast]);

  const clearNotificationHistory = useCallback(() => {
    updateAndPersist(
      (prev) => ({ ...prev, notificationLog: [] }),
      ['notificationState']
    );
    pushToast('Notification log cleared.', 'info');
  }, [pushToast, updateAndPersist]);

  // Background 15-second Alarm & Notification Engine
  useEffect(() => {
    if (!isHydrated) return;
    const tick = () => {
      const now = new Date();
      const currentNowMs = now.getTime();
      setNowMs(currentNowMs);
      const prev = stateRef.current;
      let changedAlarms = false;
      let changedReminders = false;
      let changedNotifs = false;

      const nextAlarms = prev.alarms.map((alarm) => {
        if (!alarm.active) return alarm;
        const target = getNextAlarmTime(alarm, now, false);
        if (!target) return alarm;
        const diff = currentNowMs - target.getTime();
        if (diff >= 0 && diff < 60_000) {
          const lastTrig = alarm.triggeredAt ? new Date(alarm.triggeredAt).getTime() : 0;
          if (currentNowMs - lastTrig < 62_000) return alarm;
          changedAlarms = true;
          const updated: AlarmItem = {
            ...alarm,
            triggeredAt: now.toISOString(),
            active: alarm.recurrence === 'once' ? false : alarm.active,
          };
          setRingingAlarm(updated);
          if (alarm.soundEnabled) {
            startAlarmLoop(alarm.soundType, () => setRingingAlarm(null));
          }
          sendBrowserNotification(
            alarm.taskName || 'Digital Workspace Alarm',
            `Alarm scheduled for ${alarm.time}`,
            `alarm-${alarm.id}`
          );
          return updated;
        }
        return alarm;
      });

      const nextReminders = prev.reminders.map((rem) => {
        if (!rem.enabled) return rem;
        if (currentNowMs >= rem.nextFireAt) {
          changedReminders = true;
          changedNotifs = true;
          sendBrowserNotification('Task Reminder', rem.taskName, `rem-${rem.id}`);
          return {
            ...rem,
            lastFiredAt: currentNowMs,
            nextFireAt: currentNowMs + rem.intervalMinutes * 60_000,
          };
        }
        return rem;
      });

      const nextHistory = { ...prev.sentNotificationHistory };
      const newLogs = [...prev.notificationLog];

      // Due task check (once per task per stage)
      for (const task of prev.tasks) {
        if (task.completed || !task.dueDate) continue;
        const due = buildLocalDueDate(task.dueDate, task.dueTime);
        if (!due) continue;
        const minsLeft = Math.round((due.getTime() - currentNowMs) / 60000);
        const sentStages = nextHistory[task.id] || [];
        let stageToLog: string | null = null;
        if (minsLeft <= 0 && !sentStages.includes('due')) stageToLog = 'due';
        else if (minsLeft > 0 && minsLeft <= 15 && !sentStages.includes('15m')) stageToLog = '15m';

        if (stageToLog) {
          changedNotifs = true;
          nextHistory[task.id] = [...sentStages, stageToLog];
          const label = stageToLog === 'due' ? 'Task due now' : `Due in ${minsLeft}m`;
          sendBrowserNotification(label, task.text || task.name, `task-${task.id}-${stageToLog}`);
          newLogs.unshift({
            id: createReliableId('notif'),
            title: label,
            body: task.text || task.name,
            firedAt: now.toISOString(),
          });
        }
      }

      if (changedAlarms || changedReminders || changedNotifs) {
        const nextState: WorkspaceState = {
          ...prev,
          alarms: changedAlarms ? nextAlarms : prev.alarms,
          reminders: changedReminders ? nextReminders : prev.reminders,
          sentNotificationHistory: nextHistory,
          notificationLog: newLogs.slice(0, 50),
        };
        stateRef.current = nextState;
        setState(nextState);
        const buckets: BucketKey[] = [];
        if (changedAlarms) buckets.push('alarms');
        if (changedReminders) buckets.push('reminders');
        if (changedNotifs) buckets.push('notificationState');
        persistBuckets(nextState, buckets);
      }
    };

    const interval = window.setInterval(tick, 15_000);
    return () => window.clearInterval(interval);
  }, [isHydrated, persistBuckets]);

  // Pomodoro Focus Timer Actions & 1-Second Live Ticker
  const markLinkedItemsCompleted = useCallback(
    ({ taskId, activityId }: { taskId?: string | null; activityId?: string | null }) => {
      const buckets: BucketKey[] = [];
      const current = stateRef.current;
      const targetTask = taskId ? current.tasks.find((t) => t.id === taskId) : null;
      const targetAct = activityId ? current.plannerItems.find((p) => p.id === activityId) : null;

      if (!targetTask && !targetAct) return;

      if (targetTask && !targetTask.completed) buckets.push('tasks');
      if (targetAct && targetAct.status !== 'completed') buckets.push('planner');

      updateAndPersist((prev) => {
        const nextTasks = targetTask
          ? prev.tasks.map((t) =>
              t.id === targetTask.id
                ? { ...t, completed: true, completedAt: new Date().toISOString() }
                : t
            )
          : prev.tasks;

        const nextPlannerItems = targetAct
          ? prev.plannerItems.map((p) =>
              p.id === targetAct.id
                ? {
                    ...p,
                    status: 'completed' as PlannerStatus,
                    completed: true,
                    completedAt: new Date().toISOString(),
                  }
                : p
            )
          : prev.plannerItems;

        return {
          ...prev,
          tasks: nextTasks,
          plannerItems: nextPlannerItems,
        };
      }, buckets);

      const name = targetTask?.text || targetAct?.title || 'Item';
      pushToast(`Marked "${name}" completed.`, 'success');
    },
    [pushToast, updateAndPersist]
  );

  const finishPomodoroSession = useCallback(
    (completedNaturally: boolean) => {
      const current = stateRef.current;
      const runtime = current.pomodoroRuntime;
      const settings = current.pomodoroSettings;
      const now = Date.now();
      const totalSec = getPomodoroDurationSeconds(runtime.mode, settings);
      const remainingSec = getPomodoroRemainingSeconds(runtime, now);
      const elapsedSec = Math.max(0, totalSec - remainingSec);
      const actualMinutes = completedNaturally
        ? Math.max(1, Math.round(totalSec / 60))
        : Math.max(1, Math.round(elapsedSec / 60));

      const defaultModeLabel =
        runtime.mode === 'focus'
          ? 'Focus Session'
          : runtime.mode === 'short-break'
          ? 'Short Break'
          : 'Long Break';

      const nowIso = new Date(now).toISOString();

      const { nextTasks, nextPlannerItems, talliedTaskId, talliedActivityId } =
        runtime.mode === 'focus'
          ? tallyPomodoroFocusMinutes({
              tasks: current.tasks,
              plannerItems: current.plannerItems,
              linkedTaskId: runtime.linkedTaskId,
              linkedActivityId: runtime.linkedActivityId,
              minutes: actualMinutes,
            })
          : {
              nextTasks: current.tasks,
              nextPlannerItems: current.plannerItems,
              talliedTaskId: null,
              talliedActivityId: null,
            };

      const logEntry: PomodoroSessionLog = {
        id: createReliableId('pomo'),
        mode: runtime.mode,
        label: runtime.label.trim() || defaultModeLabel,
        activityId: talliedActivityId,
        taskId: talliedTaskId,
        plannedMinutes: Math.max(1, Math.round(totalSec / 60)),
        actualMinutes,
        date: localDateKey(new Date(now)),
        startedAt: runtime.startedAt || nowIso,
        completedAt: nowIso,
        completed: completedNaturally,
      };

      const nextFocusCount =
        runtime.mode === 'focus' ? runtime.completedFocusCount + 1 : runtime.completedFocusCount;
      const nextMode = getNextPomodoroMode(
        runtime.mode,
        nextFocusCount,
        settings.longBreakInterval
      );
      const nextDurationSec = getPomodoroDurationSeconds(nextMode, settings);
      const shouldAutoStart =
        completedNaturally && runtime.mode === 'focus' && settings.autoStartBreak;

      const bucketsToSave: BucketKey[] = ['pomodoro', 'notificationState'];
      if (talliedActivityId) bucketsToSave.push('planner');
      if (talliedTaskId) bucketsToSave.push('tasks');

      const notifTitle =
        runtime.mode === 'focus' ? 'Pomodoro focus complete' : 'Break complete';
      const notifBody =
        runtime.mode === 'focus'
          ? `Logged ${actualMinutes}m on "${logEntry.label}". Time for a break.`
          : 'Break finished. Ready for your next focus session.';

      updateAndPersist((prev) => {
        return {
          ...prev,
          tasks: nextTasks,
          plannerItems: nextPlannerItems,
          pomodoroSessions: [logEntry, ...prev.pomodoroSessions].slice(0, 150),
          pomodoroRuntime: {
            ...prev.pomodoroRuntime,
            mode: nextMode,
            status: shouldAutoStart ? 'running' : 'idle',
            remainingSeconds: nextDurationSec,
            endAtMs: shouldAutoStart ? now + nextDurationSec * 1000 : null,
            startedAt: shouldAutoStart ? nowIso : null,
            completedFocusCount: nextFocusCount,
          },
          notificationLog: [
            {
              id: createReliableId('notif'),
              title: notifTitle,
              body: notifBody,
              firedAt: nowIso,
            },
            ...prev.notificationLog,
          ].slice(0, 50),
        };
      }, bucketsToSave);

      setPomodoroNowMs(now);
      if (settings.soundEnabled) {
        playPomodoroChime(settings.soundType, runtime.mode !== 'focus');
      }
      if (stateRef.current.ambientSettings?.autoPlayWithPomodoro && !shouldAutoStart) {
        setAmbientPlaying(false);
      } else if (stateRef.current.ambientSettings?.autoPlayWithPomodoro && nextMode !== 'focus') {
        setAmbientPlaying(false);
      }
      sendBrowserNotification(notifTitle, notifBody, `pomodoro-${logEntry.id}`);

      // Subtle non-blocking prompt if linked task or planner block is not yet completed
      const linkedTaskObj = talliedTaskId
        ? current.tasks.find((t) => t.id === talliedTaskId)
        : null;
      const linkedActObj = talliedActivityId
        ? current.plannerItems.find((p) => p.id === talliedActivityId)
        : null;
      const canPromptComplete =
        runtime.mode === 'focus' &&
        ((linkedTaskObj && !linkedTaskObj.completed) ||
          (linkedActObj && linkedActObj.status !== 'completed'));

      if (canPromptComplete) {
        const itemLabel = linkedTaskObj?.text || linkedActObj?.title || logEntry.label;
        pushToast(
          `Logged ${actualMinutes}m on "${itemLabel}".`,
          'success',
          {
            label: 'Mark Complete',
            onClick: () => {
              markLinkedItemsCompleted({
                taskId: linkedTaskObj?.id,
                activityId: linkedActObj?.id,
              });
            },
          },
          10000
        );
      } else {
        pushToast(`${notifTitle} · ${actualMinutes}m logged.`, 'success');
      }
    },
    [markLinkedItemsCompleted, pushToast, updateAndPersist]
  );

  const startPomodoro = useCallback(() => {
    const now = Date.now();
    setPomodoroNowMs(now);
    const current = stateRef.current;
    if (
      current.pomodoroRuntime.mode === 'focus' &&
      current.ambientSettings?.autoPlayWithPomodoro
    ) {
      const toggled = toggleAmbientMasterPlay(current.ambientSettings, false);
      if (toggled.nextSettings !== current.ambientSettings) {
        updateAndPersist((prev) => ({ ...prev, ambientSettings: toggled.nextSettings }), ['pomodoro']);
      }
      setAmbientPlaying(true);
    }
    updateAndPersist((prev) => {
      const runtime = prev.pomodoroRuntime;
      if (runtime.status === 'running') return prev;
      const defaultSec = getPomodoroDurationSeconds(runtime.mode, prev.pomodoroSettings);
      const rem = runtime.remainingSeconds > 0 ? runtime.remainingSeconds : defaultSec;
      return {
        ...prev,
        pomodoroRuntime: {
          ...runtime,
          status: 'running',
          remainingSeconds: rem,
          endAtMs: now + rem * 1000,
          startedAt: runtime.startedAt || new Date(now).toISOString(),
        },
      };
    }, ['pomodoro']);
  }, [updateAndPersist]);

  const pausePomodoro = useCallback(() => {
    const now = Date.now();
    setPomodoroNowMs(now);
    if (stateRef.current.ambientSettings?.autoPlayWithPomodoro) {
      setAmbientPlaying(false);
    }
    updateAndPersist((prev) => {
      const runtime = prev.pomodoroRuntime;
      if (runtime.status !== 'running') return prev;
      const rem = getPomodoroRemainingSeconds(runtime, now);
      return {
        ...prev,
        pomodoroRuntime: {
          ...runtime,
          status: 'paused',
          remainingSeconds: rem,
          endAtMs: null,
        },
      };
    }, ['pomodoro']);
  }, [updateAndPersist]);

  const resetPomodoro = useCallback(() => {
    const now = Date.now();
    setPomodoroNowMs(now);
    if (stateRef.current.ambientSettings?.autoPlayWithPomodoro) {
      setAmbientPlaying(false);
    }
    updateAndPersist((prev) => {
      const fullSec = getPomodoroDurationSeconds(prev.pomodoroRuntime.mode, prev.pomodoroSettings);
      return {
        ...prev,
        pomodoroRuntime: {
          ...prev.pomodoroRuntime,
          status: 'idle',
          remainingSeconds: fullSec,
          endAtMs: null,
          startedAt: null,
        },
      };
    }, ['pomodoro']);
  }, [updateAndPersist]);

  const switchPomodoroMode = useCallback(
    (mode: PomodoroMode) => {
      const now = Date.now();
      setPomodoroNowMs(now);
      updateAndPersist((prev) => {
        const fullSec = getPomodoroDurationSeconds(mode, prev.pomodoroSettings);
        return {
          ...prev,
          pomodoroRuntime: {
            ...prev.pomodoroRuntime,
            mode,
            status: 'idle',
            remainingSeconds: fullSec,
            endAtMs: null,
            startedAt: null,
          },
        };
      }, ['pomodoro']);
    },
    [updateAndPersist]
  );

  const completePomodoroEarly = useCallback(() => {
    finishPomodoroSession(false);
  }, [finishPomodoroSession]);

  const setPomodoroLabel = useCallback(
    (label: string) => {
      updateAndPersist(
        (prev) => ({
          ...prev,
          pomodoroRuntime: {
            ...prev.pomodoroRuntime,
            label,
          },
        }),
        ['pomodoro']
      );
    },
    [updateAndPersist]
  );

  const setPomodoroLinkedActivity = useCallback(
    (activityId: string | null) => {
      updateAndPersist((prev) => {
        const activity = activityId
          ? prev.plannerItems.find((p) => p.id === activityId) || null
          : null;
        return {
          ...prev,
          pomodoroRuntime: {
            ...prev.pomodoroRuntime,
            linkedActivityId: activity ? activity.id : null,
            linkedTaskId: activity?.taskId || null,
            label: activity ? activity.title : prev.pomodoroRuntime.label,
          },
        };
      }, ['pomodoro']);
    },
    [updateAndPersist]
  );

  const setPomodoroLinkedTask = useCallback(
    (taskId: string | null) => {
      updateAndPersist((prev) => {
        const task = taskId ? prev.tasks.find((t) => t.id === taskId) || null : null;
        return {
          ...prev,
          pomodoroRuntime: {
            ...prev.pomodoroRuntime,
            linkedTaskId: task ? task.id : null,
            label: task ? task.text || task.name : prev.pomodoroRuntime.label,
          },
        };
      }, ['pomodoro']);
    },
    [updateAndPersist]
  );

  const startPomodoroForActivity = useCallback(
    (activityId: string) => {
      const now = Date.now();
      setPomodoroNowMs(now);
      const activity = stateRef.current.plannerItems.find((p) => p.id === activityId);
      if (!activity) return;
      if (stateRef.current.ambientSettings?.autoPlayWithPomodoro) {
        const toggled = toggleAmbientMasterPlay(stateRef.current.ambientSettings, false);
        if (toggled.nextSettings !== stateRef.current.ambientSettings) {
          updateAndPersist((prev) => ({ ...prev, ambientSettings: toggled.nextSettings }), ['pomodoro']);
        }
        setAmbientPlaying(true);
      }
      updateAndPersist((prev) => {
        const focusSec = getPomodoroDurationSeconds('focus', prev.pomodoroSettings);
        return {
          ...prev,
          pomodoroRuntime: {
            ...prev.pomodoroRuntime,
            mode: 'focus',
            status: 'running',
            remainingSeconds: focusSec,
            endAtMs: now + focusSec * 1000,
            startedAt: new Date(now).toISOString(),
            label: activity.title,
            linkedActivityId: activity.id,
            linkedTaskId: activity.taskId || null,
          },
        };
      }, ['pomodoro']);
      pushToast(`Started Pomodoro focus on "${activity.title}".`, 'info');
    },
    [pushToast, updateAndPersist]
  );

  const startPomodoroForTask = useCallback(
    (taskId: string) => {
      const task = stateRef.current.tasks.find((t) => t.id === taskId);
      if (!task) return;
      const cleanLabel = (task.text || task.name).trim();
      const now = Date.now();
      setPomodoroNowMs(now);
      if (stateRef.current.ambientSettings?.autoPlayWithPomodoro) {
        const toggled = toggleAmbientMasterPlay(stateRef.current.ambientSettings, false);
        if (toggled.nextSettings !== stateRef.current.ambientSettings) {
          updateAndPersist((prev) => ({ ...prev, ambientSettings: toggled.nextSettings }), ['pomodoro']);
        }
        setAmbientPlaying(true);
      }
      const todayKey = localDateKey(new Date(now));
      const matchedAct = stateRef.current.plannerItems.find(
        (p) => p.taskId === task.id && p.date === todayKey
      );
      updateAndPersist((prev) => {
        const focusSec = getPomodoroDurationSeconds('focus', prev.pomodoroSettings);
        return {
          ...prev,
          pomodoroRuntime: {
            ...prev.pomodoroRuntime,
            mode: 'focus',
            status: 'running',
            remainingSeconds: focusSec,
            endAtMs: now + focusSec * 1000,
            startedAt: new Date(now).toISOString(),
            label: cleanLabel,
            linkedActivityId: matchedAct ? matchedAct.id : null,
            linkedTaskId: task.id,
          },
        };
      }, ['pomodoro']);
      pushToast(`Started Pomodoro focus on "${cleanLabel}".`, 'info');
    },
    [pushToast, updateAndPersist]
  );

  const startPomodoroForLabel = useCallback(
    (rawLabel: string) => {
      const cleanLabel = rawLabel.trim();
      if (!cleanLabel) return;
      const now = Date.now();
      setPomodoroNowMs(now);
      if (stateRef.current.ambientSettings?.autoPlayWithPomodoro) {
        const toggled = toggleAmbientMasterPlay(stateRef.current.ambientSettings, false);
        if (toggled.nextSettings !== stateRef.current.ambientSettings) {
          updateAndPersist((prev) => ({ ...prev, ambientSettings: toggled.nextSettings }), ['pomodoro']);
        }
        setAmbientPlaying(true);
      }
      updateAndPersist((prev) => {
        const focusSec = getPomodoroDurationSeconds('focus', prev.pomodoroSettings);
        return {
          ...prev,
          pomodoroRuntime: {
            ...prev.pomodoroRuntime,
            mode: 'focus',
            status: 'running',
            remainingSeconds: focusSec,
            endAtMs: now + focusSec * 1000,
            startedAt: new Date(now).toISOString(),
            label: cleanLabel,
            linkedActivityId: null,
            linkedTaskId: null,
          },
        };
      }, ['pomodoro']);
      pushToast(`Started Pomodoro focus on "${cleanLabel}".`, 'info');
    },
    [pushToast, updateAndPersist]
  );

  const updatePomodoroSettings = useCallback(
    (patch: Partial<PomodoroSettings>) => {
      const now = Date.now();
      setPomodoroNowMs(now);
      updateAndPersist((prev) => {
        const nextSettings = normalizePomodoroSettings({
          ...prev.pomodoroSettings,
          ...patch,
        });
        const runtime = prev.pomodoroRuntime;
        const nextRemaining =
          runtime.status === 'idle'
            ? getPomodoroDurationSeconds(runtime.mode, nextSettings)
            : runtime.remainingSeconds;
        return {
          ...prev,
          pomodoroSettings: nextSettings,
          pomodoroRuntime: {
            ...runtime,
            remainingSeconds: nextRemaining,
          },
        };
      }, ['pomodoro']);
    },
    [updateAndPersist]
  );

  const deletePomodoroSession = useCallback(
    (id: string) => {
      updateAndPersist(
        (prev) => ({
          ...prev,
          pomodoroSessions: prev.pomodoroSessions.filter((s) => s.id !== id),
        }),
        ['pomodoro']
      );
      pushToast('Focus session removed from log.', 'info');
    },
    [pushToast, updateAndPersist]
  );

  const clearPomodoroSessions = useCallback(() => {
    updateAndPersist(
      (prev) => ({
        ...prev,
        pomodoroSessions: [],
      }),
      ['pomodoro']
    );
    pushToast('Pomodoro session log cleared.', 'info');
  }, [pushToast, updateAndPersist]);

  // 1-second ticker while Pomodoro timer is actively running
  useEffect(() => {
    if (!isHydrated) return;
    if (state.pomodoroRuntime.status !== 'running') return;

    const checkTick = () => {
      const now = Date.now();
      setPomodoroNowMs(now);
      const runtime = stateRef.current.pomodoroRuntime;
      if (runtime.status === 'running' && getPomodoroRemainingSeconds(runtime, now) <= 0) {
        finishPomodoroSession(true);
      }
    };

    checkTick();
    const timer = window.setInterval(checkTick, 1000);
    return () => window.clearInterval(timer);
  }, [finishPomodoroSession, isHydrated, state.pomodoroRuntime.status]);

  // Ambient Sound Generator Controls & Web Audio Sync
  const toggleAmbientPlay = useCallback(() => {
    const result = toggleAmbientMasterPlay(stateRef.current.ambientSettings, ambientPlaying);
    if (result.nextSettings !== stateRef.current.ambientSettings) {
      updateAndPersist(
        (prev) => ({
          ...prev,
          ambientSettings: result.nextSettings,
        }),
        ['pomodoro']
      );
    }
    setAmbientPlaying(result.nextPlaying);
  }, [ambientPlaying, updateAndPersist]);

  const toggleAmbientSound = useCallback(
    (id: AmbientSoundId) => {
      const result = toggleAmbientChannel(stateRef.current.ambientSettings, id, ambientPlaying);
      updateAndPersist(
        (prev) => ({
          ...prev,
          ambientSettings: result.nextSettings,
        }),
        ['pomodoro']
      );
      setAmbientPlaying(result.nextPlaying);
    },
    [ambientPlaying, updateAndPersist]
  );

  const setAmbientChannelVolume = useCallback(
    (id: AmbientSoundId, volume: number) => {
      const clamped = Math.max(0, Math.min(100, Math.round(Number(volume) || 0)));
      updateAndPersist(
        (prev) => ({
          ...prev,
          ambientSettings: {
            ...prev.ambientSettings,
            channels: {
              ...prev.ambientSettings.channels,
              [id]: {
                ...prev.ambientSettings.channels[id],
                volume: clamped,
              },
            },
          },
        }),
        ['pomodoro']
      );
    },
    [updateAndPersist]
  );

  const setAmbientMasterVolume = useCallback(
    (volume: number) => {
      const clamped = Math.max(0, Math.min(100, Math.round(Number(volume) || 0)));
      updateAndPersist(
        (prev) => ({
          ...prev,
          ambientSettings: {
            ...prev.ambientSettings,
            masterVolume: clamped,
          },
        }),
        ['pomodoro']
      );
    },
    [updateAndPersist]
  );

  const setAmbientAutoPlayWithPomodoro = useCallback(
    (enabled: boolean) => {
      updateAndPersist(
        (prev) => ({
          ...prev,
          ambientSettings: {
            ...prev.ambientSettings,
            autoPlayWithPomodoro: enabled,
          },
        }),
        ['pomodoro']
      );
    },
    [updateAndPersist]
  );

  useEffect(() => {
    if (!isHydrated) return;
    syncAmbientAudio(state.ambientSettings, ambientPlaying);
  }, [ambientPlaying, isHydrated, state.ambientSettings]);

  useEffect(() => {
    return () => {
      stopAllAmbientAudio();
    };
  }, []);

  // Recycle Bin
  const restoreFromRecycleBin = useCallback(
    (id: string) => {
      updateAndPersist((prev) => {
        const item = prev.recycleBin.find((r) => r.id === id);
        if (!item) return prev;
        const { deletedAt: _d, type, ...rest } = item;
        const remaining = prev.recycleBin.filter((r) => r.id !== id);

        switch (type) {
          case 'note':
            return { ...prev, recycleBin: remaining, notes: [rest as unknown as NoteItem, ...prev.notes] };
          case 'task':
            return { ...prev, recycleBin: remaining, tasks: [rest as unknown as TaskItem, ...prev.tasks] };
          case 'todo':
            return { ...prev, recycleBin: remaining, todolist: [rest as unknown as TodoItem, ...prev.todolist] };
          case 'collaborative':
            return {
              ...prev,
              recycleBin: remaining,
              collaborative: [rest as unknown as CollaborativeNoteItem, ...prev.collaborative],
            };
          case 'favorite':
            return {
              ...prev,
              recycleBin: remaining,
              favorites: [rest as unknown as FavoriteItem, ...prev.favorites],
            };
          case 'screenshot':
            return {
              ...prev,
              recycleBin: remaining,
              screenshots: [rest as unknown as ScreenshotItem, ...prev.screenshots],
            };
          case 'habit':
            return { ...prev, recycleBin: remaining, habits: [rest as unknown as HabitItem, ...prev.habits] };
          case 'learning path':
            return {
              ...prev,
              recycleBin: remaining,
              learningPaths: [rest as unknown as LearningPathItem, ...prev.learningPaths],
            };
          default:
            return prev;
        }
      }, ['recyclebin', 'notes', 'tasks', 'todolist', 'collaborative', 'favorites', 'screenshots', 'habits', 'learningPaths']);
      pushToast('Item restored from Recycle Bin.', 'success');
    },
    [pushToast, updateAndPersist]
  );

  const deletePermanentlyFromRecycleBin = useCallback(
    async (id: string) => {
      const ok = await confirmAction({
        title: 'Permanently delete item?',
        message: 'This action cannot be undone.',
        confirmLabel: 'Delete Permanently',
        danger: true,
      });
      if (!ok) return;
      updateAndPersist(
        (prev) => ({
          ...prev,
          recycleBin: prev.recycleBin.filter((r) => r.id !== id),
        }),
        ['recyclebin']
      );
      pushToast('Item permanently deleted.', 'info');
    },
    [confirmAction, pushToast, updateAndPersist]
  );

  const emptyRecycleBin = useCallback(async () => {
    const ok = await confirmAction({
      title: 'Empty Recycle Bin?',
      message: 'All items in the Recycle Bin will be permanently removed. An undo point will be saved first.',
      confirmLabel: 'Empty Bin',
      danger: true,
    });
    if (!ok) return;
    await saveUndoSnapshot(stateRef.current, 'Empty Recycle Bin');
    updateAndPersist((prev) => ({ ...prev, recycleBin: [] }), ['recyclebin']);
    await refreshDataProtectionMeta();
    pushToast('Recycle Bin emptied.', 'info');
  }, [confirmAction, pushToast, refreshDataProtectionMeta, updateAndPersist]);

  // Global keyboard shortcuts (?, Cmd/Ctrl+K, quick-jump overlay keys, Alt+key panels)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const isCmdOrCtrl = e.metaKey || e.ctrlKey;
      if (isCmdOrCtrl && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsShortcutsOverlayOpen(false);
        setIsDataProtectionOpen(false);
        setIsCommandPaletteOpen((open) => !open);
        return;
      }

      const isEditable = isEditableTarget(e.target as HTMLElement | null);
      const hasBlockingDialog = Boolean(pendingDialog);

      if (
        shouldToggleShortcutsOverlay({
          key: e.key,
          code: e.code,
          shiftKey: e.shiftKey,
          ctrlKey: e.ctrlKey,
          metaKey: e.metaKey,
          altKey: e.altKey,
          isEditable,
          hasBlockingDialog,
        })
      ) {
        e.preventDefault();
        setIsCommandPaletteOpen(false);
        setIsDataProtectionOpen(false);
        setIsShortcutsOverlayOpen((open) => !open);
        return;
      }

      if (isShortcutsOverlayOpen && !isEditable && !hasBlockingDialog) {
        const quickPanel = resolveOverlayQuickJumpKey({
          key: e.key,
          altKey: e.altKey,
          ctrlKey: e.ctrlKey,
          metaKey: e.metaKey,
        });
        if (quickPanel) {
          e.preventDefault();
          setActivePanel(quickPanel);
          setIsShortcutsOverlayOpen(false);
          return;
        }
      }

      const globalPanel = resolveGlobalPanelShortcut({
        key: e.key,
        altKey: e.altKey,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
      });
      if (globalPanel) {
        e.preventDefault();
        setIsShortcutsOverlayOpen(false);
        setIsCommandPaletteOpen(false);
        setActivePanel(globalPanel);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isShortcutsOverlayOpen, pendingDialog, setActivePanel]);

  const value: WorkspaceContextValue = {
    state,
    nowMs,
    isHydrated,
    activePanel,
    setActivePanel,
    jumpToRecord,
    highlightedRecordId,
    clearHighlight,
    calendarPrefillDate,
    setCalendarPrefillDate,

    searchQuery,
    setSearchQuery,
    searchFilter,
    setSearchFilter,
    isCommandPaletteOpen,
    setIsCommandPaletteOpen,
    isShortcutsOverlayOpen,
    setIsShortcutsOverlayOpen,
    isDataProtectionOpen,
    setIsDataProtectionOpen,

    saveStatus,
    folderHandle,
    folderName: folderHandle?.name || null,
    folderPermissionGranted,
    isFolderSyncSupported: isFileSystemAccessSupported(),
    folderSyncAvailability,
    connectFolder,
    reconnectFolder,
    disconnectFolder,

    exportFullBackup,
    importBackupPayload,
    loadSampleWorkspace,
    undoLastBulkChange,
    undoSnapshotInfo,
    protectionEvents,
    storageEstimate,
    refreshDataProtectionMeta,

    toggleDarkMode,

    upsertNote,
    deleteNote,
    upsertCollaborativeNote,
    toggleCollaborativeLike,
    deleteCollaborativeNote,

    createTask,
    updateTask,
    toggleTask,
    toggleTaskPriority,
    deleteTask,
    createAlarmForTask,
    cancelTaskReminders,
    clearAllRepeatingReminders,

    createTodo,
    updateTodo,
    updateTodoStatus,
    toggleTodoPriority,
    deleteTodo,

    upsertHabit,
    setHabitCheckIn,
    toggleHabitArchive,
    deleteHabit,
    importHabits,

    upsertLearningPath,
    toggleLearningStep,
    reorderLearningStep,
    addLearningSession,
    setLearningPathStatus,
    deleteLearningPath,
    importLearningPaths,

    addPlannerActivity,
    updatePlannerActivity,
    setPlannerStatus,
    setPlannerIncompleteReason,
    setPlannerReminder,
    togglePlannerTimer,
    deletePlannerActivity,
    saveWorkSchedule,
    saveDayException,
    autoPlanPendingTasks,
    moveUnfinishedForward,
    finalizePlannerDay,
    scheduleProjectBatch,

    pomodoroNowMs,
    startPomodoro,
    pausePomodoro,
    resetPomodoro,
    switchPomodoroMode,
    completePomodoroEarly,
    setPomodoroLabel,
    setPomodoroLinkedActivity,
    setPomodoroLinkedTask,
    startPomodoroForActivity,
    startPomodoroForTask,
    startPomodoroForLabel,
    updatePomodoroSettings,
    deletePomodoroSession,
    clearPomodoroSessions,

    ambientPlaying,
    toggleAmbientPlay,
    toggleAmbientSound,
    setAmbientChannelVolume,
    setAmbientMasterVolume,
    setAmbientAutoPlayWithPomodoro,

    addFavorite,
    deleteFavorite,
    addScreenshot,
    deleteScreenshot,

    addAlarm,
    toggleAlarmActive,
    deleteAlarm,
    ringingAlarm,
    stopRingingAlarm,
    notificationEnv,
    requestNotificationAccess,
    logAndNotify,
    clearNotificationHistory,

    restoreFromRecycleBin,
    deletePermanentlyFromRecycleBin,
    emptyRecycleBin,

    toasts,
    pushToast,
    dismissToast,
    confirmAction,
    showInfoDialog,
    pendingDialog,
    resolvePendingDialog,
  };

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used inside WorkspaceProvider');
  }
  return ctx;
}

export { defaultPlannerWorkspaceData };
