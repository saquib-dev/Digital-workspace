'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  CloudRain,
  Coffee,
  Headphones,
  History,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Timer,
  Trash2,
  Trees,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import { ModalFrame } from '@/components/DialogModal';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { playPomodoroChime } from '@/lib/audio';
import {
  AMBIENT_SOUNDS,
  formatMinutesLabel,
  formatPomodoroClock,
  getActiveAmbientSummary,
  getPomodoroDurationSeconds,
  getPomodoroRemainingSeconds,
  getPomodoroSessionStats,
  localDateKey,
} from '@/lib/pure-logic';
import type { AlarmSoundType, AmbientSoundId, PomodoroMode } from '@/lib/types';

interface PomodoroWidgetProps {
  variant: 'dashboard' | 'planner';
  selectedDate?: string;
}

const MODE_LABELS: Record<PomodoroMode, { short: string; full: string }> = {
  focus: { short: 'Focus', full: 'Focus Session' },
  'short-break': { short: 'Short Break', full: 'Short Break' },
  'long-break': { short: 'Long Break', full: 'Long Break' },
};

const AMBIENT_ICONS: Record<AmbientSoundId, React.ComponentType<{ className?: string }>> = {
  rain: CloudRain,
  forest: Trees,
  cafe: Coffee,
  'white-noise': Waves,
};

export function PomodoroWidget({ variant, selectedDate }: PomodoroWidgetProps) {
  const {
    state,
    pomodoroNowMs,
    startPomodoro,
    pausePomodoro,
    resetPomodoro,
    switchPomodoroMode,
    completePomodoroEarly,
    setPomodoroLabel,
    setPomodoroLinkedActivity,
    setPomodoroLinkedTask,
    updatePomodoroSettings,
    deletePomodoroSession,
    clearPomodoroSessions,
    ambientPlaying,
    toggleAmbientPlay,
    toggleAmbientSound,
    setAmbientMasterVolume,
    setAmbientAutoPlayWithPomodoro,
    confirmAction,
  } = useWorkspace();

  const runtime = state.pomodoroRuntime;
  const settings = state.pomodoroSettings;
  const ambientSettings = state.ambientSettings;
  const todayKey = localDateKey(new Date());
  const targetDateKey = selectedDate || todayKey;

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showAllLogs, setShowAllLogs] = useState(false);

  // Settings form drafts
  const [draftFocus, setDraftFocus] = useState(settings.focusMinutes);
  const [draftShort, setDraftShort] = useState(settings.shortBreakMinutes);
  const [draftLong, setDraftLong] = useState(settings.longBreakMinutes);
  const [draftInterval, setDraftInterval] = useState(settings.longBreakInterval);
  const [draftSoundEnabled, setDraftSoundEnabled] = useState(settings.soundEnabled);
  const [draftSoundType, setDraftSoundType] = useState<AlarmSoundType>(settings.soundType);
  const [draftAutoBreak, setDraftAutoBreak] = useState(settings.autoStartBreak);

  const remainingSeconds = getPomodoroRemainingSeconds(runtime, pomodoroNowMs);
  const totalSeconds = getPomodoroDurationSeconds(runtime.mode, settings);
  const elapsedSeconds = Math.max(0, totalSeconds - remainingSeconds);
  const progressPct =
    totalSeconds > 0
      ? Math.min(100, Math.max(0, Math.round((elapsedSeconds / totalSeconds) * 100)))
      : 0;

  const stats = useMemo(
    () => getPomodoroSessionStats(state.pomodoroSessions, todayKey),
    [state.pomodoroSessions, todayKey]
  );

  const linkableActivities = useMemo(() => {
    return state.plannerItems
      .filter((p) => p.date === targetDateKey && p.status !== 'completed')
      .sort((a, b) => (a.start || '99:99').localeCompare(b.start || '99:99'));
  }, [state.plannerItems, targetDateKey]);

  const activeTasks = useMemo(() => {
    return state.tasks.filter((t) => !t.completed);
  }, [state.tasks]);

  const hasLinkables = linkableActivities.length > 0 || activeTasks.length > 0;
  const linkedSelectValue = runtime.linkedActivityId
    ? `planner:${runtime.linkedActivityId}`
    : runtime.linkedTaskId
    ? `task:${runtime.linkedTaskId}`
    : '';

  const handleLinkChange = (rawVal: string) => {
    if (!rawVal) {
      setPomodoroLinkedActivity(null);
      setPomodoroLinkedTask(null);
      return;
    }
    if (rawVal.startsWith('planner:')) {
      const actId = rawVal.replace('planner:', '');
      setPomodoroLinkedActivity(actId);
    } else if (rawVal.startsWith('task:')) {
      const taskId = rawVal.replace('task:', '');
      setPomodoroLinkedTask(taskId);
    }
  };

  const recentSessions = useMemo(() => {
    if (variant === 'dashboard' && !showAllLogs) {
      return state.pomodoroSessions.slice(0, 3);
    }
    return state.pomodoroSessions.slice(0, 20);
  }, [showAllLogs, state.pomodoroSessions, variant]);

  const openSettings = () => {
    setDraftFocus(settings.focusMinutes);
    setDraftShort(settings.shortBreakMinutes);
    setDraftLong(settings.longBreakMinutes);
    setDraftInterval(settings.longBreakInterval);
    setDraftSoundEnabled(settings.soundEnabled);
    setDraftSoundType(settings.soundType);
    setDraftAutoBreak(settings.autoStartBreak);
    setSettingsOpen(true);
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updatePomodoroSettings({
      focusMinutes: Number(draftFocus) || 25,
      shortBreakMinutes: Number(draftShort) || 5,
      longBreakMinutes: Number(draftLong) || 15,
      longBreakInterval: Number(draftInterval) || 4,
      soundEnabled: draftSoundEnabled,
      soundType: draftSoundType,
      autoStartBreak: draftAutoBreak,
    });
    setSettingsOpen(false);
  };

  const handleClearLogs = async () => {
    const ok = await confirmAction({
      title: 'Clear Pomodoro session logs?',
      message: 'This removes your logged Pomodoro history from the workspace.',
      confirmLabel: 'Clear Logs',
      danger: true,
    });
    if (ok) clearPomodoroSessions();
  };

  const isRunning = runtime.status === 'running';
  const canCompleteEarly = runtime.status !== 'idle' && elapsedSeconds > 0;
  const cycleSlot = (runtime.completedFocusCount % settings.longBreakInterval) + 1;
  const isBreak = runtime.mode !== 'focus';

  const timerControlsBlock = (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Timer
              className={`w-4 h-4 shrink-0 ${
                isBreak ? 'text-emerald-600 dark:text-emerald-400' : 'text-blue-600 dark:text-blue-400'
              }`}
            />
            <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100 truncate">
              Pomodoro Focus Timer
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {stats.todayFocusSessions} {stats.todayFocusSessions === 1 ? 'session' : 'sessions'} ·{' '}
            {formatMinutesLabel(stats.todayFocusMinutes)} today
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => updatePomodoroSettings({ soundEnabled: !settings.soundEnabled })}
            title={settings.soundEnabled ? 'Mute timer chime' : 'Enable timer chime'}
            aria-label={settings.soundEnabled ? 'Mute timer chime' : 'Enable timer chime'}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {settings.soundEnabled ? (
              <Volume2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            ) : (
              <VolumeX className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={openSettings}
            title="Pomodoro timer settings"
            aria-label="Pomodoro timer settings"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mode Switcher */}
      <div
        role="tablist"
        aria-label="Pomodoro timer modes"
        className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800"
      >
        {(['focus', 'short-break', 'long-break'] as const).map((mode) => {
          const active = runtime.mode === mode;
          return (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => switchPomodoroMode(mode)}
              className={`px-2 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                active
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {MODE_LABELS[mode].short}
            </button>
          );
        })}
      </div>

      {/* Clock + Progress */}
      <div className="space-y-2.5">
        <div className="flex items-baseline justify-between gap-3">
          <div
            data-testid="pomodoro-clock"
            className={`font-mono tabular-nums font-bold tracking-tight leading-none ${
              variant === 'planner' ? 'text-4xl sm:text-5xl' : 'text-4xl'
            } text-slate-900 dark:text-slate-100`}
          >
            {formatPomodoroClock(remainingSeconds)}
          </div>
          <div className="text-right text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <p className="font-medium text-slate-700 dark:text-slate-200">
              {MODE_LABELS[runtime.mode].full}
            </p>
            <p>
              Cycle {cycleSlot} of {settings.longBreakInterval}
            </p>
          </div>
        </div>

        <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              isBreak ? 'bg-emerald-500' : 'bg-blue-600'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Focus Target & Planner / Task Link */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <input
          type="text"
          value={runtime.label}
          onChange={(e) => setPomodoroLabel(e.target.value)}
          placeholder={isBreak ? 'Break note (optional)...' : 'Focus intention...'}
          aria-label="Focus session label"
          className={`px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
            !hasLinkables ? 'sm:col-span-2' : ''
          }`}
        />
        {hasLinkables ? (
          <select
            value={linkedSelectValue}
            onChange={(e) => handleLinkChange(e.target.value)}
            aria-label="Link task or planner block"
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200"
          >
            <option value="">Link task or planner block...</option>
            {linkableActivities.length > 0 ? (
              <optgroup label="Today's Planner Blocks">
                {linkableActivities.map((act) => (
                  <option key={act.id} value={`planner:${act.id}`}>
                    {act.start ? `${act.start} · ` : ''}
                    {act.title}
                  </option>
                ))}
              </optgroup>
            ) : null}
            {activeTasks.length > 0 ? (
              <optgroup label="Active Tasks">
                {activeTasks.map((t) => (
                  <option key={t.id} value={`task:${t.id}`}>
                    {t.text || t.name}
                  </option>
                ))}
              </optgroup>
            ) : null}
          </select>
        ) : null}
      </div>

      {/* Transport Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        {isRunning ? (
          <button
            type="button"
            onClick={pausePomodoro}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold whitespace-nowrap"
          >
            <Pause className="w-3.5 h-3.5" />
            Pause
          </button>
        ) : (
          <button
            type="button"
            onClick={startPomodoro}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-white text-xs font-semibold whitespace-nowrap ${
              isBreak
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            <Play className="w-3.5 h-3.5" />
            {runtime.status === 'paused'
              ? 'Resume'
              : isBreak
              ? 'Start Break'
              : 'Start Focus'}
          </button>
        )}

        <button
          type="button"
          onClick={resetPomodoro}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>

        {canCompleteEarly ? (
          <button
            type="button"
            onClick={completePomodoroEarly}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100/80 dark:hover:bg-emerald-900/40 text-xs font-medium whitespace-nowrap"
          >
            <Check className="w-3.5 h-3.5" />
            Complete &amp; Log
          </button>
        ) : null}
      </div>

      {/* Integrated Ambient Sound Generator */}
      <div
        data-testid={`pomodoro-ambient-${variant}`}
        className="pt-3.5 border-t border-slate-100 dark:border-slate-800 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Headphones
              className={`w-3.5 h-3.5 shrink-0 ${
                ambientPlaying
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-400'
              }`}
            />
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
              Focus Audio
            </span>
            {variant === 'planner' ? (
              <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                · {getActiveAmbientSummary(ambientSettings, ambientPlaying)}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setAmbientAutoPlayWithPomodoro(!ambientSettings.autoPlayWithPomodoro)}
              aria-pressed={ambientSettings.autoPlayWithPomodoro}
              title="Auto-play ambient audio while focus timer runs"
              className={`px-2 py-1 rounded-md text-[11px] font-medium border whitespace-nowrap transition-colors ${
                ambientSettings.autoPlayWithPomodoro
                  ? 'border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Auto-play
            </button>
            <button
              type="button"
              onClick={toggleAmbientPlay}
              aria-label={ambientPlaying ? 'Pause focus audio' : 'Play focus audio'}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold text-white whitespace-nowrap transition-colors ${
                ambientPlaying
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-slate-700 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600'
              }`}
            >
              {ambientPlaying ? (
                <>
                  <Pause className="w-3 h-3" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="w-3 h-3" />
                  Play
                </>
              )}
            </button>
          </div>
        </div>

        <div
          className={`grid gap-1.5 ${
            variant === 'planner' ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2'
          }`}
        >
          {AMBIENT_SOUNDS.map((preset) => {
            const Icon = AMBIENT_ICONS[preset.id];
            const active = Boolean(ambientSettings.channels[preset.id]?.enabled);
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => toggleAmbientSound(preset.id)}
                aria-pressed={active}
                className={`inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap transition-colors ${
                  active && ambientPlaying
                    ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                    : active
                    ? 'border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{preset.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5">
          <Volume2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <input
            type="range"
            min={0}
            max={100}
            value={ambientSettings.masterVolume}
            onChange={(e) => setAmbientMasterVolume(Number(e.target.value))}
            aria-label="Focus audio volume"
            className="flex-1 h-1.5 accent-blue-600 cursor-pointer"
          />
          <span className="w-9 text-right font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {ambientSettings.masterVolume}%
          </span>
        </div>
      </div>
    </div>
  );

  const sessionLogBlock = (
    <div
      className={
        variant === 'planner'
          ? 'lg:col-span-5 lg:border-l lg:border-slate-100 dark:lg:border-slate-800 lg:pl-5 pt-4 lg:pt-0 border-t lg:border-t-0 border-slate-100 dark:border-slate-800 flex flex-col'
          : 'pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2'
      }
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5">
          <History className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Session Log
          </span>
          <span className="text-[11px] text-slate-400 tabular-nums">
            · {state.pomodoroSessions.length}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {variant === 'dashboard' && state.pomodoroSessions.length > 3 ? (
            <button
              type="button"
              onClick={() => setShowAllLogs((v) => !v)}
              className="text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              {showAllLogs ? 'Show less' : 'View all'}
            </button>
          ) : null}
          {state.pomodoroSessions.length > 0 ? (
            <button
              type="button"
              onClick={handleClearLogs}
              className="text-[11px] font-medium text-slate-400 hover:text-rose-600"
            >
              Clear
            </button>
          ) : null}
        </div>
      </div>

      {state.pomodoroSessions.length === 0 ? (
        <p className="py-3 text-xs text-slate-500 dark:text-slate-400">
          Completed focus blocks and breaks will appear here with timestamps.
        </p>
      ) : (
        <div
          className={`divide-y divide-slate-100 dark:divide-slate-800 overflow-y-auto pr-1 ${
            variant === 'planner' ? 'max-h-56' : 'max-h-44'
          }`}
        >
          {recentSessions.map((entry) => (
            <div
              key={entry.id}
              className="py-2 flex items-center justify-between gap-2.5 text-xs"
            >
              <div className="min-w-0">
                <p className="font-medium text-slate-800 dark:text-slate-100 truncate">
                  {entry.label}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {MODE_LABELS[entry.mode].short} · {entry.actualMinutes}m ·{' '}
                  {new Date(entry.completedAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => deletePomodoroSession(entry.id)}
                aria-label={`Delete session ${entry.label}`}
                className="p-1 rounded text-slate-400 hover:text-rose-600 shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <>
      <section
        aria-label="Pomodoro Focus Timer"
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
      >
        {variant === 'planner' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="lg:col-span-7">{timerControlsBlock}</div>
            {sessionLogBlock}
          </div>
        ) : (
          <div className="space-y-4">
            {timerControlsBlock}
            {sessionLogBlock}
          </div>
        )}
      </section>

      <ModalFrame
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Pomodoro Timer Settings"
        subtitle="Customize focus lengths, break intervals, and completion chimes"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-medium space-y-1">
              <span>Focus (minutes)</span>
              <input
                type="number"
                min={1}
                max={120}
                value={draftFocus}
                onChange={(e) => setDraftFocus(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm tabular-nums"
              />
            </label>
            <label className="text-xs font-medium space-y-1">
              <span>Short Break (minutes)</span>
              <input
                type="number"
                min={1}
                max={60}
                value={draftShort}
                onChange={(e) => setDraftShort(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm tabular-nums"
              />
            </label>
            <label className="text-xs font-medium space-y-1">
              <span>Long Break (minutes)</span>
              <input
                type="number"
                min={1}
                max={60}
                value={draftLong}
                onChange={(e) => setDraftLong(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm tabular-nums"
              />
            </label>
            <label className="text-xs font-medium space-y-1">
              <span>Long Break Every</span>
              <input
                type="number"
                min={2}
                max={8}
                value={draftInterval}
                onChange={(e) => setDraftInterval(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm tabular-nums"
              />
            </label>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={draftSoundEnabled}
                onChange={(e) => setDraftSoundEnabled(e.target.checked)}
              />
              Play chime sound when session finishes
            </label>

            <div className="flex items-center gap-2">
              <select
                value={draftSoundType}
                onChange={(e) => setDraftSoundType(e.target.value as AlarmSoundType)}
                aria-label="Chime sound style"
                className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                <option value="gentle">Gentle Harmonic Chime</option>
                <option value="classic">Classic Bell</option>
                <option value="digital">Digital Pulse</option>
              </select>
              <button
                type="button"
                onClick={() => playPomodoroChime(draftSoundType, false)}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                Test Sound
              </button>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={draftAutoBreak}
                onChange={(e) => setDraftAutoBreak(e.target.checked)}
              />
              Auto-start break when focus completes
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
            >
              Save Settings
            </button>
          </div>
        </form>
      </ModalFrame>
    </>
  );
}
