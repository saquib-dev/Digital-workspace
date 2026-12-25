'use client';

import React, { useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import {
  getWeeklyTasksAndHabitsSeries,
  localDateKey,
  type WeeklyProductivityPoint,
} from '@/lib/pure-logic';

interface TooltipPayloadEntry {
  dataKey?: string;
  value?: number;
  payload?: WeeklyProductivityPoint;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  darkMode: boolean;
}

function WeeklyChartTooltip({ active, payload, darkMode }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div
      className={`rounded-xl border px-3.5 py-2.5 shadow-lg text-xs ${
        darkMode
          ? 'bg-slate-900 border-slate-700 text-slate-100'
          : 'bg-white border-slate-200 text-slate-900'
      }`}
    >
      <p className="font-semibold mb-1.5">
        {point.label}, {point.shortDate}
      </p>
      <div className="space-y-1 tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
            <span className="w-2.5 h-2.5 rounded-sm bg-blue-600 dark:bg-blue-400 inline-block" />
            Completed tasks
          </span>
          <span className="font-semibold">{point.completedTasks}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 dark:bg-emerald-400 inline-block" />
            Habit streak
          </span>
          <span className="font-semibold">
            {point.habitStreak} {point.habitStreak === 1 ? 'day' : 'days'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-100 dark:border-slate-800">
          <span className="text-slate-500 dark:text-slate-400">Habits checked in</span>
          <span className="font-medium">{point.habitsDone}</span>
        </div>
      </div>
    </div>
  );
}

export function WeeklyProgressChart() {
  const { state, nowMs, setActivePanel } = useWorkspace();
  const [showTasks, setShowTasks] = useState(true);
  const [showStreak, setShowStreak] = useState(true);

  const todayKey = useMemo(() => localDateKey(new Date(nowMs)), [nowMs]);

  const summary = useMemo(() => {
    const [year, month, day] = todayKey.split('-').map(Number);
    const refDate = new Date(year, (month || 1) - 1, day || 1, 12, 0, 0, 0);
    return getWeeklyTasksAndHabitsSeries({
      tasks: state.tasks,
      todolist: state.todolist,
      habits: state.habits,
      referenceDate: refDate,
    });
  }, [state.tasks, state.todolist, state.habits, todayKey]);

  const hasAnyActivity =
    summary.totalCompletedTasks > 0 ||
    summary.bestStreakInWeek > 0 ||
    summary.totalHabitCheckIns > 0;

  const isDark = state.darkMode;
  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const tickColor = isDark ? '#94a3b8' : '#64748b';
  const taskFill = isDark ? '#60a5fa' : '#2563eb';
  const streakStroke = isDark ? '#34d399' : '#059669';
  const dotBg = isDark ? '#0f172a' : '#ffffff';

  const { taskTicks, streakTicks } = useMemo(() => {
    const buildAlignedTicks = (rawMax: number) => {
      const ceil = Math.max(4, Math.ceil((Math.max(1, rawMax) * 1.15) / 4) * 4);
      const step = ceil / 4;
      return [0, step, step * 2, step * 3, ceil];
    };
    const maxTasks = summary.days.reduce((m, d) => Math.max(m, d.completedTasks), 0);
    const maxStreak = summary.days.reduce((m, d) => Math.max(m, d.habitStreak), 0);
    return {
      taskTicks: buildAlignedTicks(maxTasks),
      streakTicks: buildAlignedTicks(maxStreak),
    };
  }, [summary.days]);

  return (
    <section
      aria-label="Weekly Tasks and Habit Streaks"
      data-testid="weekly-progress-chart-card"
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
              Weekly Momentum
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            Past 7 days · {summary.totalCompletedTasks} completed{' '}
            {summary.totalCompletedTasks === 1 ? 'task' : 'tasks'} · {summary.currentTopStreak}d active
            habit streak
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (showTasks && !showStreak) return;
              setShowTasks((prev) => !prev);
            }}
            aria-pressed={showTasks}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
              showTasks
                ? 'border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500'
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-sm bg-blue-600 dark:bg-blue-400 inline-block" />
            Completed Tasks
          </button>

          <button
            type="button"
            onClick={() => {
              if (showStreak && !showTasks) return;
              setShowStreak((prev) => !prev);
            }}
            aria-pressed={showStreak}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
              showStreak
                ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500'
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 dark:bg-emerald-400 inline-block" />
            Habit Streak (days)
          </button>
        </div>
      </div>

      <div className="w-full h-60 min-w-0" data-testid="weekly-progress-chart-container">
        <ResponsiveContainer width="100%" height="100%" minWidth={0} debounce={50}>
          <ComposedChart
            data={summary.days}
            margin={{ top: 8, right: 6, left: -14, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 12, fill: tickColor }}
              dy={6}
            />
            <YAxis
              yAxisId="tasks"
              orientation="left"
              allowDecimals={false}
              axisLine={false}
              tickLine={false}
              width={36}
              ticks={taskTicks}
              domain={[0, taskTicks[taskTicks.length - 1]]}
              tick={{ fontSize: 11, fill: taskFill }}
            />
            <YAxis
              yAxisId="streak"
              orientation="right"
              allowDecimals={false}
              axisLine={false}
              tickLine={false}
              width={36}
              ticks={streakTicks}
              domain={[0, streakTicks[streakTicks.length - 1]]}
              tick={{ fontSize: 11, fill: streakStroke }}
            />
            <Tooltip
              cursor={{ fill: isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(148, 163, 184, 0.12)' }}
              content={<WeeklyChartTooltip darkMode={isDark} />}
            />
            {showTasks ? (
              <Bar
                yAxisId="tasks"
                dataKey="completedTasks"
                name="Completed tasks"
                fill={taskFill}
                radius={[6, 6, 0, 0]}
                maxBarSize={32}
                isAnimationActive={false}
              />
            ) : null}
            {showStreak ? (
              <Line
                yAxisId="streak"
                type="monotone"
                dataKey="habitStreak"
                name="Habit streak (days)"
                stroke={streakStroke}
                strokeWidth={2.5}
                dot={{ r: 4, strokeWidth: 2, fill: dotBg, stroke: streakStroke }}
                activeDot={{ r: 6, strokeWidth: 2, fill: streakStroke, stroke: dotBg }}
                isAnimationActive={false}
              />
            ) : null}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {!hasAnyActivity ? (
        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>Complete tasks or check in on habits to watch your 7-day trend build.</span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setActivePanel('tasks')}
              className="font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              Open Tasks
            </button>
            <button
              type="button"
              onClick={() => setActivePanel('habits')}
              className="font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
            >
              Open Habits
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
