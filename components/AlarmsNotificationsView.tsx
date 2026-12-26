'use client';

import React, { useMemo, useState } from 'react';
import {
  AlarmClock,
  Bell,
  BellOff,
  Download,
  Plus,
  Stethoscope,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { playAlarmSoundCycle } from '@/lib/audio';
import {
  buildLocalDueDate,
  formatReminderInterval,
  getNextAlarmTime,
  getRecurrenceLabel,
} from '@/lib/pure-logic';
import { downloadJsonFile } from '@/lib/storage';
import type { AlarmRecurrence, AlarmSoundType } from '@/lib/types';

export function AlarmsView() {
  const {
    state,
    highlightedRecordId,
    addAlarm,
    toggleAlarmActive,
    deleteAlarm,
    ringingAlarm,
    stopRingingAlarm,
  } = useWorkspace();

  const [time, setTime] = useState('09:00');
  const [recurrence, setRecurrence] = useState<AlarmRecurrence>('once');
  const [soundType, setSoundType] = useState<AlarmSoundType>('classic');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [label, setLabel] = useState('');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!time) return;
    addAlarm({
      time,
      recurrence,
      soundEnabled,
      soundType,
      taskName: label.trim() || null,
    });
    setLabel('');
  };

  return (
    <div className="space-y-6">
      {ringingAlarm ? (
        <div className="p-4 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 flex items-center justify-between gap-4">
          <div>
            <p className="font-display font-semibold text-sm text-rose-800 dark:text-rose-200">
              Alarm Ringing · {ringingAlarm.time}
            </p>
            <p className="text-xs text-rose-700 dark:text-rose-300">
              {ringingAlarm.taskName || 'Scheduled Alarm'}
            </p>
          </div>
          <button
            type="button"
            onClick={stopRingingAlarm}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
          >
            <VolumeX className="w-4 h-4" />
            Stop Sound
          </button>
        </div>
      ) : null}

      {/* Create Alarm Form */}
      <form
        onSubmit={handleCreate}
        className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4"
      >
        <h3 className="font-display font-semibold text-base">Schedule Alarm</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <label className="text-xs font-medium space-y-1">
            <span>Time</span>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              required
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm tabular-nums"
            />
          </label>
          <label className="text-xs font-medium space-y-1">
            <span>Repeat</span>
            <select
              value={recurrence}
              onChange={(e) => setRecurrence(e.target.value as AlarmRecurrence)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            >
              <option value="once">Once</option>
              <option value="daily">Daily</option>
              <option value="weekdays">Weekdays (Mon–Fri)</option>
              <option value="weekends">Weekends (Sat–Sun)</option>
              <option value="monday">Every Monday</option>
              <option value="tuesday">Every Tuesday</option>
              <option value="wednesday">Every Wednesday</option>
              <option value="thursday">Every Thursday</option>
              <option value="friday">Every Friday</option>
              <option value="saturday">Every Saturday</option>
              <option value="sunday">Every Sunday</option>
            </select>
          </label>
          <label className="text-xs font-medium space-y-1">
            <span>Sound Preset</span>
            <select
              value={soundType}
              onChange={(e) => setSoundType(e.target.value as AlarmSoundType)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            >
              <option value="classic">Classic Bell</option>
              <option value="gentle">Gentle Chime</option>
              <option value="digital">Digital Beep</option>
            </select>
          </label>
          <label className="text-xs font-medium space-y-1 lg:col-span-2">
            <span>Label (optional)</span>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Daily standup or Take a break"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={soundEnabled}
                onChange={(e) => setSoundEnabled(e.target.checked)}
              />
              Play chime when triggered
            </label>
            <button
              type="button"
              onClick={() => playAlarmSoundCycle(soundType)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Volume2 className="w-3.5 h-3.5" />
              Test Sound
            </button>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            Add Alarm
          </button>
        </div>
      </form>

      {/* Alarm List */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
        {state.alarms.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            No alarms configured yet.
          </div>
        ) : (
          state.alarms.map((alarm) => {
            const next = alarm.active ? getNextAlarmTime(alarm) : null;
            const isHighlighted = highlightedRecordId === alarm.id;
            return (
              <div
                key={alarm.id}
                data-record-id={alarm.id}
                className={`p-4 flex items-center justify-between gap-4 ${
                  isHighlighted
                    ? 'bg-blue-50/70 dark:bg-blue-950/30 ring-1 ring-inset ring-blue-300 dark:ring-blue-700'
                    : ''
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <AlarmClock
                    className={`w-5 h-5 shrink-0 ${
                      alarm.active ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-display text-xl font-bold tabular-nums">
                        {alarm.time}
                      </span>
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                        {alarm.taskName || 'Alarm'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {getRecurrenceLabel(alarm.recurrence)} · {alarm.soundType}
                      {next ? ` · Next: ${next.toLocaleString()}` : ' · Paused'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleAlarmActive(alarm.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                      alarm.active
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {alarm.active ? 'Active' : 'Paused'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteAlarm(alarm.id)}
                    aria-label="Delete alarm"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export function NotificationsView() {
  const {
    state,
    nowMs,
    jumpToRecord,
    notificationEnv,
    requestNotificationAccess,
    logAndNotify,
    clearNotificationHistory,
    cancelTaskReminders,
    clearAllRepeatingReminders,
    showInfoDialog,
  } = useWorkspace();

  const { tasks } = state;

  const { dueSoonTasks, overdueTasks } = useMemo(() => {
    const soon = nowMs + 24 * 60 * 60 * 1000;
    const overdue: typeof tasks = [];
    const dueSoon: typeof tasks = [];
    for (const task of tasks) {
      if (task.completed || !task.dueDate) continue;
      const due = buildLocalDueDate(task.dueDate, task.dueTime);
      if (!due) continue;
      if (due.getTime() < nowMs) overdue.push(task);
      else if (due.getTime() <= soon) dueSoon.push(task);
    }
    return { dueSoonTasks: dueSoon, overdueTasks: overdue };
  }, [nowMs, tasks]);

  const runDiagnostic = () => {
    const lines = [
      `Notification API Supported: ${notificationEnv.supported ? 'Yes' : 'No'}`,
      `Secure Context (HTTPS / localhost): ${notificationEnv.isSecureContext ? 'Yes' : 'No'}`,
      `Permission State: ${notificationEnv.permission}`,
      `Active Repeating Reminders: ${state.reminders.filter((r) => r.enabled).length}`,
      `Active Alarms: ${state.alarms.filter((a) => a.active).length}`,
    ];
    if (notificationEnv.permission === 'granted') {
      logAndNotify('Digital Workspace Diagnostic', 'Desktop notifications and alerts are working.');
    }
    showInfoDialog('Notification System Diagnostic', lines.join('\n'));
  };

  return (
    <div className="space-y-6">
      {/* Permission & Diagnostic Card */}
      <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-blue-600" />
            <h3 className="font-display font-semibold text-base">
              Desktop Notification Status · {notificationEnv.statusLabel}
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Receive due task alerts, repeating reminders, and alarm pings even when working in another tab.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {notificationEnv.supported && notificationEnv.permission !== 'granted' ? (
            <button
              type="button"
              onClick={requestNotificationAccess}
              className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              Enable Notifications
            </button>
          ) : null}
          <button
            type="button"
            onClick={runDiagnostic}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Stethoscope className="w-3.5 h-3.5" />
            Run Diagnostic
          </button>
        </div>
      </div>

      {/* Due & Overdue Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h4 className="font-display font-semibold text-sm text-rose-600 dark:text-rose-400">
            Overdue Tasks ({overdueTasks.length})
          </h4>
          {overdueTasks.length === 0 ? (
            <p className="text-xs text-slate-500">No overdue tasks.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {overdueTasks.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => jumpToRecord('tasks', t.id)}
                  className="w-full py-2 text-left hover:text-blue-600"
                >
                  <p className="text-sm font-medium">{t.text || t.name}</p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    Due {t.dueDate} {t.dueTime || ''}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h4 className="font-display font-semibold text-sm text-amber-600 dark:text-amber-400">
            Due Within 24 Hours ({dueSoonTasks.length})
          </h4>
          {dueSoonTasks.length === 0 ? (
            <p className="text-xs text-slate-500">Nothing due within the next 24 hours.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {dueSoonTasks.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => jumpToRecord('tasks', t.id)}
                  className="w-full py-2 text-left hover:text-blue-600"
                >
                  <p className="text-sm font-medium">{t.text || t.name}</p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    Due {t.dueDate} {t.dueTime || ''}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Repeating Reminders */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h4 className="font-display font-semibold text-base">
            Repeating Task Reminders ({state.reminders.length})
          </h4>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => downloadJsonFile('reminders.json', state.reminders)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
            >
              <Download className="w-3.5 h-3.5" />
              reminders.json
            </button>
            {state.reminders.length > 0 ? (
              <button
                type="button"
                onClick={clearAllRepeatingReminders}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 text-xs font-medium"
              >
                <BellOff className="w-3.5 h-3.5" />
                Stop All
              </button>
            ) : null}
          </div>
        </div>

        {state.reminders.length === 0 ? (
          <p className="text-xs text-slate-500">
            No repeating task reminders active. Set an interval when creating any task.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {state.reminders.map((rem) => (
              <div key={rem.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{rem.taskName}</p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    Every {formatReminderInterval(rem.intervalMinutes)} · Next{' '}
                    {new Date(rem.nextFireAt).toLocaleTimeString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => cancelTaskReminders(rem.taskId)}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:text-rose-600"
                >
                  Stop
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recently Sent Log */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="font-display font-semibold text-base">
            Recently Sent Alerts ({state.notificationLog.length})
          </h4>
          {state.notificationLog.length > 0 ? (
            <button
              type="button"
              onClick={clearNotificationHistory}
              className="text-xs text-slate-500 hover:text-rose-600"
            >
              Clear Log
            </button>
          ) : null}
        </div>
        {state.notificationLog.length === 0 ? (
          <p className="text-xs text-slate-500">No recent alerts logged in this session.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {state.notificationLog.slice(0, 15).map((entry) => (
              <div key={entry.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {entry.title}
                  </span>{' '}
                  <span className="text-slate-500">{entry.body}</span>
                </div>
                <span className="text-slate-400 tabular-nums shrink-0">
                  {new Date(entry.firedAt).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
