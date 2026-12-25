import {
  createReliableId,
  defaultAmbientSoundSettings,
  defaultPlannerWorkspaceData,
  defaultPomodoroRuntime,
  defaultPomodoroSettings,
  isAllowedImageDataUrl,
  localDateKey,
  normalizeAmbientSoundSettings,
  normalizeHabitRecords,
  normalizeLearningPathRecords,
  normalizePomodoroRuntime,
  normalizePomodoroSettings,
  normalizeRecordList,
  validateImportPayload,
} from './pure-logic';
import type {
  AlarmItem,
  BucketKey,
  CollaborativeNoteItem,
  DataProtectionEvent,
  FavoriteItem,
  HabitItem,
  LearningPathItem,
  NoteItem,
  NotificationLogEntry,
  PlannerActivity,
  PlannerWorkspaceData,
  PomodoroSessionLog,
  RecycleBinItem,
  RepeatingReminder,
  ScreenshotItem,
  TaskItem,
  TodoItem,
  WorkspaceState,
} from './types';

const DB_NAME = 'DigitalDeskDB';
const DB_VERSION = 1;
const STORE_NAME = 'settings';
const UNDO_SNAPSHOT_KEY = 'digitaldesk-undo-snapshot';
const FOLDER_HANDLE_KEY = 'dataDirectory';
const PROTECTION_EVENTS_KEY = 'digitaldesk-protection-events';

export const BUCKET_FILENAMES: Record<BucketKey, string> = {
  notes: 'notes.json',
  tasks: 'tasks.json',
  todolist: 'todolist.json',
  habits: 'habits.json',
  learningPaths: 'learning-paths.json',
  collaborative: 'collaborative.json',
  favorites: 'favorites.json',
  screenshots: 'screenshots.json',
  recyclebin: 'recyclebin.json',
  alarms: 'alarms.json',
  reminders: 'reminders.json',
  planner: 'planner-workspace.json',
  pomodoro: 'pomodoro.json',
  theme: 'settings.json',
  notificationState: 'notifications.json',
};

export interface FileSystemDirectoryHandleLike {
  name: string;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<FileSystemFileHandleLike>;
  queryPermission?: (opts: { mode: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?: (opts: { mode: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
}

export interface FileSystemFileHandleLike {
  getFile(): Promise<File>;
  createWritable(): Promise<{
    write(data: string): Promise<void>;
    close(): Promise<void>;
  }>;
}

export interface IntegrityCheckRow {
  bucket: BucketKey;
  filename: string;
  status: 'ok' | 'missing' | 'corrupted';
  records: number;
  message: string;
}

export function createInitialWorkspaceState(): WorkspaceState {
  return {
    notes: [],
    tasks: [],
    todolist: [],
    habits: [],
    learningPaths: [],
    collaborative: [],
    favorites: [],
    screenshots: [],
    recycleBin: [],
    alarms: [],
    reminders: [],
    plannerItems: [],
    plannerData: defaultPlannerWorkspaceData(),
    pomodoroSessions: [],
    pomodoroSettings: defaultPomodoroSettings(),
    pomodoroRuntime: defaultPomodoroRuntime(),
    ambientSettings: defaultAmbientSoundSettings(),
    notificationLog: [],
    sentNotificationHistory: {},
    darkMode: false,
  };
}

function openDB(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB unavailable'));
  }
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

export async function idbGet<T = unknown>(key: string): Promise<T | undefined> {
  if (typeof indexedDB === 'undefined') return undefined;
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_NAME], 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error || new Error('IndexedDB read failed'));
  });
}

export async function idbSet(key: string, value: unknown): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_NAME], 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB write failed'));
  });
}

export async function idbDelete(key: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_NAME], 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB delete failed'));
  });
}

export type FolderSyncAvailability = 'available' | 'iframe-blocked' | 'unsupported';

export function isFileSystemAccessSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function'
  );
}

export function isCrossOriginFrame(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.self === window.top) return false;
    return window.top?.location?.origin !== window.location.origin;
  } catch {
    return true;
  }
}

export function getFolderSyncAvailability(): FolderSyncAvailability {
  if (!isFileSystemAccessSupported()) return 'unsupported';
  if (isCrossOriginFrame()) return 'iframe-blocked';
  return 'available';
}

export async function getStoredFolderHandle(): Promise<FileSystemDirectoryHandleLike | null> {
  try {
    const handle = await idbGet<FileSystemDirectoryHandleLike>(FOLDER_HANDLE_KEY);
    return handle || null;
  } catch {
    return null;
  }
}

export async function connectWorkspaceFolder(): Promise<FileSystemDirectoryHandleLike> {
  const availability = getFolderSyncAvailability();
  if (availability === 'unsupported') {
    throw new Error('Folder sync requires a Chromium browser with File System Access API support.');
  }
  if (availability === 'iframe-blocked') {
    throw new Error(
      'Local folder picking is blocked inside embedded preview frames. Open DigitalDesk in a new browser tab to sync a folder, or use JSON Export & Restore.'
    );
  }
  const picker = (
    window as unknown as {
      showDirectoryPicker: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandleLike>;
    }
  ).showDirectoryPicker;
  try {
    const handle = await picker({ mode: 'readwrite' });
    await idbSet(FOLDER_HANDLE_KEY, handle);
    await recordProtectionEvent('folder-connected', 'workspace', `Connected local folder "${handle.name}".`);
    return handle;
  } catch (err) {
    if (
      err instanceof Error &&
      (err.name === 'SecurityError' || /cross origin sub frames/i.test(err.message))
    ) {
      throw new Error(
        'Local folder picking is blocked inside embedded preview frames. Open DigitalDesk in a new browser tab to sync a folder, or use JSON Export & Restore.'
      );
    }
    throw err;
  }
}

export async function disconnectWorkspaceFolder(): Promise<void> {
  await idbDelete(FOLDER_HANDLE_KEY);
  await recordProtectionEvent('folder-disconnected', 'workspace', 'Switched back to browser-only IndexedDB storage.');
}

export async function verifyFolderPermission(
  handle: FileSystemDirectoryHandleLike,
  requestIfNeeded = false
): Promise<boolean> {
  try {
    if (!handle.queryPermission) return true;
    const status = await handle.queryPermission({ mode: 'readwrite' });
    if (status === 'granted') return true;
    if (requestIfNeeded && handle.requestPermission) {
      const requested = await handle.requestPermission({ mode: 'readwrite' });
      return requested === 'granted';
    }
    return false;
  } catch {
    return false;
  }
}

async function readJsonFromFolder(
  handle: FileSystemDirectoryHandleLike,
  filename: string
): Promise<unknown> {
  const fileHandle = await handle.getFileHandle(filename, { create: false });
  const file = await fileHandle.getFile();
  const text = await file.text();
  if (!text.trim()) return undefined;
  return JSON.parse(text);
}

async function writeJsonToFolder(
  handle: FileSystemDirectoryHandleLike,
  filename: string,
  payload: unknown
): Promise<void> {
  const fileHandle = await handle.getFileHandle(filename, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(JSON.stringify(payload, null, 2));
  await writable.close();
}

export function extractBucketPayload(key: BucketKey, state: WorkspaceState): unknown {
  switch (key) {
    case 'notes':
      return state.notes;
    case 'tasks':
      return state.tasks;
    case 'todolist':
      return state.todolist;
    case 'habits':
      return state.habits;
    case 'learningPaths':
      return state.learningPaths;
    case 'collaborative':
      return state.collaborative;
    case 'favorites':
      return state.favorites;
    case 'screenshots':
      return state.screenshots;
    case 'recyclebin':
      return state.recycleBin;
    case 'alarms':
      return state.alarms;
    case 'reminders':
      return state.reminders;
    case 'planner':
      return {
        plannerItems: state.plannerItems,
        plannerV6: state.plannerData,
      };
    case 'pomodoro':
      return {
        pomodoroSessions: state.pomodoroSessions,
        pomodoroSettings: state.pomodoroSettings,
        pomodoroRuntime: state.pomodoroRuntime,
        ambientSettings: state.ambientSettings,
      };
    case 'theme':
      return { theme: state.darkMode ? 'dark' : 'light' };
    case 'notificationState':
      return {
        notificationLog: state.notificationLog,
        sentNotificationHistory: state.sentNotificationHistory,
      };
  }
}

const recoveryTimers = new Map<string, number>();

function scheduleLocalRecovery(key: BucketKey, payload: unknown) {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  if (key === 'screenshots') return; // avoid exceeding 5MB localStorage quota with base64 images
  const existing = recoveryTimers.get(key);
  if (existing) window.clearTimeout(existing);
  const id = window.setTimeout(() => {
    try {
      const serialized = JSON.stringify(payload);
      if (serialized.length < 400_000) {
        localStorage.setItem(`digitaldesk-recovery:${key}`, serialized);
      }
    } catch {
      // Ignore quota errors on recovery mirror
    }
  }, 450);
  recoveryTimers.set(key, id);
}

export async function saveBucket(
  key: BucketKey,
  state: WorkspaceState,
  folderHandle?: FileSystemDirectoryHandleLike | null
): Promise<void> {
  const payload = extractBucketPayload(key, state);
  await idbSet(`bucket:${key}`, payload);
  scheduleLocalRecovery(key, payload);

  if (folderHandle) {
    const granted = await verifyFolderPermission(folderHandle, false);
    if (granted) {
      await writeJsonToFolder(folderHandle, BUCKET_FILENAMES[key], payload);
    }
  }
}

export async function saveAllBuckets(
  state: WorkspaceState,
  folderHandle?: FileSystemDirectoryHandleLike | null
): Promise<void> {
  const keys = Object.keys(BUCKET_FILENAMES) as BucketKey[];
  await Promise.all(keys.map((key) => saveBucket(key, state, folderHandle)));
}

function hydrateBucketIntoState(
  state: WorkspaceState,
  key: BucketKey,
  raw: unknown
): void {
  if (raw === undefined || raw === null) return;
  switch (key) {
    case 'notes':
      state.notes = normalizeRecordList<NoteItem>(raw, 'note');
      break;
    case 'tasks':
      state.tasks = normalizeRecordList<TaskItem>(raw, 'task');
      break;
    case 'todolist':
      state.todolist = normalizeRecordList<TodoItem>(raw, 'todo');
      break;
    case 'habits':
      try {
        state.habits = normalizeHabitRecords(raw);
      } catch {
        state.habits = normalizeRecordList<HabitItem>(raw, 'habit');
      }
      break;
    case 'learningPaths':
      try {
        state.learningPaths = normalizeLearningPathRecords(raw);
      } catch {
        state.learningPaths = normalizeRecordList<LearningPathItem>(raw, 'path');
      }
      break;
    case 'collaborative':
      state.collaborative = normalizeRecordList<CollaborativeNoteItem>(raw, 'collab');
      break;
    case 'favorites':
      state.favorites = normalizeRecordList<FavoriteItem>(raw, 'favorite');
      break;
    case 'screenshots':
      state.screenshots = normalizeRecordList<ScreenshotItem>(raw, 'screenshot').filter((item) =>
        isAllowedImageDataUrl(item.imageData)
      );
      break;
    case 'recyclebin': {
      const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
      state.recycleBin = normalizeRecordList<RecycleBinItem>(raw, 'item').filter((item) => {
        const ts = new Date(item.deletedAt).getTime();
        return Number.isNaN(ts) || ts >= thirtyDaysAgo;
      });
      break;
    }
    case 'alarms':
      state.alarms = normalizeRecordList<AlarmItem>(raw, 'alarm');
      break;
    case 'reminders':
      state.reminders = normalizeRecordList<RepeatingReminder>(raw, 'rem');
      break;
    case 'planner': {
      if (Array.isArray(raw)) {
        state.plannerItems = normalizeRecordList<PlannerActivity>(raw, 'plan');
      } else if (typeof raw === 'object') {
        const obj = raw as { plannerItems?: unknown; plannerV6?: Partial<PlannerWorkspaceData> };
        state.plannerItems = normalizeRecordList<PlannerActivity>(obj.plannerItems || [], 'plan').map(
          (item) => ({
            ...item,
            status: item.status || (item.completed ? 'completed' : 'not-started'),
          })
        );
        if (obj.plannerV6 && typeof obj.plannerV6 === 'object') {
          const defaults = defaultPlannerWorkspaceData();
          state.plannerData = {
            ...defaults,
            ...obj.plannerV6,
            defaultSchedule: {
              ...defaults.defaultSchedule,
              ...(obj.plannerV6.defaultSchedule || {}),
            },
            exceptions: obj.plannerV6.exceptions || {},
            snapshots: Array.isArray(obj.plannerV6.snapshots) ? obj.plannerV6.snapshots : [],
            events: Array.isArray(obj.plannerV6.events) ? obj.plannerV6.events : [],
          };
        }
      }
      break;
    }
    case 'pomodoro': {
      if (typeof raw === 'object' && raw !== null && !Array.isArray(raw)) {
        const obj = raw as {
          pomodoroSessions?: unknown;
          pomodoroSettings?: unknown;
          pomodoroRuntime?: unknown;
          ambientSettings?: unknown;
        };
        const settings = normalizePomodoroSettings(obj.pomodoroSettings);
        state.pomodoroSettings = settings;
        state.pomodoroSessions = normalizeRecordList<PomodoroSessionLog>(obj.pomodoroSessions || [], 'pomo');
        state.pomodoroRuntime = normalizePomodoroRuntime(obj.pomodoroRuntime, settings);
        state.ambientSettings = normalizeAmbientSoundSettings(obj.ambientSettings);
      }
      break;
    }
    case 'theme': {
      if (typeof raw === 'object' && raw !== null) {
        const themeVal = (raw as { theme?: string }).theme;
        state.darkMode = themeVal === 'dark';
      } else if (typeof raw === 'string') {
        state.darkMode = raw === 'dark';
      }
      break;
    }
    case 'notificationState': {
      if (typeof raw === 'object' && raw !== null) {
        const obj = raw as {
          notificationLog?: NotificationLogEntry[];
          sentNotificationHistory?: Record<string, string[]>;
        };
        if (Array.isArray(obj.notificationLog)) {
          state.notificationLog = obj.notificationLog.slice(0, 50);
        }
        if (obj.sentNotificationHistory && typeof obj.sentNotificationHistory === 'object') {
          state.sentNotificationHistory = obj.sentNotificationHistory;
        }
      }
      break;
    }
  }
}

export async function loadWorkspaceFromStorage(): Promise<{
  state: WorkspaceState;
  folderHandle: FileSystemDirectoryHandleLike | null;
  folderPermissionGranted: boolean;
}> {
  const state = createInitialWorkspaceState();
  const folderHandle = await getStoredFolderHandle();
  let folderPermissionGranted = false;

  if (folderHandle) {
    folderPermissionGranted = await verifyFolderPermission(folderHandle, false);
  }

  const keys = Object.keys(BUCKET_FILENAMES) as BucketKey[];
  for (const key of keys) {
    let raw: unknown;
    if (folderHandle && folderPermissionGranted) {
      try {
        raw = await readJsonFromFolder(folderHandle, BUCKET_FILENAMES[key]);
      } catch {
        raw = undefined;
      }
    }
    if (raw === undefined) {
      try {
        raw = await idbGet(`bucket:${key}`);
      } catch {
        raw = undefined;
      }
    }
    if (raw === undefined && typeof localStorage !== 'undefined') {
      try {
        const rec = localStorage.getItem(`digitaldesk-recovery:${key}`);
        if (rec) raw = JSON.parse(rec);
      } catch {
        raw = undefined;
      }
    }
    if (raw !== undefined) {
      hydrateBucketIntoState(state, key, raw);
    }
  }

  // Fallback theme preference from localStorage
  if (typeof localStorage !== 'undefined') {
    try {
      const lsTheme = localStorage.getItem('theme');
      if (lsTheme === 'dark') state.darkMode = true;
      else if (lsTheme === 'light') state.darkMode = false;
    } catch {
      // ignore storage access errors in restricted embedded frames
    }
  }

  return { state, folderHandle, folderPermissionGranted };
}

export async function verifyFolderIntegrity(
  handle: FileSystemDirectoryHandleLike
): Promise<IntegrityCheckRow[]> {
  const keys = Object.keys(BUCKET_FILENAMES) as BucketKey[];
  const rows: IntegrityCheckRow[] = [];

  for (const bucket of keys) {
    const filename = BUCKET_FILENAMES[bucket];
    try {
      const fileHandle = await handle.getFileHandle(filename, { create: false });
      const file = await fileHandle.getFile();
      const text = await file.text();
      if (!text.trim()) {
        rows.push({
          bucket,
          filename,
          status: 'corrupted',
          records: 0,
          message: 'File is empty.',
        });
        continue;
      }
      const parsed = JSON.parse(text);
      const count = Array.isArray(parsed)
        ? parsed.length
        : parsed && typeof parsed === 'object' && Array.isArray((parsed as { plannerItems?: unknown }).plannerItems)
        ? (parsed as { plannerItems: unknown[] }).plannerItems.length
        : 1;
      rows.push({
        bucket,
        filename,
        status: 'ok',
        records: count,
        message: 'Valid JSON',
      });
    } catch (err) {
      const isNotFound = err instanceof Error && err.name === 'NotFoundError';
      rows.push({
        bucket,
        filename,
        status: isNotFound ? 'missing' : 'corrupted',
        records: 0,
        message: isNotFound ? 'Not written yet' : 'Invalid or unreadable JSON',
      });
    }
  }

  return rows;
}

export async function saveUndoSnapshot(
  state: WorkspaceState,
  reason: string
): Promise<void> {
  const snapshot = {
    id: createReliableId('undo'),
    reason,
    savedAt: new Date().toISOString(),
    payload: buildFullExportPayload(state),
  };
  await idbSet(UNDO_SNAPSHOT_KEY, snapshot);
  await recordProtectionEvent('undo-snapshot', 'workspace', `Saved undo point before: ${reason}`);
}

export async function getUndoSnapshot(): Promise<{
  id: string;
  reason: string;
  savedAt: string;
  payload: Record<string, unknown>;
} | null> {
  try {
    const snap = await idbGet<{
      id: string;
      reason: string;
      savedAt: string;
      payload: Record<string, unknown>;
    }>(UNDO_SNAPSHOT_KEY);
    return snap || null;
  } catch {
    return null;
  }
}

export async function clearUndoSnapshot(): Promise<void> {
  await idbDelete(UNDO_SNAPSHOT_KEY);
}

export async function getProtectionEvents(): Promise<DataProtectionEvent[]> {
  try {
    const events = await idbGet<DataProtectionEvent[]>(PROTECTION_EVENTS_KEY);
    return Array.isArray(events) ? events : [];
  } catch {
    return [];
  }
}

export async function recordProtectionEvent(
  type: string,
  file: string,
  message: string
): Promise<void> {
  try {
    const existing = await getProtectionEvents();
    const updated: DataProtectionEvent[] = [
      { at: new Date().toISOString(), type, file, message },
      ...existing,
    ].slice(0, 30);
    await idbSet(PROTECTION_EVENTS_KEY, updated);
  } catch {
    // Non-fatal logging error
  }
}

export function buildFullExportPayload(state: WorkspaceState): Record<string, unknown> {
  return {
    version: '11.0-nextjs',
    exportedAt: new Date().toISOString(),
    notes: state.notes,
    tasks: state.tasks,
    todolist: state.todolist,
    habits: state.habits,
    learningPaths: state.learningPaths,
    collaborative: state.collaborative,
    favorites: state.favorites,
    screenshots: state.screenshots,
    recycleBin: state.recycleBin,
    alarms: state.alarms,
    reminders: state.reminders,
    plannerItems: state.plannerItems,
    plannerV6: state.plannerData,
    pomodoroSessions: state.pomodoroSessions,
    pomodoroSettings: state.pomodoroSettings,
    ambientSettings: state.ambientSettings,
    theme: state.darkMode ? 'dark' : 'light',
    notificationLog: state.notificationLog,
    _integrity: {
      counts: {
        notes: state.notes.length,
        tasks: state.tasks.length,
        todolist: state.todolist.length,
        habits: state.habits.length,
        learningPaths: state.learningPaths.length,
        collaborative: state.collaborative.length,
        favorites: state.favorites.length,
        screenshots: state.screenshots.length,
        recycleBin: state.recycleBin.length,
        alarms: state.alarms.length,
        reminders: state.reminders.length,
        plannerItems: state.plannerItems.length,
        pomodoroSessions: state.pomodoroSessions.length,
      },
    },
  };
}

export function stateFromValidatedPayload(
  raw: Record<string, unknown>,
  currentTheme = false
): WorkspaceState {
  const validated = validateImportPayload(raw);
  const next = createInitialWorkspaceState();
  hydrateBucketIntoState(next, 'notes', validated.notes);
  hydrateBucketIntoState(next, 'tasks', validated.tasks);
  hydrateBucketIntoState(next, 'todolist', validated.todolist);
  hydrateBucketIntoState(next, 'habits', validated.habits);
  hydrateBucketIntoState(next, 'learningPaths', validated.learningPaths);
  hydrateBucketIntoState(next, 'collaborative', validated.collaborative);
  hydrateBucketIntoState(next, 'favorites', validated.favorites);
  hydrateBucketIntoState(next, 'screenshots', validated.screenshots);
  hydrateBucketIntoState(next, 'recyclebin', validated.recycleBin);
  hydrateBucketIntoState(next, 'alarms', validated.alarms);
  hydrateBucketIntoState(next, 'reminders', validated.reminders);
  hydrateBucketIntoState(next, 'planner', {
    plannerItems: validated.plannerItems || [],
    plannerV6: validated.plannerV6,
  });
  hydrateBucketIntoState(next, 'pomodoro', {
    pomodoroSessions: validated.pomodoroSessions || [],
    pomodoroSettings: validated.pomodoroSettings,
    ambientSettings: validated.ambientSettings,
  });
  next.darkMode = validated.theme ? validated.theme === 'dark' : currentTheme;
  if (Array.isArray(validated.notificationLog)) {
    next.notificationLog = validated.notificationLog as NotificationLogEntry[];
  }
  return next;
}

export async function getStorageQuotaEstimate(): Promise<{
  usageBytes: number;
  quotaBytes: number;
  percent: number;
} | null> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
    const estimate = await navigator.storage.estimate();
    const usage = estimate.usage || 0;
    const quota = estimate.quota || 0;
    const percent = quota > 0 ? Math.min(100, Math.round((usage / quota) * 1000) / 10) : 0;
    return { usageBytes: usage, quotaBytes: quota, percent };
  } catch {
    return null;
  }
}

export function downloadJsonFile(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function defaultBackupFilename(): string {
  return `DigitalDesk_Backup_${localDateKey(new Date())}.json`;
}

export function createScreenshotThumbnail(dataUrl: string, maxWidth = 480): Promise<string | null> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.onload = () => {
      try {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const thumb = canvas.toDataURL('image/webp', 0.8);
        resolve(isAllowedImageDataUrl(thumb) ? thumb : canvas.toDataURL('image/jpeg', 0.8));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}
