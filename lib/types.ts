export type PanelId =
  | 'dashboard'
  | 'planner'
  | 'notes'
  | 'tasks'
  | 'todolist'
  | 'habits'
  | 'learning'
  | 'collaborative'
  | 'favorites'
  | 'screenshots'
  | 'calendar'
  | 'alarms'
  | 'notifications'
  | 'wellness'
  | 'shortcuts'
  | 'recyclebin'
  | 'search';

export type NoteCategory = 'General' | 'Work' | 'Personal' | 'Ideas' | 'Reminders' | string;

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  category: NoteCategory;
  date: string;
  createdAt?: string;
  preview?: string;
}

export interface CollaborativeNoteItem {
  id: string;
  title: string;
  content: string;
  category: NoteCategory;
  author: string;
  date: string;
  likes: number;
  liked: boolean;
}

export type TaskRecurrence = 'daily' | 'weekly' | 'monthly' | null;

export interface TaskItem {
  id: string;
  name: string;
  text: string;
  completed: boolean;
  priority: boolean;
  dueDate: string | null;
  dueTime: string | null;
  dueDateTime: string | null;
  recurrence: TaskRecurrence;
  recurrenceDay: number | null;
  repeatReminderMinutes: number;
  seriesId: string | null;
  generatedFrom?: string;
  estimatedMinutes?: number;
  focusMinutes?: number;
  createdAt?: string;
  completedAt?: string | null;
}

export type TodoStatus = 'not-started' | 'in-progress' | 'completed';

export interface TodoItem {
  id: string;
  text: string;
  description: string;
  status: TodoStatus;
  priority: boolean;
  date: string;
  completedDate: string | null;
}

export type HabitCheckInStatus = 'done' | 'skipped';

export interface HabitCheckIn {
  status: HabitCheckInStatus;
  at: string;
}

export interface HabitItem {
  id: string;
  name: string;
  reason: string;
  scheduleDays: number[]; // 0 (Sun) - 6 (Sat)
  createdAt: string;
  updatedAt?: string;
  active: boolean;
  checkIns: Record<string, HabitCheckIn>;
}

export type LearningPathStatus = 'active' | 'paused' | 'completed' | 'archived';

export interface LearningStep {
  id: string;
  title: string;
  estimatedMinutes: number;
  completed: boolean;
  completedAt: string | null;
}

export interface LearningSession {
  id: string;
  date: string;
  minutes: number;
  note: string;
  loggedAt?: string;
}

export interface LearningPathItem {
  id: string;
  title: string;
  subject: string;
  outcome: string;
  targetDate: string;
  status: LearningPathStatus;
  createdAt: string;
  updatedAt: string;
  steps: LearningStep[];
  sessions: LearningSession[];
}

export interface FavoriteItem {
  id: string;
  name: string;
  url: string;
  icon?: string;
}

export interface ScreenshotItem {
  id: string;
  title: string;
  description: string;
  imageData: string;
  thumbnailData: string | null;
  date: string;
}

export type AlarmSoundType = 'classic' | 'gentle' | 'digital';

export type AlarmRecurrence =
  | 'once'
  | 'daily'
  | 'weekdays'
  | 'weekends'
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday';

export interface AlarmItem {
  id: string;
  time: string; // HH:mm
  recurrence: AlarmRecurrence;
  active: boolean;
  soundEnabled: boolean;
  soundType: AlarmSoundType;
  taskName: string | null;
  taskId: string | null;
  createdAt: string;
  scheduledFor: string | null;
  triggeredAt: string | null;
}

export interface RepeatingReminder {
  id: string;
  taskId: string;
  taskName: string;
  intervalMinutes: number;
  createdAt: string;
  lastFiredAt: number | null;
  nextFireAt: number;
  enabled: boolean;
}

export interface NotificationLogEntry {
  id: string;
  title: string;
  body: string;
  firedAt: string;
}

export type PlannerStatus = 'not-started' | 'in-progress' | 'completed';

export type IncompleteReason =
  | ''
  | 'in-progress'
  | 'waiting'
  | 'blocked'
  | 'priority'
  | 'estimate'
  | 'reschedule';

export interface PlannerReminderConfig {
  enabled: boolean;
  intervalMinutes: number;
}

export interface PlannerActivity {
  id: string;
  title: string;
  project: string;
  date: string; // YYYY-MM-DD
  minutes: number;
  start: string; // HH:mm
  status: PlannerStatus;
  completed: boolean;
  createdAt: string;
  startedAt?: string | null;
  completedAt?: string | null;
  timerStart?: number | null;
  actualMinutes?: number;
  incompleteReason?: IncompleteReason;
  taskId?: string;
  reminder?: PlannerReminderConfig;
}

export interface WorkSchedule {
  workStart: string;
  workEnd: string;
  breakMinutes: number;
  bufferMinutes: number;
  workingDays?: number[];
  effectiveFrom?: string;
}

export interface PlannerSnapshot {
  id: string;
  date: string;
  schedule: {
    workStart: string;
    workEnd: string;
    breakMinutes: number;
    bufferMinutes: number;
    capacityMinutes: number;
  };
  plannedMinutes: number;
  completedPlannedMinutes: number;
  actualMinutes: number;
  completedCount: number;
  inProgressCount: number;
  notStartedCount: number;
  blockedCount: number;
  carryForwardCount: number;
  priorityCompleted: number;
  activitySnapshot: Array<{
    id: string;
    title: string;
    project: string;
    status: PlannerStatus;
    minutes: number;
    actualMinutes: number;
    incompleteReason: string;
    start: string;
  }>;
  finalizedAt: string;
}

export interface PlannerActivityEvent {
  id: string;
  activityId: string;
  from: PlannerStatus;
  to: PlannerStatus;
  at: string;
}

export interface PlannerWorkspaceData {
  version: number;
  defaultSchedule: WorkSchedule;
  exceptions: Record<string, WorkSchedule>;
  snapshots: PlannerSnapshot[];
  events: PlannerActivityEvent[];
}

export type RecycleBinType =
  | 'note'
  | 'task'
  | 'todo'
  | 'collaborative'
  | 'favorite'
  | 'screenshot'
  | 'habit'
  | 'learning path';

export interface RecycleBinItem {
  id: string;
  type: RecycleBinType;
  deletedAt: string;
  title?: string;
  text?: string;
  name?: string;
  content?: string;
  description?: string;
  url?: string;
  imageData?: string;
  thumbnailData?: string | null;
  [key: string]: unknown;
}

export interface DataProtectionEvent {
  at: string;
  type: string;
  file: string;
  message: string;
}

export type PomodoroMode = 'focus' | 'short-break' | 'long-break';
export type PomodoroStatus = 'idle' | 'running' | 'paused';

export interface PomodoroSettings {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  longBreakInterval: number;
  soundEnabled: boolean;
  soundType: AlarmSoundType;
  autoStartBreak: boolean;
}

export interface PomodoroSessionLog {
  id: string;
  mode: PomodoroMode;
  label: string;
  activityId?: string | null;
  taskId?: string | null;
  plannedMinutes: number;
  actualMinutes: number;
  date: string; // YYYY-MM-DD
  startedAt: string;
  completedAt: string;
  completed: boolean;
}

export interface PomodoroRuntimeState {
  mode: PomodoroMode;
  status: PomodoroStatus;
  remainingSeconds: number;
  endAtMs: number | null;
  startedAt: string | null;
  label: string;
  linkedActivityId: string | null;
  linkedTaskId?: string | null;
  completedFocusCount: number;
}

export type AmbientSoundId = 'rain' | 'forest' | 'cafe' | 'white-noise';

export interface AmbientChannelSettings {
  enabled: boolean;
  volume: number; // 0 - 100
}

export interface AmbientSoundSettings {
  masterVolume: number; // 0 - 100
  autoPlayWithPomodoro: boolean;
  channels: Record<AmbientSoundId, AmbientChannelSettings>;
}

export interface WorkspaceState {
  notes: NoteItem[];
  tasks: TaskItem[];
  todolist: TodoItem[];
  habits: HabitItem[];
  learningPaths: LearningPathItem[];
  collaborative: CollaborativeNoteItem[];
  favorites: FavoriteItem[];
  screenshots: ScreenshotItem[];
  recycleBin: RecycleBinItem[];
  alarms: AlarmItem[];
  reminders: RepeatingReminder[];
  plannerItems: PlannerActivity[];
  plannerData: PlannerWorkspaceData;
  pomodoroSessions: PomodoroSessionLog[];
  pomodoroSettings: PomodoroSettings;
  pomodoroRuntime: PomodoroRuntimeState;
  ambientSettings: AmbientSoundSettings;
  notificationLog: NotificationLogEntry[];
  sentNotificationHistory: Record<string, string[]>;
  darkMode: boolean;
}

export type BucketKey =
  | 'notes'
  | 'tasks'
  | 'todolist'
  | 'habits'
  | 'learningPaths'
  | 'collaborative'
  | 'favorites'
  | 'screenshots'
  | 'recyclebin'
  | 'alarms'
  | 'reminders'
  | 'planner'
  | 'pomodoro'
  | 'theme'
  | 'notificationState';
