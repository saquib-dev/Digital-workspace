import type {
  AlarmItem,
  AmbientSoundId,
  AmbientSoundSettings,
  CollaborativeNoteItem,
  FavoriteItem,
  HabitItem,
  LearningPathItem,
  NoteItem,
  PanelId,
  PlannerActivity,
  PlannerWorkspaceData,
  PomodoroMode,
  PomodoroRuntimeState,
  PomodoroSessionLog,
  PomodoroSettings,
  PomodoroStatus,
  RecycleBinItem,
  RepeatingReminder,
  ScreenshotItem,
  TaskItem,
  TodoItem,
  WorkSchedule,
  WorkspaceState,
} from './types';

export const SAFE_RECORD_ID = /^[A-Za-z0-9_-]{1,128}$/;
export const HABIT_WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function createReliableId(prefix = 'item'): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}-${crypto.randomUUID()}`;
    }
  } catch {
    // fallback below
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function localDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function toLocalDateKey(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return localDateKey(parsed);
  }
  const prefix = trimmed.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(prefix) ? prefix : null;
}

export function localDateTime(dateStr: string, timeStr?: string | null): Date {
  const [y, m, day] = String(dateStr || '').split('-').map(Number);
  const [h, min] = String(timeStr || '23:59').split(':').map(Number);
  return new Date(y, (m || 1) - 1, day || 1, h || 0, min || 0, 0, 0);
}

export function buildLocalDueDate(dueDate: string, dueTime?: string | null): Date | null {
  if (!dueDate) return null;
  const [y, m, d] = dueDate.split('-').map(Number);
  if (!y || !m || !d) return null;
  if (dueTime) {
    const [hh, mm] = dueTime.split(':').map(Number);
    return new Date(y, m - 1, d, hh || 0, mm || 0, 0, 0);
  }
  return new Date(y, m - 1, d, 23, 59, 59, 999);
}

export function formatMinutesLabel(minutes: number): string {
  const safe = Math.max(0, Math.round(Number(minutes) || 0));
  const h = Math.floor(safe / 60);
  const n = safe % 60;
  return h ? (n ? `${h}h ${n}m` : `${h}h`) : `${n}m`;
}

export function formatReminderInterval(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  const hours = Math.floor(m / 60);
  const mins = m % 60;
  if (hours === 0) return `${mins} minute${mins === 1 ? '' : 's'}`;
  if (mins === 0) return `${hours} hour${hours === 1 ? '' : 's'}`;
  return `${hours} hour${hours === 1 ? '' : 's'} ${mins} minute${mins === 1 ? '' : 's'}`;
}

// ==========================================
// PLANNER MATH & SCHEDULING
// ==========================================

export function plannerClockMinutes(value: string): number {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(value || ''));
  return match ? Number(match[1]) * 60 + Number(match[2]) : NaN;
}

export function workMinutes(start: string, end: string): number {
  const startMinute = plannerClockMinutes(start || '09:00');
  const endMinute = plannerClockMinutes(end || '17:00');
  if (!Number.isFinite(startMinute) || !Number.isFinite(endMinute) || startMinute === endMinute) return 0;
  return endMinute > startMinute ? endMinute - startMinute : 1440 - startMinute + endMinute;
}

export function plannerShiftOffset(time: string, start: string, end: string): number {
  const minute = plannerClockMinutes(time);
  const startMinute = plannerClockMinutes(start || '09:00');
  const endMinute = plannerClockMinutes(end || '17:00');
  if (!Number.isFinite(minute) || !Number.isFinite(startMinute) || !Number.isFinite(endMinute)) return NaN;
  return endMinute < startMinute && minute < startMinute ? minute + 1440 : minute;
}

export function plannerAddMinutes(time: string, minutes: number): string {
  const parts = String(time || '09:00').split(':').map(Number);
  const total = (((parts[0] || 0) * 60 + (parts[1] || 0) + minutes) % 1440 + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function plannerMonday(offset = 0, referenceDate = new Date()): Date {
  const d = new Date(referenceDate);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay() || 7;
  d.setDate(d.getDate() - day + 1 + offset * 7);
  return d;
}

export function defaultPlannerWorkspaceData(todayKey = localDateKey(new Date())): PlannerWorkspaceData {
  return {
    version: 3,
    defaultSchedule: {
      workStart: '09:00',
      workEnd: '17:00',
      breakMinutes: 60,
      bufferMinutes: 0,
      workingDays: [1, 2, 3, 4, 5],
      effectiveFrom: todayKey,
    },
    exceptions: {},
    snapshots: [],
    events: [],
  };
}

export function getEffectiveSchedule(
  data: PlannerWorkspaceData,
  dateKey: string
): WorkSchedule & { isException: boolean } {
  const base = { ...data.defaultSchedule };
  const ex = data.exceptions?.[dateKey];
  if (ex) {
    return { ...base, ...ex, isException: true };
  }
  return { ...base, isException: false };
}

export function plannerDayCapacity(
  dateKey: string,
  data: PlannerWorkspaceData,
  items: PlannerActivity[]
): number {
  const day = new Date(`${dateKey}T00:00:00`);
  const prefs = getEffectiveSchedule(data, dateKey);
  const workingDays = Array.isArray(data.defaultSchedule.workingDays)
    ? data.defaultSchedule.workingDays
    : [1, 2, 3, 4, 5];
  const isWorking =
    workingDays.includes(day.getDay()) ||
    prefs.isException ||
    items.some((item) => item && item.date === dateKey);
  if (!isWorking) return 0;
  return Math.max(0, workMinutes(prefs.workStart, prefs.workEnd) - (prefs.breakMinutes || 0));
}

export function findFreeSlotForDay(
  existingItems: PlannerActivity[],
  duration: number,
  prefs: WorkSchedule
): string | null {
  const start = plannerClockMinutes(prefs.workStart || '09:00');
  const rawEnd = plannerClockMinutes(prefs.workEnd || '17:00');
  if (!Number.isFinite(start) || !Number.isFinite(rawEnd) || rawEnd === start) return null;
  const end = rawEnd < start ? rawEnd + 1440 : rawEnd;

  const dayItems = existingItems
    .filter((item) => item.start && Number(item.minutes) > 0)
    .map((item) => {
      const itemStart = plannerShiftOffset(item.start, prefs.workStart, prefs.workEnd);
      return { start: itemStart, end: itemStart + Number(item.minutes) };
    })
    .filter((item) => Number.isFinite(item.start) && Number.isFinite(item.end))
    .sort((a, b) => a.start - b.start);

  let cursor = start;
  for (const item of dayItems) {
    if (item.end <= cursor) continue;
    if (item.start - cursor >= duration) return plannerAddMinutes('00:00', cursor);
    cursor = Math.max(cursor, item.end);
  }
  return cursor + duration <= end ? plannerAddMinutes('00:00', cursor) : null;
}

export function plannerStartSlot(
  dateKey: string,
  afterHM: string,
  prefs: WorkSchedule,
  now = new Date()
): string {
  if (dateKey !== localDateKey(now)) return afterHM;
  const n = new Date(now.getTime() + 60000);
  const nowHM = `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`;
  const nowMinute = plannerClockMinutes(nowHM);
  const afterMinute = plannerShiftOffset(afterHM, prefs.workStart, prefs.workEnd);
  return Number.isFinite(nowMinute) && Number.isFinite(afterMinute) && nowMinute > afterMinute
    ? nowHM
    : afterHM;
}

export interface PlannerAnalysisSummary {
  notStarted: number;
  inProgress: number;
  completed: number;
  total: number;
  done: number;
  active: number;
  remaining: number;
  pct: number;
  utilization: number;
}

export function calculatePlannerAnalysis(
  list: PlannerActivity[],
  capacity: number
): PlannerAnalysisSummary {
  const notStarted = list.filter((i) => i.status === 'not-started').length;
  const inProgress = list.filter((i) => i.status === 'in-progress').length;
  const completed = list.filter((i) => i.status === 'completed').length;
  const total = list.reduce((acc, i) => acc + (Number(i.minutes) || 0), 0);
  const done = list
    .filter((i) => i.status === 'completed')
    .reduce((acc, i) => acc + (Number(i.minutes) || 0), 0);
  const active = list
    .filter((i) => i.status === 'in-progress')
    .reduce((acc, i) => acc + (Number(i.minutes) || 0), 0);
  const remaining = Math.max(0, total - done);
  const pct = total ? Math.round((done / total) * 100) : 0;
  const utilization = capacity ? Math.round((total / capacity) * 100) : 0;
  return { notStarted, inProgress, completed, total, done, active, remaining, pct, utilization };
}

export function getReportRange(
  period: 'daily' | 'weekly' | 'monthly' | 'all',
  dateText: string
): { start: string; end: string; label: string } {
  if (period === 'all') {
    return { start: '0000-01-01', end: '9999-12-31', label: 'All recorded time' };
  }
  const d = new Date(`${dateText || localDateKey(new Date())}T00:00:00`);
  const start = new Date(d);
  const end = new Date(d);
  if (period === 'weekly') {
    const day = start.getDay() || 7;
    start.setDate(start.getDate() - day + 1);
    end.setTime(start.getTime());
    end.setDate(end.getDate() + 6);
  } else if (period === 'monthly') {
    start.setDate(1);
    end.setMonth(end.getMonth() + 1, 0);
  }
  return {
    start: localDateKey(start),
    end: localDateKey(end),
    label: period === 'daily' ? d.toLocaleDateString() : `${start.toLocaleDateString()} to ${end.toLocaleDateString()}`,
  };
}

// ==========================================
// HABITS
// ==========================================

export function habitScheduleDays(habit: Pick<HabitItem, 'scheduleDays'>): number[] {
  return [
    ...new Set(
      (Array.isArray(habit.scheduleDays) ? habit.scheduleDays : [1, 2, 3, 4, 5])
        .map(Number)
        .filter((day) => Number.isInteger(day) && day >= 0 && day <= 6)
    ),
  ].sort((a, b) => a - b);
}

export interface HabitStats {
  todayKey: string;
  todayStatus: string;
  currentStreak: number;
  weeklyTarget: number;
  weeklyDone: number;
  totalCompleted: number;
  recentDays: Array<{
    key: string;
    label: string;
    status: string;
    scheduled: boolean;
  }>;
}

export function getHabitStats(habit: HabitItem, at = new Date()): HabitStats {
  const checkIns =
    habit.checkIns && typeof habit.checkIns === 'object' && !Array.isArray(habit.checkIns)
      ? habit.checkIns
      : {};
  const scheduleDays = habitScheduleDays(habit);
  const today = new Date(at.getFullYear(), at.getMonth(), at.getDate(), 12);
  const todayKey = localDateKey(today);
  const todayStatus = checkIns[todayKey]?.status || '';
  const mondayOffset = (today.getDay() + 6) % 7;
  const weekStart = new Date(today);
  weekStart.setDate(today.getDate() - mondayOffset);

  let weeklyTarget = 0;
  let weeklyDone = 0;
  for (let day = 0; day < 7; day++) {
    const date = new Date(weekStart);
    date.setDate(weekStart.getDate() + day);
    if (!scheduleDays.includes(date.getDay())) continue;
    weeklyTarget++;
    if (checkIns[localDateKey(date)]?.status === 'done') weeklyDone++;
  }

  const cursor = new Date(today);
  if (scheduleDays.includes(cursor.getDay()) && todayStatus !== 'done') {
    cursor.setDate(cursor.getDate() - 1);
  }
  let currentStreak = 0;
  for (let safety = 0; safety < 3660; safety++) {
    if (scheduleDays.includes(cursor.getDay())) {
      if (checkIns[localDateKey(cursor)]?.status === 'done') currentStreak++;
      else break;
    }
    cursor.setDate(cursor.getDate() - 1);
  }

  const totalCompleted = Object.values(checkIns).filter((item) => item && item.status === 'done').length;
  const recentDays = [];
  for (let offset = 6; offset >= 0; offset--) {
    const date = new Date(today);
    date.setDate(today.getDate() - offset);
    const key = localDateKey(date);
    recentDays.push({
      key,
      label: HABIT_WEEKDAY_LABELS[date.getDay()],
      status: checkIns[key]?.status || '',
      scheduled: scheduleDays.includes(date.getDay()),
    });
  }

  return { todayKey, todayStatus, currentStreak, weeklyTarget, weeklyDone, totalCompleted, recentDays };
}

export function normalizeHabitRecords(value: unknown): HabitItem[] {
  if (!Array.isArray(value)) throw new Error('Habits JSON must contain an array.');
  const ids = new Set<string>();
  return value.map((raw, index) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new Error(`Habit ${index + 1} is not a valid object.`);
    }
    const record = raw as Record<string, unknown>;
    const name = String(record.name || record.title || '').trim();
    if (!name || name.length > 100) {
      throw new Error('Every habit needs a name of 1 to 100 characters.');
    }
    const id = String(record.id || createReliableId('habit'));
    if (!SAFE_RECORD_ID.test(id) || ids.has(id)) {
      throw new Error('Habit IDs must be unique and valid.');
    }
    ids.add(id);
    const scheduleDays = habitScheduleDays({
      scheduleDays: Array.isArray(record.scheduleDays) ? (record.scheduleDays as number[]) : [1, 2, 3, 4, 5],
    });
    if (!scheduleDays.length) throw new Error('Every habit needs at least one practice day.');

    const checkIns: HabitItem['checkIns'] = {};
    if (record.checkIns && typeof record.checkIns === 'object' && !Array.isArray(record.checkIns)) {
      Object.entries(record.checkIns as Record<string, unknown>).forEach(([date, entry]) => {
        if (
          /^\d{4}-\d{2}-\d{2}$/.test(date) &&
          entry &&
          typeof entry === 'object' &&
          ['done', 'skipped'].includes((entry as { status?: string }).status || '')
        ) {
          const typed = entry as { status: 'done' | 'skipped'; at?: string };
          checkIns[date] = { status: typed.status, at: String(typed.at || '') };
        }
      });
    }

    return {
      id,
      name,
      reason: String(record.reason || '').slice(0, 300),
      scheduleDays,
      active: record.active !== false,
      createdAt: String(record.createdAt || new Date().toISOString()),
      updatedAt: record.updatedAt ? String(record.updatedAt) : undefined,
      checkIns,
    };
  });
}

// ==========================================
// LEARNING PATHS
// ==========================================

export function parseLearningStepLines(raw: string): {
  steps: LearningPathItem['steps'];
  error: string;
} {
  const lines = String(raw || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.length) return { steps: [], error: 'Add at least one learning step.' };
  if (lines.length > 80) return { steps: [], error: 'A learning path can have up to 80 steps.' };

  const steps: LearningPathItem['steps'] = [];
  for (const line of lines) {
    const match = line.match(/^(.*?)\s*\|\s*(\d+)\s*$/);
    const title = (match ? match[1] : line).trim();
    const estimatedMinutes = match ? Number(match[2]) : 0;
    if (!title || title.length > 200) {
      return { steps: [], error: 'Each step needs a title of 1 to 200 characters.' };
    }
    if (match && (!Number.isInteger(estimatedMinutes) || estimatedMinutes < 1 || estimatedMinutes > 720)) {
      return { steps: [], error: 'Step estimates must be between 1 and 720 minutes.' };
    }
    steps.push({
      id: createReliableId('step'),
      title,
      estimatedMinutes,
      completed: false,
      completedAt: null,
    });
  }
  return { steps, error: '' };
}

export function getLearningPathStats(path: LearningPathItem) {
  const steps = Array.isArray(path.steps) ? path.steps : [];
  const done = steps.filter((step) => step.completed).length;
  const sessions = Array.isArray(path.sessions) ? path.sessions : [];
  return {
    total: steps.length,
    done,
    percent: steps.length ? Math.round((done / steps.length) * 100) : 0,
    sessionMinutes: sessions.reduce((sum, session) => sum + (Number(session.minutes) || 0), 0),
    sessions,
  };
}

export function normalizeLearningPathRecords(value: unknown): LearningPathItem[] {
  if (!Array.isArray(value)) throw new Error('Learning paths JSON must contain an array.');
  const ids = new Set<string>();
  return value.map((raw, index) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new Error(`Learning path ${index + 1} is not a valid object.`);
    }
    const record = raw as Record<string, unknown>;
    const title = String(record.title || record.name || '').trim();
    if (!title || title.length > 120) {
      throw new Error('Every learning path needs a name of 1 to 120 characters.');
    }
    if (!Array.isArray(record.steps) || record.steps.length > 80) {
      throw new Error(`Each learning path must have up to 80 steps.`);
    }
    const id = String(record.id || createReliableId('path'));
    if (!SAFE_RECORD_ID.test(id) || ids.has(id)) {
      throw new Error('Learning path IDs must be unique and valid.');
    }
    ids.add(id);

    const steps = record.steps.map((rawStep) => {
      const stepObj =
        typeof rawStep === 'string' ? { title: rawStep } : (rawStep as Record<string, unknown>);
      if (!stepObj || typeof stepObj !== 'object' || Array.isArray(stepObj)) {
        throw new Error(`A learning step in "${title}" is invalid.`);
      }
      const stepTitle = String(stepObj.title || stepObj.name || '').trim();
      if (!stepTitle || stepTitle.length > 200) {
        throw new Error('Every learning step needs a title of 1 to 200 characters.');
      }
      const stepId = String(stepObj.id || createReliableId('step'));
      const estimatedMinutes = Number(stepObj.estimatedMinutes) || 0;
      if (!Number.isInteger(estimatedMinutes) || estimatedMinutes < 0 || estimatedMinutes > 720) {
        throw new Error('Learning step estimates must be between 0 and 720 minutes.');
      }
      return {
        id: SAFE_RECORD_ID.test(stepId) ? stepId : createReliableId('step'),
        title: stepTitle,
        estimatedMinutes,
        completed: !!stepObj.completed,
        completedAt: stepObj.completedAt ? String(stepObj.completedAt) : null,
      };
    });

    const sessions = Array.isArray(record.sessions)
      ? record.sessions.slice(-500).map((rawSession) => {
          const s = rawSession as Record<string, unknown>;
          const mins = Number(s?.minutes);
          if (!s || typeof s !== 'object' || !Number.isInteger(mins) || mins < 1 || mins > 720) {
            throw new Error('A study session has an invalid duration.');
          }
          return {
            id: String(s.id || createReliableId('session')),
            date: String(s.date || localDateKey(new Date())),
            minutes: mins,
            note: String(s.note || '').slice(0, 160),
          };
        })
      : [];

    const allStepsComplete = steps.length > 0 && steps.every((step) => step.completed);
    const status: LearningPathItem['status'] =
      record.status === 'archived'
        ? 'archived'
        : allStepsComplete
        ? 'completed'
        : record.status === 'paused'
        ? 'paused'
        : 'active';

    return {
      id,
      title,
      subject: String(record.subject || '').slice(0, 80),
      outcome: String(record.outcome || '').slice(0, 500),
      targetDate: String(record.targetDate || ''),
      status,
      createdAt: String(record.createdAt || new Date().toISOString()),
      updatedAt: String(record.updatedAt || new Date().toISOString()),
      steps,
      sessions,
    };
  });
}

// ==========================================
// RECURRING TASKS & ALARMS
// ==========================================

export function getNextRecurringTaskDate(
  task: Pick<TaskItem, 'dueDate' | 'recurrence' | 'recurrenceDay'>
): string | null {
  if (!task || !task.dueDate || !task.recurrence) return null;
  if (!['daily', 'weekly', 'monthly'].includes(task.recurrence)) return null;
  const parts = String(task.dueDate).split('-').map(Number);
  if (parts.length !== 3 || parts.some((value) => !Number.isInteger(value))) return null;
  const [year, month, day] = parts;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  if (task.recurrence === 'daily' || task.recurrence === 'weekly') {
    const date = new Date(year, month - 1, day, 12);
    date.setDate(date.getDate() + (task.recurrence === 'daily' ? 1 : 7));
    return localDateKey(date);
  }

  const recurrenceDay = Math.min(31, Math.max(1, Number(task.recurrenceDay) || day));
  const nextMonth = new Date(year, month, 1, 12);
  const lastDay = new Date(nextMonth.getFullYear(), nextMonth.getMonth() + 1, 0, 12).getDate();
  nextMonth.setDate(Math.min(recurrenceDay, lastDay));
  return localDateKey(nextMonth);
}

export function getNextAlarmTime(
  alarm: Pick<AlarmItem, 'time' | 'recurrence' | 'triggeredAt' | 'scheduledFor'>,
  now = new Date(),
  afterFire = false
): Date | null {
  const [hours, minutes] = String(alarm.time || '').split(':').map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;

  const nextAlarm = new Date(now);
  nextAlarm.setHours(hours, minutes, 0, 0);

  const nowFlooredToMinute = new Date(now);
  nowFlooredToMinute.setSeconds(0, 0);

  if (
    afterFire
      ? nextAlarm.getTime() <= now.getTime() + 1000
      : nextAlarm.getTime() < nowFlooredToMinute.getTime()
  ) {
    nextAlarm.setDate(nextAlarm.getDate() + 1);
  }

  if (alarm.recurrence === 'once') {
    if (alarm.triggeredAt) return null;
    if (alarm.scheduledFor) {
      const exact = new Date(alarm.scheduledFor);
      return Number.isNaN(exact.getTime()) ? null : exact;
    }
    return nextAlarm;
  }

  if (alarm.recurrence === 'daily') return nextAlarm;

  if (alarm.recurrence === 'weekdays') {
    while (nextAlarm.getDay() === 0 || nextAlarm.getDay() === 6) {
      nextAlarm.setDate(nextAlarm.getDate() + 1);
    }
    return nextAlarm;
  }

  if (alarm.recurrence === 'weekends') {
    while (nextAlarm.getDay() !== 0 && nextAlarm.getDay() !== 6) {
      nextAlarm.setDate(nextAlarm.getDate() + 1);
    }
    return nextAlarm;
  }

  const dayMap: Record<string, number> = {
    sunday: 0,
    monday: 1,
    tuesday: 2,
    wednesday: 3,
    thursday: 4,
    friday: 5,
    saturday: 6,
  };

  if (Object.prototype.hasOwnProperty.call(dayMap, alarm.recurrence)) {
    const targetDay = dayMap[alarm.recurrence];
    while (nextAlarm.getDay() !== targetDay) {
      nextAlarm.setDate(nextAlarm.getDate() + 1);
    }
    return nextAlarm;
  }

  return nextAlarm;
}

export function getRecurrenceLabel(recurrence: string): string {
  const labels: Record<string, string> = {
    once: 'Once',
    daily: 'Daily',
    weekdays: 'Weekdays (Mon–Fri)',
    weekends: 'Weekends (Sat–Sun)',
    monday: 'Every Monday',
    tuesday: 'Every Tuesday',
    wednesday: 'Every Wednesday',
    thursday: 'Every Thursday',
    friday: 'Every Friday',
    saturday: 'Every Saturday',
    sunday: 'Every Sunday',
  };
  return labels[recurrence] || recurrence;
}

// ==========================================
// MARKDOWN-LITE BOLD ENGINE (**text**)
// ==========================================

function isSpaceChar(ch: string): boolean {
  return (
    ch === '' ||
    ch === ' ' ||
    ch === '\t' ||
    ch === '\r' ||
    ch === '\n' ||
    ch === '\u00a0' ||
    ch === '\u3000'
  );
}

export interface BoldSpan {
  start: number;
  end: number;
  innerStart: number;
  innerEnd: number;
}

export function parseBoldSpans(line: string): BoldSpan[] {
  const spans: BoldSpan[] = [];
  let i = 0;
  const n = line.length;
  while (i < n) {
    const o = line.indexOf('**', i);
    if (o < 0) break;
    const after = line.charAt(o + 2);
    if (after === '*' || isSpaceChar(after)) {
      i = o + 1;
      continue;
    }
    let c = o + 2;
    let close = -1;
    while (true) {
      c = line.indexOf('**', c);
      if (c < 0) break;
      if (c > o + 2 && !isSpaceChar(line.charAt(c - 1))) {
        close = c;
        break;
      }
      c += 1;
    }
    if (close < 0) break;
    spans.push({ start: o, end: close + 2, innerStart: o + 2, innerEnd: close });
    i = close + 2;
  }
  return spans;
}

export function stripBoldMarkers(text: string): string {
  return String(text ?? '')
    .split('\n')
    .map((line) => {
      const spans = parseBoldSpans(line);
      if (!spans.length) return line;
      let out = '';
      let pos = 0;
      for (const span of spans) {
        out += line.slice(pos, span.start) + line.slice(span.innerStart, span.innerEnd);
        pos = span.end;
      }
      return out + line.slice(pos);
    })
    .join('\n');
}

export function splitBoldLineSegments(line: string): Array<{ text: string; bold: boolean }> {
  const spans = parseBoldSpans(line);
  if (!spans.length) return [{ text: line, bold: false }];
  const out: Array<{ text: string; bold: boolean }> = [];
  let pos = 0;
  for (const span of spans) {
    if (span.start > pos) out.push({ text: line.slice(pos, span.start), bold: false });
    out.push({ text: line.slice(span.innerStart, span.innerEnd), bold: true });
    pos = span.end;
  }
  if (pos < line.length) out.push({ text: line.slice(pos), bold: false });
  return out;
}

function fullyBold(line: string, a: number, b: number, spans?: BoldSpan[]): boolean {
  const sp = spans || parseBoldSpans(line);
  for (let i = a; i < b; i++) {
    if (isSpaceChar(line.charAt(i))) continue;
    const covered = sp.some((s) => i >= s.start && i < s.end);
    if (!covered) return false;
  }
  return true;
}

function splitSelection(value: string, s: number, e: number) {
  const ls = s === 0 ? 0 : value.lastIndexOf('\n', s - 1) + 1;
  let le = value.indexOf('\n', e);
  if (le < 0) le = value.length;
  const lines = value.slice(ls, le).split('\n');
  const info: Array<{
    line: string;
    abs: number;
    a: number;
    b: number;
    seg: [number, number] | null;
  }> = [];
  let abs = ls;
  for (const line of lines) {
    let a = Math.max(s, abs) - abs;
    let b = Math.min(e, abs + line.length) - abs;
    if (s === e) {
      a = s - abs;
      b = s - abs;
    }
    let a2 = a;
    let b2 = b;
    while (a2 < b2 && isSpaceChar(line.charAt(a2))) a2++;
    while (b2 > a2 && isSpaceChar(line.charAt(b2 - 1))) b2--;
    info.push({ line, abs, a, b, seg: a2 < b2 ? [a2, b2] : null });
    abs += line.length + 1;
  }
  return { ls, le, info };
}

export function isBoldActiveAtSelection(
  value: string,
  selStart: number,
  selEnd: number
): boolean {
  const s = Math.max(0, Math.min(selStart, selEnd));
  const e = Math.max(selStart, selEnd);
  const sp = splitSelection(value, s, e);
  if (s === e) {
    const lineInfo = sp.info[0];
    const spans = parseBoldSpans(lineInfo.line);
    return spans.some((span) => lineInfo.a >= span.innerStart && lineInfo.a <= span.innerEnd);
  }
  let any = false;
  for (const it of sp.info) {
    if (!it.seg) continue;
    any = true;
    if (!fullyBold(it.line, it.seg[0], it.seg[1])) return false;
  }
  return any;
}

function mapRemovedBoldPos(pos: number, removed: BoldSpan[]): number {
  let cut = 0;
  for (const r of removed) {
    if (pos > r.start) cut += Math.min(2, pos - r.start);
    if (pos > r.innerEnd) cut += Math.min(2, pos - r.innerEnd);
  }
  return pos - cut;
}

export interface TextEditRange {
  from: number;
  to: number;
  text: string;
  selStart: number;
  selEnd: number;
}

export function toggleBoldMarkdown(
  value: string,
  selStart: number,
  selEnd: number
): TextEditRange | null {
  const s = Math.max(0, Math.min(selStart, selEnd));
  const e = Math.max(selStart, selEnd);
  const sp = splitSelection(value, s, e);
  const { info } = sp;

  const finish = (newLines: string[], nextSelStart: number, nextSelEnd: number): TextEditRange => {
    const oldRegion = value.slice(sp.ls, sp.le);
    const newRegion = newLines.join('\n');
    let p = 0;
    const maxP = Math.min(oldRegion.length, newRegion.length);
    while (p < maxP && oldRegion.charAt(p) === newRegion.charAt(p)) p++;
    let q = 0;
    const maxQ = Math.min(oldRegion.length, newRegion.length) - p;
    while (
      q < maxQ &&
      oldRegion.charAt(oldRegion.length - 1 - q) === newRegion.charAt(newRegion.length - 1 - q)
    ) {
      q++;
    }
    return {
      from: sp.ls + p,
      to: sp.le - q,
      text: newRegion.slice(p, newRegion.length - q),
      selStart: nextSelStart,
      selEnd: nextSelEnd,
    };
  };

  if (s === e) {
    const L = info[0];
    const spans0 = parseBoldSpans(L.line);
    const p = L.a;
    for (const span of spans0) {
      if (p >= span.innerStart && p <= span.innerEnd) {
        const nl =
          L.line.slice(0, span.start) +
          L.line.slice(span.innerStart, span.innerEnd) +
          L.line.slice(span.end);
        const caret = p - 2;
        return finish([nl], sp.ls + caret, sp.ls + caret);
      }
    }
    const nl = `${L.line.slice(0, p)}****${L.line.slice(p)}`;
    return finish([nl], sp.ls + p + 2, sp.ls + p + 2);
  }

  let anySeg = false;
  let allBold = true;
  for (const it of info) {
    if (!it.seg) continue;
    anySeg = true;
    if (!fullyBold(it.line, it.seg[0], it.seg[1])) allBold = false;
  }
  if (!anySeg) return null;

  const newLines: string[] = [];
  let anchorStart = 0;
  let anchorEnd = 0;
  let firstIdx = -1;
  let lastIdx = -1;

  for (let k = 0; k < info.length; k++) {
    const it = info[k];
    if (!it.seg) {
      newLines.push(it.line);
      continue;
    }
    if (firstIdx < 0) firstIdx = k;
    lastIdx = k;
    const { line } = it;
    const [a2, b2] = it.seg;
    const spans = parseBoldSpans(line);
    let out = '';
    let sA = 0;
    let sB = 0;

    if (allBold) {
      const removed = spans.filter((span) => span.start < b2 && span.end > a2);
      let pos = 0;
      for (const rem of removed) {
        out += line.slice(pos, rem.start) + line.slice(rem.innerStart, rem.innerEnd);
        pos = rem.end;
      }
      out += line.slice(pos);
      sA = mapRemovedBoldPos(a2, removed);
      sB = mapRemovedBoldPos(b2, removed);
    } else {
      let wa = a2;
      let wb = b2;
      for (const span of spans) {
        if (span.start < wb && span.end > wa) {
          wa = Math.min(wa, span.start);
          wb = Math.max(wb, span.end);
        }
      }
      let inner = '';
      let ip = wa;
      for (const span of spans) {
        if (span.start >= wa && span.end <= wb) {
          inner += line.slice(ip, span.start) + line.slice(span.innerStart, span.innerEnd);
          ip = span.end;
        }
      }
      inner += line.slice(ip, wb);
      out = `${line.slice(0, wa)}**${inner}**${line.slice(wb)}`;
      sA = wa + 2;
      sB = wa + 2 + inner.length;
    }

    newLines.push(out);
    if (k === firstIdx) anchorStart = sA;
    anchorEnd = sB;
  }

  let newAbsFirst = 0;
  let newAbsLast = 0;
  let acc = 0;
  for (let k = 0; k < newLines.length; k++) {
    if (k === firstIdx) newAbsFirst = acc;
    if (k === lastIdx) newAbsLast = acc;
    acc += newLines[k].length + 1;
  }

  return finish(newLines, sp.ls + newAbsFirst + anchorStart, sp.ls + newAbsLast + anchorEnd);
}

// ==========================================
// URL & IMAGE SECURITY VALIDATION
// ==========================================

export function isAllowedImageDataUrl(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^data:image\/(?:png|jpeg|gif|webp);base64,[A-Za-z0-9+/]*={0,2}$/i.test(value)
  );
}

export function isAllowedFavoriteUrl(value: string): boolean {
  const raw = String(value || '').trim();
  if (!raw) return false;
  if (/^file:\/\//i.test(raw) || raw.startsWith('/') || /^[A-Za-z]:\\/.test(raw)) return true;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

// ==========================================
// IMPORT / BACKUP VALIDATION & MERGE
// ==========================================

export function normalizeRecordList<T extends { id?: unknown }>(list: unknown, prefix: string): T[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const out: T[] = [];
  for (const raw of list) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const item = { ...(raw as Record<string, unknown>) };
    const rawId =
      typeof item.id === 'number' && Number.isFinite(item.id) ? String(item.id) : item.id;
    const finalId =
      typeof rawId === 'string' && SAFE_RECORD_ID.test(rawId) && !seen.has(rawId)
        ? rawId
        : createReliableId(prefix);
    item.id = finalId;
    seen.add(finalId);
    out.push(item as T);
  }
  return out;
}

export function validateImportPayload(data: unknown): Record<string, unknown> {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('The import must be a JSON object.');
  }
  const obj = data as Record<string, unknown>;
  const arrayFields = [
    'notes',
    'tasks',
    'todolist',
    'habits',
    'learningPaths',
    'collaborative',
    'favorites',
    'recycleBin',
    'screenshots',
    'alarms',
    'reminders',
    'plannerItems',
    'pomodoroSessions',
  ];
  for (const key of arrayFields) {
    if (!Object.prototype.hasOwnProperty.call(obj, key)) continue;
    const arr = obj[key];
    if (!Array.isArray(arr)) throw new Error(`The "${key}" field must be an array.`);
    if (arr.some((item) => !item || typeof item !== 'object' || Array.isArray(item))) {
      throw new Error(`The "${key}" field contains an invalid record.`);
    }
    const ids = new Set<string>();
    for (const item of arr as Array<{ id?: unknown }>) {
      if (item.id === undefined || item.id === null) continue;
      const id = String(item.id);
      if (!SAFE_RECORD_ID.test(id)) throw new Error(`The "${key}" field contains an unsafe record ID.`);
      if (ids.has(id)) throw new Error(`The "${key}" field contains duplicate record IDs.`);
      ids.add(id);
    }
  }
  if (Object.prototype.hasOwnProperty.call(obj, 'habits')) normalizeHabitRecords(obj.habits);
  if (Object.prototype.hasOwnProperty.call(obj, 'learningPaths')) {
    normalizeLearningPathRecords(obj.learningPaths);
  }
  if (
    Object.prototype.hasOwnProperty.call(obj, 'plannerV6') &&
    (!obj.plannerV6 || typeof obj.plannerV6 !== 'object' || Array.isArray(obj.plannerV6))
  ) {
    throw new Error('The "plannerV6" field must be an object.');
  }
  if (
    Object.prototype.hasOwnProperty.call(obj, 'theme') &&
    !['dark', 'light'].includes(String(obj.theme))
  ) {
    throw new Error('The theme must be "dark" or "light".');
  }
  return obj;
}

export function mergeBackupIntoState(
  current: WorkspaceState,
  backup: Record<string, unknown>
): { nextState: WorkspaceState; addedCounts: Record<string, number> } {
  const taskIdMap = new Map<string, string>();
  const addedCounts: Record<string, number> = {};
  const next: WorkspaceState = {
    ...current,
    notes: [...current.notes],
    tasks: [...current.tasks],
    todolist: [...current.todolist],
    habits: [...current.habits],
    learningPaths: [...current.learningPaths],
    collaborative: [...current.collaborative],
    favorites: [...current.favorites],
    screenshots: [...current.screenshots],
    recycleBin: [...current.recycleBin],
    alarms: [...current.alarms],
    reminders: [...current.reminders],
    plannerItems: [...current.plannerItems],
    plannerData: { ...current.plannerData },
    pomodoroSessions: [...(current.pomodoroSessions || [])],
    pomodoroSettings: { ...(current.pomodoroSettings || defaultPomodoroSettings()) },
    pomodoroRuntime: { ...(current.pomodoroRuntime || defaultPomodoroRuntime()) },
    ambientSettings: current.ambientSettings || defaultAmbientSoundSettings(),
  };

  const pushMapped = <T extends { id?: string }>(
    key: keyof WorkspaceState,
    rawList: unknown,
    prefix: string,
    transform?: (item: T) => T
  ) => {
    if (!Array.isArray(rawList) || rawList.length === 0) return;
    const additions: T[] = [];
    for (const raw of rawList) {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
      const cloned = { ...(raw as Record<string, unknown>) } as T;
      const oldId = cloned.id ? String(cloned.id) : '';
      const newId = createReliableId(prefix);
      cloned.id = newId;
      if (key === 'tasks' && oldId) taskIdMap.set(oldId, newId);
      additions.push(transform ? transform(cloned) : cloned);
    }
    if (additions.length) {
      (next[key] as unknown as T[]) = [...(next[key] as unknown as T[]), ...additions];
      addedCounts[String(key)] = additions.length;
    }
  };

  pushMapped<NoteItem>('notes', backup.notes, 'note');
  pushMapped<TaskItem>('tasks', backup.tasks, 'task');
  pushMapped<TodoItem>('todolist', backup.todolist, 'todo');
  if (Array.isArray(backup.habits) && backup.habits.length) {
    const normalized = normalizeHabitRecords(backup.habits);
    pushMapped<HabitItem>('habits', normalized, 'habit');
  }
  if (Array.isArray(backup.learningPaths) && backup.learningPaths.length) {
    const normalized = normalizeLearningPathRecords(backup.learningPaths);
    pushMapped<LearningPathItem>('learningPaths', normalized, 'path');
  }
  pushMapped<CollaborativeNoteItem>('collaborative', backup.collaborative, 'collab');
  pushMapped<FavoriteItem>('favorites', backup.favorites, 'favorite');
  pushMapped<RecycleBinItem>('recycleBin', backup.recycleBin, 'item');
  pushMapped<ScreenshotItem>('screenshots', backup.screenshots, 'screenshot');
  pushMapped<PlannerActivity>('plannerItems', backup.plannerItems, 'plan', (item) => ({
    ...item,
    status: item.status || (item.completed ? 'completed' : 'not-started'),
  }));
  pushMapped<AlarmItem>('alarms', backup.alarms, 'alarm', (alarm) => ({
    ...alarm,
    taskId: alarm.taskId && taskIdMap.has(alarm.taskId) ? taskIdMap.get(alarm.taskId)! : alarm.taskId,
  }));
  pushMapped<RepeatingReminder>('reminders', backup.reminders, 'rem', (rem) => ({
    ...rem,
    taskId: rem.taskId && taskIdMap.has(rem.taskId) ? taskIdMap.get(rem.taskId)! : rem.taskId,
  }));

  if (backup.plannerV6 && typeof backup.plannerV6 === 'object' && !Array.isArray(backup.plannerV6)) {
    const p = backup.plannerV6 as Partial<PlannerWorkspaceData>;
    next.plannerData = {
      ...current.plannerData,
      exceptions: { ...(current.plannerData.exceptions || {}), ...(p.exceptions || {}) },
      snapshots: [...(current.plannerData.snapshots || []), ...(Array.isArray(p.snapshots) ? p.snapshots : [])],
      events: [...(current.plannerData.events || []), ...(Array.isArray(p.events) ? p.events : [])],
    };
  }
  pushMapped<PomodoroSessionLog>('pomodoroSessions', backup.pomodoroSessions, 'pomo');

  return { nextState: next, addedCounts };
}

// ==========================================
// GLOBAL SEARCH
// ==========================================

export interface SearchMatch {
  groupKey: string;
  id: string;
  title: string;
  subtitle: string;
  meta: string;
  targetPanel: WorkspaceState extends never ? never : string;
}

function searchConcat(...values: Array<unknown>): string {
  return values
    .filter((v) => v !== null && v !== undefined)
    .map(String)
    .join(' ')
    .toLocaleLowerCase();
}

export function searchWorkspace(
  state: WorkspaceState,
  query: string,
  filter = 'all'
): Array<{ key: string; label: string; items: SearchMatch[] }> {
  const q = String(query || '').trim().toLocaleLowerCase();
  if (!q) return [];

  const include = (key: string) => filter === 'all' || filter === key;
  const groups: Array<{ key: string; label: string; items: SearchMatch[] }> = [];

  if (include('notes')) {
    const items = state.notes
      .filter((n) => searchConcat(n.title, n.content, n.category).includes(q))
      .map((n) => ({
        groupKey: 'notes',
        id: n.id,
        title: n.title || 'Untitled Note',
        subtitle: stripBoldMarkers(n.content).slice(0, 140),
        meta: `${n.category || 'General'} · ${new Date(n.date).toLocaleDateString()}`,
        targetPanel: 'notes',
      }));
    if (items.length) groups.push({ key: 'notes', label: 'Notes', items });
  }

  if (include('tasks')) {
    const items = state.tasks
      .filter((t) =>
        searchConcat(t.text, t.name, t.dueDate, t.dueTime, t.recurrence, t.completed ? 'completed' : 'pending').includes(
          q
        )
      )
      .map((t) => ({
        groupKey: 'tasks',
        id: t.id,
        title: t.text || t.name || 'Untitled Task',
        subtitle: t.completed ? 'Completed' : 'Active task',
        meta: [t.dueDate, t.dueTime, t.priority ? 'High priority' : ''].filter(Boolean).join(' · ') || 'No due date',
        targetPanel: 'tasks',
      }));
    if (items.length) groups.push({ key: 'tasks', label: 'Tasks', items });
  }

  if (include('planner')) {
    const items = state.plannerItems
      .filter((p) => searchConcat(p.title, p.project, p.date, p.start).includes(q))
      .map((p) => ({
        groupKey: 'planner',
        id: p.id,
        title: p.title || 'Untitled Activity',
        subtitle: p.project || 'Daily Focus Planner',
        meta: `${p.date} · ${p.start || '--:--'} · ${formatMinutesLabel(p.minutes)}`,
        targetPanel: 'planner',
      }));
    if (items.length) groups.push({ key: 'planner', label: 'Daily & Weekly Planner', items });
  }

  if (include('todolist')) {
    const items = state.todolist
      .filter((t) => searchConcat(t.text, t.description, t.status).includes(q))
      .map((t) => ({
        groupKey: 'todolist',
        id: t.id,
        title: t.text || 'Untitled To-Do',
        subtitle: t.description || '',
        meta: `${t.status} · ${new Date(t.date).toLocaleDateString()}`,
        targetPanel: 'todolist',
      }));
    if (items.length) groups.push({ key: 'todolist', label: 'To-Do Board', items });
  }

  if (include('habits')) {
    const items = state.habits
      .filter((h) => searchConcat(h.name, h.reason).includes(q))
      .map((h) => ({
        groupKey: 'habits',
        id: h.id,
        title: h.name,
        subtitle: h.reason || 'Habit routine',
        meta: `${getHabitStats(h).currentStreak} day streak`,
        targetPanel: 'habits',
      }));
    if (items.length) groups.push({ key: 'habits', label: 'Habit Tracker', items });
  }

  if (include('learning')) {
    const items = state.learningPaths
      .filter((l) =>
        searchConcat(
          l.title,
          l.subject,
          l.outcome,
          l.steps.map((s) => s.title).join(' ')
        ).includes(q)
      )
      .map((l) => {
        const stats = getLearningPathStats(l);
        return {
          groupKey: 'learning',
          id: l.id,
          title: l.title,
          subtitle: l.outcome || l.subject || 'Learning path',
          meta: `${stats.done}/${stats.total} steps · ${stats.percent}% complete`,
          targetPanel: 'learning',
        };
      });
    if (items.length) groups.push({ key: 'learning', label: 'Learning Paths', items });
  }

  if (include('collaborative')) {
    const items = state.collaborative
      .filter((c) => searchConcat(c.title, c.content, c.category, c.author).includes(q))
      .map((c) => ({
        groupKey: 'collaborative',
        id: c.id,
        title: c.title,
        subtitle: stripBoldMarkers(c.content).slice(0, 120),
        meta: `By ${c.author || 'Anonymous'} · ${c.category || 'General'}`,
        targetPanel: 'collaborative',
      }));
    if (items.length) groups.push({ key: 'collaborative', label: 'Collaborative Notes', items });
  }

  if (include('favorites')) {
    const items = state.favorites
      .filter((f) => searchConcat(f.name, f.url).includes(q))
      .map((f) => ({
        groupKey: 'favorites',
        id: f.id,
        title: f.name,
        subtitle: f.url,
        meta: 'Favorite',
        targetPanel: 'favorites',
      }));
    if (items.length) groups.push({ key: 'favorites', label: 'Favorites', items });
  }

  if (include('screenshots')) {
    const items = state.screenshots
      .filter((s) => searchConcat(s.title, s.description).includes(q))
      .map((s) => ({
        groupKey: 'screenshots',
        id: s.id,
        title: s.title,
        subtitle: s.description || 'Screenshot',
        meta: new Date(s.date).toLocaleDateString(),
        targetPanel: 'screenshots',
      }));
    if (items.length) groups.push({ key: 'screenshots', label: 'Screenshots', items });
  }

  if (include('alarms')) {
    const items = state.alarms
      .filter((a) => searchConcat(a.taskName, a.time, a.recurrence).includes(q))
      .map((a) => ({
        groupKey: 'alarms',
        id: a.id,
        title: a.taskName || `Alarm at ${a.time}`,
        subtitle: getRecurrenceLabel(a.recurrence),
        meta: a.active ? 'Active' : 'Paused',
        targetPanel: 'alarms',
      }));
    if (items.length) groups.push({ key: 'alarms', label: 'Alarms', items });
  }

  if (include('recyclebin')) {
    const items = state.recycleBin
      .filter((r) => searchConcat(r.title, r.text, r.name, r.content, r.type).includes(q))
      .map((r) => ({
        groupKey: 'recyclebin',
        id: r.id,
        title: String(r.title || r.text || r.name || 'Deleted item'),
        subtitle: String(r.type || 'item'),
        meta: `Deleted ${new Date(r.deletedAt).toLocaleDateString()}`,
        targetPanel: 'recyclebin',
      }));
    if (items.length) groups.push({ key: 'recyclebin', label: 'Recycle Bin', items });
  }

  return groups;
}

// ==========================================
// KEYBOARD SHORTCUTS & PANEL NAVIGATION
// ==========================================

export type ShortcutGroupName = 'Workspace' | 'Daily Work' | 'Growth' | 'Resources' | 'System';

export interface PanelShortcutDef {
  panelId: PanelId;
  label: string;
  group: ShortcutGroupName;
  quickKey: string;
  quickKeyLabel: string;
  globalShortcut: string;
}

export interface ActionShortcutDef {
  keys: string;
  description: string;
}

export const PANEL_SHORTCUTS: PanelShortcutDef[] = [
  { panelId: 'dashboard', label: 'Dashboard', group: 'Workspace', quickKey: '1', quickKeyLabel: '1', globalShortcut: 'Alt + 1' },
  { panelId: 'planner', label: 'Daily & Weekly Planner', group: 'Workspace', quickKey: 'p', quickKeyLabel: 'P', globalShortcut: 'Alt + P' },
  { panelId: 'calendar', label: 'Calendar', group: 'Workspace', quickKey: '7', quickKeyLabel: '7', globalShortcut: 'Alt + 7' },
  { panelId: 'notes', label: 'Notes', group: 'Daily Work', quickKey: '2', quickKeyLabel: '2', globalShortcut: 'Alt + 2' },
  { panelId: 'tasks', label: 'Tasks', group: 'Daily Work', quickKey: '3', quickKeyLabel: '3', globalShortcut: 'Alt + 3' },
  { panelId: 'todolist', label: 'To-Do Board', group: 'Daily Work', quickKey: '4', quickKeyLabel: '4', globalShortcut: 'Alt + 4' },
  { panelId: 'collaborative', label: 'Collaborative Notes', group: 'Daily Work', quickKey: 'c', quickKeyLabel: 'C', globalShortcut: 'Alt + C' },
  { panelId: 'habits', label: 'Habit Tracker', group: 'Growth', quickKey: 'h', quickKeyLabel: 'H', globalShortcut: 'Alt + H' },
  { panelId: 'learning', label: 'Learning Paths', group: 'Growth', quickKey: 'l', quickKeyLabel: 'L', globalShortcut: 'Alt + L' },
  { panelId: 'favorites', label: 'Favorites', group: 'Resources', quickKey: '5', quickKeyLabel: '5', globalShortcut: 'Alt + 5' },
  { panelId: 'screenshots', label: 'Screenshots', group: 'Resources', quickKey: '6', quickKeyLabel: '6', globalShortcut: 'Alt + 6' },
  { panelId: 'alarms', label: 'Alarms', group: 'Resources', quickKey: '8', quickKeyLabel: '8', globalShortcut: 'Alt + 8' },
  { panelId: 'notifications', label: 'Notifications', group: 'Resources', quickKey: '9', quickKeyLabel: '9', globalShortcut: 'Alt + 9' },
  { panelId: 'recyclebin', label: 'Recycle Bin', group: 'System', quickKey: '0', quickKeyLabel: '0', globalShortcut: 'Alt + 0' },
  { panelId: 'wellness', label: 'Digital Wellness', group: 'System', quickKey: 'w', quickKeyLabel: 'W', globalShortcut: 'Alt + W' },
  { panelId: 'search', label: 'Global Search', group: 'System', quickKey: '/', quickKeyLabel: '/', globalShortcut: 'Alt + /' },
];

export const GLOBAL_ACTION_SHORTCUTS: ActionShortcutDef[] = [
  { keys: '?', description: 'Toggle Shortcuts Overlay' },
  { keys: 'Ctrl / Cmd + K', description: 'Command Palette & Search' },
  { keys: 'Ctrl / Cmd + B', description: 'Bold Text (Note Editor)' },
  { keys: 'Ctrl / Cmd + S', description: 'Save Note (Note Editor)' },
  { keys: 'Esc', description: 'Close Active Modal' },
];

export function isEditableTarget(
  target: { tagName?: string | null; isContentEditable?: boolean } | null | undefined
): boolean {
  if (!target) return false;
  if (target.isContentEditable) return true;
  const tag = String(target.tagName || '').toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

export function shouldToggleShortcutsOverlay(input: {
  key: string;
  code?: string;
  shiftKey?: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  isEditable: boolean;
  hasBlockingDialog: boolean;
}): boolean {
  if (input.isEditable || input.hasBlockingDialog) return false;
  if (input.ctrlKey || input.metaKey || input.altKey) return false;
  if (input.key === '?') return true;
  return Boolean(input.shiftKey) && (input.key === '/' || input.code === 'Slash');
}

export function resolveGlobalPanelShortcut(input: {
  key: string;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
}): PanelId | null {
  if (!input.altKey || input.ctrlKey || input.metaKey) return null;
  const normalized = String(input.key || '').toLowerCase();
  const match = PANEL_SHORTCUTS.find((item) => item.quickKey === normalized);
  return match ? match.panelId : null;
}

export function resolveOverlayQuickJumpKey(input: {
  key: string;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
}): PanelId | null {
  if (input.altKey || input.ctrlKey || input.metaKey) return null;
  const normalized = String(input.key || '').toLowerCase();
  const match = PANEL_SHORTCUTS.find((item) => item.quickKey === normalized);
  return match ? match.panelId : null;
}

// ==========================================
// POMODORO FOCUS TIMER & SESSION LOGS
// ==========================================

export function defaultPomodoroSettings(): PomodoroSettings {
  return {
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    longBreakInterval: 4,
    soundEnabled: true,
    soundType: 'gentle',
    autoStartBreak: false,
  };
}

export function normalizePomodoroSettings(raw: unknown): PomodoroSettings {
  const base = defaultPomodoroSettings();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const obj = raw as Partial<PomodoroSettings>;
  const clamp = (val: unknown, fallback: number, min: number, max: number) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.round(n)));
  };
  const soundType =
    obj.soundType === 'classic' || obj.soundType === 'digital' || obj.soundType === 'gentle'
      ? obj.soundType
      : base.soundType;
  return {
    focusMinutes: clamp(obj.focusMinutes, base.focusMinutes, 1, 120),
    shortBreakMinutes: clamp(obj.shortBreakMinutes, base.shortBreakMinutes, 1, 60),
    longBreakMinutes: clamp(obj.longBreakMinutes, base.longBreakMinutes, 1, 60),
    longBreakInterval: clamp(obj.longBreakInterval, base.longBreakInterval, 2, 8),
    soundEnabled: obj.soundEnabled !== false,
    soundType,
    autoStartBreak: Boolean(obj.autoStartBreak),
  };
}

export function getPomodoroDurationSeconds(
  mode: PomodoroMode,
  settings: PomodoroSettings
): number {
  switch (mode) {
    case 'short-break':
      return Math.max(1, Math.round(settings.shortBreakMinutes || 5)) * 60;
    case 'long-break':
      return Math.max(1, Math.round(settings.longBreakMinutes || 15)) * 60;
    default:
      return Math.max(1, Math.round(settings.focusMinutes || 25)) * 60;
  }
}

export function defaultPomodoroRuntime(settings = defaultPomodoroSettings()): PomodoroRuntimeState {
  return {
    mode: 'focus',
    status: 'idle',
    remainingSeconds: getPomodoroDurationSeconds('focus', settings),
    endAtMs: null,
    startedAt: null,
    label: '',
    linkedActivityId: null,
    linkedTaskId: null,
    completedFocusCount: 0,
  };
}

export function normalizePomodoroRuntime(
  raw: unknown,
  settings: PomodoroSettings
): PomodoroRuntimeState {
  const base = defaultPomodoroRuntime(settings);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const obj = raw as Partial<PomodoroRuntimeState>;
  const mode: PomodoroMode =
    obj.mode === 'short-break' || obj.mode === 'long-break' || obj.mode === 'focus'
      ? obj.mode
      : 'focus';
  const status: PomodoroRuntimeState['status'] =
    obj.status === 'running' || obj.status === 'paused' || obj.status === 'idle'
      ? obj.status
      : 'idle';
  const defaultSec = getPomodoroDurationSeconds(mode, settings);
  const rem = Number(obj.remainingSeconds);
  const remainingSeconds =
    Number.isFinite(rem) && rem >= 0 ? Math.min(7200, Math.round(rem)) : defaultSec;
  return {
    mode,
    status,
    remainingSeconds,
    endAtMs: typeof obj.endAtMs === 'number' && Number.isFinite(obj.endAtMs) ? obj.endAtMs : null,
    startedAt: typeof obj.startedAt === 'string' ? obj.startedAt : null,
    label: typeof obj.label === 'string' ? obj.label : '',
    linkedActivityId: typeof obj.linkedActivityId === 'string' ? obj.linkedActivityId : null,
    linkedTaskId: typeof obj.linkedTaskId === 'string' ? obj.linkedTaskId : null,
    completedFocusCount: Math.max(0, Math.round(Number(obj.completedFocusCount) || 0)),
  };
}

export function tallyPomodoroFocusMinutes(input: {
  tasks: TaskItem[];
  plannerItems: PlannerActivity[];
  linkedTaskId?: string | null;
  linkedActivityId?: string | null;
  minutes: number;
}): {
  nextTasks: TaskItem[];
  nextPlannerItems: PlannerActivity[];
  talliedTaskId: string | null;
  talliedActivityId: string | null;
} {
  const { tasks, plannerItems, linkedTaskId, linkedActivityId, minutes } = input;
  const safeMinutes = Math.max(1, Math.round(Number(minutes) || 1));

  let effectiveTaskId = linkedTaskId || null;
  if (!effectiveTaskId && linkedActivityId) {
    const act = plannerItems.find((p) => p.id === linkedActivityId);
    if (act?.taskId) effectiveTaskId = act.taskId;
  }

  let talliedTaskId: string | null = null;
  const nextTasks = effectiveTaskId
    ? tasks.map((t) => {
        if (t.id === effectiveTaskId) {
          talliedTaskId = t.id;
          return {
            ...t,
            focusMinutes: (Number(t.focusMinutes) || 0) + safeMinutes,
          };
        }
        return t;
      })
    : tasks;

  let talliedActivityId: string | null = null;
  const nextPlannerItems = linkedActivityId
    ? plannerItems.map((item) => {
        if (item.id === linkedActivityId) {
          talliedActivityId = item.id;
          return {
            ...item,
            actualMinutes: (Number(item.actualMinutes) || 0) + safeMinutes,
          };
        }
        return item;
      })
    : plannerItems;

  return {
    nextTasks,
    nextPlannerItems,
    talliedTaskId,
    talliedActivityId,
  };
}

export function formatPomodoroClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getPomodoroRemainingSeconds(
  runtime: PomodoroRuntimeState,
  nowMs: number
): number {
  if (runtime.status === 'running' && typeof runtime.endAtMs === 'number') {
    return Math.max(0, Math.ceil((runtime.endAtMs - nowMs) / 1000));
  }
  return Math.max(0, Math.round(runtime.remainingSeconds));
}

export function formatPomodoroTabTitle(input: {
  status: PomodoroStatus;
  mode: PomodoroMode;
  remainingSeconds: number;
  label?: string | null;
  defaultTitle?: string;
}): string {
  const fallback = input.defaultTitle || 'Digital Workspace — Your Browser Office Desk';
  if (input.status !== 'running' && input.status !== 'paused') {
    return fallback;
  }
  const clock = formatPomodoroClock(input.remainingSeconds);
  const modeLabel =
    input.mode === 'focus'
      ? 'Focus'
      : input.mode === 'short-break'
      ? 'Short Break'
      : 'Long Break';
  const pausePrefix = input.status === 'paused' ? '⏸ ' : '';
  const cleanLabel = (input.label || '').trim();
  const labelSuffix = cleanLabel
    ? ` (${cleanLabel.length > 20 ? cleanLabel.slice(0, 18) + '…' : cleanLabel})`
    : '';
  return `${pausePrefix}[${clock}] ${modeLabel}${labelSuffix} — Digital Workspace`;
}

export function getNextPomodoroMode(
  currentMode: PomodoroMode,
  nextCompletedFocusCount: number,
  longBreakInterval: number
): PomodoroMode {
  if (currentMode === 'focus') {
    const interval = Math.max(2, Math.round(longBreakInterval || 4));
    return nextCompletedFocusCount > 0 && nextCompletedFocusCount % interval === 0
      ? 'long-break'
      : 'short-break';
  }
  return 'focus';
}

export function getPomodoroSessionStats(
  sessions: PomodoroSessionLog[],
  todayKey: string
): {
  todayFocusSessions: number;
  todayFocusMinutes: number;
  totalFocusSessions: number;
  totalFocusMinutes: number;
} {
  let todayFocusSessions = 0;
  let todayFocusMinutes = 0;
  let totalFocusSessions = 0;
  let totalFocusMinutes = 0;

  for (const s of sessions || []) {
    if (s.mode !== 'focus') continue;
    const mins = Math.max(0, Math.round(Number(s.actualMinutes) || 0));
    totalFocusSessions += 1;
    totalFocusMinutes += mins;
    if (s.date === todayKey) {
      todayFocusSessions += 1;
      todayFocusMinutes += mins;
    }
  }

  return {
    todayFocusSessions,
    todayFocusMinutes,
    totalFocusSessions,
    totalFocusMinutes,
  };
}

// ==========================================
// WEEKLY DASHBOARD ANALYTICS (TASKS & HABITS)
// ==========================================

export interface WeeklyProductivityPoint {
  dateKey: string;
  label: string;
  shortDate: string;
  completedTasks: number;
  habitsDone: number;
  habitStreak: number;
}

export interface WeeklyProductivitySummary {
  days: WeeklyProductivityPoint[];
  totalCompletedTasks: number;
  bestStreakInWeek: number;
  currentTopStreak: number;
  totalHabitCheckIns: number;
}

function toLocalDateKeyFromTimestamp(value?: string | null): string | null {
  return toLocalDateKey(value);
}

export function getWeeklyTasksAndHabitsSeries(input: {
  tasks: TaskItem[];
  todolist?: TodoItem[];
  habits: HabitItem[];
  referenceDate?: Date;
}): WeeklyProductivitySummary {
  const ref = input.referenceDate ? new Date(input.referenceDate) : new Date();
  const baseNoon = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate(), 12, 0, 0, 0);
  const activeHabits = (input.habits || []).filter((h) => h && h.active !== false);

  const days: WeeklyProductivityPoint[] = [];
  const byKey = new Map<string, WeeklyProductivityPoint>();

  for (let offset = 6; offset >= 0; offset--) {
    const dayDate = new Date(baseNoon);
    dayDate.setDate(baseNoon.getDate() - offset);
    const dateKey = localDateKey(dayDate);
    const habitsDone = activeHabits.filter((h) => h.checkIns?.[dateKey]?.status === 'done').length;
    const habitStreak = activeHabits.length
      ? Math.max(0, ...activeHabits.map((h) => getHabitStats(h, dayDate).currentStreak))
      : 0;

    const point: WeeklyProductivityPoint = {
      dateKey,
      label: HABIT_WEEKDAY_LABELS[dayDate.getDay()],
      shortDate: dayDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      completedTasks: 0,
      habitsDone,
      habitStreak,
    };
    days.push(point);
    byKey.set(dateKey, point);
  }

  for (const task of input.tasks || []) {
    if (!task || !task.completed) continue;
    const key =
      toLocalDateKeyFromTimestamp(task.completedAt) ||
      toLocalDateKeyFromTimestamp(task.dueDate) ||
      toLocalDateKeyFromTimestamp(task.createdAt);
    if (!key) continue;
    const bucket = byKey.get(key);
    if (bucket) bucket.completedTasks += 1;
  }

  for (const todo of input.todolist || []) {
    if (!todo || todo.status !== 'completed') continue;
    const key =
      toLocalDateKeyFromTimestamp(todo.completedDate) ||
      toLocalDateKeyFromTimestamp(todo.date);
    if (!key) continue;
    const bucket = byKey.get(key);
    if (bucket) bucket.completedTasks += 1;
  }

  const totalCompletedTasks = days.reduce((sum, d) => sum + d.completedTasks, 0);
  const totalHabitCheckIns = days.reduce((sum, d) => sum + d.habitsDone, 0);
  const bestStreakInWeek = days.reduce((max, d) => Math.max(max, d.habitStreak), 0);
  const currentTopStreak = days[days.length - 1]?.habitStreak ?? 0;

  return {
    days,
    totalCompletedTasks,
    bestStreakInWeek,
    currentTopStreak,
    totalHabitCheckIns,
  };
}

// ==========================================
// AMBIENT SOUND GENERATOR LOGIC
// ==========================================

export interface AmbientSoundPreset {
  id: AmbientSoundId;
  label: string;
  description: string;
}

export const AMBIENT_SOUNDS: readonly AmbientSoundPreset[] = [
  { id: 'rain', label: 'Rain', description: 'Steady warm rainfall' },
  { id: 'forest', label: 'Forest', description: 'Breeze & distant canopy' },
  { id: 'cafe', label: 'Cafe', description: 'Soft room murmur' },
  { id: 'white-noise', label: 'White Noise', description: 'Filtered focus static' },
];

export function defaultAmbientSoundSettings(): AmbientSoundSettings {
  return {
    masterVolume: 60,
    autoPlayWithPomodoro: false,
    channels: {
      rain: { enabled: true, volume: 70 },
      forest: { enabled: false, volume: 65 },
      cafe: { enabled: false, volume: 55 },
      'white-noise': { enabled: false, volume: 45 },
    },
  };
}

function clampVolume(value: unknown, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
}

export function normalizeAmbientSoundSettings(raw: unknown): AmbientSoundSettings {
  const base = defaultAmbientSoundSettings();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const obj = raw as Partial<AmbientSoundSettings>;
  const rawChannels =
    obj.channels && typeof obj.channels === 'object' && !Array.isArray(obj.channels)
      ? obj.channels
      : ({} as Partial<AmbientSoundSettings['channels']>);

  const normalizeChannel = (id: AmbientSoundId) => {
    const ch = rawChannels[id];
    const fallback = base.channels[id];
    if (!ch || typeof ch !== 'object') return { ...fallback };
    return {
      enabled: Boolean(ch.enabled),
      volume: clampVolume(ch.volume, fallback.volume),
    };
  };

  return {
    masterVolume: clampVolume(obj.masterVolume, base.masterVolume),
    autoPlayWithPomodoro: Boolean(obj.autoPlayWithPomodoro),
    channels: {
      rain: normalizeChannel('rain'),
      forest: normalizeChannel('forest'),
      cafe: normalizeChannel('cafe'),
      'white-noise': normalizeChannel('white-noise'),
    },
  };
}

export function toggleAmbientChannel(
  settings: AmbientSoundSettings,
  id: AmbientSoundId,
  currentlyPlaying: boolean
): { nextSettings: AmbientSoundSettings; nextPlaying: boolean } {
  const current = settings.channels[id];
  const nextChannels: AmbientSoundSettings['channels'] = {
    ...settings.channels,
    rain: { ...settings.channels.rain },
    forest: { ...settings.channels.forest },
    cafe: { ...settings.channels.cafe },
    'white-noise': { ...settings.channels['white-noise'] },
  };

  if (current.enabled && currentlyPlaying) {
    nextChannels[id] = { ...current, enabled: false };
    const anyStillEnabled = AMBIENT_SOUNDS.some((s) => nextChannels[s.id].enabled);
    return {
      nextSettings: { ...settings, channels: nextChannels },
      nextPlaying: anyStillEnabled,
    };
  }

  nextChannels[id] = { ...current, enabled: true };
  return {
    nextSettings: { ...settings, channels: nextChannels },
    nextPlaying: true,
  };
}

export function toggleAmbientMasterPlay(
  settings: AmbientSoundSettings,
  currentlyPlaying: boolean
): { nextSettings: AmbientSoundSettings; nextPlaying: boolean } {
  if (currentlyPlaying) {
    return { nextSettings: settings, nextPlaying: false };
  }

  const anyEnabled = AMBIENT_SOUNDS.some((s) => settings.channels[s.id]?.enabled);
  if (anyEnabled) {
    return { nextSettings: settings, nextPlaying: true };
  }

  return {
    nextSettings: {
      ...settings,
      channels: {
        ...settings.channels,
        rain: { ...settings.channels.rain, enabled: true },
      },
    },
    nextPlaying: true,
  };
}

export function computeAmbientChannelGain(
  masterVolume: number,
  channelVolume: number,
  enabled: boolean,
  playing: boolean
): number {
  if (!playing || !enabled) return 0;
  const m = Math.max(0, Math.min(100, Number(masterVolume) || 0)) / 100;
  const c = Math.max(0, Math.min(100, Number(channelVolume) || 0)) / 100;
  return Math.round(m * c * 1000) / 1000;
}

export function getActiveAmbientSummary(
  settings: AmbientSoundSettings,
  playing: boolean
): string {
  const activeLabels = AMBIENT_SOUNDS.filter((s) => settings.channels[s.id]?.enabled).map(
    (s) => s.label
  );
  if (!activeLabels.length) return 'No soundscape selected';
  const list = activeLabels.join(', ');
  return playing ? `Playing · ${list}` : `Paused · ${list}`;
}

// ==========================================
// NOTE MARKDOWN-LITE PREVIEW PARSER
// ==========================================

export type InlineMarkdownRun =
  | { kind: 'text'; text: string }
  | { kind: 'bold'; text: string }
  | { kind: 'code'; text: string };

export type NotePreviewBlock =
  | { kind: 'empty' }
  | { kind: 'heading'; level: 1 | 2 | 3; runs: InlineMarkdownRun[] }
  | { kind: 'quote'; runs: InlineMarkdownRun[] }
  | { kind: 'bullet'; runs: InlineMarkdownRun[] }
  | { kind: 'checklist'; checked: boolean; runs: InlineMarkdownRun[] }
  | { kind: 'paragraph'; runs: InlineMarkdownRun[] };

export function parseInlineMarkdownRuns(line: string): InlineMarkdownRun[] {
  const tokens: InlineMarkdownRun[] = [];
  const regex = /\*\*(.+?)\*\*|`([^`]+)`/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIdx) {
      tokens.push({ kind: 'text', text: line.slice(lastIdx, match.index) });
    }
    if (match[1] !== undefined) {
      tokens.push({ kind: 'bold', text: match[1] });
    } else if (match[2] !== undefined) {
      tokens.push({ kind: 'code', text: match[2] });
    }
    lastIdx = match.index + match[0].length;
  }

  if (lastIdx < line.length) {
    tokens.push({ kind: 'text', text: line.slice(lastIdx) });
  }
  return tokens.length ? tokens : [{ kind: 'text', text: line }];
}

export function parseNotePreviewBlocks(content: string): NotePreviewBlock[] {
  const lines = String(content || '').split('\n');
  return lines.map((line): NotePreviewBlock => {
    const trimmed = line.trim();
    if (!trimmed) return { kind: 'empty' };

    const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      const level = Math.min(3, headingMatch[1].length) as 1 | 2 | 3;
      return { kind: 'heading', level, runs: parseInlineMarkdownRuns(headingMatch[2]) };
    }

    const checklistMatch = line.match(/^\s*[-*]\s+\[([ xX])\]\s+(.*)$/);
    if (checklistMatch) {
      return {
        kind: 'checklist',
        checked: checklistMatch[1].toLowerCase() === 'x',
        runs: parseInlineMarkdownRuns(checklistMatch[2]),
      };
    }

    const bulletMatch = line.match(/^\s*[-*]\s+(.+)$/);
    if (bulletMatch) {
      return { kind: 'bullet', runs: parseInlineMarkdownRuns(bulletMatch[1]) };
    }

    const quoteMatch = line.match(/^\s*>\s*(.+)$/);
    if (quoteMatch) {
      return { kind: 'quote', runs: parseInlineMarkdownRuns(quoteMatch[1]) };
    }

    return { kind: 'paragraph', runs: parseInlineMarkdownRuns(line) };
  });
}

// ==========================================
// SAMPLE WORKSPACE STARTER TEMPLATE
// ==========================================

export function isWorkspaceEmpty(state: WorkspaceState): boolean {
  return (
    state.notes.length === 0 &&
    state.tasks.length === 0 &&
    state.todolist.length === 0 &&
    state.habits.length === 0 &&
    state.learningPaths.length === 0 &&
    state.plannerItems.length === 0 &&
    state.favorites.length === 0 &&
    state.pomodoroSessions.length === 0
  );
}

export function buildSampleWorkspacePayload(referenceDate = new Date()): Record<string, unknown> {
  const noon = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    12,
    0,
    0,
    0
  );
  const shiftKey = (offsetDays: number) => {
    const d = new Date(noon);
    d.setDate(noon.getDate() + offsetDays);
    return localDateKey(d);
  };
  const shiftIso = (offsetDays: number, hour = 10) => {
    const d = new Date(noon);
    d.setDate(noon.getDate() + offsetDays);
    d.setHours(hour, 15, 0, 0);
    return d.toISOString();
  };

  const today = shiftKey(0);
  const yesterday = shiftKey(-1);
  const twoDaysAgo = shiftKey(-2);
  const threeDaysAgo = shiftKey(-3);
  const fourDaysAgo = shiftKey(-4);
  const fiveDaysAgo = shiftKey(-5);
  const tomorrow = shiftKey(1);

  return {
    version: 1,
    notes: [
      {
        id: 'sample-note-1',
        title: 'Weekly Deep Work Playbook',
        category: 'Work',
        date: shiftIso(0, 9),
        createdAt: shiftIso(-2, 9),
        content:
          '# Morning Deep Work Routine\n\n- Review **Top 3 priorities** before opening inbox\n- Pair a 25m Pomodoro block with Rain soundscape\n- [x] Outline architecture brief\n- [ ] Finalize Friday demo checklist\n\n> Protect the first 90 minutes of the morning for high-leverage building.',
      },
      {
        id: 'sample-note-2',
        title: 'Release Checklist & QA Notes',
        category: 'Ideas',
        date: shiftIso(-1, 16),
        createdAt: shiftIso(-3, 14),
        content:
          '## Key Checks Before Shipping\n\n- Verify `localDateKey` timezone handling across calendar views\n- Export JSON backup snapshot before schema updates\n- Test desktop and narrow mobile layouts',
      },
    ],
    tasks: [
      {
        id: 'sample-task-1',
        name: 'Prepare sprint review slides',
        text: 'Prepare sprint review slides',
        completed: false,
        completedAt: null,
        priority: true,
        dueDate: today,
        dueTime: '16:00',
        dueDateTime: `${today}T16:00`,
        recurrence: null,
        recurrenceDay: null,
        repeatReminderMinutes: 0,
        seriesId: null,
        createdAt: shiftIso(-1, 9),
      },
      {
        id: 'sample-task-2',
        name: 'Review API pull requests',
        text: 'Review API pull requests',
        completed: false,
        completedAt: null,
        priority: false,
        dueDate: tomorrow,
        dueTime: '11:00',
        dueDateTime: `${tomorrow}T11:00`,
        recurrence: null,
        recurrenceDay: null,
        repeatReminderMinutes: 0,
        seriesId: null,
        createdAt: shiftIso(0, 8),
      },
      {
        id: 'sample-task-3',
        name: 'Ship weekly product update',
        text: 'Ship weekly product update',
        completed: true,
        completedAt: shiftIso(0, 11),
        priority: true,
        dueDate: today,
        dueTime: null,
        dueDateTime: null,
        recurrence: null,
        recurrenceDay: null,
        repeatReminderMinutes: 0,
        seriesId: null,
        createdAt: shiftIso(-1, 10),
      },
      {
        id: 'sample-task-4',
        name: 'Audit database indexes',
        text: 'Audit database indexes',
        completed: true,
        completedAt: shiftIso(-1, 15),
        priority: false,
        dueDate: yesterday,
        dueTime: null,
        dueDateTime: null,
        recurrence: null,
        recurrenceDay: null,
        repeatReminderMinutes: 0,
        seriesId: null,
        createdAt: shiftIso(-2, 10),
      },
      {
        id: 'sample-task-5',
        name: 'Clean up backlog labels',
        text: 'Clean up backlog labels',
        completed: true,
        completedAt: shiftIso(-2, 14),
        priority: false,
        dueDate: twoDaysAgo,
        dueTime: null,
        dueDateTime: null,
        recurrence: null,
        recurrenceDay: null,
        repeatReminderMinutes: 0,
        seriesId: null,
        createdAt: shiftIso(-3, 9),
      },
      {
        id: 'sample-task-6',
        name: 'Draft quarterly roadmap',
        text: 'Draft quarterly roadmap',
        completed: true,
        completedAt: shiftIso(-4, 17),
        priority: true,
        dueDate: fourDaysAgo,
        dueTime: null,
        dueDateTime: null,
        recurrence: null,
        recurrenceDay: null,
        repeatReminderMinutes: 0,
        seriesId: null,
        createdAt: shiftIso(-5, 9),
      },
    ],
    todolist: [
      {
        id: 'sample-todo-1',
        text: 'Refine onboarding copy',
        description: 'Tighten hero subheading and sample template card CTA',
        status: 'in-progress',
        priority: true,
        date: today,
        completedDate: null,
      },
      {
        id: 'sample-todo-2',
        text: 'Export Q4 backup archive',
        description: 'Save JSON snapshot to external drive',
        status: 'not-started',
        priority: false,
        date: tomorrow,
        completedDate: null,
      },
      {
        id: 'sample-todo-3',
        text: 'Organize design inspiration bookmarks',
        description: 'Group UI patterns in Favorites',
        status: 'completed',
        priority: false,
        date: yesterday,
        completedDate: shiftIso(-1, 16),
      },
    ],
    habits: [
      {
        id: 'sample-habit-1',
        name: 'Morning Focus Walk (20m)',
        reason: 'Reset attention before starting deep desk work',
        scheduleDays: [0, 1, 2, 3, 4, 5, 6],
        createdAt: shiftIso(-14, 8),
        active: true,
        checkIns: {
          [fiveDaysAgo]: { status: 'done', at: shiftIso(-5, 8) },
          [fourDaysAgo]: { status: 'done', at: shiftIso(-4, 8) },
          [threeDaysAgo]: { status: 'done', at: shiftIso(-3, 8) },
          [twoDaysAgo]: { status: 'done', at: shiftIso(-2, 8) },
          [yesterday]: { status: 'done', at: shiftIso(-1, 8) },
        },
      },
      {
        id: 'sample-habit-2',
        name: 'Read 15 Pages Technical Book',
        reason: 'Compound engineering craft every evening',
        scheduleDays: [0, 1, 2, 3, 4, 5, 6],
        createdAt: shiftIso(-10, 20),
        active: true,
        checkIns: {
          [threeDaysAgo]: { status: 'done', at: shiftIso(-3, 21) },
          [twoDaysAgo]: { status: 'done', at: shiftIso(-2, 21) },
          [yesterday]: { status: 'done', at: shiftIso(-1, 21) },
        },
      },
    ],
    plannerItems: [
      {
        id: 'sample-plan-1',
        title: 'Architecture & Deep Coding',
        project: 'Core Product',
        date: today,
        minutes: 90,
        start: '09:00',
        status: 'completed',
        completed: true,
        actualMinutes: 85,
        createdAt: shiftIso(0, 8),
      },
      {
        id: 'sample-plan-2',
        title: 'Sprint Review Deck & Metrics',
        project: 'Priority Task',
        date: today,
        minutes: 45,
        start: '11:00',
        status: 'in-progress',
        completed: false,
        actualMinutes: 20,
        createdAt: shiftIso(0, 8),
      },
      {
        id: 'sample-plan-3',
        title: 'Inbox Triage & Team Sync',
        project: 'Operations',
        date: today,
        minutes: 30,
        start: '14:00',
        status: 'not-started',
        completed: false,
        actualMinutes: 0,
        createdAt: shiftIso(0, 8),
      },
    ],
    learningPaths: [
      {
        id: 'sample-lp-1',
        title: 'TypeScript & Systems Architecture',
        subject: 'Engineering',
        outcome: 'Write resilient full-stack modules with clean pure logic',
        targetDate: shiftKey(21),
        status: 'active',
        createdAt: shiftIso(-5, 10),
        updatedAt: shiftIso(0, 10),
        steps: [
          { id: 'lp-step-1', title: 'Discriminated unions & exhaustive checks', estimatedMinutes: 45, completed: true, completedAt: shiftIso(-3, 19) },
          { id: 'lp-step-2', title: 'Pure state reducers & unit tests', estimatedMinutes: 60, completed: true, completedAt: shiftIso(-1, 19) },
          { id: 'lp-step-3', title: 'Performance profiling & render boundaries', estimatedMinutes: 60, completed: false, completedAt: null },
        ],
        sessions: [
          { id: 'lp-sess-1', date: yesterday, minutes: 45, note: 'Practiced union type narrowing' },
        ],
      },
    ],
    favorites: [
      { id: 'sample-fav-1', name: 'MDN Web Docs', url: 'https://developer.mozilla.org/' },
      { id: 'sample-fav-2', name: 'TypeScript Handbook', url: 'https://www.typescriptlang.org/docs/' },
    ],
    pomodoroSessions: [
      {
        id: 'sample-pomo-1',
        mode: 'focus',
        label: 'Architecture & Deep Coding',
        activityId: null,
        plannedMinutes: 25,
        actualMinutes: 25,
        date: today,
        startedAt: shiftIso(0, 9),
        completedAt: shiftIso(0, 9),
        completed: true,
      },
      {
        id: 'sample-pomo-2',
        mode: 'focus',
        label: 'Sprint Review Prep',
        activityId: null,
        plannedMinutes: 25,
        actualMinutes: 25,
        date: yesterday,
        startedAt: shiftIso(-1, 14),
        completedAt: shiftIso(-1, 14),
        completed: true,
      },
    ],
  };
}





