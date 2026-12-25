'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  CalendarClock,
  Check,
  CheckCircle2,
  Circle,
  FileText,
  GraduationCap,
  Kanban,
  Plus,
  Repeat,
  Sparkles,
  X,
} from 'lucide-react';
import { AmbientSoundWidget } from '@/components/AmbientSoundWidget';
import { PomodoroWidget } from '@/components/PomodoroWidget';
import { WeeklyProgressChart } from '@/components/WeeklyProgressChart';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import {
  buildLocalDueDate,
  formatMinutesLabel,
  getHabitStats,
  getLearningPathStats,
  isWorkspaceEmpty,
  localDateKey,
  stripBoldMarkers,
} from '@/lib/pure-logic';

export function DashboardView() {
  const {
    state,
    nowMs,
    setActivePanel,
    jumpToRecord,
    toggleTask,
    setPlannerStatus,
    setHabitCheckIn,
    loadSampleWorkspace,
    notificationEnv,
    requestNotificationAccess,
  } = useWorkspace();

  const [dismissedNotifBanner, setDismissedNotifBanner] = useState(false);
  const [dismissedStarterBanner, setDismissedStarterBanner] = useState(false);

  const workspaceEmpty = useMemo(() => isWorkspaceEmpty(state), [state]);

  const todayKey = localDateKey(new Date());

  const stats = useMemo(() => {
    const activeTasks = state.tasks.filter((t) => !t.completed);
    const overdueTasks = activeTasks.filter((t) => {
      if (!t.dueDate) return false;
      const due = buildLocalDueDate(t.dueDate, t.dueTime);
      return due ? due.getTime() < nowMs : false;
    });

    const todayPlan = state.plannerItems.filter((p) => p.date === todayKey);
    const planTotalMin = todayPlan.reduce((sum, p) => sum + (Number(p.minutes) || 0), 0);
    const planDoneMin = todayPlan
      .filter((p) => p.status === 'completed')
      .reduce((sum, p) => sum + (Number(p.minutes) || 0), 0);

    const activeHabits = state.habits.filter((h) => h.active !== false);
    const habitsDoneToday = activeHabits.filter((h) => getHabitStats(h).todayStatus === 'done').length;

    const activePaths = state.learningPaths.filter((p) => p.status === 'active');

    return {
      activeTasks: activeTasks.length,
      overdueTasks: overdueTasks.length,
      planTotalMin,
      planDoneMin,
      todayPlanCount: todayPlan.length,
      activeHabitsCount: activeHabits.length,
      habitsDoneToday,
      notesCount: state.notes.length,
      activePathsCount: activePaths.length,
    };
  }, [
    nowMs,
    state.habits,
    state.learningPaths,
    state.notes.length,
    state.plannerItems,
    state.tasks,
    todayKey,
  ]);

  const dueQueue = useMemo(() => {
    const horizon = nowMs + 48 * 60 * 60 * 1000;
    return state.tasks
      .filter((t) => !t.completed && t.dueDate)
      .map((t) => ({ task: t, due: buildLocalDueDate(t.dueDate!, t.dueTime) }))
      .filter((entry): entry is { task: typeof entry.task; due: Date } => !!entry.due && entry.due.getTime() <= horizon)
      .sort((a, b) => a.due.getTime() - b.due.getTime())
      .slice(0, 6);
  }, [nowMs, state.tasks]);

  const todayActivities = useMemo(() => {
    return state.plannerItems
      .filter((p) => p.date === todayKey)
      .sort((a, b) => (a.start || '99:99').localeCompare(b.start || '99:99'))
      .slice(0, 6);
  }, [state.plannerItems, todayKey]);

  const activeHabits = useMemo(
    () => state.habits.filter((h) => h.active !== false).slice(0, 5),
    [state.habits]
  );

  const activeLearning = useMemo(
    () => state.learningPaths.filter((p) => p.status === 'active').slice(0, 4),
    [state.learningPaths]
  );

  const recentNotes = useMemo(() => state.notes.slice(0, 4), [state.notes]);

  const showNotifPrompt =
    !dismissedNotifBanner &&
    notificationEnv.supported &&
    notificationEnv.permission === 'default';

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Your Office Desk
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Organize today&apos;s plan, track habits, capture notes, and keep backups in one local workspace.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActivePanel('planner')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors"
          >
            <CalendarClock className="w-4 h-4" />
            Plan Today
          </button>
          <button
            type="button"
            onClick={() => setActivePanel('notes')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            New Note
          </button>
          <button
            type="button"
            onClick={() => setActivePanel('tasks')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            Add Task
          </button>
          <button
            type="button"
            onClick={() => setActivePanel('todolist')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium"
          >
            <Kanban className="w-4 h-4" />
            To-Do Board
          </button>
        </div>
      </div>

      {/* Optional Empty Workspace Starter Banner */}
      {workspaceEmpty && !dismissedStarterBanner ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-start sm:items-center gap-3">
            <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5 sm:mt-0" />
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Starting with a clean desk?
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Load sample notes, tasks, focus blocks, and habit streaks to explore the dashboard immediately (reversible anytime).
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadSampleWorkspace}
              className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              Load Sample Workspace
            </button>
            <button
              type="button"
              onClick={() => setDismissedStarterBanner(true)}
              aria-label="Dismiss starter banner"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : null}

      {/* Optional Browser Notification Prompt */}
      {showNotifPrompt ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30">
          <div className="flex items-center gap-3">
            <Bell className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <p className="text-sm text-slate-700 dark:text-slate-200">
              Enable desktop notifications so task reminders and scheduled alarms alert you while working.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={requestNotificationAccess}
              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              Enable Notifications
            </button>
            <button
              type="button"
              onClick={() => setDismissedNotifBanner(true)}
              aria-label="Dismiss notification prompt"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : null}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setActivePanel('tasks')}
          className="text-left p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-300 dark:hover:border-blue-700 transition-colors"
        >
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Active Tasks
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {stats.activeTasks}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {stats.overdueTasks > 0 ? (
              <span className="text-rose-600 dark:text-rose-400 font-medium">
                {stats.overdueTasks} overdue
              </span>
            ) : (
              'On track'
            )}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActivePanel('planner')}
          className="text-left p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-300 dark:hover:border-blue-700 transition-colors"
        >
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Today&apos;s Focus
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {formatMinutesLabel(stats.planDoneMin)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {stats.todayPlanCount} {stats.todayPlanCount === 1 ? 'activity' : 'activities'} ·{' '}
            {formatMinutesLabel(stats.planTotalMin)} planned
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActivePanel('habits')}
          className="text-left p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-300 dark:hover:border-blue-700 transition-colors"
        >
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Habits Today
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {stats.habitsDoneToday}/{stats.activeHabitsCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Daily check-in completion
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActivePanel('notes')}
          className="text-left p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-300 dark:hover:border-blue-700 transition-colors"
        >
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Knowledge Base
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {stats.notesCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {stats.notesCount === 1 ? 'Note' : 'Notes'} · {stats.activePathsCount} active learning{' '}
            {stats.activePathsCount === 1 ? 'path' : 'paths'}
          </p>
        </button>
      </div>

      {/* Main Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns */}
        <div className="lg:col-span-2 space-y-6">
          {/* Weekly Tasks & Habit Streaks Visualization */}
          <WeeklyProgressChart />

          {/* Today's Focus Plan */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
                  Today&apos;s Focus Plan
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActivePanel('planner')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                Open Planner <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {todayActivities.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No activities scheduled for today yet.{' '}
                <button
                  type="button"
                  onClick={() => setActivePanel('planner')}
                  className="text-blue-600 dark:text-blue-400 font-medium hover:underline"
                >
                  Schedule your first block
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {todayActivities.map((item) => {
                  const done = item.status === 'completed';
                  return (
                    <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() =>
                            setPlannerStatus(item.id, done ? 'not-started' : 'completed')
                          }
                          aria-label={done ? 'Mark incomplete' : 'Mark complete'}
                          className="text-slate-400 hover:text-blue-600 shrink-0"
                        >
                          {done ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                          ) : (
                            <Circle className="w-4 h-4" />
                          )}
                        </button>
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-medium truncate ${
                              done
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {item.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            {item.start || '--:--'} · {formatMinutesLabel(item.minutes)} · {item.project || 'General'}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400 capitalize shrink-0">
                        {item.status.replace('-', ' ')}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Ambient Soundscapes Mixer */}
          <AmbientSoundWidget />

          {/* Due & Overdue Queue */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-amber-500" />
                <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
                  Due Soon &amp; Overdue Tasks
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActivePanel('tasks')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                All Tasks <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {dueQueue.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                No tasks due in the next 48 hours.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {dueQueue.map(({ task, due }) => {
                  const isOverdue = due.getTime() < nowMs;
                  return (
                    <div key={task.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => toggleTask(task.id)}
                          aria-label="Complete task"
                          className="text-slate-400 hover:text-emerald-500 shrink-0"
                        >
                          <Circle className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => jumpToRecord('tasks', task.id)}
                          className="min-w-0 text-left"
                        >
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate hover:text-blue-600">
                            {task.text || task.name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            {task.dueDate} {task.dueTime ? `at ${task.dueTime}` : ''}
                            {task.priority ? ' · High priority' : ''}
                          </p>
                        </button>
                      </div>
                      <span
                        className={`text-xs font-medium shrink-0 ${
                          isOverdue
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {isOverdue ? 'Overdue' : 'Due soon'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          {/* Integrated Pomodoro Focus Timer */}
          <PomodoroWidget variant="dashboard" />

          {/* Today's Habits */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Repeat className="w-4 h-4 text-emerald-500" />
                <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
                  Daily Habits
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActivePanel('habits')}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                Manage
              </button>
            </div>

            {activeHabits.length === 0 ? (
              <p className="py-5 text-center text-sm text-slate-500 dark:text-slate-400">
                No active habits tracked yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {activeHabits.map((habit) => {
                  const hStats = getHabitStats(habit);
                  const isDone = hStats.todayStatus === 'done';
                  return (
                    <div
                      key={habit.id}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {habit.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {hStats.currentStreak}d streak · {hStats.weeklyDone}/{hStats.weeklyTarget} this week
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setHabitCheckIn(habit.id, todayKey, isDone ? 'clear' : 'done')
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
                          isDone
                            ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                            : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        {isDone ? 'Done' : 'Check in'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Learning Pulse */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
                  Learning Paths
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActivePanel('learning')}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                View All
              </button>
            </div>

            {activeLearning.length === 0 ? (
              <p className="py-4 text-center text-sm text-slate-500 dark:text-slate-400">
                No active learning paths yet.
              </p>
            ) : (
              <div className="space-y-3">
                {activeLearning.map((path) => {
                  const lStats = getLearningPathStats(path);
                  return (
                    <button
                      key={path.id}
                      type="button"
                      onClick={() => jumpToRecord('learning', path.id)}
                      className="w-full text-left space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                          {path.title}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                          {lStats.percent}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-blue-600 rounded-full transition-all"
                          style={{ width: `${lStats.percent}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Recent Notes */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-slate-500" />
                <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
                  Recent Notes
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActivePanel('notes')}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                All Notes
              </button>
            </div>

            {recentNotes.length === 0 ? (
              <p className="py-4 text-center text-sm text-slate-500 dark:text-slate-400">
                Capture ideas, meeting notes, and drafts.
              </p>
            ) : (
              <div className="space-y-2">
                {recentNotes.map((note) => (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => jumpToRecord('notes', note.id)}
                    className="w-full text-left p-2.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                  >
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {note.title || 'Untitled Note'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {stripBoldMarkers(note.content).slice(0, 80) || 'Empty note'}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
