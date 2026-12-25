'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  Check,
  Download,
  Edit3,
  Plus,
  RotateCcw,
  SkipForward,
  Trash2,
  Upload,
} from 'lucide-react';
import { ModalFrame } from '@/components/DialogModal';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import {
  getHabitStats,
  HABIT_WEEKDAY_LABELS,
  habitScheduleDays,
  localDateKey,
} from '@/lib/pure-logic';
import { downloadJsonFile } from '@/lib/storage';
import type { HabitItem } from '@/lib/types';

export function HabitsView() {
  const {
    state,
    upsertHabit,
    setHabitCheckIn,
    toggleHabitArchive,
    deleteHabit,
    importHabits,
    pushToast,
  } = useWorkspace();

  const [showArchived, setShowArchived] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<HabitItem | null>(null);
  const [name, setName] = useState('');
  const [reason, setReason] = useState('');
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const todayKey = localDateKey(new Date());

  const openCreate = () => {
    setEditingHabit(null);
    setName('');
    setReason('');
    setDays([1, 2, 3, 4, 5]);
    setModalOpen(true);
  };

  const openEdit = (habit: HabitItem) => {
    setEditingHabit(habit);
    setName(habit.name);
    setReason(habit.reason || '');
    setDays(habitScheduleDays(habit));
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (!days.length) {
      pushToast('Select at least one practice day.', 'warning');
      return;
    }
    upsertHabit({
      id: editingHabit?.id,
      name: name.trim(),
      reason: reason.trim(),
      scheduleDays: days,
    });
    setModalOpen(false);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      await importHabits(JSON.parse(text));
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Invalid habits.json file.', 'error');
    }
  };

  const visibleHabits = useMemo(() => {
    return state.habits.filter((h) => (showArchived ? h.active === false : h.active !== false));
  }, [showArchived, state.habits]);

  const summary = useMemo(() => {
    const active = state.habits.filter((h) => h.active !== false);
    const doneToday = active.filter((h) => getHabitStats(h).todayStatus === 'done').length;
    const longestStreak = active.reduce(
      (max, h) => Math.max(max, getHabitStats(h).currentStreak),
      0
    );
    return { activeCount: active.length, doneToday, longestStreak };
  }, [state.habits]);

  return (
    <div className="space-y-6">
      {/* Summary & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <div>
            <span className="text-slate-500 dark:text-slate-400">Active habits: </span>
            <strong className="font-display tabular-nums">{summary.activeCount}</strong>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Done today: </span>
            <strong className="font-display text-emerald-600 dark:text-emerald-400 tabular-nums">
              {summary.doneToday}/{summary.activeCount}
            </strong>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Top streak: </span>
            <strong className="font-display tabular-nums">
              {summary.longestStreak} {summary.longestStreak === 1 ? 'day' : 'days'}
            </strong>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowArchived((s) => !s)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
          >
            {showArchived ? 'Show Active' : 'Show Archived'}
          </button>
          <button
            type="button"
            onClick={() => downloadJsonFile('habits.json', state.habits)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
          >
            <Download className="w-3.5 h-3.5" />
            Export
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
          >
            <Upload className="w-3.5 h-3.5" />
            Import
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            New Habit
          </button>
        </div>
      </div>

      {/* Habit Cards */}
      {visibleHabits.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-12 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {showArchived ? 'No archived habits.' : 'No active habits yet. Build a steady routine.'}
          </p>
          {!showArchived ? (
            <button
              type="button"
              onClick={openCreate}
              className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              Create First Habit
            </button>
          ) : null}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleHabits.map((habit) => {
            const stats = getHabitStats(habit);
            const scheduleText = habitScheduleDays(habit)
              .map((d) => HABIT_WEEKDAY_LABELS[d])
              .join(', ');

            return (
              <div
                key={habit.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100 truncate">
                      {habit.name}
                    </h3>
                    {habit.reason ? (
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {habit.reason}
                      </p>
                    ) : null}
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {scheduleText} · {stats.currentStreak}d streak · {stats.weeklyDone}/{stats.weeklyTarget} this week
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(habit)}
                      aria-label="Edit habit"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleHabitArchive(habit.id)}
                      aria-label={habit.active === false ? 'Restore habit' : 'Archive habit'}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      <Archive className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteHabit(habit.id)}
                      aria-label="Delete habit"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* 7-day strip */}
                <div className="grid grid-cols-7 gap-1.5">
                  {stats.recentDays.map((day) => (
                    <button
                      key={day.key}
                      type="button"
                      onClick={() =>
                        setHabitCheckIn(
                          habit.id,
                          day.key,
                          day.status === 'done' ? 'clear' : 'done'
                        )
                      }
                      title={`${day.key} (${day.status || 'not logged'})`}
                      className={`py-1.5 rounded-lg text-center text-[11px] font-medium border transition-colors ${
                        day.status === 'done'
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : day.status === 'skipped'
                          ? 'bg-amber-50 border-amber-300 text-amber-700 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300'
                          : day.scheduled
                          ? 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                          : 'border-slate-100 dark:border-slate-800 text-slate-400 opacity-60'
                      }`}
                    >
                      {day.label}
                    </button>
                  ))}
                </div>

                {/* Today Actions */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-xs text-slate-500 tabular-nums">
                    Total logged: {stats.totalCompleted}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setHabitCheckIn(habit.id, todayKey, 'done')}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                        stats.todayStatus === 'done'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-blue-600 hover:bg-blue-700 text-white'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      Done Today
                    </button>
                    <button
                      type="button"
                      onClick={() => setHabitCheckIn(habit.id, todayKey, 'skipped')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                      Skip
                    </button>
                    {stats.todayStatus ? (
                      <button
                        type="button"
                        onClick={() => setHabitCheckIn(habit.id, todayKey, 'clear')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-500"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Undo
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <ModalFrame
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingHabit ? 'Edit Habit' : 'New Habit'}
        subtitle="Define your cue, reason, and target practice days"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block text-xs font-medium space-y-1">
            <span>Habit Name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Morning walk or Read 20 pages"
              maxLength={100}
              required
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </label>
          <label className="block text-xs font-medium space-y-1">
            <span>Why this matters (optional)</span>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Clear focus before checking email"
              maxLength={300}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </label>
          <div className="space-y-1.5">
            <span className="text-xs font-medium">Practice Days</span>
            <div className="flex flex-wrap gap-1.5">
              {HABIT_WEEKDAY_LABELS.map((label, idx) => {
                const active = days.includes(idx);
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() =>
                      setDays((prev) =>
                        prev.includes(idx) ? prev.filter((d) => d !== idx) : [...prev, idx]
                      )
                    }
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border ${
                      active
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
            >
              {editingHabit ? 'Save Changes' : 'Create Habit'}
            </button>
          </div>
        </form>
      </ModalFrame>
    </div>
  );
}
