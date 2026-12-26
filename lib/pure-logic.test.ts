import test from 'node:test';
import assert from 'node:assert/strict';
import {
  workMinutes,
  plannerShiftOffset,
  findFreeSlotForDay,
  calculatePlannerAnalysis,
  getHabitStats,
  parseLearningStepLines,
  getLearningPathStats,
  getNextRecurringTaskDate,
  toggleBoldMarkdown,
  stripBoldMarkers,
  getNextAlarmTime,
  validateImportPayload,
  mergeBackupIntoState,
  defaultPlannerWorkspaceData,
  PANEL_SHORTCUTS,
  isEditableTarget,
  shouldToggleShortcutsOverlay,
  resolveGlobalPanelShortcut,
  resolveOverlayQuickJumpKey,
  defaultPomodoroSettings,
  normalizePomodoroSettings,
  defaultPomodoroRuntime,
  getPomodoroDurationSeconds,
  formatPomodoroClock,
  getPomodoroRemainingSeconds,
  getNextPomodoroMode,
  getPomodoroSessionStats,
  getWeeklyTasksAndHabitsSeries,
  defaultAmbientSoundSettings,
  normalizeAmbientSoundSettings,
  toggleAmbientChannel,
  toggleAmbientMasterPlay,
  computeAmbientChannelGain,
  getActiveAmbientSummary,
  toLocalDateKey,
  parseNotePreviewBlocks,
  isWorkspaceEmpty,
  buildSampleWorkspacePayload,
  formatPomodoroTabTitle,
  tallyPomodoroFocusMinutes,
  normalizePomodoroRuntime,
} from './pure-logic.ts';
import type { HabitItem, LearningPathItem, PlannerActivity, TaskItem, TodoItem, WorkspaceState } from './types';

test('workMinutes handles daytime and overnight shifts', () => {
  assert.equal(workMinutes('09:00', '17:00'), 480);
  assert.equal(workMinutes('18:00', '03:00'), 540);
  assert.equal(workMinutes('09:00', '09:00'), 0);
  assert.equal(plannerShiftOffset('01:30', '18:00', '03:00'), 25 * 60 + 30);
});

test('findFreeSlotForDay places steps into gaps and respects workday capacity', () => {
  const prefs = { workStart: '09:00', workEnd: '12:00', breakMinutes: 0, bufferMinutes: 0 };
  const existing: PlannerActivity[] = [
    {
      id: 'p1',
      title: 'Morning sync',
      project: 'Core',
      date: '2026-12-10',
      minutes: 60,
      start: '09:00',
      status: 'not-started',
      completed: false,
      createdAt: '',
    },
    {
      id: 'p2',
      title: 'Review',
      project: 'Core',
      date: '2026-12-10',
      minutes: 60,
      start: '11:00',
      status: 'not-started',
      completed: false,
      createdAt: '',
    },
  ];
  assert.equal(findFreeSlotForDay(existing, 45, prefs), '10:00');
  assert.equal(findFreeSlotForDay(existing, 90, prefs), null);
});

test('calculatePlannerAnalysis computes completion percentage and remaining minutes', () => {
  const items: PlannerActivity[] = [
    { id: '1', title: 'A', project: '', date: '2026-12-10', minutes: 60, start: '09:00', status: 'completed', completed: true, createdAt: '' },
    { id: '2', title: 'B', project: '', date: '2026-12-10', minutes: 30, start: '10:00', status: 'in-progress', completed: false, createdAt: '' },
    { id: '3', title: 'C', project: '', date: '2026-12-10', minutes: 30, start: '10:30', status: 'not-started', completed: false, createdAt: '' },
  ];
  const res = calculatePlannerAnalysis(items, 240);
  assert.equal(res.completed, 1);
  assert.equal(res.inProgress, 1);
  assert.equal(res.notStarted, 1);
  assert.equal(res.pct, 50);
  assert.equal(res.remaining, 60);
  assert.equal(res.utilization, 50);
});

test('getHabitStats tracks streaks across scheduled weekdays', () => {
  const habit: HabitItem = {
    id: 'h1',
    name: 'Read',
    reason: '',
    scheduleDays: [1, 2, 3, 4, 5],
    createdAt: '2026-12-01T00:00:00Z',
    active: true,
    checkIns: {
      '2026-12-07': { status: 'done', at: '' }, // Mon
      '2026-12-08': { status: 'done', at: '' }, // Tue
      '2026-12-09': { status: 'done', at: '' }, // Wed
    },
  };
  // Dec 9, 2026 is a Wednesday
  const stats = getHabitStats(habit, new Date(2026, 11, 9, 12, 0));
  assert.equal(stats.currentStreak, 3);
  assert.equal(stats.weeklyDone, 3);
  assert.equal(stats.weeklyTarget, 5);
});

test('parseLearningStepLines parses optional duration and computes path stats', () => {
  const parsed = parseLearningStepLines('Basics | 45\nPractice\nBuild project | 90');
  assert.equal(parsed.error, '');
  assert.equal(parsed.steps.length, 3);
  assert.equal(parsed.steps[0].estimatedMinutes, 45);
  assert.equal(parsed.steps[1].estimatedMinutes, 0);

  const path: LearningPathItem = {
    id: 'lp1',
    title: 'TypeScript',
    subject: 'Engineering',
    outcome: 'Ship safe apps',
    targetDate: '',
    status: 'active',
    createdAt: '',
    updatedAt: '',
    steps: parsed.steps.map((s, idx) => (idx === 0 ? { ...s, completed: true } : s)),
    sessions: [{ id: 's1', date: '2026-12-09', minutes: 40, note: 'Read handbook' }],
  };
  const stats = getLearningPathStats(path);
  assert.equal(stats.done, 1);
  assert.equal(stats.total, 3);
  assert.equal(stats.percent, 33);
  assert.equal(stats.sessionMinutes, 40);
});

test('getNextRecurringTaskDate advances daily, weekly, and clamps monthly dates', () => {
  assert.equal(
    getNextRecurringTaskDate({ dueDate: '2026-01-31', recurrence: 'monthly', recurrenceDay: 31 }),
    '2026-02-28'
  );
  assert.equal(
    getNextRecurringTaskDate({ dueDate: '2026-12-09', recurrence: 'weekly', recurrenceDay: 9 }),
    '2026-12-16'
  );
  assert.equal(
    getNextRecurringTaskDate({ dueDate: '2026-12-09', recurrence: 'daily', recurrenceDay: 9 }),
    '2026-12-10'
  );
});

test('toggleBoldMarkdown wraps and unwraps **bold** spans cleanly', () => {
  const edit1 = toggleBoldMarkdown('Hello world', 6, 11);
  assert.ok(edit1);
  const next1 = 'Hello world'.slice(0, edit1.from) + edit1.text + 'Hello world'.slice(edit1.to);
  assert.equal(next1, 'Hello **world**');
  assert.equal(stripBoldMarkers(next1), 'Hello world');

  const edit2 = toggleBoldMarkdown(next1, edit1.selStart, edit1.selEnd);
  assert.ok(edit2);
  const next2 = next1.slice(0, edit2.from) + edit2.text + next1.slice(edit2.to);
  assert.equal(next2, 'Hello world');
});

test('getNextAlarmTime respects weekdays and same-minute floor', () => {
  // Friday Dec 11, 2026 at 18:00 -> next weekday at 09:00 is Monday Dec 14, 2026
  const friEvening = new Date(2026, 11, 11, 18, 0, 0);
  const next = getNextAlarmTime(
    { time: '09:00', recurrence: 'weekdays', triggeredAt: null, scheduledFor: null },
    friEvening
  );
  assert.ok(next);
  assert.equal(next.getDay(), 1); // Monday
  assert.equal(next.getDate(), 14);
});

test('mergeBackupIntoState merges records with new IDs and preserves task-alarm linkage', () => {
  const emptyState: WorkspaceState = {
    notes: [{ id: 'existing-1', title: 'Keep me', content: 'abc', category: 'General', date: '2026-12-01' }],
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
    plannerData: defaultPlannerWorkspaceData('2026-12-09'),
    pomodoroSessions: [],
    pomodoroSettings: defaultPomodoroSettings(),
    pomodoroRuntime: defaultPomodoroRuntime(),
    ambientSettings: defaultAmbientSoundSettings(),
    notificationLog: [],
    sentNotificationHistory: {},
    darkMode: false,
  };

  const payload = validateImportPayload({
    notes: [{ id: 'old-note', title: 'Restored', content: 'Body', category: 'Work', date: '2026-12-08' }],
    tasks: [{ id: 'old-task', name: 'Ship', text: 'Ship', completed: false, priority: true, dueDate: '2026-12-10', dueTime: '10:00', dueDateTime: null, recurrence: null, recurrenceDay: null, repeatReminderMinutes: 0, seriesId: null }],
    alarms: [{ id: 'old-alarm', time: '10:00', recurrence: 'once', active: true, soundEnabled: true, soundType: 'classic', taskName: 'Ship', taskId: 'old-task', createdAt: '', scheduledFor: null, triggeredAt: null }],
  });

  const { nextState, addedCounts } = mergeBackupIntoState(emptyState, payload);
  assert.equal(nextState.notes.length, 2);
  assert.equal(nextState.notes[0].id, 'existing-1');
  assert.notEqual(nextState.notes[1].id, 'old-note');
  assert.equal(addedCounts.tasks, 1);
  assert.equal(nextState.alarms[0].taskId, nextState.tasks[0].id);
});

test('shortcut helpers safely guard inputs, resolve ? toggle, and map quick-jump & Alt keys', () => {
  assert.equal(isEditableTarget({ tagName: 'INPUT', isContentEditable: false }), true);
  assert.equal(isEditableTarget({ tagName: 'textarea', isContentEditable: false }), true);
  assert.equal(isEditableTarget({ tagName: 'SELECT', isContentEditable: false }), true);
  assert.equal(isEditableTarget({ tagName: 'DIV', isContentEditable: true }), true);
  assert.equal(isEditableTarget({ tagName: 'DIV', isContentEditable: false }), false);
  assert.equal(isEditableTarget(null), false);

  assert.equal(
    shouldToggleShortcutsOverlay({
      key: '?',
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      isEditable: false,
      hasBlockingDialog: false,
    }),
    true
  );
  assert.equal(
    shouldToggleShortcutsOverlay({
      key: '?',
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      isEditable: true,
      hasBlockingDialog: false,
    }),
    false
  );
  assert.equal(
    shouldToggleShortcutsOverlay({
      key: '/',
      code: 'Slash',
      shiftKey: true,
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      isEditable: false,
      hasBlockingDialog: false,
    }),
    true
  );
  assert.equal(
    shouldToggleShortcutsOverlay({
      key: '/',
      code: 'Slash',
      shiftKey: false,
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      isEditable: false,
      hasBlockingDialog: false,
    }),
    false
  );
  assert.equal(
    shouldToggleShortcutsOverlay({
      key: '?',
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      isEditable: false,
      hasBlockingDialog: true,
    }),
    false
  );

  // Every quickKey in PANEL_SHORTCUTS must be unique
  const uniqueKeys = new Set(PANEL_SHORTCUTS.map((s) => s.quickKey));
  assert.equal(uniqueKeys.size, PANEL_SHORTCUTS.length);

  assert.equal(
    resolveOverlayQuickJumpKey({ key: '3', altKey: false, ctrlKey: false, metaKey: false }),
    'tasks'
  );
  assert.equal(
    resolveOverlayQuickJumpKey({ key: 'P', altKey: false, ctrlKey: false, metaKey: false }),
    'planner'
  );
  assert.equal(
    resolveOverlayQuickJumpKey({ key: '/', altKey: false, ctrlKey: false, metaKey: false }),
    'search'
  );
  assert.equal(
    resolveOverlayQuickJumpKey({ key: 'p', altKey: false, ctrlKey: true, metaKey: false }),
    null
  );

  assert.equal(
    resolveGlobalPanelShortcut({ key: 'c', altKey: true, ctrlKey: false, metaKey: false }),
    'collaborative'
  );
  assert.equal(
    resolveGlobalPanelShortcut({ key: 'w', altKey: true, ctrlKey: false, metaKey: false }),
    'wellness'
  );
  assert.equal(
    resolveGlobalPanelShortcut({ key: '1', altKey: false, ctrlKey: false, metaKey: false }),
    null
  );
});

test('pomodoro helpers format clocks, cycle breaks, clamp settings, and summarize sessions', () => {
  const settings = normalizePomodoroSettings({
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    longBreakInterval: 4,
    soundEnabled: true,
    soundType: 'gentle',
    autoStartBreak: false,
  });
  assert.equal(getPomodoroDurationSeconds('focus', settings), 1500);
  assert.equal(getPomodoroDurationSeconds('short-break', settings), 300);
  assert.equal(getPomodoroDurationSeconds('long-break', settings), 900);
  assert.equal(formatPomodoroClock(1500), '25:00');
  assert.equal(formatPomodoroClock(65), '01:05');
  assert.equal(formatPomodoroClock(0), '00:00');

  // Cycle transitions: every 4th focus block goes to long-break
  assert.equal(getNextPomodoroMode('focus', 1, 4), 'short-break');
  assert.equal(getNextPomodoroMode('focus', 3, 4), 'short-break');
  assert.equal(getNextPomodoroMode('focus', 4, 4), 'long-break');
  assert.equal(getNextPomodoroMode('short-break', 2, 4), 'focus');
  assert.equal(getNextPomodoroMode('long-break', 4, 4), 'focus');

  // Drift-free remaining calculation when running
  const now = 1_700_000_000_000;
  const runtime = {
    ...defaultPomodoroRuntime(settings),
    status: 'running' as const,
    endAtMs: now + 90_200,
  };
  assert.equal(getPomodoroRemainingSeconds(runtime, now), 91);
  assert.equal(getPomodoroRemainingSeconds(runtime, now + 95_000), 0);

  // Today + total session aggregation ignores breaks
  const stats = getPomodoroSessionStats(
    [
      {
        id: 'p1',
        mode: 'focus',
        label: 'Write API',
        plannedMinutes: 25,
        actualMinutes: 25,
        date: '2026-12-10',
        startedAt: '',
        completedAt: '',
        completed: true,
      },
      {
        id: 'p2',
        mode: 'short-break',
        label: 'Short Break',
        plannedMinutes: 5,
        actualMinutes: 5,
        date: '2026-12-10',
        startedAt: '',
        completedAt: '',
        completed: true,
      },
      {
        id: 'p3',
        mode: 'focus',
        label: 'Review PRs',
        plannedMinutes: 25,
        actualMinutes: 20,
        date: '2026-12-09',
        startedAt: '',
        completedAt: '',
        completed: true,
      },
    ],
    '2026-12-10'
  );
  assert.equal(stats.todayFocusSessions, 1);
  assert.equal(stats.todayFocusMinutes, 25);
  assert.equal(stats.totalFocusSessions, 2);
  assert.equal(stats.totalFocusMinutes, 45);
});

test('getWeeklyTasksAndHabitsSeries builds rolling 7-day completed tasks and habit streaks', () => {
  // Reference date: Thursday Dec 10, 2026 (7-day window: Dec 4 .. Dec 10)
  const ref = new Date(2026, 11, 10, 14, 30, 0);

  const tasks: TaskItem[] = [
    {
      id: 't1',
      name: 'Completed today with timestamp',
      text: 'Completed today with timestamp',
      completed: true,
      completedAt: new Date(2026, 11, 10, 9, 15, 0).toISOString(),
      priority: false,
      dueDate: '2026-12-08',
      dueTime: null,
      dueDateTime: null,
      recurrence: null,
      recurrenceDay: null,
      repeatReminderMinutes: 0,
      seriesId: null,
    },
    {
      id: 't2',
      name: 'Legacy completed task falls back to dueDate',
      text: 'Legacy completed task falls back to dueDate',
      completed: true,
      priority: false,
      dueDate: '2026-12-08',
      dueTime: null,
      dueDateTime: null,
      recurrence: null,
      recurrenceDay: null,
      repeatReminderMinutes: 0,
      seriesId: null,
    },
    {
      id: 't3',
      name: 'Incomplete task ignored',
      text: 'Incomplete task ignored',
      completed: false,
      priority: true,
      dueDate: '2026-12-10',
      dueTime: null,
      dueDateTime: null,
      recurrence: null,
      recurrenceDay: null,
      repeatReminderMinutes: 0,
      seriesId: null,
    },
    {
      id: 't4',
      name: 'Out of 7-day window ignored',
      text: 'Out of 7-day window ignored',
      completed: true,
      completedAt: new Date(2026, 11, 2, 10, 0, 0).toISOString(),
      priority: false,
      dueDate: '2026-12-02',
      dueTime: null,
      dueDateTime: null,
      recurrence: null,
      recurrenceDay: null,
      repeatReminderMinutes: 0,
      seriesId: null,
    },
  ];

  const todolist: TodoItem[] = [
    {
      id: 'td1',
      text: 'Ship release notes',
      description: '',
      status: 'completed',
      priority: false,
      date: '2026-12-08',
      completedDate: new Date(2026, 11, 10, 11, 0, 0).toISOString(),
    },
  ];

  const habits: HabitItem[] = [
    {
      id: 'h1',
      name: 'Daily Walk',
      reason: 'Energy',
      scheduleDays: [0, 1, 2, 3, 4, 5, 6],
      createdAt: '2026-12-01T00:00:00Z',
      active: true,
      checkIns: {
        '2026-12-08': { status: 'done', at: '' },
        '2026-12-09': { status: 'done', at: '' },
        '2026-12-10': { status: 'done', at: '' },
      },
    },
  ];

  const summary = getWeeklyTasksAndHabitsSeries({
    tasks,
    todolist,
    habits,
    referenceDate: ref,
  });

  assert.equal(summary.days.length, 7);
  assert.equal(summary.days[0].dateKey, '2026-12-04');
  assert.equal(summary.days[6].dateKey, '2026-12-10');

  const dec8 = summary.days.find((d) => d.dateKey === '2026-12-08');
  const dec9 = summary.days.find((d) => d.dateKey === '2026-12-09');
  const dec10 = summary.days.find((d) => d.dateKey === '2026-12-10');

  assert.equal(dec8?.completedTasks, 1);
  assert.equal(dec8?.habitStreak, 1);
  assert.equal(dec9?.habitStreak, 2);
  assert.equal(dec10?.completedTasks, 2); // 1 task + 1 completed todo
  assert.equal(dec10?.habitStreak, 3);
  assert.equal(dec10?.habitsDone, 1);

  assert.equal(summary.totalCompletedTasks, 3);
  assert.equal(summary.currentTopStreak, 3);
  assert.equal(summary.bestStreakInWeek, 3);
  assert.equal(summary.totalHabitCheckIns, 3);
});

test('ambient sound helpers normalize volumes, toggle channels & mixing, and compute gains', () => {
  const normalized = normalizeAmbientSoundSettings({
    masterVolume: 140,
    autoPlayWithPomodoro: true,
    channels: {
      rain: { enabled: true, volume: -10 },
      forest: { enabled: true, volume: 82 },
    },
  });
  assert.equal(normalized.masterVolume, 100);
  assert.equal(normalized.autoPlayWithPomodoro, true);
  assert.equal(normalized.channels.rain.enabled, true);
  assert.equal(normalized.channels.rain.volume, 0);
  assert.equal(normalized.channels.forest.enabled, true);
  assert.equal(normalized.channels.forest.volume, 82);
  assert.equal(normalized.channels.cafe.enabled, false);
  assert.equal(normalized.channels['white-noise'].volume, 45);

  const base = defaultAmbientSoundSettings();
  // Turning on a channel while paused starts playback and keeps multi-track mix
  const step1 = toggleAmbientChannel(base, 'forest', false);
  assert.equal(step1.nextPlaying, true);
  assert.equal(step1.nextSettings.channels.rain.enabled, true);
  assert.equal(step1.nextSettings.channels.forest.enabled, true);

  // Turning off one channel while another stays enabled keeps playing
  const step2 = toggleAmbientChannel(step1.nextSettings, 'rain', true);
  assert.equal(step2.nextPlaying, true);
  assert.equal(step2.nextSettings.channels.rain.enabled, false);
  assert.equal(step2.nextSettings.channels.forest.enabled, true);

  // Turning off the last enabled channel stops playback
  const step3 = toggleAmbientChannel(step2.nextSettings, 'forest', true);
  assert.equal(step3.nextPlaying, false);
  assert.equal(step3.nextSettings.channels.forest.enabled, false);

  // Master play when nothing is enabled falls back to enabling Rain
  const step4 = toggleAmbientMasterPlay(step3.nextSettings, false);
  assert.equal(step4.nextPlaying, true);
  assert.equal(step4.nextSettings.channels.rain.enabled, true);

  // Gain math
  assert.equal(computeAmbientChannelGain(50, 80, true, true), 0.4);
  assert.equal(computeAmbientChannelGain(50, 80, true, false), 0);
  assert.equal(computeAmbientChannelGain(50, 80, false, true), 0);

  // Summary formatting
  assert.equal(getActiveAmbientSummary(step4.nextSettings, true), 'Playing · Rain');
  assert.equal(getActiveAmbientSummary(step1.nextSettings, false), 'Paused · Rain, Forest');
  assert.equal(getActiveAmbientSummary(step3.nextSettings, false), 'No soundscape selected');
});

test('toLocalDateKey avoids UTC-shift on YYYY-MM-DD strings and parses ISO timestamps cleanly', () => {
  assert.equal(toLocalDateKey('2026-12-10'), '2026-12-10');
  assert.equal(toLocalDateKey(' 2026-01-05 '), '2026-01-05');
  assert.equal(toLocalDateKey(''), null);
  assert.equal(toLocalDateKey(null), null);
  const localNoon = new Date(2026, 11, 10, 12, 0, 0).toISOString();
  assert.equal(toLocalDateKey(localNoon), '2026-12-10');
});

test('parseNotePreviewBlocks parses headings, bullets, checklists, quotes, bold, and inline code', () => {
  const blocks = parseNotePreviewBlocks(
    '# Focus Title\n## Subtitle\n- [x] Ship **tests** cleanly\n- Review `pure-logic.ts`\n> Deep work block\n\nPlain line'
  );
  assert.equal(blocks[0].kind, 'heading');
  if (blocks[0].kind === 'heading') assert.equal(blocks[0].level, 1);
  assert.equal(blocks[1].kind, 'heading');
  if (blocks[1].kind === 'heading') assert.equal(blocks[1].level, 2);
  assert.equal(blocks[2].kind, 'checklist');
  if (blocks[2].kind === 'checklist') {
    assert.equal(blocks[2].checked, true);
    assert.deepEqual(blocks[2].runs, [
      { kind: 'text', text: 'Ship ' },
      { kind: 'bold', text: 'tests' },
      { kind: 'text', text: ' cleanly' },
    ]);
  }
  assert.equal(blocks[3].kind, 'bullet');
  if (blocks[3].kind === 'bullet') {
    assert.deepEqual(blocks[3].runs, [
      { kind: 'text', text: 'Review ' },
      { kind: 'code', text: 'pure-logic.ts' },
    ]);
  }
  assert.equal(blocks[4].kind, 'quote');
  assert.equal(blocks[5].kind, 'empty');
  assert.equal(blocks[6].kind, 'paragraph');
});

test('isWorkspaceEmpty and buildSampleWorkspacePayload work cleanly with validateImportPayload', () => {
  const emptyState: WorkspaceState = {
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
    plannerData: defaultPlannerWorkspaceData('2026-12-10'),
    pomodoroSessions: [],
    pomodoroSettings: defaultPomodoroSettings(),
    pomodoroRuntime: defaultPomodoroRuntime(),
    ambientSettings: defaultAmbientSoundSettings(),
    notificationLog: [],
    sentNotificationHistory: {},
    darkMode: false,
  };
  assert.equal(isWorkspaceEmpty(emptyState), true);

  const sample = validateImportPayload(buildSampleWorkspacePayload(new Date(2026, 11, 10, 12, 0)));
  const { nextState, addedCounts } = mergeBackupIntoState(emptyState, sample);
  assert.equal(isWorkspaceEmpty(nextState), false);
  assert.ok((addedCounts.tasks || 0) >= 5);
  assert.ok((addedCounts.habits || 0) >= 2);
  assert.ok((addedCounts.plannerItems || 0) >= 3);
  assert.ok((addedCounts.pomodoroSessions || 0) >= 2);

  // Sample data yields non-zero weekly chart points across tasks & habits
  const weekly = getWeeklyTasksAndHabitsSeries({
    tasks: nextState.tasks,
    todolist: nextState.todolist,
    habits: nextState.habits,
    referenceDate: new Date(2026, 11, 10, 12, 0),
  });
  assert.ok(weekly.totalCompletedTasks >= 4);
  assert.ok(weekly.totalHabitCheckIns >= 6);
});

test('formatPomodoroTabTitle handles idle, running, paused, break, and task labels cleanly', () => {
  assert.equal(
    formatPomodoroTabTitle({
      status: 'idle',
      mode: 'focus',
      remainingSeconds: 1500,
    }),
    'Digital Workspace — Your Browser Office Desk'
  );

  assert.equal(
    formatPomodoroTabTitle({
      status: 'running',
      mode: 'focus',
      remainingSeconds: 1500,
    }),
    '[25:00] Focus — Digital Workspace'
  );

  assert.equal(
    formatPomodoroTabTitle({
      status: 'paused',
      mode: 'focus',
      remainingSeconds: 1245,
    }),
    '⏸ [20:45] Focus — Digital Workspace'
  );

  assert.equal(
    formatPomodoroTabTitle({
      status: 'running',
      mode: 'short-break',
      remainingSeconds: 300,
      label: 'Sprint Review Deck',
    }),
    '[05:00] Short Break (Sprint Review Deck) — Digital Workspace'
  );

  assert.equal(
    formatPomodoroTabTitle({
      status: 'running',
      mode: 'long-break',
      remainingSeconds: 900,
      label: 'Very Long Task Name That Should Be Truncated Nicely',
    }),
    '[15:00] Long Break (Very Long Task Nam…) — Digital Workspace'
  );
});

test('tallyPomodoroFocusMinutes tallies focus minutes to linked tasks and planner activities', () => {
  const tasks: TaskItem[] = [
    {
      id: 'task-1',
      name: 'Write docs',
      text: 'Write docs',
      completed: false,
      priority: true,
      dueDate: '2026-12-10',
      dueTime: null,
      dueDateTime: null,
      recurrence: null,
      recurrenceDay: null,
      repeatReminderMinutes: 0,
      seriesId: null,
      focusMinutes: 15,
    },
    {
      id: 'task-2',
      name: 'Unrelated task',
      text: 'Unrelated task',
      completed: false,
      priority: false,
      dueDate: null,
      dueTime: null,
      dueDateTime: null,
      recurrence: null,
      recurrenceDay: null,
      repeatReminderMinutes: 0,
      seriesId: null,
    },
  ];

  const plannerItems: PlannerActivity[] = [
    {
      id: 'plan-1',
      title: 'Deep coding',
      project: 'Core',
      date: '2026-12-10',
      minutes: 45,
      start: '10:00',
      status: 'in-progress',
      completed: false,
      createdAt: '2026-12-10T10:00:00Z',
      actualMinutes: 20,
      taskId: 'task-1',
    },
  ];

  // 1. Tally with linked task only
  const r1 = tallyPomodoroFocusMinutes({
    tasks,
    plannerItems,
    linkedTaskId: 'task-1',
    minutes: 25,
  });
  assert.equal(r1.nextTasks.find((t) => t.id === 'task-1')?.focusMinutes, 40);
  assert.equal(r1.talliedTaskId, 'task-1');
  assert.equal(r1.talliedActivityId, null);

  // 2. Tally with linked planner item that references a task
  const r2 = tallyPomodoroFocusMinutes({
    tasks,
    plannerItems,
    linkedActivityId: 'plan-1',
    minutes: 30,
  });
  assert.equal(r2.nextPlannerItems.find((p) => p.id === 'plan-1')?.actualMinutes, 50);
  assert.equal(r2.talliedActivityId, 'plan-1');
  // Since plan-1 has taskId: 'task-1', task-1 also gets the minutes!
  assert.equal(r2.nextTasks.find((t) => t.id === 'task-1')?.focusMinutes, 45);
  assert.equal(r2.talliedTaskId, 'task-1');

  // 3. Normalization preserves linkedTaskId
  const norm = normalizePomodoroRuntime(
    { mode: 'focus', status: 'running', linkedTaskId: 'task-99' },
    defaultPomodoroSettings()
  );
  assert.equal(norm.linkedTaskId, 'task-99');
});
