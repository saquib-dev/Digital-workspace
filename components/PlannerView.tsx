'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Bell,
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock,
  Pause,
  Play,
  Plus,
  Settings2,
  Sparkles,
  Timer,
  Trash2,
} from 'lucide-react';
import { ModalFrame } from '@/components/DialogModal';
import { PomodoroWidget } from '@/components/PomodoroWidget';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import {
  calculatePlannerAnalysis,
  formatMinutesLabel,
  getEffectiveSchedule,
  getReportRange,
  localDateKey,
  plannerDayCapacity,
  plannerMonday,
} from '@/lib/pure-logic';
import type { IncompleteReason, PlannerActivity, PlannerStatus } from '@/lib/types';

type PlannerTab = 'daily' | 'weekly' | 'report';

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const INCOMPLETE_REASON_LABELS: Record<IncompleteReason, string> = {
  '': 'No reason set',
  'in-progress': 'Still in progress',
  waiting: 'Waiting on someone',
  blocked: 'Blocked',
  priority: 'Reprioritized',
  estimate: 'Underestimated time',
  reschedule: 'Rescheduling',
};

export function PlannerView() {
  const {
    state,
    highlightedRecordId,
    calendarPrefillDate,
    setCalendarPrefillDate,
    addPlannerActivity,
    updatePlannerActivity,
    setPlannerStatus,
    setPlannerIncompleteReason,
    setPlannerReminder,
    togglePlannerTimer,
    startPomodoroForActivity,
    deletePlannerActivity,
    saveWorkSchedule,
    saveDayException,
    autoPlanPendingTasks,
    moveUnfinishedForward,
    finalizePlannerDay,
    scheduleProjectBatch,
  } = useWorkspace();

  const todayKey = localDateKey(new Date());
  const [tab, setTab] = useState<PlannerTab>('daily');
  const [selectedDateOverride, setSelectedDateOverride] = useState<string | null>(null);
  const [weekOffset, setWeekOffset] = useState(0);
  const [reportPeriod, setReportPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'all'>('weekly');
  const [reportDate, setReportDate] = useState(todayKey);

  const selectedDate = selectedDateOverride ?? calendarPrefillDate ?? todayKey;
  const setSelectedDate = (nextDate: string) => {
    setSelectedDateOverride(nextDate);
    if (calendarPrefillDate) setCalendarPrefillDate(null);
  };

  // Quick add form
  const [title, setTitle] = useState('');
  const [project, setProject] = useState('Deep Work');
  const [minutes, setMinutes] = useState(30);
  const [start, setStart] = useState('');

  // Batch project scheduler
  const [batchProject, setBatchProject] = useState('');
  const [batchStart, setBatchStart] = useState(todayKey);
  const [batchEnd, setBatchEnd] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 4);
    return localDateKey(d);
  });
  const [batchRepeat, setBatchRepeat] = useState(false);
  const [batchLines, setBatchLines] = useState('');

  // Schedule settings modal
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [schedStart, setSchedStart] = useState(state.plannerData.defaultSchedule.workStart);
  const [schedEnd, setSchedEnd] = useState(state.plannerData.defaultSchedule.workEnd);
  const [schedBreak, setSchedBreak] = useState(state.plannerData.defaultSchedule.breakMinutes);
  const [schedBuffer, setSchedBuffer] = useState(state.plannerData.defaultSchedule.bufferMinutes);
  const [schedDays, setSchedDays] = useState<number[]>(
    state.plannerData.defaultSchedule.workingDays || [1, 2, 3, 4, 5]
  );
  const [applyToDateOnly, setApplyToDateOnly] = useState(false);

  // Reminder modal for an activity
  const [reminderModalItem, setReminderModalItem] = useState<PlannerActivity | null>(null);
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [reminderMinutes, setReminderMinutes] = useState(15);

  const effectiveSchedule = useMemo(
    () => getEffectiveSchedule(state.plannerData, selectedDate),
    [selectedDate, state.plannerData]
  );

  const dayItems = useMemo(
    () =>
      state.plannerItems
        .filter((item) => item.date === selectedDate)
        .sort((a, b) => (a.start || '99:99').localeCompare(b.start || '99:99')),
    [selectedDate, state.plannerItems]
  );

  const dayCapacity = useMemo(
    () => plannerDayCapacity(selectedDate, state.plannerData, state.plannerItems),
    [selectedDate, state.plannerData, state.plannerItems]
  );

  const dayAnalysis = useMemo(
    () => calculatePlannerAnalysis(dayItems, dayCapacity),
    [dayCapacity, dayItems]
  );

  const weekDays = useMemo(() => {
    const monday = plannerMonday(weekOffset);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const key = localDateKey(d);
      const items = state.plannerItems
        .filter((p) => p.date === key)
        .sort((a, b) => (a.start || '99:99').localeCompare(b.start || '99:99'));
      const cap = plannerDayCapacity(key, state.plannerData, state.plannerItems);
      const summary = calculatePlannerAnalysis(items, cap);
      return {
        key,
        label: d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }),
        items,
        cap,
        summary,
      };
    });
  }, [state.plannerData, state.plannerItems, weekOffset]);

  const reportData = useMemo(() => {
    const range = getReportRange(reportPeriod, reportDate);
    const items = state.plannerItems.filter((i) => i.date >= range.start && i.date <= range.end);
    const plannedMin = items.reduce((a, i) => a + (Number(i.minutes) || 0), 0);
    const completedMin = items
      .filter((i) => i.status === 'completed')
      .reduce((a, i) => a + (Number(i.minutes) || 0), 0);
    const actualMin = items.reduce((a, i) => a + (Number(i.actualMinutes) || 0), 0);
    const completedCount = items.filter((i) => i.status === 'completed').length;
    const blockedCount = items.filter((i) => i.incompleteReason === 'blocked').length;
    const snapshots = (state.plannerData.snapshots || []).filter(
      (s) => s.date >= range.start && s.date <= range.end
    );

    const projectMap = new Map<
      string,
      { project: string; count: number; done: number; plannedMin: number; completedMin: number }
    >();
    for (const item of items) {
      const key = item.project || 'General';
      const entry = projectMap.get(key) || {
        project: key,
        count: 0,
        done: 0,
        plannedMin: 0,
        completedMin: 0,
      };
      entry.count++;
      entry.plannedMin += Number(item.minutes) || 0;
      if (item.status === 'completed') {
        entry.done++;
        entry.completedMin += Number(item.minutes) || 0;
      }
      projectMap.set(key, entry);
    }

    const projects = [...projectMap.values()].sort((a, b) => b.plannedMin - a.plannedMin);

    return {
      range,
      itemsCount: items.length,
      completedCount,
      plannedMin,
      completedMin,
      actualMin,
      blockedCount,
      completionRate: plannedMin ? Math.round((completedMin / plannedMin) * 100) : 0,
      snapshotsCount: snapshots.length,
      projects,
    };
  }, [reportDate, reportPeriod, state.plannerData.snapshots, state.plannerItems]);

  const openScheduleModal = () => {
    const eff = getEffectiveSchedule(state.plannerData, selectedDate);
    setSchedStart(eff.workStart);
    setSchedEnd(eff.workEnd);
    setSchedBreak(eff.breakMinutes);
    setSchedBuffer(eff.bufferMinutes);
    setSchedDays(state.plannerData.defaultSchedule.workingDays || [1, 2, 3, 4, 5]);
    setApplyToDateOnly(eff.isException);
    setScheduleOpen(true);
  };

  const handleSaveSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (applyToDateOnly) {
      saveDayException(selectedDate, {
        workStart: schedStart,
        workEnd: schedEnd,
        breakMinutes: Number(schedBreak) || 0,
        bufferMinutes: Number(schedBuffer) || 0,
      });
    } else {
      saveWorkSchedule({
        workStart: schedStart,
        workEnd: schedEnd,
        breakMinutes: Number(schedBreak) || 0,
        bufferMinutes: Number(schedBuffer) || 0,
        workingDays: schedDays.length ? schedDays : [1, 2, 3, 4, 5],
      });
    }
    setScheduleOpen(false);
  };

  const handleAddActivity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addPlannerActivity({
      title: title.trim(),
      project: project.trim() || 'General',
      date: selectedDate,
      minutes: Number(minutes) || 30,
      start: start || undefined,
    });
    setTitle('');
    setStart('');
  };

  const handleBatchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = batchLines
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line) => {
        const m = line.match(/^(.*?)\s*\|\s*(\d+)\s*$/);
        return {
          title: (m ? m[1] : line).trim(),
          minutes: m ? Math.max(5, Math.min(720, Number(m[2]))) : 30,
        };
      });
    if (!parsed.length) return;
    scheduleProjectBatch({
      project: batchProject.trim() || 'Project',
      startDate: batchStart,
      endDate: batchEnd,
      dailyRepeat: batchRepeat,
      lines: parsed,
    });
    setBatchLines('');
  };

  return (
    <div className="space-y-6">
      {/* Top Tabs & Schedule Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 w-fit">
          {(
            [
              { id: 'daily', label: 'Daily Focus', icon: Clock },
              { id: 'weekly', label: 'Week & Projects', icon: CalendarDays },
              { id: 'report', label: 'Performance Report', icon: BarChart3 },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={openScheduleModal}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 w-fit"
        >
          <Settings2 className="w-4 h-4 text-slate-500" />
          Work Hours · {effectiveSchedule.workStart}–{effectiveSchedule.workEnd}
        </button>
      </div>

      {/* DAILY TAB */}
      {tab === 'daily' ? (
        <div className="space-y-6">
          {/* Date & Action Controls */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                aria-label="Planner date"
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
              />
              {selectedDate !== todayKey ? (
                <button
                  type="button"
                  onClick={() => setSelectedDate(todayKey)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Jump to Today
                </button>
              ) : null}
              {effectiveSchedule.isException ? (
                <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                  Custom hours active for this date
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => autoPlanPendingTasks(selectedDate)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                Auto-Plan Tasks
              </button>
              <button
                type="button"
                onClick={() => moveUnfinishedForward(selectedDate)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                Move Unfinished Forward
              </button>
              <button
                type="button"
                onClick={() => finalizePlannerDay(selectedDate)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Finalize Day Snapshot
              </button>
            </div>
          </div>

          {/* Capacity & Progress Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <p className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Planned
              </p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums">
                {formatMinutesLabel(dayAnalysis.total)}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Capacity: {formatMinutesLabel(dayCapacity)}
              </p>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <p className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Completed
              </p>
              <p className="mt-1 font-display text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {formatMinutesLabel(dayAnalysis.done)}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {dayAnalysis.completed} of {dayItems.length} blocks
              </p>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <p className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Remaining
              </p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums">
                {formatMinutesLabel(dayAnalysis.remaining)}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {dayAnalysis.inProgress} in progress
              </p>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <p className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Completion
              </p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums">
                {dayAnalysis.pct}%
              </p>
              <div className="mt-2 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-blue-600 rounded-full transition-all"
                  style={{ width: `${dayAnalysis.pct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Integrated Pomodoro Focus Timer & Session Log */}
          <PomodoroWidget variant="planner" selectedDate={selectedDate} />

          {/* Add Activity Form */}
          <form
            onSubmit={handleAddActivity}
            className="grid grid-cols-1 md:grid-cols-12 gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
          >
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Add focused work block or activity..."
              className="md:col-span-5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              required
            />
            <input
              type="text"
              value={project}
              onChange={(e) => setProject(e.target.value)}
              placeholder="Project / category"
              className="md:col-span-3 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
            <input
              type="number"
              min={5}
              max={720}
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
              aria-label="Duration in minutes"
              className="md:col-span-1 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm tabular-nums"
            />
            <input
              type="time"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              aria-label="Start time optional"
              className="md:col-span-2 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm tabular-nums"
            />
            <button
              type="submit"
              className="md:col-span-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              Add
            </button>
          </form>

          {/* Activity List */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
            {dayItems.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                No activities scheduled for {selectedDate}. Add a block above or click Auto-Plan Tasks.
              </div>
            ) : (
              dayItems.map((item) => {
                const isDone = item.status === 'completed';
                const isRunning = Boolean(item.timerStart);
                const isHighlighted = highlightedRecordId === item.id;
                return (
                  <div
                    key={item.id}
                    data-record-id={item.id}
                    className={`p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors ${
                      isHighlighted ? 'bg-blue-50/70 dark:bg-blue-950/30 ring-1 ring-inset ring-blue-300 dark:ring-blue-700' : ''
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          setPlannerStatus(item.id, isDone ? 'not-started' : 'completed')
                        }
                        aria-label={isDone ? 'Mark not started' : 'Mark completed'}
                        className="mt-0.5 text-slate-400 hover:text-emerald-600 shrink-0"
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                        ) : (
                          <Circle className="w-5 h-5" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-semibold ${
                            isDone
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {item.start || '--:--'} · {formatMinutesLabel(item.minutes)} planned
                          {item.actualMinutes ? ` · ${formatMinutesLabel(item.actualMinutes)} logged` : ''}
                          {' · '}
                          {item.project || 'General'}
                          {item.reminder?.enabled
                            ? ` · Reminder every ${item.reminder.intervalMinutes}m`
                            : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <select
                        value={item.status}
                        onChange={(e) => setPlannerStatus(item.id, e.target.value as PlannerStatus)}
                        aria-label="Activity status"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
                      >
                        <option value="not-started">Not Started</option>
                        <option value="in-progress">In Progress</option>
                        <option value="completed">Completed</option>
                      </select>

                      {!isDone ? (
                        <select
                          value={item.incompleteReason || ''}
                          onChange={(e) =>
                            setPlannerIncompleteReason(item.id, e.target.value as IncompleteReason)
                          }
                          aria-label="Incomplete reason"
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-600 dark:text-slate-300"
                        >
                          {Object.entries(INCOMPLETE_REASON_LABELS).map(([k, label]) => (
                            <option key={k} value={k}>
                              {label}
                            </option>
                          ))}
                        </select>
                      ) : null}

                      <button
                        type="button"
                        onClick={() => togglePlannerTimer(item.id)}
                        title={isRunning ? 'Pause timer' : 'Start activity stopwatch'}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border ${
                          isRunning
                            ? 'border-amber-300 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300'
                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        {isRunning ? 'Pause' : 'Timer'}
                      </button>

                      <button
                        type="button"
                        onClick={() => startPomodoroForActivity(item.id)}
                        title="Start Pomodoro focus on this activity"
                        aria-label={`Start Pomodoro focus for ${item.title}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 hover:bg-blue-100/80 dark:hover:bg-blue-900/40"
                      >
                        <Timer className="w-3.5 h-3.5" />
                        Pomodoro
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setReminderModalItem(item);
                          setReminderEnabled(item.reminder?.enabled ?? true);
                          setReminderMinutes(item.reminder?.intervalMinutes ?? 15);
                        }}
                        aria-label="Configure reminder"
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-blue-600 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <Bell className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => deletePlannerActivity(item.id)}
                        aria-label="Delete activity"
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : null}

      {/* WEEKLY & PROJECTS TAB */}
      {tab === 'weekly' ? (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-semibold text-base">Weekly Schedule Overview</h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w - 1)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
              >
                Prev Week
              </button>
              <button
                type="button"
                onClick={() => setWeekOffset(0)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
              >
                This Week
              </button>
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w + 1)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
              >
                Next Week
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-3">
            {weekDays.map((day) => {
              const isToday = day.key === todayKey;
              return (
                <div
                  key={day.key}
                  className={`p-3.5 rounded-xl border bg-white dark:bg-slate-900 flex flex-col justify-between gap-3 ${
                    isToday
                      ? 'border-blue-400 dark:border-blue-700'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDate(day.key);
                          setTab('daily');
                        }}
                        className="text-xs font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-600 text-left"
                      >
                        {day.label}
                      </button>
                      <span className="text-[11px] text-slate-500 tabular-nums">
                        {formatMinutesLabel(day.summary.total)}
                      </span>
                    </div>
                    <div className="mt-2.5 space-y-1.5">
                      {day.items.length === 0 ? (
                        <p className="text-xs text-slate-400 italic">Open day</p>
                      ) : (
                        day.items.slice(0, 4).map((it) => (
                          <div
                            key={it.id}
                            className="text-xs p-1.5 rounded bg-slate-50 dark:bg-slate-800/70 truncate"
                          >
                            <span className="font-mono text-[11px] text-slate-400 mr-1">
                              {it.start}
                            </span>
                            <span className={it.status === 'completed' ? 'line-through text-slate-400' : ''}>
                              {it.title}
                            </span>
                          </div>
                        ))
                      )}
                      {day.items.length > 4 ? (
                        <p className="text-[11px] text-slate-500">+{day.items.length - 4} more</p>
                      ) : null}
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-500 tabular-nums border-t border-slate-100 dark:border-slate-800 pt-2">
                    {day.summary.pct}% done · Cap {formatMinutesLabel(day.cap)}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Multi-day Project Batch Scheduler */}
          <form
            onSubmit={handleBatchSubmit}
            className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4"
          >
            <div>
              <h4 className="font-display font-semibold text-base">Multi-Day Project Scheduler</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Enter one activity per line using optional duration syntax (e.g.{' '}
                <code className="font-mono">Draft proposal | 45</code>).
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                type="text"
                value={batchProject}
                onChange={(e) => setBatchProject(e.target.value)}
                placeholder="Project name"
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
              <input
                type="date"
                value={batchStart}
                onChange={(e) => setBatchStart(e.target.value)}
                aria-label="Batch start date"
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
              <input
                type="date"
                value={batchEnd}
                onChange={(e) => setBatchEnd(e.target.value)}
                aria-label="Batch end date"
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 px-2">
                <input
                  type="checkbox"
                  checked={batchRepeat}
                  onChange={(e) => setBatchRepeat(e.target.checked)}
                />
                Repeat steps every workday
              </label>
            </div>
            <textarea
              rows={4}
              value={batchLines}
              onChange={(e) => setBatchLines(e.target.value)}
              placeholder={'Outline curriculum | 45\nRecord lesson 1 | 60\nEdit & review | 30'}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
            >
              Schedule Into Available Slots
            </button>
          </form>
        </div>
      ) : null}

      {/* PERFORMANCE REPORT TAB */}
      {tab === 'report' ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="flex items-center gap-2">
              {(['daily', 'weekly', 'monthly', 'all'] as const).map((period) => (
                <button
                  key={period}
                  type="button"
                  onClick={() => setReportPeriod(period)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize ${
                    reportPeriod === period
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {period}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3">
              {reportPeriod !== 'all' ? (
                <input
                  type="date"
                  value={reportDate}
                  onChange={(e) => setReportDate(e.target.value)}
                  aria-label="Report reference date"
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              ) : null}
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {reportData.range.label}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <p className="text-xs uppercase tracking-wider text-slate-500">Planned Effort</p>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums">
                {formatMinutesLabel(reportData.plannedMin)}
              </p>
              <p className="text-xs text-slate-500 tabular-nums">
                {reportData.itemsCount} {reportData.itemsCount === 1 ? 'block' : 'blocks'}
              </p>
            </div>
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <p className="text-xs uppercase tracking-wider text-slate-500">Completed</p>
              <p className="mt-2 font-display text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {formatMinutesLabel(reportData.completedMin)}
              </p>
              <p className="text-xs text-slate-500 tabular-nums">
                {reportData.completedCount} completed · {reportData.completionRate}% rate
              </p>
            </div>
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <p className="text-xs uppercase tracking-wider text-slate-500">Timer Logged</p>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums">
                {formatMinutesLabel(reportData.actualMin)}
              </p>
              <p className="text-xs text-slate-500 tabular-nums">
                {reportData.snapshotsCount} finalized snapshots
              </p>
            </div>
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <p className="text-xs uppercase tracking-wider text-slate-500">Blocked Items</p>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums">
                {reportData.blockedCount}
              </p>
              <p className="text-xs text-slate-500">Flagged for follow-up</p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Project / Area</th>
                  <th className="px-4 py-3 font-medium">Activities</th>
                  <th className="px-4 py-3 font-medium">Planned</th>
                  <th className="px-4 py-3 font-medium">Completed</th>
                  <th className="px-4 py-3 font-medium">Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                {reportData.projects.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      No planner activities recorded in this window.
                    </td>
                  </tr>
                ) : (
                  reportData.projects.map((row) => {
                    const rate = row.plannedMin
                      ? Math.round((row.completedMin / row.plannedMin) * 100)
                      : 0;
                    return (
                      <tr key={row.project}>
                        <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                          {row.project}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                          {row.done}/{row.count}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                          {formatMinutesLabel(row.plannedMin)}
                        </td>
                        <td className="px-4 py-3 text-emerald-600 dark:text-emerald-400">
                          {formatMinutesLabel(row.completedMin)}
                        </td>
                        <td className="px-4 py-3 font-medium">{rate}%</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* Work Schedule Settings Modal */}
      <ModalFrame
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        title="Work Schedule Settings"
        subtitle="Configure default workday hours, breaks, and exceptions (supports overnight shifts)"
      >
        <form onSubmit={handleSaveSchedule} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-medium space-y-1">
              <span>Work Start</span>
              <input
                type="time"
                value={schedStart}
                onChange={(e) => setSchedStart(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </label>
            <label className="text-xs font-medium space-y-1">
              <span>Work End</span>
              <input
                type="time"
                value={schedEnd}
                onChange={(e) => setSchedEnd(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </label>
            <label className="text-xs font-medium space-y-1">
              <span>Break Minutes</span>
              <input
                type="number"
                min={0}
                max={360}
                value={schedBreak}
                onChange={(e) => setSchedBreak(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </label>
            <label className="text-xs font-medium space-y-1">
              <span>Buffer Minutes</span>
              <input
                type="number"
                min={0}
                max={120}
                value={schedBuffer}
                onChange={(e) => setSchedBuffer(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-medium">Working Days</span>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAY_NAMES.map((name, dayIdx) => {
                const active = schedDays.includes(dayIdx);
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() =>
                      setSchedDays((prev) =>
                        prev.includes(dayIdx) ? prev.filter((d) => d !== dayIdx) : [...prev, dayIdx]
                      )
                    }
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${
                      active
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {name}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={applyToDateOnly}
              onChange={(e) => setApplyToDateOnly(e.target.checked)}
            />
            Apply only as an exception for {selectedDate}
          </label>

          <div className="flex items-center justify-between pt-2">
            {effectiveSchedule.isException ? (
              <button
                type="button"
                onClick={() => {
                  saveDayException(selectedDate, null);
                  setScheduleOpen(false);
                }}
                className="text-xs text-rose-600 hover:underline"
              >
                Clear {selectedDate} Exception
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setScheduleOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
              >
                Save Schedule
              </button>
            </div>
          </div>
        </form>
      </ModalFrame>

      {/* Per-Activity Reminder Modal */}
      <ModalFrame
        open={Boolean(reminderModalItem)}
        onClose={() => setReminderModalItem(null)}
        title="Activity Reminder"
        subtitle={reminderModalItem?.title}
        maxWidthClass="max-w-sm"
      >
        {reminderModalItem ? (
          <div className="space-y-4">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={reminderEnabled}
                onChange={(e) => setReminderEnabled(e.target.checked)}
              />
              Enable repeating reminder while pending
            </label>
            <label className="block text-xs font-medium space-y-1">
              <span>Interval (minutes)</span>
              <input
                type="number"
                min={1}
                max={240}
                value={reminderMinutes}
                onChange={(e) => setReminderMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReminderModalItem(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlannerReminder(reminderModalItem.id, {
                    enabled: reminderEnabled,
                    intervalMinutes: Math.max(1, Number(reminderMinutes) || 15),
                  });
                  setReminderModalItem(null);
                }}
                className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-sm font-medium"
              >
                Save
              </button>
            </div>
          </div>
        ) : null}
      </ModalFrame>
    </div>
  );
}
