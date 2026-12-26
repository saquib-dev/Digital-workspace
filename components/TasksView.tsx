'use client';

import React, { useMemo, useState } from 'react';
import {
  AlarmClock,
  BellOff,
  Check,
  CheckCircle2,
  Circle,
  Edit3,
  Plus,
  Search,
  Star,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import {
  buildLocalDueDate,
  formatReminderInterval,
  localDateKey,
} from '@/lib/pure-logic';
import type { TaskRecurrence } from '@/lib/types';

type TaskFilter = 'all' | 'today' | 'upcoming' | 'overdue' | 'priority' | 'completed';

export function TasksView() {
  const {
    state,
    nowMs,
    highlightedRecordId,
    calendarPrefillDate,
    setCalendarPrefillDate,
    createTask,
    updateTask,
    toggleTask,
    toggleTaskPriority,
    deleteTask,
    createAlarmForTask,
    cancelTaskReminders,
    startPomodoroForTask,
    startPomodoroForLabel,
  } = useWorkspace();

  const [text, setText] = useState('');
  const [dueDateOverride, setDueDateOverride] = useState<string | null>(null);
  const [dueTime, setDueTime] = useState('');
  const [recurrence, setRecurrence] = useState<string>('');
  const [remHours, setRemHours] = useState(0);
  const [remMins, setRemMins] = useState(0);
  const [priority, setPriority] = useState(false);
  const [filter, setFilter] = useState<TaskFilter>('all');
  const [searchText, setSearchText] = useState('');

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [editDueDate, setEditDueDate] = useState('');
  const [editDueTime, setEditDueTime] = useState('');
  const [editPriority, setEditPriority] = useState(false);

  const todayKey = localDateKey(new Date());
  const dueDate = dueDateOverride !== null ? dueDateOverride : calendarPrefillDate || '';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const totalReminderMins = Math.max(0, (Number(remHours) || 0) * 60 + (Number(remMins) || 0));
    createTask({
      text: text.trim(),
      dueDate: dueDate || null,
      dueTime: dueTime || null,
      recurrence: (recurrence || null) as TaskRecurrence,
      repeatReminderMinutes: totalReminderMins,
      priority,
    });
    setText('');
    setDueDateOverride('');
    if (calendarPrefillDate) setCalendarPrefillDate(null);
    setDueTime('');
    setRecurrence('');
    setRemHours(0);
    setRemMins(0);
    setPriority(false);
  };

  const startEditing = (task: (typeof state.tasks)[number]) => {
    setEditingId(task.id);
    setEditText(task.text || task.name);
    setEditDueDate(task.dueDate || '');
    setEditDueTime(task.dueTime || '');
    setEditPriority(Boolean(task.priority));
  };

  const saveEdit = (taskId: string) => {
    if (!editText.trim()) return;
    updateTask(taskId, {
      text: editText.trim(),
      dueDate: editDueDate || null,
      dueTime: editDueTime || null,
      priority: editPriority,
    });
    setEditingId(null);
  };

  const { activeTasks, completedTasks } = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const filtered = state.tasks.filter((t) => {
      if (q) {
        const hay = `${t.text} ${t.name} ${t.dueDate || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      const due = t.dueDate ? buildLocalDueDate(t.dueDate, t.dueTime) : null;
      switch (filter) {
        case 'today':
          return !t.completed && t.dueDate === todayKey;
        case 'upcoming':
          return !t.completed && due !== null && due.getTime() >= nowMs;
        case 'overdue':
          return !t.completed && due !== null && due.getTime() < nowMs;
        case 'priority':
          return !t.completed && t.priority;
        case 'completed':
          return t.completed;
        default:
          return true;
      }
    });

    return {
      activeTasks: filtered
        .filter((t) => !t.completed)
        .sort((a, b) => Number(b.priority) - Number(a.priority)),
      completedTasks: filtered.filter((t) => t.completed),
    };
  }, [filter, nowMs, searchText, state.tasks, todayKey]);

  const renderTaskRow = (task: (typeof state.tasks)[number]) => {
    const hasActiveReminder = state.reminders.some((r) => r.taskId === task.id && r.enabled);
    const due = task.dueDate ? buildLocalDueDate(task.dueDate, task.dueTime) : null;
    const isOverdue = !task.completed && due !== null && due.getTime() < nowMs;
    const isHighlighted = highlightedRecordId === task.id;
    const isEditing = editingId === task.id;

    if (isEditing) {
      return (
        <div
          key={task.id}
          data-record-id={task.id}
          className="p-3.5 bg-blue-50/40 dark:bg-blue-950/20 space-y-2.5"
        >
          <input
            type="text"
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            aria-label="Edit task title"
            className="w-full px-3 py-1.5 min-h-10 lg:min-h-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={editDueDate}
                onChange={(e) => setEditDueDate(e.target.value)}
                aria-label="Edit due date"
                className="px-2.5 py-1 min-h-10 lg:min-h-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
              <input
                type="time"
                value={editDueTime}
                onChange={(e) => setEditDueTime(e.target.value)}
                aria-label="Edit due time"
                className="px-2.5 py-1 min-h-10 lg:min-h-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
              <button
                type="button"
                onClick={() => setEditPriority((p) => !p)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 min-h-10 lg:min-h-0 rounded-lg border text-xs font-medium ${
                  editPriority
                    ? 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Star className="w-3.5 h-3.5" fill={editPriority ? 'currentColor' : 'none'} />
                Priority
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="inline-flex items-center gap-1 px-2.5 py-1 min-h-10 lg:min-h-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </button>
              <button
                type="button"
                onClick={() => saveEdit(task.id)}
                className="inline-flex items-center gap-1 px-3 py-1 min-h-10 lg:min-h-0 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                <Check className="w-3.5 h-3.5" />
                Save
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div
        key={task.id}
        data-record-id={task.id}
        className={`p-3.5 flex flex-col lg:flex-row lg:items-start justify-between gap-2 lg:gap-3 transition-colors ${
          isHighlighted
            ? 'bg-blue-50/70 dark:bg-blue-950/30 ring-1 ring-inset ring-blue-300 dark:ring-blue-700'
            : ''
        }`}
      >
        <div className="flex items-start gap-3 min-w-0">
          <button
            type="button"
            onClick={() => toggleTask(task.id)}
            aria-label={task.completed ? 'Mark task active' : 'Mark task completed'}
            className="p-3 lg:p-0 lg:mt-0.5 text-slate-400 hover:text-emerald-600 shrink-0"
          >
            {task.completed ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            ) : (
              <Circle className="w-5 h-5" />
            )}
          </button>
          <div className="min-w-0">
            <p
              className={`text-sm font-medium break-words ${
                task.completed
                  ? 'line-through text-slate-400 dark:text-slate-500'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {task.text || task.name}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {task.dueDate ? (
                <span className={isOverdue ? 'text-rose-600 dark:text-rose-400 font-medium' : ''}>
                  Due {task.dueDate}
                  {task.dueTime ? ` at ${task.dueTime}` : ''}
                  {isOverdue ? ' (Overdue)' : ''}
                </span>
              ) : (
                'No due date'
              )}
              {task.recurrence ? ` · Repeats ${task.recurrence}` : ''}
              {hasActiveReminder && task.repeatReminderMinutes > 0
                ? ` · Remind every ${formatReminderInterval(task.repeatReminderMinutes)}`
                : ''}
              {task.focusMinutes ? (
                <>
                  {' · '}
                  <span className="inline-flex items-center gap-1 font-mono text-blue-600 dark:text-blue-400">
                    <Timer className="w-3 h-3" />
                    {task.focusMinutes}m focus
                  </span>
                </>
              ) : null}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => toggleTaskPriority(task.id)}
            aria-label="Toggle priority"
            className={`p-3 lg:p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 ${
              task.priority ? 'text-amber-500' : 'text-slate-400'
            }`}
          >
            <Star className="w-5 h-5 lg:w-4 lg:h-4" fill={task.priority ? 'currentColor' : 'none'} />
          </button>

          {!task.completed ? (
            <>
              <button
                type="button"
                onClick={() => startPomodoroForTask(task.id)}
                title="Start Pomodoro focus on this task"
                aria-label="Focus with Pomodoro"
                className="p-3 lg:p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Timer className="w-5 h-5 lg:w-4 lg:h-4" />
              </button>
              <button
                type="button"
                onClick={() => createAlarmForTask(task.id)}
                title="Set alarm for this task"
                aria-label="Set alarm for task"
                className="p-3 lg:p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <AlarmClock className="w-5 h-5 lg:w-4 lg:h-4" />
              </button>
            </>
          ) : null}

          <button
            type="button"
            onClick={() => startEditing(task)}
            title="Edit task"
            aria-label="Edit task"
            className="p-3 lg:p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Edit3 className="w-5 h-5 lg:w-4 lg:h-4" />
          </button>

          {hasActiveReminder ? (
            <button
              type="button"
              onClick={() => cancelTaskReminders(task.id)}
              title="Stop repeating reminder"
              aria-label="Stop repeating reminder"
              className="p-3 lg:p-1.5 rounded-lg text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <BellOff className="w-5 h-5 lg:w-4 lg:h-4" />
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => deleteTask(task.id)}
            aria-label="Delete task"
            className="p-3 lg:p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Trash2 className="w-5 h-5 lg:w-4 lg:h-4" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Add Task Form */}
      <form
        onSubmit={handleSubmit}
        className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
      >
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Add a new task..."
            className="flex-1 min-w-0 px-3 py-2 min-h-10 lg:min-h-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            required
          />
          <button
            type="button"
            onClick={() => setPriority((p) => !p)}
            aria-label="Mark high priority"
            className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-10 lg:min-h-0 rounded-lg border text-sm font-medium ${
              priority
                ? 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Star className="w-4 h-4" fill={priority ? 'currentColor' : 'none'} />
            Priority
          </button>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-10 lg:min-h-0 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            Add Task
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
          <label className="space-y-1 min-w-0">
            <span className="text-slate-500">Due Date</span>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDateOverride(e.target.value)}
              className="w-full min-w-0 px-2.5 py-1.5 min-h-10 lg:min-h-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </label>
          <label className="space-y-1 min-w-0">
            <span className="text-slate-500">Due Time</span>
            <input
              type="time"
              value={dueTime}
              onChange={(e) => setDueTime(e.target.value)}
              className="w-full min-w-0 px-2.5 py-1.5 min-h-10 lg:min-h-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </label>
          <label className="space-y-1 min-w-0">
            <span className="text-slate-500">Repeat</span>
            <select
              value={recurrence}
              onChange={(e) => setRecurrence(e.target.value)}
              className="w-full min-w-0 px-2.5 py-1.5 min-h-10 lg:min-h-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            >
              <option value="">Does not repeat</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </label>
          <label className="space-y-1 min-w-0">
            <span className="text-slate-500">Remind Every (hr)</span>
            <input
              type="number"
              min={0}
              max={24}
              value={remHours}
              onChange={(e) => setRemHours(Number(e.target.value))}
              className="w-full min-w-0 px-2.5 py-1.5 min-h-10 lg:min-h-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm tabular-nums"
            />
          </label>
          <label className="space-y-1 min-w-0">
            <span className="text-slate-500">Remind Every (min)</span>
            <input
              type="number"
              min={0}
              max={59}
              value={remMins}
              onChange={(e) => setRemMins(Number(e.target.value))}
              className="w-full min-w-0 px-2.5 py-1.5 min-h-10 lg:min-h-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm tabular-nums"
            />
          </label>
        </div>
      </form>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'today', label: 'Today' },
              { id: 'upcoming', label: 'Upcoming' },
              { id: 'overdue', label: 'Overdue' },
              { id: 'priority', label: 'High Priority' },
              { id: 'completed', label: 'Completed' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                filter === f.id
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-56">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Filter tasks..."
            aria-label="Filter tasks"
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
          />
        </div>
      </div>

      {/* Dual Column Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="font-display font-semibold text-sm">Active Tasks</h3>
            <span className="text-xs text-slate-500 tabular-nums">{activeTasks.length}</span>
          </div>
          {activeTasks.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">No active tasks in this view.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {activeTasks.map(renderTaskRow)}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="font-display font-semibold text-sm">Completed</h3>
            <span className="text-xs text-slate-500 tabular-nums">{completedTasks.length}</span>
          </div>
          {completedTasks.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">No completed tasks yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {completedTasks.map(renderTaskRow)}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
