'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Plus,
} from 'lucide-react';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { localDateKey, toLocalDateKey } from '@/lib/pure-logic';
import type { PanelId } from '@/lib/types';

interface CalendarEvent {
  id: string;
  title: string;
  panel: PanelId;
  kind: 'task' | 'planner' | 'todo';
  completed: boolean;
  meta: string;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function CalendarView() {
  const { state, jumpToRecord, setActivePanel, setCalendarPrefillDate } = useWorkspace();

  const todayKey = localDateKey(new Date());
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    const push = (dateKey: string | null, ev: CalendarEvent) => {
      if (!dateKey) return;
      const list = map.get(dateKey) || [];
      list.push(ev);
      map.set(dateKey, list);
    };

    for (const task of state.tasks) {
      if (!task.dueDate) continue;
      push(toLocalDateKey(task.dueDate), {
        id: task.id,
        title: task.text || task.name,
        panel: 'tasks',
        kind: 'task',
        completed: task.completed,
        meta: task.dueTime ? `Task · ${task.dueTime}` : 'Task',
      });
    }

    for (const item of state.plannerItems) {
      if (!item.date) continue;
      push(toLocalDateKey(item.date), {
        id: item.id,
        title: item.title,
        panel: 'planner',
        kind: 'planner',
        completed: item.status === 'completed',
        meta: `Focus Block · ${item.start || '--:--'} · ${item.minutes}m`,
      });
    }

    for (const todo of state.todolist) {
      if (!todo.date) continue;
      push(toLocalDateKey(todo.date), {
        id: todo.id,
        title: todo.text,
        panel: 'todolist',
        kind: 'todo',
        completed: todo.status === 'completed',
        meta: `To-Do · ${todo.status.replace('-', ' ')}`,
      });
    }

    return map;
  }, [state.plannerItems, state.tasks, state.todolist]);

  const cells = useMemo(() => {
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const grid: Array<{ day: number | null; dateKey: string | null }> = [];
    for (let i = 0; i < firstWeekday; i++) {
      grid.push({ day: null, dateKey: null });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      grid.push({ day, dateKey });
    }
    while (grid.length % 7 !== 0) {
      grid.push({ day: null, dateKey: null });
    }
    return grid;
  }, [month, year]);

  const monthTitle = cursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const selectedEvents = eventsByDate.get(selectedDateKey) || [];
  const selectedDayHeading = useMemo(() => {
    const [y, m, d] = selectedDateKey.split('-').map(Number);
    if (!y || !m || !d) return selectedDateKey;
    return new Date(y, m - 1, d, 12, 0, 0).toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }, [selectedDateKey]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            {monthTitle}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Select any day to inspect its full agenda, jump to items, or schedule tasks and focus blocks.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            aria-label="Previous month"
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
              setSelectedDateKey(todayKey);
            }}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            aria-label="Next month"
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="px-2 py-2.5 text-center text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800">
            {cells.map((cell, idx) => {
              if (!cell.day || !cell.dateKey) {
                return <div key={idx} className="min-h-24 sm:min-h-28 bg-slate-50/40 dark:bg-slate-950/30" />;
              }
              const events = eventsByDate.get(cell.dateKey) || [];
              const isToday = cell.dateKey === todayKey;
              const isSelected = cell.dateKey === selectedDateKey;

              return (
                <div
                  key={cell.dateKey}
                  onClick={() => setSelectedDateKey(cell.dateKey!)}
                  className={`min-h-24 sm:min-h-28 p-2 flex flex-col gap-1.5 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-blue-50/80 dark:bg-blue-950/35 ring-1 ring-inset ring-blue-400 dark:ring-blue-700'
                      : isToday
                      ? 'bg-slate-50/80 dark:bg-slate-800/30'
                      : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/20'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-semibold tabular-nums px-1.5 py-0.5 rounded ${
                        isToday
                          ? 'bg-blue-600 text-white'
                          : isSelected
                          ? 'text-blue-700 dark:text-blue-300'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {cell.day}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCalendarPrefillDate(cell.dateKey);
                        setActivePanel('tasks');
                      }}
                      aria-label={`Add task on ${cell.dateKey}`}
                      className="p-0.5 rounded text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-1 overflow-hidden">
                    {events.slice(0, 3).map((ev) => (
                      <button
                        key={`${ev.kind}-${ev.id}`}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          jumpToRecord(ev.panel, ev.id);
                        }}
                        className={`w-full text-left px-1.5 py-0.5 rounded text-[11px] truncate block ${
                          ev.completed
                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 line-through'
                            : ev.kind === 'planner'
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                            : ev.kind === 'task'
                            ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                            : 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {ev.title}
                      </button>
                    ))}
                    {events.length > 3 ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedDateKey(cell.dateKey!);
                        }}
                        className="text-[10px] font-medium text-blue-600 dark:text-blue-400 hover:underline px-1 tabular-nums"
                      >
                        +{events.length - 3} more
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Selected Day Agenda */}
        <aside className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
          <div className="flex items-start justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Selected Day Agenda
              </p>
              <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100 mt-0.5">
                {selectedDayHeading}
              </h3>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {selectedEvents.length} {selectedEvents.length === 1 ? 'item' : 'items'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setCalendarPrefillDate(selectedDateKey);
                setActivePanel('tasks');
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Task
            </button>
            <button
              type="button"
              onClick={() => {
                setCalendarPrefillDate(selectedDateKey);
                setActivePanel('planner');
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              <CalendarClock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              Plan Block
            </button>
          </div>

          {selectedEvents.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              Nothing scheduled on {selectedDateKey}. Add a task or plan a focus block above.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto pr-1">
              {selectedEvents.map((ev) => (
                <button
                  key={`agenda-${ev.kind}-${ev.id}`}
                  type="button"
                  onClick={() => jumpToRecord(ev.panel, ev.id)}
                  className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 px-1.5 rounded-lg transition-colors"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    {ev.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
                    ) : (
                      <Circle
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          ev.kind === 'planner'
                            ? 'text-emerald-500'
                            : ev.kind === 'task'
                            ? 'text-blue-500'
                            : 'text-amber-500'
                        }`}
                      />
                    )}
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium truncate ${
                          ev.completed
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {ev.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {ev.meta}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
